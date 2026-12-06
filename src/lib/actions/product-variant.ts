"use server"

import { revalidatePath } from "next/cache"

import { createClient } from "@/lib/supabase/server"
import {
  isForeignKeyViolation,
  isSkuAliasConflict,
  isUniqueViolation,
  isVariantRuleViolation,
  type ActionResult,
} from "@/lib/actions/action-result"
import {
  searchVariantCandidates,
  type VariantCandidate,
} from "@/lib/queries/product-variants"
import {
  defaultVariantName,
  newVariantSchema,
  variantSku,
  variantSyncSchema,
  variantUpdateSchema,
} from "@/lib/validations/product-variant"
import {
  VARIANT_SYNC_COLUMNS,
  columnsFor,
  differs,
  syncPayload,
  type VariantSyncValues,
} from "@/lib/products/variant-sync"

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

// Creates a new product as a variant of a parent, in one INSERT.
//
// What is copied from the parent is what a colour or size of the same product
// almost always shares: brand, origin, supplier, prices, GST, weight and
// dimensions, description. Not copied: the image, model, UPC and eBay title
// (each identifies one variant), the comment, and the remeasure flag.
// Everything copied stays editable on the new product's page.
//
// The SKU is `<parent SKU>|<suffix>`. It does not embed the new id, so unlike
// createProduct there is no placeholder-then-rename dance.
export async function createProductVariant(
  input: unknown
): Promise<ActionResult<{ id: number; sku: string }>> {
  const parsed = newVariantSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    }
  }
  const { parent_product_id, suffix, variant_label, name } = parsed.data

  const supabase = await createClient()

  const { data: parent, error: parentError } = await supabase
    .from("products")
    .select(
      `sku, name, is_kit, parent_product_id, brand_id, origin_id, supplier_id,
       currency, purchase_price, retail_price, is_gst, weight, length, width,
       height, description`
    )
    .eq("id", parent_product_id)
    .maybeSingle()

  if (parentError) return { success: false, error: parentError.message }
  if (!parent) return { success: false, error: "Parent product not found" }
  // products_variant_guard would refuse these too; checked first so the
  // message names the actual problem rather than a constraint.
  if (parent.is_kit) {
    return { success: false, error: "A kit cannot have variants." }
  }
  if (parent.parent_product_id !== null) {
    return {
      success: false,
      error: `${parent.sku} is itself a variant. Add the new variant to its parent instead.`,
    }
  }

  const sku = variantSku(parent.sku, suffix)

  // The same variant under the other separator (GB00463AF_AG next to a new
  // GB00463AF|AG) would be a second product for one colour. The unique index
  // cannot see that, so it is checked here.
  const twin = sku.replaceAll("|", "_")
  const { data: existing, error: existingError } = await supabase
    .from("products")
    .select("sku")
    .in("sku", [sku, twin])
    .limit(1)
    .maybeSingle()
  if (existingError) return { success: false, error: existingError.message }
  if (existing) {
    return {
      success: false,
      error: `${existing.sku} already exists. Choose a different suffix.`,
    }
  }

  const { data: created, error } = await supabase
    .from("products")
    .insert({
      sku,
      name: name || defaultVariantName(parent.name, variant_label),
      parent_product_id,
      variant_label,
      brand_id: parent.brand_id,
      origin_id: parent.origin_id,
      supplier_id: parent.supplier_id,
      currency: parent.currency,
      purchase_price: parent.purchase_price,
      retail_price: parent.retail_price,
      is_gst: parent.is_gst,
      weight: parent.weight,
      length: parent.length,
      width: parent.width,
      height: parent.height,
      description: parent.description,
      is_active: true,
      is_kit: false,
    })
    .select("id, sku")
    .single()

  if (error) {
    if (isUniqueViolation(error)) {
      return {
        success: false,
        error: `${sku} already exists. Choose a different suffix.`,
      }
    }
    if (isSkuAliasConflict(error)) {
      return {
        success: false,
        error: `${sku} is already registered as an SKU alias of another product. Remove that alias first, or choose a different suffix.`,
      }
    }
    if (isVariantRuleViolation(error)) return { success: false, error: error.message }
    return { success: false, error: error.message }
  }

  revalidateFamily([parent_product_id, created.id])
  return { success: true, data: created }
}

// Copies the chosen fields from a parent onto every variant that differs, in a
// single UPDATE -- all of them change or none do.
//
// Only differing variants are written, so an already-matching variant keeps
// its updated_at. Changing weight or dimensions clears a variant's remeasure
// flag (products_remeasure_clear, CLAUDE.md rule 19): the value changed, which
// is what that trigger treats as "measured". The dialog says so.
export async function syncVariantsFromParent(
  input: unknown
): Promise<ActionResult<{ updated: number }>> {
  const parsed = variantSyncSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    }
  }
  const { parent_product_id, fields } = parsed.data
  const columns = columnsFor(fields)
  const selected = VARIANT_SYNC_COLUMNS.join(", ")

  const supabase = await createClient()

  const [parentResult, variantsResult] = await Promise.all([
    supabase
      .from("products")
      .select(`parent_product_id, ${selected}`)
      .eq("id", parent_product_id)
      .maybeSingle(),
    supabase
      .from("products")
      .select(`id, ${selected}`)
      .eq("parent_product_id", parent_product_id),
  ])

  const readError = parentResult.error ?? variantsResult.error
  if (readError) return { success: false, error: readError.message }

  const parent = parentResult.data as unknown as
    | (VariantSyncValues & { parent_product_id: number | null })
    | null
  if (!parent) return { success: false, error: "Parent product not found" }
  if (parent.parent_product_id !== null) {
    return { success: false, error: "This product is a variant, not a parent." }
  }

  const variants = (variantsResult.data ?? []) as unknown as Array<
    VariantSyncValues & { id: number }
  >
  const ids = variants.filter((v) => differs(parent, v, columns)).map((v) => v.id)
  if (ids.length === 0) return { success: true, data: { updated: 0 } }

  // Read back and compare counts (CLAUDE.md rule 22): RLS refuses an UPDATE by
  // returning fewer rows, not by raising.
  const { data: updated, error } = await supabase
    .from("products")
    .update(syncPayload(parent, columns))
    .in("id", ids)
    .eq("parent_product_id", parent_product_id)
    .select("id")

  if (error) return { success: false, error: error.message }
  if ((updated ?? []).length !== ids.length) {
    return {
      success: false,
      error: `Only ${(updated ?? []).length} of ${ids.length} variants were updated. Reload the page and try again.`,
    }
  }

  revalidateFamily([parent_product_id, ...ids])
  return { success: true, data: { updated: ids.length } }
}
