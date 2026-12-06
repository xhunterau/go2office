import type { Database } from "@/lib/supabase/database.types"

type ProductRow = Database["public"]["Tables"]["products"]["Row"]

// What "Sync to Variants" can copy from a parent onto its variants. One option
// may cover several columns (dimensions are three), because copying only one
// edge of a box makes no sense.
//
// Deliberately absent: name, SKU, image, model, UPC, eBay title and the
// variant label -- each of those is what tells one variant from another.
export const VARIANT_SYNC_OPTIONS = [
  { key: "brand", label: "Brand", columns: ["brand_id"], defaultChecked: true },
  { key: "origin", label: "Origin", columns: ["origin_id"], defaultChecked: true },
  { key: "supplier", label: "Supplier", columns: ["supplier_id"], defaultChecked: true },
  { key: "description", label: "Description", columns: ["description"], defaultChecked: true },
  { key: "currency", label: "Currency", columns: ["currency"], defaultChecked: false },
  { key: "purchase_price", label: "Purchase price", columns: ["purchase_price"], defaultChecked: false },
  { key: "retail_price", label: "Retail price", columns: ["retail_price"], defaultChecked: false },
  { key: "gst", label: "GST", columns: ["is_gst"], defaultChecked: false },
  { key: "weight", label: "Weight", columns: ["weight"], defaultChecked: false },
  {
    key: "dimensions",
    label: "Dimensions (L × W × H)",
    columns: ["length", "width", "height"],
    defaultChecked: false,
  },
  { key: "active", label: "Active / inactive", columns: ["is_active"], defaultChecked: false },
] as const satisfies ReadonlyArray<{
  key: string
  label: string
  columns: readonly (keyof ProductRow)[]
  defaultChecked: boolean
}>

export type VariantSyncKey = (typeof VARIANT_SYNC_OPTIONS)[number]["key"]
export type VariantSyncColumn =
  (typeof VARIANT_SYNC_OPTIONS)[number]["columns"][number]

export const VARIANT_SYNC_KEYS = VARIANT_SYNC_OPTIONS.map(
  (o) => o.key
) as unknown as readonly [VariantSyncKey, ...VariantSyncKey[]]

export const VARIANT_SYNC_COLUMNS = [
  ...new Set(VARIANT_SYNC_OPTIONS.flatMap((o) => o.columns)),
] as VariantSyncColumn[]

export type VariantSyncValues = Pick<ProductRow, VariantSyncColumn>

export function columnsFor(keys: readonly VariantSyncKey[]): VariantSyncColumn[] {
  const wanted = new Set(keys)
  return VARIANT_SYNC_OPTIONS.filter((o) => wanted.has(o.key)).flatMap(
    (o) => o.columns
  )
}

// numeric columns can come back as numbers or as strings depending on the
// path (PostgREST vs a view), and description may be "" or null. Compared on a
// normalised form so "20" and 20, or "" and null, do not count as a change.
function same(a: unknown, b: unknown): boolean {
  const norm = (v: unknown) => {
    if (v === null || v === undefined || v === "") return null
    if (typeof v === "number") return v
    if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) {
      return Number(v)
    }
    return v
  }
  return norm(a) === norm(b)
}

export function differs(
  parent: VariantSyncValues,
  variant: VariantSyncValues,
  columns: readonly VariantSyncColumn[]
): boolean {
  return columns.some((column) => !same(parent[column], variant[column]))
}

// For each option, how many variants hold a different value -- what the dialog
// shows next to each checkbox, so nobody overwrites 186 hand-set weights by
// accident.
export function countDifferences(
  parent: VariantSyncValues,
  variants: readonly VariantSyncValues[]
): Record<VariantSyncKey, number> {
  const counts = {} as Record<VariantSyncKey, number>
  for (const option of VARIANT_SYNC_OPTIONS) {
    counts[option.key] = variants.filter((v) =>
      differs(parent, v, option.columns)
    ).length
  }
  return counts
}

// The parent's values for the chosen columns: the UPDATE payload.
export function syncPayload(
  parent: VariantSyncValues,
  columns: readonly VariantSyncColumn[]
): Partial<VariantSyncValues> {
  const payload: Partial<VariantSyncValues> = {}
  for (const column of columns) {
    ;(payload as Record<string, unknown>)[column] = parent[column]
  }
  return payload
}
