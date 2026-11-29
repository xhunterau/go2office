import type { OrderTransaction } from "@/lib/queries/orders"

export type LineStock = {
  /**
   * Units of this sold line the warehouse can cover right now. For a plain
   * listing that is the product's own on-hand; for a kit it is how many sets
   * the scarcest component can make. Null when any picked SKU is unresolved
   * or the line picks nothing -- a guess would read as a real figure.
   */
  available: number | null
  /** More than one product picked, or a single product picked per-unit > 1. */
  isKit: boolean
  /** Per picked product, for the kit tooltip. */
  components: { sku: string; onHand: number; perUnit: number }[]
}

/**
 * Stock for one sold line, derived from its picked order_items.
 *
 * Kits hold no stock of their own (migration 20260801130000 purges it and a
 * trigger rejects it), so product_stock reports 0 for every kit. Reading the
 * sold product's on-hand would mark every kit order as out of stock; the
 * components are what actually leave the shelf.
 *
 * perUnit is item.quantity / transaction.quantity: order_items already carries
 * the line quantity multiplied through the BOM.
 */
export function lineStock(
  transaction: Pick<OrderTransaction, "quantity" | "items">,
  onHand: Record<number, number>
): LineStock {
  const byProduct = new Map<number, { sku: string; quantity: number }>()
  let unresolved = false

  for (const item of transaction.items) {
    if (item.product_id === null) {
      unresolved = true
      continue
    }
    const entry = byProduct.get(item.product_id)
    if (entry) entry.quantity += item.quantity
    else
      byProduct.set(item.product_id, {
        sku: item.sku_snapshot ?? `#${item.product_id}`,
        quantity: item.quantity,
      })
  }

  const lineQty = transaction.quantity > 0 ? transaction.quantity : 1
  const components = [...byProduct.entries()].map(([productId, entry]) => ({
    sku: entry.sku,
    onHand: onHand[productId] ?? 0,
    perUnit: entry.quantity / lineQty,
  }))

  const isKit =
    components.length > 1 || (components.length === 1 && components[0].perUnit !== 1)

  if (unresolved || components.length === 0) {
    return { available: null, isKit, components }
  }

  const available = Math.min(
    ...components.map((c) =>
      c.perUnit > 0 ? Math.floor(Math.max(c.onHand, 0) / c.perUnit) : Infinity
    )
  )

  return {
    available: Number.isFinite(available) ? available : null,
    isKit,
    components,
  }
}
