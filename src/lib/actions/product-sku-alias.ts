"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { createClient } from "@/lib/supabase/server"
import {
  isForeignKeyViolation,
  isSkuAliasConflict,
  isUniqueViolation,
  type ActionResult,
} from "@/lib/actions/action-result"
import { skuAliasCreateSchema } from "@/lib/validations/product-sku-alias"

const createResultSchema = z.object({
  id: z.number(),
  alias: z.string(),
  relinked: z.number(),
})

export type SkuAliasCreateResult = z.infer<typeof createResultSchema>

// An alias changes how order lines resolve, so besides the product page the
// order and fulfilment screens that show resolved / unresolved lines are
// refreshed. Layout-level, because the re-resolved lines can sit on any order.
function revalidateAlias(productId: number): void {
  revalidatePath(`/products/${productId}`)
  revalidatePath("/orders", "layout")
  revalidatePath("/fulfillment", "layout")
}

// Names the product that already owns a spelling, so the message says where to
// go rather than just "taken".
async function ownerOf(
  supabase: Awaited<ReturnType<typeof createClient>>,
  alias: string
): Promise<string | null> {
  const { data } = await supabase
    .from("product_sku_aliases")
    .select("products(sku)")
    .eq("alias", alias.trim().toUpperCase())
    .maybeSingle()
  return data?.products?.sku ?? null
}

// Adds the alias and re-resolves the unshipped order lines that were waiting on
// it, in one database transaction (create_product_sku_alias).
export async function createSkuAlias(
  input: unknown
): Promise<ActionResult<SkuAliasCreateResult>> {
  const parsed = skuAliasCreateSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    }
  }
  const { alias, product_id, note } = parsed.data

  const supabase = await createClient()
  const { data, error } = await supabase.rpc("create_product_sku_alias", {
    p_alias: alias,
    p_product_id: product_id,
    p_note: note || null,
  })

  if (error) {
    if (isSkuAliasConflict(error)) {
      return {
        success: false,
        error: `${alias.toUpperCase()} is already a product's SKU, so it cannot be an alias. Orders with this label already resolve to that product.`,
      }
    }
    if (isUniqueViolation(error)) {
      const owner = await ownerOf(supabase, alias)
      return {
        success: false,
        error: owner
          ? `${alias.toUpperCase()} is already an alias of ${owner}. Remove it there first.`
          : `${alias.toUpperCase()} is already an alias.`,
      }
    }
    if (isForeignKeyViolation(error)) {
      return { success: false, error: "The selected product no longer exists." }
    }
    return { success: false, error: error.message }
  }

  const result = createResultSchema.safeParse(data)
  revalidateAlias(product_id)
  // The alias is saved either way; a malformed return only costs the count.
  return {
    success: true,
    data: result.success ? result.data : { id: 0, alias, relinked: 0 },
  }
}

// Removing an alias does not un-resolve anything already resolved through it:
// those order lines keep their product until they are next rebuilt. Only lines
// imported or edited afterwards stop matching.
export async function deleteSkuAlias(
  id: number,
  productId: number
): Promise<ActionResult> {
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, error: "Invalid alias" }
  }

  const supabase = await createClient()
  // Read back (CLAUDE.md rule 22): a delete RLS refuses, or one that matches
  // nothing, returns zero rows rather than an error.
  const { data, error } = await supabase
    .from("product_sku_aliases")
    .delete()
    .eq("id", id)
    .eq("product_id", productId)
    .select("id")
    .maybeSingle()

  if (error) return { success: false, error: error.message }
  if (!data) return { success: false, error: "Alias not found" }

  revalidateAlias(productId)
  return { success: true }
}
