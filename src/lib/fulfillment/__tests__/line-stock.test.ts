import { describe, expect, it } from "vitest"

import { lineStock } from "@/lib/fulfillment/line-stock"

type Item = { product_id: number | null; sku_snapshot: string | null; quantity: number }

function line(quantity: number, items: Item[]) {
  return {
    quantity,
    items: items.map((item, index) => ({
      id: index + 1,
      location_id: null,
      location_name: null,
      is_auto_generated: true,
      product_name: null,
      image_url: null,
      ...item,
    })),
  }
}

describe("lineStock", () => {
  it("uses the product's own on-hand for a plain listing", () => {
    const result = lineStock(
      line(2, [{ product_id: 1, sku_snapshot: "A", quantity: 2 }]),
      { 1: 7 }
    )
    expect(result).toMatchObject({ available: 7, isKit: false })
  })

  it("derives a kit's availability from its scarcest component", () => {
    // 2 kits ordered; each kit = 1 x A + 3 x B.
    const result = lineStock(
      line(2, [
        { product_id: 1, sku_snapshot: "A", quantity: 2 },
        { product_id: 2, sku_snapshot: "B", quantity: 6 },
      ]),
      { 1: 10, 2: 7 }
    )
    expect(result.isKit).toBe(true)
    expect(result.available).toBe(2) // floor(7 / 3)
  })

  it("treats a missing stock row as zero", () => {
    const result = lineStock(
      line(1, [{ product_id: 1, sku_snapshot: "A", quantity: 1 }]),
      {}
    )
    expect(result.available).toBe(0)
  })

  it("returns null when any picked SKU is unresolved", () => {
    const result = lineStock(
      line(1, [
        { product_id: 1, sku_snapshot: "A", quantity: 1 },
        { product_id: null, sku_snapshot: "X", quantity: 1 },
      ]),
      { 1: 5 }
    )
    expect(result.available).toBeNull()
  })

  it("returns null for a line that picks nothing", () => {
    expect(lineStock(line(1, []), {}).available).toBeNull()
  })

  it("never reports negative availability", () => {
    const result = lineStock(
      line(1, [{ product_id: 1, sku_snapshot: "A", quantity: 1 }]),
      { 1: -3 }
    )
    expect(result.available).toBe(0)
  })
})
