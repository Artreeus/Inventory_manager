"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import type { Priority } from "@prisma/client";
import {
  addHolidayAction,
  deleteHolidayAction,
  updateOrganisationSettingsAction,
  updateSlaPolicyAction,
} from "@/server/actions/admin";
import { LOCALES, LOCALE_LABELS, WEEKDAY_LABELS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function OrganisationSettingsForm({
  organisation,
  assetPrefix,
  ticketPrefix,
  workingHours,
  maxUploadMb,
  uploadCeilingMb,
  autoCloseDays,
}: {
  organisation: {
    name: string;
    legalName: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    timezone: string;
    defaultLocale: string;
  } | null;
  assetPrefix: string;
  ticketPrefix: string;
  workingHours: { start: string; end: string; workingDays: number[] };
  maxUploadMb: number;
  uploadCeilingMb: number;
  autoCloseDays: number;
}) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateOrganisationSettingsAction(undefined, formData);
      if (res.ok) toast.success(t("saved"));
      else toast.error(res.message ?? tc("error"));
    });
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="org-name" required>{t("organisationName")}</Label>
          <Input id="org-name" name="name" defaultValue={organisation?.name ?? ""} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="org-legal">{t("legalName")}</Label>
          <Input id="org-legal" name="legalName" defaultValue={organisation?.legalName ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="org-email">{t("email")}</Label>
          <Input id="org-email" name="email" type="email" defaultValue={organisation?.email ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="org-phone">{t("phone")}</Label>
          <Input id="org-phone" name="phone" defaultValue={organisation?.phone ?? ""} />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="org-addr">{t("address")}</Label>
          <Input id="org-addr" name="address" defaultValue={organisation?.address ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="org-tz" required>{t("timezone")}</Label>
          <Input id="org-tz" name="timezone" defaultValue={organisation?.timezone ?? "Asia/Dhaka"} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="org-locale">{t("defaultLocale")}</Label>
          <Select id="org-locale" name="defaultLocale" defaultValue={organisation?.defaultLocale ?? "en"}>
            {LOCALES.map((loc) => (
              <option key={loc} value={loc}>{LOCALE_LABELS[loc]}</option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-4">
        <div className="space-y-1">
          <Label htmlFor="set-asset-prefix" required>{t("assetPrefix")}</Label>
          <Input id="set-asset-prefix" name="assetPrefix" defaultValue={assetPrefix} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="set-ticket-prefix" required>{t("ticketPrefix")}</Label>
          <Input id="set-ticket-prefix" name="ticketPrefix" defaultValue={ticketPrefix} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="set-max-mb" required>{t("maxUpload")}</Label>
          <Input id="set-max-mb" name="maxUploadMb" type="number" min={1} max={uploadCeilingMb} defaultValue={maxUploadMb} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="set-autoclose" required>{t("autoClose")}</Label>
          <Input id="set-autoclose" name="autoCloseDays" type="number" min={1} max={60} defaultValue={autoCloseDays} required />
        </div>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="wh-start" required>{t("workingHours")} · {t("start")}</Label>
            <Input id="wh-start" name="workingHoursStart" type="time" defaultValue={workingHours.start} required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wh-end" required>{t("workingHours")} · {t("end")}</Label>
            <Input id="wh-end" name="workingHoursEnd" type="time" defaultValue={workingHours.end} required />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>{t("workingDays")}</Label>
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_LABELS.map((day) => (
              <label key={day.value} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs">
                <input
                  type="checkbox"
                  name="workingDays[]"
                  value={day.value}
                  defaultChecked={workingHours.workingDays.includes(day.value)}
                />
                {day.en}
              </label>
            ))}
          </div>
        </div>
      </div>

      <Button type="submit" variant="primary" size="sm" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
        {tc("saveChanges")}
      </Button>
    </form>
  );
}

export function SlaPolicyRow({
  policy,
}: {
  policy: {
    priority: Priority;
    responseMinutes: number;
    resolutionMinutes: number;
    workingHoursOnly: boolean;
    isActive: boolean;
  };
}) {
  const t = useTranslations("settings");
  const tp = useTranslations("status.priority");
  const tc = useTranslations("common");
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateSlaPolicyAction(undefined, formData);
      if (res.ok) toast.success(t("slaSaved"));
      else toast.error(res.message ?? tc("error"));
    });
  }

  return (
    <form action={handleSubmit} className="grid items-end gap-2 rounded-lg border border-border p-3 sm:grid-cols-[120px_1fr_1fr_140px_auto]">
      <input type="hidden" name="priority" value={policy.priority} />
      <div className="text-[12.5px] font-semibold text-foreground">{tp(policy.priority)}</div>
      <div className="space-y-1">
        <Label className="text-[11px]" required>{t("responseTarget")}</Label>
        <Input name="responseMinutes" type="number" min={1} defaultValue={policy.responseMinutes} className="h-8 text-xs" required />
      </div>
      <div className="space-y-1">
        <Label className="text-[11px]" required>{t("resolutionTarget")}</Label>
        <Input name="resolutionMinutes" type="number" min={1} defaultValue={policy.resolutionMinutes} className="h-8 text-xs" required />
      </div>
      <label className="flex items-center gap-1.5 pb-1.5 text-xs">
        <input type="checkbox" name="workingHoursOnly" value="true" defaultChecked={policy.workingHoursOnly} />
        <span>{t("workingHoursOnly")}</span>
      </label>
      <input type="hidden" name="isActive" value="true" />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : tc("save")}
      </Button>
    </form>
  );
}

