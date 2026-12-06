"use server"

import { revalidatePath } from "next/cache"

import { createClient } from "@/lib/supabase/server"
import {
  isForeignKeyViolation,
  isVariantRuleViolation,
  type ActionResult,
} from "@/lib/actions/action-result"
import {
  searchVariantCandidates,
  type VariantCandidate,
} from "@/lib/queries/product-variants"
import { variantUpdateSchema } from "@/lib/validations/product-variant"

// Every member of the family shows the family, so the old parent, the new
// parent and the variant itself are all refreshed.
function revalidateFamily(ids: Array<number | null | undefined>): void {
  revalidatePath("/products")
  for (const id of new Set(ids)) {
    if (id) revalidatePath(`/products/${id}`)
  }
}

// Sets (or, with parent_product_id null, clears) a product's parent, and its
// label. The one-level / no-kit rules live in products_variant_guard; this only
// translates its refusal.
export async function updateProductVariant(
  input: unknown
): Promise<ActionResult> {
  const parsed = variantUpdateSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    }
  }
  const { variant_id, parent_product_id, variant_label } = parsed.data

  if (parent_product_id === variant_id) {
    return { success: false, error: "A product cannot be a variant of itself." }
  }

  const supabase = await createClient()

  const { data: current, error: readError } = await supabase
    .from("products")
    .select("parent_product_id")
    .eq("id", variant_id)
    .maybeSingle()
  if (readError) return { success: false, error: readError.message }
  if (!current) return { success: false, error: "Product not found" }

  // Detaching drops the label too: it only meant something next to siblings.
  const label = parent_product_id === null ? null : variant_label || null

  // Read back (CLAUDE.md rule 22): an update RLS refuses returns zero rows.
  const { data, error } = await supabase
    .from("products")
    .update({ parent_product_id, variant_label: label })
    .eq("id", variant_id)
    .select("id")
    .maybeSingle()

  if (error) {
    if (isVariantRuleViolation(error)) return { success: false, error: error.message }
    if (isForeignKeyViolation(error)) {
      return { success: false, error: "The selected product no longer exists." }
    }
    return { success: false, error: error.message }
  }
  if (!data) return { success: false, error: "Product not found" }

  revalidateFamily([variant_id, parent_product_id, current.parent_product_id])
  return { success: true }
}

export async function searchVariantCandidatesAction(
  productId: number,
  role: "parent" | "variant",
  keyword: string
): Promise<ActionResult<VariantCandidate[]>> {
  if (!Number.isInteger(productId) || productId <= 0) {
    return { success: false, error: "Invalid product" }
  }
  if (role !== "parent" && role !== "variant") {
    return { success: false, error: "Invalid role" }
  }

  const supabase = await createClient()
  const { candidates, error } = await searchVariantCandidates(
    supabase,
    productId,
    role,
    typeof keyword === "string" ? keyword.slice(0, 100) : ""
  )

  if (error) return { success: false, error }
  return { success: true, data: candidates }
}
