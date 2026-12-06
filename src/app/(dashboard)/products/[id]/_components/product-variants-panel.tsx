"use client"

import * as React from "react"
import Link from "next/link"
import {
  CopyPlus,
  Layers,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Unlink,
} from "lucide-react"
import { toast } from "sonner"

import type { VariantFamily, VariantMember } from "@/lib/queries/product-variants"
import type { VariantSyncKey } from "@/lib/products/variant-sync"
import { updateProductVariant } from "@/lib/actions/product-variant"
import { cn } from "@/lib/utils"
import { useConfirm } from "@/components/providers/confirm-provider"
import { ProductThumb } from "@/components/products/product-thumb"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ProductNewVariantDialog } from "./product-new-variant-dialog"
import { ProductVariantSyncDialog } from "./product-variant-sync-dialog"
import {
  ProductVariantDialog,
  type VariantDialogMode,
} from "./product-variant-dialog"

// The Variants tab: the colours / sizes / styles this product belongs with
// (docs/product-variants.md). Purely descriptive -- nothing about stock,
// pricing or orders reads it.
export function ProductVariantsPanel({
  product,
  family,
  syncCounts,
  error,
}: {
  product: {
    id: number
    sku: string
    name: string | null
    parent_product_id: number | null
    variant_label: string | null
  }
  family: VariantFamily
  // Per sync option, how many variants differ from this parent. Null when the
  // product is not a parent.
  syncCounts: Record<VariantSyncKey, number> | null
  error: string | null
}) {
  const confirm = useConfirm()
  const [isPending, startTransition] = React.useTransition()
  const [dialog, setDialog] = React.useState<VariantDialogMode | null>(null)
  const [newOpen, setNewOpen] = React.useState(false)
  const [syncOpen, setSyncOpen] = React.useState(false)

  const isVariant = product.parent_product_id !== null
  const isParent = !isVariant && family.variants.length > 0
  const parentId = product.parent_product_id ?? product.id

  async function handleDetach(member: VariantMember) {
    const ok = await confirm({
      title: "Remove from variants",
      description: `${member.sku} will no longer be a variant of ${
        family.parent?.sku ?? "its parent"
      }. The product itself, its stock and its orders are not changed.`,
      confirmText: "Remove",
      cancelText: "Cancel",
      variant: "destructive",
    })
    if (!ok) return

    startTransition(async () => {
      const result = await updateProductVariant({
        variant_id: member.id,
        parent_product_id: null,
      })
      if (result.success) toast.success("Removed from variants")
      else toast.error(result.error ?? "Something went wrong")
    })
  }

  function editLabel(member: VariantMember) {
    setDialog({
      kind: "label",
      variantId: member.id,
      variantSku: member.sku,
      parentId,
      currentLabel: member.variant_label,
    })
  }

  const description = isVariant
    ? `A variant of ${family.parent?.sku ?? "another product"}${
        product.variant_label ? ` — ${product.variant_label}` : ""
      }.`
    : isParent
      ? `${family.variants.length} variant${
          family.variants.length === 1 ? "" : "s"
        } of this product.`
      : "Colours, sizes or styles of the same product."

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Variants</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction className="flex gap-2">
          {!isParent && (
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() =>
                setDialog({
                  kind: "parent",
                  productId: product.id,
                  productSku: product.sku,
                  currentLabel: product.variant_label,
                })
              }
            >
              <Link2 />
              {isVariant ? "Change Parent" : "Set Parent"}
            </Button>
          )}
          {!isVariant && (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() =>
                  setDialog({
                    kind: "variant",
                    productId: product.id,
                    productSku: product.sku,
                  })
                }
              >
                <Plus />
                Add Existing
              </Button>
              {isParent && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setSyncOpen(true)}
                >
                  <RefreshCw />
                  Sync to Variants
                </Button>
              )}
              <Button size="sm" disabled={isPending} onClick={() => setNewOpen(true)}>
                <CopyPlus />
                New Variant
              </Button>
            </>
          )}
        </CardAction>
      </CardHeader>

      <CardContent>
        {error ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            Failed to load variants: {error}
          </div>
        ) : family.variants.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Layers className="size-5" />
            </div>
            <div className="grid gap-1">
              <p className="text-sm font-medium text-foreground">
                Not part of a variant family
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Set a parent if this product is a colour or size of another
                one, or add the products that are variants of this one.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Image</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Variant</TableHead>
                  <TableHead className="text-right">On hand</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {family.parent && (
                  <MemberRow member={family.parent} currentId={product.id} isParentRow />
                )}
                {family.variants.map((member) => (
                  <MemberRow
                    key={member.id}
                    member={member}
                    currentId={product.id}
                    actions={
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => editLabel(member)}
                          disabled={isPending}
                          aria-label={`Edit label of ${member.sku}`}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:text-destructive"
                          onClick={() => void handleDetach(member)}
                          disabled={isPending}
                          aria-label={`Remove ${member.sku} from variants`}
                        >
                          <Unlink />
                        </Button>
                      </>
                    }
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      {syncOpen && (
        <ProductVariantSyncDialog
          parent={product}
          variantCount={family.variants.length}
          counts={syncCounts}
          onOpenChange={setSyncOpen}
        />
      )}

      {newOpen && (
        <ProductNewVariantDialog parent={product} onOpenChange={setNewOpen} />
      )}

      {dialog && (
        <ProductVariantDialog
          mode={dialog}
          onOpenChange={(open) => {
            if (!open) setDialog(null)
          }}
        />
      )}
    </Card>
  )
}

function MemberRow({
  member,
  currentId,
  isParentRow = false,
  actions,
}: {
  member: VariantMember
  currentId: number
  isParentRow?: boolean
  actions?: React.ReactNode
}) {
  const isCurrent = member.id === currentId

  return (
    <TableRow className={cn(isCurrent && "bg-muted/50")}>
      <TableCell>
        <ProductThumb src={member.image_url} alt={member.name ?? member.sku} />
      </TableCell>
      <TableCell className="font-medium">
        <div className="flex flex-wrap items-center gap-2">
          {isCurrent ? (
            <span>{member.sku}</span>
          ) : (
            <Link
              href={`/products/${member.id}?tab=variants`}
              className="hover:underline"
            >
              {member.sku}
            </Link>
          )}
          {isParentRow && <Badge variant="secondary">Parent</Badge>}
          {isCurrent && <Badge variant="outline">This product</Badge>}
          {!member.is_active && <Badge variant="inactive">Inactive</Badge>}
        </div>
      </TableCell>
      <TableCell className="whitespace-normal text-muted-foreground">
        {isParentRow ? (member.name ?? "—") : (member.variant_label ?? "—")}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {member.on_hand ?? "—"}
      </TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-1">{actions}</div>
      </TableCell>
    </TableRow>
  )
}