export function HolidaysManager({
  holidays,
}: {
  holidays: { id: string; name: string; date: Date; recurring: boolean }[];
}) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const [pending, startTransition] = useTransition();

  function handleAdd(formData: FormData) {
    startTransition(async () => {
      const res = await addHolidayAction(undefined, formData);
      if (res.ok) toast.success(t("holidayAdded"));
      else toast.error(res.message ?? tc("error"));
    });
  }

  function handleDelete(id: string) {
    const fd = new FormData();
    fd.set("id", id);
    startTransition(async () => {
      const res = await deleteHolidayAction(undefined, fd);
      if (res.ok) toast.success("Holiday removed.");
      else toast.error(res.message ?? tc("error"));
    });
  }

  return (
    <div className="space-y-4">
      <form action={handleAdd} className="flex flex-wrap items-end gap-2">
        <div className="min-w-[180px] flex-1 space-y-1">
          <Label htmlFor="hol-name" required>{t("holidayName")}</Label>
          <Input id="hol-name" name="name" placeholder="Independence Day" className="h-8 text-xs" required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hol-date" required>{t("holidayDate")}</Label>
          <Input id="hol-date" name="date" type="date" className="h-8 text-xs" required />
        </div>
        <label className="flex items-center gap-1.5 pb-1.5 text-xs">
          <input type="checkbox" name="recurring" value="true" />
          {t("recurring")}
        </label>
        <Button type="submit" size="sm" variant="primary" disabled={pending}>
          <Plus className="size-3.5" /> {t("addHoliday")}
        </Button>
      </form>

      <div className="divide-y divide-border rounded-lg border border-border">
        {holidays.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-muted">{tc("noResults")}</p>
        ) : (
          holidays.map((hol) => (
            <div key={hol.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
              <div>
                <span className="font-medium text-foreground">{hol.name}</span>
                <span className="ml-2 font-mono text-[11px] text-muted">{hol.date.toISOString().slice(0, 10)}</span>
                {hol.recurring ? <span className="ml-2 text-[10px] text-primary">({t("recurring")})</span> : null}
              </div>
              <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => handleDelete(hol.id)}>
                <Trash2 className="size-3.5 text-critical" />
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
