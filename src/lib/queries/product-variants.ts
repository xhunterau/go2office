import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/supabase/database.types"
import { orLikePattern } from "@/lib/queries/search-params"
import {
  VARIANT_SYNC_COLUMNS,
  countDifferences,
  type VariantSyncKey,
  type VariantSyncValues,
} from "@/lib/products/variant-sync"

type Client = SupabaseClient<Database>

// One member of a variant family, with its stock for the Variants tab.
export type VariantMember = {
  id: number
  sku: string
  name: string | null
  image_url: string | null
  is_active: boolean
  variant_label: string | null
  on_hand: number | null
}

// A product's family: its parent and every variant of that parent. For a
// parent the family is itself plus its variants; for a variant it is its
// parent plus its siblings (itself included); a standalone product has none.
export type VariantFamily = {
  parent: VariantMember | null
  variants: VariantMember[]
}

const MEMBER_COLUMNS = "id, sku, name, image_url, is_active, variant_label"

export async function fetchVariantFamily(
  supabase: Client,
  product: { id: number; parent_product_id: number | null }
): Promise<{ family: VariantFamily; error: string | null }> {
  const empty = { parent: null, variants: [] }
  const parentId = product.parent_product_id ?? product.id

  const [parentResult, variantsResult] = await Promise.all([
    supabase.from("products").select(MEMBER_COLUMNS).eq("id", parentId).maybeSingle(),
    supabase
      .from("products")
      .select(MEMBER_COLUMNS)
      .eq("parent_product_id", parentId)
      .order("sku"),
  ])

  const error = parentResult.error ?? variantsResult.error
  if (error) return { family: empty, error: error.message }

  const variants = variantsResult.data ?? []
  // A standalone product: it is its own "parent" above, but has no variants.
  if (variants.length === 0) return { family: empty, error: null }

  const members = parentResult.data ? [parentResult.data, ...variants] : variants

  // Stock from the same view the product and inventory lists read, so the
  // numbers agree with what those pages show.
  const { data: stock, error: stockError } = await supabase
    .from("product_list_pricing")
    .select("id, on_hand")
    .in(
      "id",
      members.map((m) => m.id)
    )

  // Missing stock costs the column its numbers, not the family its members.
  const onHand = new Map<number, number | null>()
  if (!stockError) {
    for (const row of stock ?? []) onHand.set(row.id, row.on_hand)
  }

  const withStock = (m: (typeof members)[number]): VariantMember => ({
    ...m,
    on_hand: onHand.get(m.id) ?? null,
  })

  return {
    family: {
      parent: parentResult.data ? withStock(parentResult.data) : null,
      variants: variants.map(withStock),
    },
    error: null,
  }
}

export const VARIANT_CANDIDATE_LIMIT = 20

export type VariantCandidate = {
  id: number
  sku: string
  name: string | null
  image_url: string | null
}

// Products that may take the given role, filtered the same way
// products_variant_guard would: no kits, no variant as a parent, nothing that
// already has variants as a child, never the product itself.
//
// "parent": candidates for productId's parent -- products that are not
//           themselves variants.
// "variant": candidates to add under productId -- products with no parent and
//           no variants of their own.
export async function searchVariantCandidates(
  supabase: Client,
  productId: number,
  role: "parent" | "variant",
  keyword: string
): Promise<{ candidates: VariantCandidate[]; error: string | null }> {
  let query = supabase
    .from("products")
    .select("id, sku, name, image_url")
    .neq("id", productId)
    .eq("is_kit", false)
    .is("parent_product_id", null)
    .order("sku")
    .limit(VARIANT_CANDIDATE_LIMIT)

  const term = keyword.trim()
  if (term) {
    const pattern = orLikePattern(term)
    query = query.or(`sku.ilike.${pattern},name.ilike.${pattern}`)
  }

  const { data, error } = await query
  if (error) return { candidates: [], error: error.message }

  let candidates = data ?? []

  // A product with variants of its own cannot become a variant. Checked on the
  // page of results rather than in the query: PostgREST cannot express "has no
  // rows pointing at me" without a view, and the page is at most 20 rows.
  if (role === "variant" && candidates.length > 0) {
    const { data: parents, error: parentsError } = await supabase
      .from("products")
      .select("parent_product_id")
      .in(
        "parent_product_id",
        candidates.map((c) => c.id)
      )
    if (parentsError) return { candidates: [], error: parentsError.message }
    const hasVariants = new Set((parents ?? []).map((p) => p.parent_product_id))
    candidates = candidates.filter((c) => !hasVariants.has(c.id))
  }

  return { candidates, error: null }
}

// What the Sync to Variants dialog needs: per option, how many variants differ
// from the parent. Only fetched for a parent.
export async function fetchVariantSyncCounts(
  supabase: Client,
  parentId: number
): Promise<{ counts: Record<VariantSyncKey, number> | null; error: string | null }> {
  const columns = VARIANT_SYNC_COLUMNS.join(", ")
  const [parentResult, variantsResult] = await Promise.all([
    supabase.from("products").select(columns).eq("id", parentId).maybeSingle(),
    supabase.from("products").select(columns).eq("parent_product_id", parentId),
  ])

  const error = parentResult.error ?? variantsResult.error
  if (error) return { counts: null, error: error.message }
  if (!parentResult.data) return { counts: null, error: null }

  return {
    counts: countDifferences(
      parentResult.data as unknown as VariantSyncValues,
      (variantsResult.data ?? []) as unknown as VariantSyncValues[]
    ),
    error: null,
  }
}
