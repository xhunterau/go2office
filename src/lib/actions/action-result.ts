// Standard Server Action response shape (project rule 7).
export type ActionResult<T = undefined> = {
  success: boolean
  data?: T
  error?: string
}

// Postgres foreign-key violation error code. Supabase surfaces it on the
// PostgrestError `.code` field when deleting a row still referenced elsewhere.
const FOREIGN_KEY_VIOLATION = "23503"

export function isForeignKeyViolation(error: { code?: string } | null): boolean {
  return error?.code === FOREIGN_KEY_VIOLATION
}

// Postgres unique-constraint violation. Supabase surfaces it on the
// PostgrestError `.code` field; the offending constraint name (when present)
// is echoed in `.message`, letting callers tailor the feedback per column.
const UNIQUE_VIOLATION = "23505"

export function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === UNIQUE_VIOLATION
}

// Postgres CHECK-constraint violation, e.g. a non-positive kit quantity or a
// kit listing itself as its own component.
const CHECK_VIOLATION = "23514"

export function isCheckViolation(error: { code?: string } | null): boolean {
  return error?.code === CHECK_VIOLATION
}

// A string that would be both a product's SKU and another product's alias
// (migration 20261206100000). Raised from either side, so an alias can never
// silently shadow, or be shadowed by, a real SKU.
const SKU_ALIAS_CONFLICT = "GO004"

export function isSkuAliasConflict(error: { code?: string } | null): boolean {
  return error?.code === SKU_ALIAS_CONFLICT
}

// A variant relationship products_variant_guard refuses: more than one level,
// or a kit on either side (migration 20261206110000). The message names the
// product and is written to be shown as-is.
const VARIANT_RULE_VIOLATION = "GO005"

export function isVariantRuleViolation(error: { code?: string } | null): boolean {
  return error?.code === VARIANT_RULE_VIOLATION
}
