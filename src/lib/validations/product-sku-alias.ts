import { z } from "zod"

// Upper bound is a sanity guard; the longest SKU on file is 17 characters.
export const SKU_ALIAS_MAX_LENGTH = 100
// Mirrors the CHECK on product_sku_aliases.note.
export const SKU_ALIAS_NOTE_MAX_LENGTH = 500

// Not upper-cased here: the database does it (product_sku_aliases_guard), and
// the label is shown back exactly as stored once the action returns.
const alias = z
  .string()
  .trim()
  .min(1, "Alias is required")
  .max(SKU_ALIAS_MAX_LENGTH, "Alias is too long")

const note = z
  .string()
  .trim()
  .max(SKU_ALIAS_NOTE_MAX_LENGTH, "Note is too long")

// Bound to the dialog inputs. The product is a picker value -- the id as a
// string, "" while nothing is picked -- as in the kit component dialog.
export const skuAliasFormSchema = z.object({
  alias,
  product_id: z
    .string()
    .refine((v) => Number.isInteger(Number(v)) && Number(v) > 0, {
      message: "Product is required",
    }),
  note,
})

export type SkuAliasFormValues = z.infer<typeof skuAliasFormSchema>

// The Server Action's half of the same rules.
export const skuAliasCreateSchema = z.object({
  alias,
  product_id: z.coerce.number().int().positive("Product is required"),
  note: note.optional(),
})

export type SkuAliasCreateInput = z.input<typeof skuAliasCreateSchema>
