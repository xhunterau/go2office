"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import {
  searchVariantCandidatesAction,
  updateProductVariant,
} from "@/lib/actions/product-variant"
import {
  variantFormSchema,
  type VariantFormValues,
} from "@/lib/validations/product-variant"
import { ProductPicker } from "@/components/products/product-picker"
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

// What the dialog is doing, and so which side of the relationship is picked:
//   - "parent":  choose the parent of `productId`;
//   - "variant": choose a product to add under `productId`;
//   - "label":   edit the label of an existing variant (nothing picked).
export type VariantDialogMode =
  | { kind: "parent"; productId: number; productSku: string; currentLabel: string | null }
  | { kind: "variant"; productId: number; productSku: string }
  | {
      kind: "label"
      variantId: number
      variantSku: string
      parentId: number
      currentLabel: string | null
    }

const TITLES: Record<VariantDialogMode["kind"], string> = {
  parent: "Set parent product",
  variant: "Add variant",
  label: "Edit variant label",
}

// Mounted only while open, so the form starts clean each time.
export function ProductVariantDialog({
  mode,
  onOpenChange,
}: {
  mode: VariantDialogMode
  onOpenChange: (open: boolean) => void
}) {
  const [isPending, startTransition] = React.useTransition()
  const picking = mode.kind !== "label"

  const form = useForm<VariantFormValues>({
    resolver: zodResolver(variantFormSchema(picking)),
    defaultValues: {
      product_id: "",
      variant_label:
        mode.kind === "variant" ? "" : (mode.currentLabel ?? ""),
    },
  })

  // Memoized: ProductPicker debounces on it.
  const search = React.useCallback(
    (keyword: string) =>
      mode.kind === "label"
        ? Promise.resolve({ success: true, data: [] })
        : searchVariantCandidatesAction(
            mode.productId,
            mode.kind === "parent" ? "parent" : "variant",
            keyword
          ),
    [mode]
  )

  function onSubmit(values: VariantFormValues) {
    const picked = Number(values.product_id)
    const input =
      mode.kind === "parent"
        ? { variant_id: mode.productId, parent_product_id: picked }
        : mode.kind === "variant"
          ? { variant_id: picked, parent_product_id: mode.productId }
          : { variant_id: mode.variantId, parent_product_id: mode.parentId }

    startTransition(async () => {
      const result = await updateProductVariant({
        ...input,
        variant_label: values.variant_label,
      })
      if (!result.success) {
        toast.error(result.error ?? "Something went wrong")
        return
      }
      toast.success(
        mode.kind === "label" ? "Variant label updated" : "Variant relationship saved"
      )
      onOpenChange(false)
    })
  }

  const description =
    mode.kind === "parent"
      ? `${mode.productSku} becomes a variant of the product you choose. Stock, prices and orders are not affected.`
      : mode.kind === "variant"
        ? `The product you choose becomes a variant of ${mode.productSku}. Stock, prices and orders are not affected.`
        : mode.variantSku

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{TITLES[mode.kind]}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {picking && (
              <FormField
                control={form.control}
                name="product_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {mode.kind === "parent" ? "Parent product" : "Variant product"}
                    </FormLabel>
                    <FormControl>
                      <ProductPicker
                        search={search}
                        value={field.value}
                        onSelect={(option) => field.onChange(String(option.id))}
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormDescription>
                      {mode.kind === "parent"
                        ? "Kits and products that are already variants are not offered."
                        : "Kits, variants of other products and products with variants of their own are not offered."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="variant_label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Variant label</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Black, L Black"
                      autoComplete="off"
                      disabled={isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    What sets this variant apart from the others. Optional.
                  </FormDescription>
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
