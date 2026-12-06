import { describe, expect, it } from "vitest"

import {
  VARIANT_LABEL_MAX_LENGTH,
  defaultVariantName,
  newVariantFormSchema,
  variantFormSchema,
  variantSku,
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

describe("newVariantFormSchema", () => {
  const parse = (suffix: string) =>
    newVariantFormSchema.safeParse({ suffix, variant_label: "Navy", name: "" })

  it("upper-cases and trims the suffix", () => {
    const result = parse("  nv ")
    expect(result.success && result.data.suffix).toBe("NV")
  })

  it("accepts a two-part suffix joined by |", () => {
    const result = parse("l|bk")
    expect(result.success && result.data.suffix).toBe("L|BK")
  })

  it.each(["", "N V", "NV|", "|NV", "L|BK|X", "NV_", "N-V"])(
    "rejects %j",
    (suffix) => {
      expect(parse(suffix).success).toBe(false)
    }
  )

  it("requires a label", () => {
    const result = newVariantFormSchema.safeParse({
      suffix: "NV",
      variant_label: " ",
      name: "",
    })
    expect(result.success).toBe(false)
  })
})

describe("variant SKU and name helpers", () => {
  it("joins the parent SKU and suffix with |", () => {
    expect(variantSku("GB00001SF", "NV")).toBe("GB00001SF|NV")
  })

  it("names the variant after its parent and label", () => {
    expect(defaultVariantName("Organizer Bag", "Navy")).toBe(
      "Organizer Bag - Navy"
    )
    expect(defaultVariantName(null, "Navy")).toBe("Navy")
  })
})
