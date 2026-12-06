BEGIN;

-- Product variants: which products are colours / sizes / styles of one another.
--
-- Derived from our own SKUs only, not from Shopify or eBay (user decision,
-- 2026-12-06): `GB00001SF|BK` and `GB00006AF_L_BK` are variants of `GB00001SF`
-- and `GB00006AF`. Marketplace groupings differ from this one (Shopify agrees on
-- 36 of its 148 multi-variant products) and are left for later.
--
-- A parent is an ordinary product. It keeps its own stock, price and sales --
-- 54 of the 193 parents are themselves one of the colours on Shopify (e.g.
-- BW00417LP), and parents are still being sold. So nothing here restricts
-- stock; the column only records the relationship.
-- Details: docs/product-variants.md.

ALTER TABLE public.products
  -- SET NULL: deleting a parent leaves its variants as standalone products,
  -- which they are in every other respect anyway.
  ADD COLUMN parent_product_id bigint
    REFERENCES public.products (id) ON DELETE SET NULL,
  -- What sets this variant apart from its siblings: "Black", "L Black",
  -- "Gold, A". Free text: the 1,484 existing variants carry no structured
  -- option names to split it by.
  ADD COLUMN variant_label text
    CHECK (variant_label IS NULL OR (variant_label = btrim(variant_label)
           AND variant_label <> '' AND length(variant_label) <= 200)),
  ADD CONSTRAINT products_parent_not_self CHECK (parent_product_id <> id);

CREATE INDEX products_parent_product_id_idx
  ON public.products (parent_product_id)
  WHERE parent_product_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- One level, no kits.
--
--   * A variant's parent may not itself be a variant, and a product that has
--     variants may not become one -- otherwise "the family of X" stops being
--     one parent plus its children.
--   * Kits take no part either way. A kit's relationship to its contents is
--     product_kit_items; a kit as a "colour" of something would put one
--     product's stock rules (kits hold none) inside another's family.
--
-- The parent row is locked FOR SHARE, so two sessions cannot at the same time
-- make A a child of B and B a child of C: the second blocks on the first, and
-- its own check then sees the committed row.
-- ---------------------------------------------------------------------------

CREATE FUNCTION public.products_variant_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_parent record;
BEGIN
  IF NEW.parent_product_id IS NULL THEN
    -- Only a would-be parent needs checking here: a kit may not have variants.
    IF NEW.is_kit AND EXISTS (
      SELECT 1 FROM public.products WHERE parent_product_id = NEW.id
    ) THEN
      RAISE EXCEPTION 'Product % has variants and cannot be a kit', NEW.sku
        USING ERRCODE = 'GO005';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.is_kit THEN
    RAISE EXCEPTION 'A kit cannot be a variant (%)', NEW.sku
      USING ERRCODE = 'GO005';
  END IF;

  SELECT sku, is_kit, parent_product_id
  INTO v_parent
  FROM public.products
  WHERE id = NEW.parent_product_id
  FOR SHARE;

  -- A missing parent is left to the foreign key, which names it better.
  IF FOUND THEN
    IF v_parent.is_kit THEN
      RAISE EXCEPTION 'A kit cannot have variants (%)', v_parent.sku
        USING ERRCODE = 'GO005';
    END IF;
    IF v_parent.parent_product_id IS NOT NULL THEN
      RAISE EXCEPTION '% is itself a variant and cannot have variants', v_parent.sku
        USING ERRCODE = 'GO005';
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.products WHERE parent_product_id = NEW.id) THEN
    RAISE EXCEPTION '% has variants of its own and cannot become a variant', NEW.sku
      USING ERRCODE = 'GO005';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER products_variant_guard
  BEFORE INSERT OR UPDATE OF parent_product_id, is_kit ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.products_variant_guard();

-- ---------------------------------------------------------------------------
-- Backfill from the SKU convention.
--
-- A variant is a non-kit product whose SKU has a `_` or `|` and whose part
-- before the first separator is the SKU of another non-kit product. That covers
-- 1,484 products under 193 parents. Not linked:
--   * the 10 Beston multi-packs (BT02945SF_12 ...): kits, already modelled by
--     product_kit_items;
--   * GB02984SF_BL and GGB03217SF_D: no product with that base SKU.
--
-- The label is read off the product name, first rule that yields something:
--   1. the name minus its parent's name, when it starts with it (1,443 rows);
--   2. the trailing "[ ... ]" of the name;
--   3. the part after the last " - ".
-- then stripped of separators and brackets. Names identical to the parent's
-- (Girl Swimsuit Rainbow S / M / L ...) yield nothing and stay NULL, to be
-- filled in by hand.
--
-- products_set_updated_at is switched off for the backfill: linking 1,484
-- rows is not an edit of those products, and stamping them all with today
-- would bury the real "last updated" dates.
-- ---------------------------------------------------------------------------

ALTER TABLE public.products DISABLE TRIGGER products_set_updated_at;

WITH pair AS (
  SELECT
    v.id,
    p.id AS parent_id,
    v.name AS vname,
    p.name AS pname
  FROM public.products v
  JOIN public.products p
    ON p.sku = split_part(replace(v.sku, '|', '_'), '_', 1)
  WHERE v.sku ~ '[_|]'
    AND NOT v.is_kit
    AND NOT p.is_kit
    AND p.id <> v.id
),
raw AS (
  SELECT
    id,
    parent_id,
    COALESCE(
      CASE
        WHEN vname IS NOT NULL AND pname IS NOT NULL
         AND length(vname) > length(pname)
         AND lower(left(vname, length(pname))) = lower(pname)
        THEN nullif(btrim(substr(vname, length(pname) + 1)), '')
      END,
      substring(vname FROM '\[([^\]]*)\]\s*$'),
      substring(vname FROM ' - ([^-]+)$')
    ) AS label
  FROM pair
),
clean AS (
  SELECT
    id,
    parent_id,
    nullif(
      btrim(regexp_replace(
        regexp_replace(
          regexp_replace(label, '^[\s\-–:,]+', ''),
          '[\[\]]', ' ', 'g'),
        '\s+', ' ', 'g')),
      '') AS label
  FROM raw
)
UPDATE public.products v
SET parent_product_id = c.parent_id,
    variant_label = left(c.label, 200)
FROM clean c
WHERE v.id = c.id;

ALTER TABLE public.products ENABLE TRIGGER products_set_updated_at;

-- The counts above are what the migration was written against. A different
-- result means the data moved since and the backfill should be re-checked, not
-- silently accepted.
DO $$
DECLARE
  v_linked integer;
  v_parents integer;
BEGIN
  SELECT count(*), count(DISTINCT parent_product_id)
  INTO v_linked, v_parents
  FROM public.products
  WHERE parent_product_id IS NOT NULL;

  IF v_linked < 1400 OR v_parents < 180 THEN
    RAISE EXCEPTION 'Variant backfill linked only % products under % parents', v_linked, v_parents;
  END IF;
END;
$$;

COMMIT;
