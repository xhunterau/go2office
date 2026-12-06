import { z } from "zod"

import { VARIANT_SYNC_KEYS } from "@/lib/products/variant-sync"

// Mirrors the CHECK on products.variant_label.
export const VARIANT_LABEL_MAX_LENGTH = 200

const variantLabel = z
  .string()
  .trim()
  .max(VARIANT_LABEL_MAX_LENGTH, "Variant label is too long")

const productIdString = (message: string) =>
  z.string().refine((v) => Number.isInteger(Number(v)) && Number(v) > 0, {
    message,
  })

// Bound to the dialog inputs. `product_id` is the picker value -- the other
// side of the relationship, whichever side the dialog was opened from. Editing
// only a label has no picker, so the product is required only when picking.
export function variantFormSchema(requireProduct: boolean) {
  return z.object({
    product_id: requireProduct
      ? productIdString("Product is required")
      : z.string(),
    variant_label: variantLabel,
  })
}

export type VariantFormValues = z.infer<ReturnType<typeof variantFormSchema>>

// The Server Action's half: one variant, its parent (null detaches it) and its
// label. Empty label means "none", stored as NULL.
export const variantUpdateSchema = z.object({
  variant_id: z.coerce.number().int().positive("Product is required"),
  parent_product_id: z.coerce.number().int().positive().nullable(),
  variant_label: variantLabel.optional(),
})

export type VariantUpdateInput = z.input<typeof variantUpdateSchema>

// ---------------------------------------------------------------------------
// New Variant: a new product created under a parent, its SKU built as
// `<parent SKU>|<suffix>` to match the existing variants (GB00001SF|BK,
// GB00045SF|L|BK).
// ---------------------------------------------------------------------------

export const VARIANT_SUFFIX_MAX_LENGTH = 20

// Letters and digits, optionally two parts joined by "|" (size|colour). Upper-
// cased first, because products_normalize_fields upper-cases the SKU anyway and
// the preview should show what will be stored.
export const variantSuffix = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, "Suffix is required")
  .max(VARIANT_SUFFIX_MAX_LENGTH, "Suffix is too long")
  .regex(
    /^[A-Z0-9]+(\|[A-Z0-9]+)?$/,
    "Use letters and digits only, e.g. NV or L|BK"
  )

const requiredLabel = variantLabel.min(1, "Variant label is required")

// Name is optional: left empty, the server names the product
// "<parent name> - <label>", the commonest pattern among existing variants.
const variantName = z.string().trim().max(255, "Name is too long")

export const newVariantFormSchema = z.object({
  suffix: variantSuffix,
  variant_label: requiredLabel,
  name: variantName,
})

export type NewVariantFormValues = z.input<typeof newVariantFormSchema>

export const newVariantSchema = newVariantFormSchema.extend({
  parent_product_id: z.coerce.number().int().positive("Parent is required"),
})

export function variantSku(parentSku: string, suffix: string): string {
  return `${parentSku}|${suffix}`
}

export function defaultVariantName(
  parentName: string | null,
  label: string
): string {
  return parentName ? `${parentName} - ${label}` : label
}

// ---------------------------------------------------------------------------
// Sync to Variants: copy chosen fields from a parent onto all its variants.
// ---------------------------------------------------------------------------

export const variantSyncFormSchema = z.object({
  fields: z.array(z.enum(VARIANT_SYNC_KEYS)).min(1, "Choose at least one field"),
})

export type VariantSyncFormValues = z.infer<typeof variantSyncFormSchema>

export const variantSyncSchema = variantSyncFormSchema.extend({
  parent_product_id: z.coerce.number().int().positive("Parent is required"),
})
