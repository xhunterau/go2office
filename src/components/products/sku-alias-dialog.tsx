"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { createSkuAlias } from "@/lib/actions/product-sku-alias"
import { searchOrderLineProductsAction } from "@/lib/actions/product"
import {
  skuAliasFormSchema,
  type SkuAliasFormValues,
} from "@/lib/validations/product-sku-alias"
import { ProductPicker } from "@/components/products/product-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

// One dialog, two entry points, each fixing one half of the mapping:
//   - the product page knows the product and asks for the spelling;
//   - an order line knows the spelling (its unresolved label) and asks for the
//     product.
// Mounted only while open, so the form starts clean each time.
export function SkuAliasDialog({
  onOpenChange,
  fixedAlias,
  fixedProduct,
}: {
  onOpenChange: (open: boolean) => void
  fixedAlias?: string
  fixedProduct?: { id: number; sku: string }
}) {
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<SkuAliasFormValues>({
    resolver: zodResolver(skuAliasFormSchema),
    defaultValues: {
      alias: fixedAlias ?? "",
      product_id: fixedProduct ? String(fixedProduct.id) : "",
      note: "",
    },
  })

  function onSubmit(values: SkuAliasFormValues) {
    startTransition(async () => {
      const result = await createSkuAlias(values)
      if (!result.success || !result.data) {
        toast.error(result.error ?? "Something went wrong")
        return
      }

      const { alias, relinked } = result.data
      toast.success(
        relinked > 0
          ? `Alias ${alias} added — ${relinked} open order ${
              relinked === 1 ? "line" : "lines"
            } now resolved`
          : `Alias ${alias} added`
      )
      onOpenChange(false)
    })
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {fixedAlias ? "Link SKU to a product" : "Add SKU alias"}
          </DialogTitle>
          <DialogDescription>
            {fixedAlias
              ? `Orders that arrive with the SKU ${fixedAlias} will be picked as the product you choose. The listing on eBay or Shopify does not need to change.`
              : `Another spelling of ${fixedProduct?.sku ?? "this SKU"}, as a marketplace listing uses it. Orders that arrive with it are picked as this product.`}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="alias"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Alias</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. GB02879SF-A"
                      autoComplete="off"
                      readOnly={Boolean(fixedAlias)}
                      disabled={isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Stored in upper case. Must not be the SKU of any product.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {!fixedProduct && (
              <FormField
                control={form.control}
                name="product_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product</FormLabel>
                    <FormControl>
                      <ProductPicker
                        search={searchOrderLineProductsAction}
                        value={field.value}
                        onSelect={(option) => field.onChange(String(option.id))}
                        disabled={isPending}
                        renderMeta={(option) => (
                          <span className="flex shrink-0 items-center gap-1.5">
                            {option.is_kit && (
                              <Badge variant="secondary">Kit</Badge>
                            )}
                            {!option.is_active && (
                              <Badge variant="inactive">Inactive</Badge>
                            )}
                          </span>
                        )}
                      />
                    </FormControl>
                    <FormDescription>
                      A kit is picked as its components.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={2}
                      placeholder="Optional — e.g. which listing uses this spelling"
                      disabled={isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
