import { z } from "zod"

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
