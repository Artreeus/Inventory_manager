"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Loader2, Send } from "lucide-react";
import { createTicketAction } from "@/server/actions/tickets";
import type { ActionState } from "@/lib/form";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { PRIORITIES } from "@/lib/constants";

type Category = { id: string; name: string; defaultPriority: string; description: string | null };
type Asset = { id: string; assetTag: string; name: string; room: { number: string } | null };
type Requester = { id: string; employeeCode: string; user: { name: string; email: string }; department: { name: string } };

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <p className="mt-1 text-[11px] text-critical">{errors[0]}</p>;
}

export function TicketForm({
  categories,
  assets,
  requesters,
  canForOthers,
  defaultEmail,
  defaultPhone,
}: {
  categories: Category[];
  assets: Asset[];
  requesters: Requester[];
  canForOthers: boolean;
  defaultEmail: string;
  defaultPhone: string;
}) {
  const t = useTranslations("tickets");
  const tc = useTranslations("common");
  const ts = useTranslations("status.priority");
  const [state, formAction, pending] = useActionState<ActionState | undefined, FormData>(createTicketAction, undefined);
  const errors = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("newTitle")}</CardTitle>
            <CardDescription>{t("newSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {state?.message && !state.ok ? (
              <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{state.message}</span>
              </div>
            ) : null}

            <div>
              <Label htmlFor="title" required>{t("requestTitle")}</Label>
              <Input
                id="title"
                name="title"
                required
                minLength={5}
                maxLength={180}
                aria-invalid={Boolean(errors.title)}
                placeholder="Describe the issue in one line"
              />
              <FieldError errors={errors.title} />
            </div>

            <div>
              <Label htmlFor="description" required>{t("description")}</Label>
              <Textarea
                id="description"
                name="description"
                required
                minLength={10}
                maxLength={5000}
                rows={6}
                aria-invalid={Boolean(errors.description)}
                placeholder={t("descriptionHint")}
              />
              <p className="mt-1 text-[11px] text-muted">{t("descriptionHint")}</p>
              <FieldError errors={errors.description} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="categoryId" required>{t("category")}</Label>
                <Select id="categoryId" name="categoryId" required defaultValue="" aria-invalid={Boolean(errors.categoryId)}>
                  <option value="" disabled>
                    Select a category
                  </option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
                <FieldError errors={errors.categoryId} />
              </div>
              <div>
                <Label htmlFor="priority">{t("priority")}</Label>
                <Select id="priority" name="priority" defaultValue="NORMAL">
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {ts(priority)}
                    </option>
                  ))}
                </Select>
                <p className="mt-1 text-[11px] text-muted">{t("priorityHint")}</p>
              </div>
            </div>

            <div>
              <Label>{t("affectedAsset")}</Label>
              <Combobox
                name="assetId"
                options={assets.map((asset) => ({
                  value: asset.id,
                  label: `${asset.assetTag} — ${asset.name}`,
                  hint: asset.room?.number ? `Room ${asset.room.number}` : undefined,
                }))}
                placeholder={t("noAsset")}
                searchPlaceholder="Search assets…"
              />
              <p className="mt-1 text-[11px] text-muted">{t("affectedAssetHint")}</p>
            </div>

            <div>
              <Label htmlFor="attachment">{tc("upload")} ({tc("optional")})</Label>
              <Input
                id="attachment"
                name="attachment"
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.csv,.docx,.xlsx,.pptx"
                className="h-auto py-1.5 text-xs"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        {canForOthers ? (
          <Card>
            <CardHeader>
              <CardTitle>{t("requesterInfo")}</CardTitle>
              <CardDescription>Submit on behalf of another employee.</CardDescription>
            </CardHeader>
            <CardContent>
              <Label>{t("requester")}</Label>
              <Combobox
                name="requesterId"
                options={requesters.map((requester) => ({
                  value: requester.user.email === "" ? requester.id : requester.id,
                  label: `${requester.user.name} (${requester.employeeCode})`,
                  hint: requester.department.name,
                }))}
                placeholder="Myself"
                searchPlaceholder="Search employees…"
              />
              <p className="mt-1 text-[11px] text-muted">Leave empty to submit as yourself.</p>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Contact & scheduling</CardTitle>
            <CardDescription>Optional details to help the technician reach you.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="contactPhone">{t("contactPhone")}</Label>
              <Input id="contactPhone" name="contactPhone" defaultValue={defaultPhone} placeholder="+880 …" />
              <FieldError errors={errors.contactPhone} />
            </div>
            <div>
              <Label htmlFor="contactEmail">{t("contactEmail")}</Label>
              <Input id="contactEmail" name="contactEmail" type="email" defaultValue={defaultEmail} />
              <FieldError errors={errors.contactEmail} />
            </div>
            <div>
              <Label htmlFor="preferredVisitAt">{t("preferredVisit")}</Label>
              <Input id="preferredVisitAt" name="preferredVisitAt" type="datetime-local" />
              <FieldError errors={errors.preferredVisitAt} />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          {pending ? tc("saving") : tc("submit")}
        </Button>
      </div>
    </form>
  );
}
