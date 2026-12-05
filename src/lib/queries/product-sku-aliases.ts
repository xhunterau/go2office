import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/supabase/database.types"

type Client = SupabaseClient<Database>

export type ProductSkuAlias = Pick<
  Database["public"]["Tables"]["product_sku_aliases"]["Row"],
  "id" | "alias" | "product_id" | "note" | "created_at"
>

// The form products.sku and product_sku_aliases.alias are stored in
// (products_normalize_fields / product_sku_aliases_alias_normalised), and the
// form rebuild_order_items compares a label in. Matching a raw label against
// either column without it misses on case or stray whitespace.
export function normalizeSku(label: string): string {
  return label.trim().toUpperCase()
}

export async function fetchProductSkuAliases(
  supabase: Client,
  productId: number
): Promise<{ aliases: ProductSkuAlias[]; error: string | null }> {
  const { data, error } = await supabase
    .from("product_sku_aliases")
    .select("id, alias, product_id, note, created_at")
    .eq("product_id", productId)
    .order("alias", { ascending: true })

  if (error) return { aliases: [], error: error.message }
  return { aliases: data ?? [], error: null }
}

export type ResolvedSkuProduct = {
  id: number
  sku: string
  image_url: string | null
}

// Labels -> products, the way rebuild_order_items resolves them: the SKU first,
// an alias only for labels no SKU matched. Keyed by normalizeSku(label).
//
// Two round trips at most, regardless of how many labels: the alias query only
// runs for the misses. Used wherever TS code turns an order label into a product
// (the order page's line thumbnails and links, the order search by SKU), so that
// a label resolved through an alias does not look resolved in the picked lines
// and unresolved one row above.
export async function resolveSkuLabels(
  supabase: Client,
  labels: readonly string[]
): Promise<{ products: Map<string, ResolvedSkuProduct>; error: string | null }> {
  const products = new Map<string, ResolvedSkuProduct>()
  const wanted = [...new Set(labels.map(normalizeSku).filter(Boolean))]
  if (wanted.length === 0) return { products, error: null }

  const { data: bySku, error: skuError } = await supabase
    .from("products")
    .select("id, sku, image_url")
    .in("sku", wanted)

  if (skuError) return { products, error: skuError.message }
  for (const product of bySku ?? []) products.set(product.sku, product)

  const misses = wanted.filter((label) => !products.has(label))
  if (misses.length === 0) return { products, error: null }

  const { data: byAlias, error: aliasError } = await supabase
    .from("product_sku_aliases")
    .select("alias, products(id, sku, image_url)")
    .in("alias", misses)

  if (aliasError) return { products, error: aliasError.message }
  for (const row of byAlias ?? []) {
    if (row.products) products.set(row.alias, row.products)
  }

  return { products, error: null }
}
