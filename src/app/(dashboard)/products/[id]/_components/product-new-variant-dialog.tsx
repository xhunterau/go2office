"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { createProductVariant } from "@/lib/actions/product-variant"
import {
  defaultVariantName,
  newVariantFormSchema,
  variantSku,
  type NewVariantFormValues,
} from "@/lib/validations/product-variant"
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

// Creates a new product under `parent` and opens it. Mounted only while open,
// so the form starts clean each time.
export function ProductNewVariantDialog({
  parent,
  onOpenChange,
}: {
  parent: { id: number; sku: string; name: string | null }
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<NewVariantFormValues>({
    resolver: zodResolver(newVariantFormSchema),
    defaultValues: { suffix: "", variant_label: "", name: "" },
  })

  // Live previews of what will be stored, so the SKU is not a surprise.
  const [suffix, label] = useWatch({
    control: form.control,
    name: ["suffix", "variant_label"],
  })
  const skuPreview = variantSku(parent.sku, suffix.trim().toUpperCase() || "…")
  const namePreview = defaultVariantName(parent.name, label.trim() || "…")

  function onSubmit(values: NewVariantFormValues) {
    startTransition(async () => {
      const result = await createProductVariant({
        ...values,
        parent_product_id: parent.id,
      })
      if (!result.success || !result.data) {
        toast.error(result.error ?? "Something went wrong")
        return
      }
      toast.success(`${result.data.sku} created`)
      onOpenChange(false)
      router.push(`/products/${result.data.id}`)
    })
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New variant</DialogTitle>
          <DialogDescription>
            A new product under {parent.sku}. Brand, origin, supplier, prices,
            weight, dimensions and description are copied from it and can be
            changed afterwards. The image, model and UPC are left empty.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="suffix"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>SKU suffix</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. NV or L|BK"
                      autoComplete="off"
                      disabled={isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    SKU: <span className="font-medium text-foreground">{skuPreview}</span>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="variant_label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Variant label</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Navy, L Black"
                      autoComplete="off"
                      disabled={isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    What sets this variant apart from the others.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={namePreview}
                      autoComplete="off"
                      disabled={isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Optional. Left empty, the product is named “{namePreview}”.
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
                {isPending ? "Creating..." : "Create variant"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
