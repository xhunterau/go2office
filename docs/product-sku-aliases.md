# SKU aliases (`product_sku_aliases`)

Migration `20261206100000_create_product_sku_aliases.sql`.

## 1. Why

Platform order lines are resolved to products by exact SKU: `rebuild_order_items`
compares `upper(trim(custom_label))` with `products.sku` (CLAUDE.md rule 19). A
label that matches nothing does **not** raise. It becomes an `order_items` row
with `product_id IS NULL`, and `dispatch_order()` ships that row without
deducting stock.

Over the 18 days to 2026-12-06, 50 imported lines were unresolved. Almost all
were listings whose SKU had drifted from ours:

| Kind | Example |
|---|---|
| A third separator | `GB02879SF-A`, `GB00428AF-1` |
| A pack suffix | `GBDL00011_1` |
| A variant we never created | `BW00417LP\|YS` |

The `_` and `|` separators could be unified by renaming SKUs (about 1,500
variants), but each rename would have to be made on eBay, on Shopify and in the
database at the same moment, and every slip would again be silent. Product
decision (2026-12-06): **SKUs are not renamed.** An alias records the mapping on
our side, and the listing stays as it is.

## 2. Behaviour

- `rebuild_order_items` tries the SKU first. Only when no SKU matches does it
  look up `product_sku_aliases.alias`. A resolved row's `sku_snapshot` is the
  product's real SKU; the label the platform sent remains on
  `order_transactions.custom_label`.
- Aliases are stored as `upper(btrim())`, enforced by a CHECK and normalised by
  the `product_sku_aliases_guard` trigger. The lookup is therefore an equality
  on the unique index.
- **An alias can never equal a SKU, in either direction.** Both directions raise
  SQLSTATE `GO004`:
  - `product_sku_aliases_guard` rejects an alias that is already a SKU.
  - `products_sku_alias_guard` rejects a SKU that is already an alias.

  A collision would not error on its own: the SKU would win, and the orders
  that resolved through the alias would quietly switch product on their next
  rebuild. Both triggers take an advisory lock on the normalised string, so
  two sessions cannot slip past each other.
- `create_product_sku_alias(p_alias, p_product_id, p_note)` inserts the alias and
  rebuilds, in the same transaction, every transaction that:
  - holds an unresolved row,
  - has a matching label, and
  - belongs to an order that is **not `completed` or `cancelled`**.

  It returns `{ id, alias, relinked }`.

  Shipped orders are left alone on purpose. They were dispatched without
  deducting the unresolved line, and attaching a product now would make it look
  as though stock had left for them.
- Deleting an alias does not un-resolve anything. Lines already resolved
  through it keep their product until they are next rebuilt.
- RLS: `authenticated` has full access, the same footing as `product_kit_items`.

## 3. Where it surfaces

- **Product page → SKU Aliases tab.** Lists the product's aliases, with add and
  remove.
- **Order page → line menu → Link SKU to product.** Shown only when the line's
  own label resolves to nothing. A label that resolves to a kit with an empty
  BOM is also unresolved, but its fix is on the kit, so the menu item is not
  shown for it.
- **TS-side resolution.** `resolveSkuLabels()` (`src/lib/queries/product-sku-aliases.ts`)
  mirrors the SQL order: SKU first, then alias. It is used by:
  - the order page's line thumbnails and links;
  - the order search by SKU.

  Any new TS code that turns an order label into a product must use it, or a
  line will look resolved in its picked rows and unresolved one row above.
