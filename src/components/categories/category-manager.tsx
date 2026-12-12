"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Plus, Power, Search, Tags } from "lucide-react";
import {
  saveAssetCategoryAction,
  saveServiceCategoryAction,
  toggleCategoryActiveAction,
} from "@/server/actions/categories";
import type { ActionState } from "@/lib/form";
import { PRIORITIES } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type AssetCategoryRow = {
  id: string;
  name: string;
  code: string;
  prefix: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
  count: number;
};

export type ServiceCategoryRow = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  defaultPriority: string;
  isActive: boolean;
  sortOrder: number;
  count: number;
};

type Action = (prev: ActionState | undefined, formData: FormData) => Promise<ActionState>;

function useAction(action: Action, onDone?: () => void) {
  const [state, formAction, pending] = useActionState<ActionState | undefined, FormData>(action, undefined);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message ?? "Saved.");
      onDone?.();
    } else if (!state.fieldErrors) {
      toast.error(state.message ?? "Something went wrong.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return { state, formAction, pending };
}

export function CategoryManager({
  assetCategories,
  serviceCategories,
}: {
  assetCategories: AssetCategoryRow[];
  serviceCategories: ServiceCategoryRow[];
}) {
  const tc = useTranslations("common");
  const [query, setQuery] = useState("");

  const filteredAssets = assetCategories.filter((category) =>
    `${category.name} ${category.code} ${category.prefix}`.toLowerCase().includes(query.toLowerCase()),
  );
  const filteredServices = serviceCategories.filter((category) =>
    `${category.name} ${category.code}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tc("search")} className="h-8 pl-8 text-xs" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Asset categories</CardTitle>
              <CardDescription>Prefixes drive automatic asset tags (e.g. ICT-LAP-000123).</CardDescription>
            </div>
            <CategoryDialog kind="asset" />
          </CardHeader>
          <CardContent className="space-y-1.5">
            {filteredAssets.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted">{tc("noResults")}</p>
            ) : (
              filteredAssets.map((category) => (
                <div key={category.id} className="flex items-center gap-2 rounded-md border border-border px-2.5 py-2">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded border border-border bg-surface-muted font-mono text-[10px] font-semibold text-muted">
                    {category.prefix}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-foreground">
                      {category.name}
                      {!category.isActive ? <span className="ml-1.5 text-[10px] text-muted">(inactive)</span> : null}
                    </p>
                    <p className="truncate text-[10.5px] text-muted">
                      {category.code} · {category.count} asset(s)
                    </p>
                  </div>
                  <span className="text-[10px] text-muted">{category.sortOrder}</span>
                  <CategoryDialog kind="asset" category={category} />
                  <ToggleButton kind="asset" id={category.id} isActive={category.isActive} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Service categories</CardTitle>
              <CardDescription>Used when employees classify service requests.</CardDescription>
            </div>
            <CategoryDialog kind="service" />
          </CardHeader>
          <CardContent className="space-y-1.5">
            {filteredServices.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted">{tc("noResults")}</p>
            ) : (
              filteredServices.map((category) => (
                <div key={category.id} className="flex items-center gap-2 rounded-md border border-border px-2.5 py-2">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded border border-border bg-surface-muted text-muted">
                    <Tags className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-foreground">
                      {category.name}
                      {!category.isActive ? <span className="ml-1.5 text-[10px] text-muted">(inactive)</span> : null}
                    </p>
                    <p className="truncate text-[10.5px] text-muted">
                      {category.code} · {category.count} ticket(s) · {category.defaultPriority}
                    </p>
                  </div>
                  <CategoryDialog kind="service" category={category} />
                  <ToggleButton kind="service" id={category.id} isActive={category.isActive} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ToggleButton({ kind, id, isActive }: { kind: "asset" | "service"; id: string; isActive: boolean }) {
  const { formAction, pending } = useAction(toggleCategoryActiveAction);
  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <button
        type="submit"
        disabled={pending}
        title={isActive ? "Deactivate" : "Activate"}
        className={`inline-flex size-7 items-center justify-center rounded border transition-colors ${
          isActive ? "border-border text-muted hover:bg-surface-muted" : "border-emerald-200 bg-emerald-50 text-emerald-700"
        }`}
      >
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Power className="size-3.5" />}
      </button>
    </form>
  );
}

function CategoryDialog({
  kind,
  category,
}: {
  kind: "asset" | "service";
  category?: AssetCategoryRow | ServiceCategoryRow;
}) {
  const tc = useTranslations("common");
  const ts = useTranslations("status.priority");
  const [open, setOpen] = useState(false);
  const action = kind === "asset" ? saveAssetCategoryAction : saveServiceCategoryAction;
  const { state, formAction, pending } = useAction(action, () => setOpen(false));
  const errors = state?.fieldErrors ?? {};
  const isAsset = kind === "asset";
  const assetCategory = isAsset ? (category as AssetCategoryRow | undefined) : undefined;
  const serviceCategory = !isAsset ? (category as ServiceCategoryRow | undefined) : undefined;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" size="sm" variant={category ? "ghost" : "secondary"} onClick={() => setOpen(true)}>
        {category ? tc("edit") : (
          <>
            <Plus className="size-3.5" /> {tc("add")}
          </>
        )}
      </Button>
      <DialogContent>
        <form action={formAction}>
          {category ? <input type="hidden" name="id" value={category.id} /> : null}
          <DialogHeader>
            <DialogTitle>
              {category ? tc("edit") : tc("create")} {isAsset ? "asset" : "service"} category
            </DialogTitle>
            <DialogDescription>Codes must be unique. Sorting controls display order.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {state?.message && !state.ok ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
            ) : null}
            <div>
              <Label htmlFor={`name-${kind}`} required>Name</Label>
              <Input id={`name-${kind}`} name="name" required minLength={2} maxLength={100} defaultValue={category?.name} />
              {errors.name ? <p className="mt-1 text-[11px] text-critical">{errors.name[0]}</p> : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor={`code-${kind}`} required>Code</Label>
                <Input id={`code-${kind}`} name="code" required defaultValue={category?.code} placeholder="LAPTOP" />
                {errors.code ? <p className="mt-1 text-[11px] text-critical">{errors.code[0]}</p> : null}
              </div>
              {isAsset ? (
                <div>
                  <Label htmlFor="prefix" required>Asset prefix</Label>
                  <Input id="prefix" name="prefix" required maxLength={8} defaultValue={assetCategory?.prefix ?? undefined} placeholder="LAP" />
                  {errors.prefix ? <p className="mt-1 text-[11px] text-critical">{errors.prefix[0]}</p> : null}
                </div>
              ) : (
                <div>
                  <Label htmlFor="defaultPriority">Default priority</Label>
                  <Select id="defaultPriority" name="defaultPriority" defaultValue={serviceCategory?.defaultPriority ?? "NORMAL"}>
                    {PRIORITIES.map((priority) => (
                      <option key={priority} value={priority}>
                        {ts(priority)}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
            <div>
              <Label htmlFor={`description-${kind}`}>{tc("details")}</Label>
              <Textarea id={`description-${kind}`} name="description" rows={2} maxLength={500} defaultValue={category?.description ?? undefined} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={`sortOrder-${kind}`}>Sort order</Label>
                <Input id={`sortOrder-${kind}`} name="sortOrder" type="number" min={0} max={999} defaultValue={category?.sortOrder ?? 0} />
              </div>
              <label className="flex items-end gap-2 pb-2 text-[12px] text-muted">
                <input type="checkbox" name="isActive" value="true" defaultChecked={category?.isActive ?? true} className="size-3.5 accent-primary" />
                Active
              </label>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {tc("cancel")}
            </Button>
            <Button type="submit" variant="primary" disabled={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : null}
              {tc("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
