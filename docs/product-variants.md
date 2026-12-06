# Product variants (`products.parent_product_id`)

Migration: `20261206110000_add_product_variants.sql`.

## 1. What it is

Some products are a colour, size or style of another product. This is recorded
with two columns:

- `parent_product_id`: the product it is a variant of.
- `variant_label`: what sets it apart from its siblings, e.g. `Black`,
  `L Black`, `Gold, A`.

The relationship is **descriptive only**. Stock, prices, kits, order matching
and dispatch never read it. A parent is an ordinary product: it keeps its own
stock and is still sold. On Shopify, many parents (e.g. `BW00417LP`) are
themselves one of the colours.

## 2. Source of the relationship

User decision, 2026-12-06: the relationship is derived from **our own SKUs
only**. Shopify and eBay groupings were deliberately not used.

The rule: `GB00001SF|BK` and `GB00006AF_L_BK` are variants of the product whose
SKU is the part before the first `_` or `|`.

Shopify groups products differently. It agrees with this rule on only 36 of its
148 multi-variant products, because it often groups SKUs that have unrelated
prefixes (e.g. pool float sizes `GB01372SF` / `GB01373SF`). Aligning with
Shopify is future work. When it happens, it should add columns alongside these
ones, not replace them.

### Backfill result (2026-12-06)

- 1,484 products linked under 193 parents.
- 1,457 of them received a `variant_label`.

The label is taken from the product name, using the first rule that produces
something:

1. the name with the parent's name removed from the front;
2. otherwise, the trailing `[ ... ]` of the name;
3. otherwise, the text after the last ` - `.

Brackets and separators are then stripped. The 27 rows with no label have names
identical to their parent's (e.g. `Girl Swimsuit Rainbow` in S / M / L) or
unrelated names. Fill these in by hand.

`products_set_updated_at` was disabled during the backfill, so `updated_at` is
unchanged.

### Not linked

| SKU | Reason |
|---|---|
| 10 Beston multi-packs (`BT02945SF_12` etc.) | Kits; their contents are `product_kit_items`. |
| `GB02984SF_BL` | No product `GB02984SF`. |
| `GGB03217SF_D` | No product `GGB03217SF`; probably a typo for `GB03217SF_D`. |

## 3. Rules (`products_variant_guard`, SQLSTATE `GO005`)

- **One level.** A variant's parent may not itself be a variant. A product that
  has variants may not become a variant.
- **No kits on either side.** A kit cannot be a variant or have variants. A
  parent with variants cannot be turned into a kit.
- **No self-reference.** A product cannot be its own parent (CHECK
  `products_parent_not_self`).
- **Deleting a parent** sets its variants' `parent_product_id` to NULL; they
  become standalone products.
- **Concurrency.** The parent row is locked `FOR SHARE`, so two sessions cannot
  build a two-level chain at the same time.

## 4. UI

The product page has a **Variants** tab (hidden for kits). It shows the parent
and all of its variants, with each one's label and stock on hand.

| The product is… | Available actions |
|---|---|
| A variant | **Change Parent** |
| A parent | **Add Variant**; edit a variant's label; remove a variant from the family |
| Standalone | **Set Parent**, **Add Variant** |

New products created in the system get a generated SKU with no separator, so
they have to be linked by hand.
