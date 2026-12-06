import { describe, expect, it } from "vitest"

import {
  VARIANT_LABEL_MAX_LENGTH,
  variantFormSchema,
  variantUpdateSchema,
} from "@/lib/validations/product-variant"

describe("variantFormSchema", () => {
  it("requires a picked product when picking", () => {
    const result = variantFormSchema(true).safeParse({
      product_id: "",
      variant_label: "Black",
    })
    expect(result.success).toBe(false)
  })

  it("does not require a product when only editing the label", () => {
    const result = variantFormSchema(false).safeParse({
      product_id: "",
      variant_label: "Black",
    })
    expect(result.success).toBe(true)
  })

  it("trims the label and accepts an empty one", () => {
    const result = variantFormSchema(true).safeParse({
      product_id: "12",
      variant_label: "   ",
    })
    expect(result.success && result.data.variant_label).toBe("")
  })

  it("rejects a label longer than the database CHECK allows", () => {
    const result = variantFormSchema(false).safeParse({
      product_id: "",
      variant_label: "x".repeat(VARIANT_LABEL_MAX_LENGTH + 1),
    })
    expect(result.success).toBe(false)
  })
})

describe("variantUpdateSchema", () => {
  it("accepts null as the parent, to detach a variant", () => {
    const result = variantUpdateSchema.safeParse({
      variant_id: 5,
      parent_product_id: null,
    })
    expect(result.success && result.data.parent_product_id).toBeNull()
  })

  it("coerces ids sent as strings", () => {
    const result = variantUpdateSchema.safeParse({
      variant_id: "5",
      parent_product_id: "9",
      variant_label: " L Black ",
    })
    expect(result.success && result.data).toEqual({
      variant_id: 5,
      parent_product_id: 9,
      variant_label: "L Black",
    })
  })

  it("rejects a non-positive parent id", () => {
    const result = variantUpdateSchema.safeParse({
      variant_id: 5,
      parent_product_id: 0,
    })
    expect(result.success).toBe(false)
  })
})
