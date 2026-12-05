BEGIN;

-- SKU aliases: other spellings of a product's SKU, as the marketplaces send it.
--
-- Platform orders are resolved to products by exact SKU (rebuild_order_items,
-- CLAUDE.md rule 19), and a label that matches nothing does not raise -- it
-- becomes an order_items row with product_id NULL, which dispatch_order() ships
-- without deducting stock. Over the 18 days to 2026-12-06 that was 50 lines,
-- almost all of them listings whose SKU drifted from ours: a third separator
-- ('GB02879SF-A', 'GB00428AF-1'), a pack suffix ('GBDL00011_1'), a colour we
-- never created ('BW00417LP|YS').
--
-- Renaming either side to make them agree means editing ~1,500 listings on two
-- platforms in lockstep with the database, and every slip is again silent. An
-- alias records the mapping on our side instead, so the listing can stay as it
-- is. Decision record: docs/product-sku-aliases.md.

CREATE TABLE public.product_sku_aliases (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- Stored normalised, exactly like products.sku (products_normalize_fields):
  -- the lookup normalises the label the same way, so the comparison stays a
  -- plain equality on the unique index below.
  alias text NOT NULL,
  -- CASCADE: an alias of a deleted product points at nothing. Orders already
  -- resolved through it keep their product_id NULL-safe (order_items has its
  -- own ON DELETE SET NULL), so nothing else needs it to survive.
  product_id bigint NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  note text CHECK (note IS NULL OR length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  CONSTRAINT product_sku_aliases_alias_key UNIQUE (alias),
  CONSTRAINT product_sku_aliases_alias_normalised
    CHECK (alias = upper(btrim(alias)) AND alias <> '')
);

-- The product detail page lists a product's aliases.
CREATE INDEX product_sku_aliases_product_id_idx
  ON public.product_sku_aliases (product_id);

ALTER TABLE public.product_sku_aliases ENABLE ROW LEVEL SECURITY;

-- Same footing as product_kit_items: product reference data that any signed-in
-- user maintains. (The GRANT Supabase pre-installs is not the gate, the policy
-- is -- CLAUDE.md rule 22.)
CREATE POLICY "authenticated_full_access" ON public.product_sku_aliases
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- One string, one meaning: an alias may never equal a real SKU, in either
-- direction.
--
-- rebuild_order_items tries the SKU first and the alias only on a miss, so a
-- colliding pair would not error -- the alias would just stop working, and every
-- order it used to resolve would start resolving to the other product the next
-- time its line is rebuilt. That is a silent switch of product, so both writes
-- are rejected instead, with SQLSTATE GO004 for the actions to name.
--
-- The advisory lock (keyed on the normalised string, same key from both sides)
-- closes the race where one session creates the SKU while another creates the
-- alias: neither would see the other's uncommitted row.
-- ---------------------------------------------------------------------------

CREATE FUNCTION public.product_sku_aliases_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.alias := upper(btrim(NEW.alias));

  PERFORM pg_advisory_xact_lock(hashtext('sku:' || NEW.alias));

  IF EXISTS (SELECT 1 FROM public.products WHERE sku = NEW.alias) THEN
    RAISE EXCEPTION 'SKU alias % is already the SKU of a product', NEW.alias
      USING ERRCODE = 'GO004';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER product_sku_aliases_guard
  BEFORE INSERT OR UPDATE OF alias ON public.product_sku_aliases
  FOR EACH ROW
  EXECUTE FUNCTION public.product_sku_aliases_guard();

-- Runs after products_normalize_fields (BEFORE triggers fire in name order and
-- 'products_n...' < 'products_s...'), so it sees the upper-cased SKU.
CREATE FUNCTION public.products_reject_alias_sku()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.sku IS NOT DISTINCT FROM OLD.sku THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('sku:' || NEW.sku));

  IF EXISTS (SELECT 1 FROM public.product_sku_aliases WHERE alias = NEW.sku) THEN
    RAISE EXCEPTION 'SKU % is already an alias of another product', NEW.sku
      USING ERRCODE = 'GO004';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER products_sku_alias_guard
  BEFORE INSERT OR UPDATE OF sku ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.products_reject_alias_sku();

-- ---------------------------------------------------------------------------
-- rebuild_order_items: fall back to the alias table when the SKU misses.
--
-- Identical to 20260808150000 except for the `matched` CTE. The SKU is tried
-- first and the alias only when no SKU matches; the guard above makes the two
-- disjoint anyway, so the order only matters for cost (the alias probe is
-- skipped for the ~95% of labels that hit a SKU).
--
-- sku_snapshot of a resolved row is the product's real SKU, not the alias, the
-- same as for a kit component: it names what was picked. The alias the
-- platform sent is still on order_transactions.custom_label.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rebuild_order_items(p_transaction_id bigint)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_label text;
  v_quantity integer;
  -- product_id -> location_id carried over from the rows about to be deleted.
  v_locations jsonb;
  v_inserted integer;
