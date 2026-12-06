import { describe, expect, it } from "vitest"

import {
  VARIANT_SYNC_OPTIONS,
  columnsFor,
  countDifferences,
  differs,
  syncPayload,
  type VariantSyncValues,
} from "@/lib/products/variant-sync"

const parent: VariantSyncValues = {
  brand_id: 1,
  origin_id: 2,
  supplier_id: 3,
  description: "A bag",
  currency: "AUD",
  purchase_price: 6.5,
  retail_price: 19.95,
  is_gst: false,
  weight: 0.175,
  length: 280,
  width: 150,
  height: 20,
  is_active: true,
}

describe("differs", () => {
  it("treats a numeric string and the same number as equal", () => {
    const variant = { ...parent, weight: "0.175" as unknown as number }
    expect(differs(parent, variant, ["weight"])).toBe(false)
  })

  it("treats an empty description and null as equal", () => {
    const p = { ...parent, description: null }
    const v = { ...parent, description: "" }
    expect(differs(p, v, ["description"])).toBe(false)
  })

  it("flags a dimensions change on any one edge", () => {
    const variant = { ...parent, width: 151 }
    expect(differs(parent, variant, columnsFor(["dimensions"]))).toBe(true)
    expect(differs(parent, variant, columnsFor(["weight"]))).toBe(false)
  })
})

describe("countDifferences", () => {
  it("counts, per option, the variants that differ", () => {
    const counts = countDifferences(parent, [
      parent,
      { ...parent, weight: 0.2 },
      { ...parent, weight: 0.3, supplier_id: 9 },
    ])
    expect(counts.weight).toBe(2)
    expect(counts.supplier).toBe(1)
    expect(counts.brand).toBe(0)
  })
})

describe("syncPayload", () => {
  it("takes only the chosen columns from the parent", () => {
    expect(syncPayload(parent, columnsFor(["brand", "dimensions"]))).toEqual({
      brand_id: 1,
      length: 280,
      width: 150,
      height: 20,
    })
  })
})

describe("VARIANT_SYNC_OPTIONS", () => {
  it("never offers the columns that tell variants apart", () => {
    const columns = VARIANT_SYNC_OPTIONS.flatMap((o) => o.columns) as string[]
    for (const forbidden of [
      "name", "sku", "image_url", "model", "upc", "ebay_title",
      "variant_label", "parent_product_id",
    ]) {
      expect(columns).not.toContain(forbidden)
    }
  })

  it("ticks only the low-risk fields by default", () => {
    expect(
      VARIANT_SYNC_OPTIONS.filter((o) => o.defaultChecked).map((o) => o.key)
    ).toEqual(["brand", "origin", "supplier", "description"])
  })
})
