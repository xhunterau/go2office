"use client"

import * as React from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { syncVariantsFromParent } from "@/lib/actions/product-variant"
import {
  VARIANT_SYNC_OPTIONS,
  type VariantSyncKey,
} from "@/lib/products/variant-sync"
import {
  variantSyncFormSchema,
  type VariantSyncFormValues,
} from "@/lib/validations/product-variant"
import { useConfirm } from "@/components/providers/confirm-provider"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form"

const DEFAULT_FIELDS = VARIANT_SYNC_OPTIONS.filter((o) => o.defaultChecked).map(
  (o) => o.key
)

// Copies the ticked fields from the parent onto all of its variants. Each row
// says how many variants currently differ, because several fields differ for
// good reason (sizes weigh differently) and overwriting them is not undoable.
// Mounted only while open.
export function ProductVariantSyncDialog({
  parent,
  variantCount,
  counts,
  onOpenChange,
}: {
  parent: { id: number; sku: string }
  variantCount: number
  counts: Record<VariantSyncKey, number> | null
  onOpenChange: (open: boolean) => void
}) {
  const confirm = useConfirm()
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<VariantSyncFormValues>({
    resolver: zodResolver(variantSyncFormSchema),
    defaultValues: { fields: DEFAULT_FIELDS },
  })
  const fields = useWatch({ control: form.control, name: "fields" })
  const touchesMeasurements = fields.includes("weight") || fields.includes("dimensions")

  async function onSubmit(values: VariantSyncFormValues) {
    const labels = VARIANT_SYNC_OPTIONS.filter((o) =>
      values.fields.includes(o.key)
    ).map((o) => o.label)

    const ok = await confirm({
      title: "Sync to variants",
      description: `Overwrite ${labels.join(", ")} on the variants of ${parent.sku} with the parent's values? This cannot be undone.`,
      confirmText: "Sync",
      cancelText: "Cancel",
      variant: "destructive",
    })
    if (!ok) return

    startTransition(async () => {
      const result = await syncVariantsFromParent({
        parent_product_id: parent.id,
        fields: values.fields,
      })
      if (!result.success || !result.data) {
        toast.error(result.error ?? "Something went wrong")
        return
      }
      const n = result.data.updated
      toast.success(
        n === 0
          ? "All variants already match the parent"
          : `${n} variant${n === 1 ? "" : "s"} updated`
      )
      onOpenChange(false)
    })
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Sync to variants</DialogTitle>
          <DialogDescription>
            Copy the ticked fields from {parent.sku} to all {variantCount}{" "}
            variant{variantCount === 1 ? "" : "s"}. Names, SKUs, images, models,
            UPCs and variant labels are never changed.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="fields"
              render={({ field }) => (
                <FormItem>
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {VARIANT_SYNC_OPTIONS.map((option) => {
                      const checked = field.value.includes(option.key)
                      const differing = counts?.[option.key]
                      return (
                        <label
                          key={option.key}
                          className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm"
                        >
                          <FormControl>
                            <Checkbox
                              checked={checked}
                              disabled={isPending}
                              onCheckedChange={(next) =>
                                field.onChange(
                                  next
                                    ? [...field.value, option.key]
                                    : field.value.filter((k) => k !== option.key)
                                )
                              }
                            />
                          </FormControl>
                          <span className="flex-1">{option.label}</span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {differing === undefined
                              ? ""
                              : differing === 0
                                ? "all match"
                                : `${differing} will change`}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            {touchesMeasurements && (
              <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
                Changing weight or dimensions also clears the &quot;remeasure&quot;
                flag on the variants it changes.
              </p>
            )}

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
                {isPending ? "Syncing..." : "Sync"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