BEGIN
  SELECT custom_label, quantity
  INTO v_label, v_quantity
  FROM public.order_transactions
  WHERE id = p_transaction_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- Pick locations are recorded by hand and cannot be re-derived, so they are
  -- carried across the rebuild by product. A product still in the expansion
  -- keeps its location; one that dropped out loses it, which is correct -- that
  -- item is no longer being picked.
  SELECT jsonb_object_agg(product_id::text, location_id)
  INTO v_locations
  FROM public.order_items
  WHERE transaction_id = p_transaction_id
    AND product_id IS NOT NULL
    AND location_id IS NOT NULL;

  DELETE FROM public.order_items WHERE transaction_id = p_transaction_id;

  WITH by_sku AS (
    -- products.sku is unique, so this yields at most one row.
    --
    -- Only the LABEL is normalised in the comparison, not the column: the
    -- products_normalize_fields trigger guarantees every stored sku is already
    -- upper(trim(...)), so this stays a plain equality on products_sku_key
    -- rather than a sequential scan behind upper(). That trigger is therefore
    -- load-bearing for this lookup's performance, not just its correctness.
    SELECT id, sku, is_kit
    FROM public.products
    WHERE sku = upper(trim(v_label))
  ),
  matched AS (
    SELECT id, sku, is_kit FROM by_sku

    UNION ALL

    -- No SKU of that spelling: try the aliases. alias is unique and stored
    -- normalised (product_sku_aliases_alias_normalised), so this is again at
    -- most one row on an index.
    SELECT p.id, p.sku, p.is_kit
    FROM public.product_sku_aliases a
    JOIN public.products p ON p.id = a.product_id
    WHERE a.alias = upper(trim(v_label))
      AND NOT EXISTS (SELECT 1 FROM by_sku)
  ),
  expansion AS (
    -- Plain product: sold as-is.
    SELECT m.id AS product_id, m.sku AS sku, v_quantity AS qty
    FROM matched m
    WHERE NOT m.is_kit

    UNION ALL

    -- Kit: one row per component. Only one level is expanded, which covers the
    -- data as it stands (no component is itself a kit). Should nested kits ever
    -- appear, the inner kit would land here as a component rather than being
    -- expanded further -- a visible wrong row, not silent corruption.
    SELECT c.id, c.sku, v_quantity * ki.qty
    FROM matched m
    JOIN public.product_kit_items ki ON ki.kit_product_id = m.id
    JOIN public.products c ON c.id = ki.component_product_id
    WHERE m.is_kit

    UNION ALL

    -- Nothing to expand: unknown label, or a kit with an empty BOM (24 such kits
    -- exist, 40 transactions have sold them). Keep the sold quantity and the
    -- label so the row can be resolved by hand.
    SELECT NULL::bigint, v_label, v_quantity
    WHERE NOT EXISTS (SELECT 1 FROM matched)
       OR EXISTS (
            SELECT 1 FROM matched m
            WHERE m.is_kit
              AND NOT EXISTS (
                SELECT 1 FROM public.product_kit_items ki
                WHERE ki.kit_product_id = m.id
              )
          )
  )
  INSERT INTO public.order_items (
    transaction_id, product_id, sku_snapshot, quantity, location_id,
    is_auto_generated
  )
  SELECT
    p_transaction_id,
    e.product_id,
    -- Note this is the RAW label for an unresolved row, not the normalised one:
    -- sku_snapshot records what was actually sold, and for a placeholder that is
    -- the only evidence left of what the operator typed.
    e.sku,
    e.qty,
    (v_locations ->> e.product_id::text)::bigint,
    true
  FROM expansion e
  -- A BOM quantity of 0 would violate order_items_quantity_positive and abort
  -- the caller's transaction. Skipping such a line keeps a bad BOM from making
  -- the order un-editable.
  WHERE e.qty > 0;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

-- ---------------------------------------------------------------------------
-- create_product_sku_alias: add an alias and re-resolve the open orders that
-- were waiting on it, in one transaction.
--
-- Without the second half an alias only helps orders imported after it exists,
-- and the very order that prompted it -- the one with the unresolved line on
-- screen -- would stay unresolved until someone happened to edit that line.
--
-- Only orders that have not shipped are touched. A completed order was
-- dispatched without deducting the unresolved line; giving it a product_id now
-- would make it look as if stock had left for it when it did not, and rewrite
-- the picked lines of a parcel that is already gone. Cancelled orders never
-- ship. Only transactions that actually hold an unresolved row are rebuilt, so
-- an already-resolved line keeps its rows (and their ids) untouched.
--
-- SECURITY INVOKER: every write goes through the caller's RLS, exactly as
-- editing the line by hand would.
-- ---------------------------------------------------------------------------

CREATE FUNCTION public.create_product_sku_alias(
  p_alias text,
  p_product_id bigint,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_alias_id bigint;
  v_alias text;
  v_transaction_id bigint;
  v_relinked integer := 0;
BEGIN
  INSERT INTO public.product_sku_aliases (alias, product_id, note)
  VALUES (p_alias, p_product_id, nullif(btrim(p_note), ''))
  RETURNING id, alias INTO v_alias_id, v_alias;

  FOR v_transaction_id IN
    SELECT t.id
    FROM public.order_transactions t
    JOIN public.orders o ON o.id = t.order_id
    WHERE o.status NOT IN ('completed', 'cancelled')
      AND upper(trim(t.custom_label)) = v_alias
      AND EXISTS (
        SELECT 1 FROM public.order_items i
        WHERE i.transaction_id = t.id AND i.product_id IS NULL
      )
  LOOP
    PERFORM public.rebuild_order_items(v_transaction_id);
    v_relinked := v_relinked + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'id', v_alias_id,
    'alias', v_alias,
    'relinked', v_relinked
  );
END;
$$;

COMMIT;
