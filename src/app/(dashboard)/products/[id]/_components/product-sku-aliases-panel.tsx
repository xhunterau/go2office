"use client"

import * as React from "react"
import { Plus, Tags, Trash2 } from "lucide-react"
import { toast } from "sonner"

import type { ProductSkuAlias } from "@/lib/queries/product-sku-aliases"
import { deleteSkuAlias } from "@/lib/actions/product-sku-alias"
import { formatDate } from "@/lib/format"
import { useConfirm } from "@/components/providers/confirm-provider"
import { SkuAliasDialog } from "@/components/products/sku-alias-dialog"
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

// The SKU Aliases tab: the other spellings marketplace orders may use for this
// product (docs/product-sku-aliases.md).
export function ProductSkuAliasesPanel({
  product,
  aliases,
  error,
}: {
  product: { id: number; sku: string }
  aliases: ProductSkuAlias[]
  error: string | null
}) {
  const confirm = useConfirm()
  const [isPending, startTransition] = React.useTransition()
  const [addOpen, setAddOpen] = React.useState(false)

  // Removing does not undo anything: lines already resolved through the alias
  // keep their product. Said in the prompt, since "remove" would otherwise
  // suggest those orders revert.
  async function handleRemove(alias: ProductSkuAlias) {
    const ok = await confirm({
      title: "Remove alias",
      description: `Orders that arrive with ${alias.alias} from now on will no longer be picked as ${product.sku}. Order lines already resolved through it are not changed.`,
      confirmText: "Remove",
      cancelText: "Cancel",
      variant: "destructive",
    })
    if (!ok) return

    startTransition(async () => {
      const result = await deleteSkuAlias(alias.id, product.id)
      if (result.success) toast.success("Alias removed")
      else toast.error(result.error ?? "Something went wrong")
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">SKU Aliases</CardTitle>
        <CardDescription>
          Other spellings of this SKU used by eBay or Shopify listings. Orders
          that arrive with one of them are picked as {product.sku}.
        </CardDescription>
        <CardAction>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAddOpen(true)}
            disabled={isPending}
          >
            <Plus />
            Add Alias
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent>
        {error ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            Failed to load aliases: {error}
          </div>
        ) : aliases.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Tags className="size-5" />
            </div>
            <div className="grid gap-1">
              <p className="text-sm font-medium text-foreground">No aliases</p>
              <p className="max-w-md text-sm text-muted-foreground">
                Orders resolve to this product by its SKU only. Add an alias
                when a listing uses a different spelling.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Alias</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="w-16 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {aliases.map((alias) => (
                  <TableRow key={alias.id}>
                    <TableCell className="font-medium">{alias.alias}</TableCell>
                    <TableCell className="max-w-sm whitespace-normal text-muted-foreground">
                      {alias.note ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(alias.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive hover:text-destructive"
                        onClick={() => void handleRemove(alias)}
                        disabled={isPending}
                        aria-label={`Remove alias ${alias.alias}`}
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      {addOpen && (
        <SkuAliasDialog onOpenChange={setAddOpen} fixedProduct={product} />
      )}
    </Card>
  )
}
