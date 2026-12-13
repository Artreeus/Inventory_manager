"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  ArrowLeftRight,
  CheckCircle2,
  CircleSlash,
  Loader2,
  MonitorCog,
  Settings2,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import type { ActionState } from "@/lib/form";
import {
  acknowledgeAssignmentAction,
  assignAssetAction,
  changeAssetStatusAction,
  disposeAssetAction,
  recordMaintenanceAction,
  requestTransferAction,
} from "@/server/actions/assets";
import { ASSET_CONDITIONS, ASSET_STATUS_TRANSITIONS, MAINTENANCE_TYPES, type AssetStatusValue } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Action = (prev: ActionState | undefined, formData: FormData) => Promise<ActionState>;
type Employee = { id: string; employeeCode: string; user: { name: string }; department: { name: string } };
type Room = { id: string; name: string; number: string; department: { name: string } };

function useFormAction(action: Action, onSuccess?: () => void) {
  const [state, setState] = useState<ActionState | undefined>(undefined);
  const [pending, startTransition] = useTransition();

  function formAction(formData: FormData) {
    startTransition(async () => {
      const next = await action(undefined, formData);
      setState(next);
      if (next.ok) {
        toast.success(next.message ?? "Saved.");
        onSuccess?.();
      } else if (!next.fieldErrors) {
        toast.error(next.message ?? "Something went wrong.");
      }
    });
  }

  return { state, formAction, pending };
}

function DialogAction({
  action,
  assetId,
  label,
  title,
  description,
  icon,
  variant = "secondary",
  submitLabel,
  children,
  danger,
}: {
  action: Action;
  assetId: string;
  label: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "destructive";
  submitLabel: string;
  children?: ReactNode;
  danger?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { state, formAction, pending } = useFormAction(action, () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant={variant} size="sm" onClick={() => setOpen(true)}>
        {icon}
        {label}
      </Button>
      <DialogContent wide>
        <form action={formAction}>
          <input type="hidden" name="assetId" value={assetId} />
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          <DialogBody>
            {state?.message && !state.ok ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
            ) : null}
            {children}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" variant={danger ? "danger" : "primary"} disabled={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : null}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DirectActionButton({
  action,
  assetId,
  assignmentId,
  decision,
  label,
  icon,
}: {
  action: Action;
  assetId: string;
  assignmentId: string;
  decision: "ACKNOWLEDGED" | "DECLINED";
  label: string;
  icon: ReactNode;
}) {
  const { formAction, pending } = useFormAction(action);
  return (
    <form action={formAction}>
      <input type="hidden" name="assetId" value={assetId} />
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="decision" value={decision} />
      <Button type="submit" size="sm" variant="primary" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : icon}
        {label}
      </Button>
    </form>
  );
}

export type AssetPermissions = {
  assign: boolean;
  acknowledge: boolean;
  transferRequest: boolean;
  maintenance: boolean;
  update: boolean;
  dispose: boolean;
};

export function AssetActionPanel({
  assetId,
  status,
  condition,
  employees,
  rooms,
  pendingAssignmentId,
  permissions,
}: {
  assetId: string;
  status: string;
  condition: string;
  employees: Employee[];
  rooms: Room[];
  pendingAssignmentId: string | null;
  permissions: AssetPermissions;
}) {
  const t = useTranslations("assets");
  const tc = useTranslations("common");
  const tcond = useTranslations("status.condition");
  const transitions = (ASSET_STATUS_TRANSITIONS[status as AssetStatusValue] ?? []).filter((s) => s !== "DISPOSED");
  const canAssignStatus = !["UNDER_MAINTENANCE", "RETIRED", "DISPOSED"].includes(status);
  const canMaintainStatus = !["RETIRED", "DISPOSED"].includes(status);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {permissions.acknowledge && pendingAssignmentId ? (
        <>
          <DirectActionButton
            action={acknowledgeAssignmentAction}
            assetId={assetId}
            assignmentId={pendingAssignmentId}
            decision="ACKNOWLEDGED"
            label={t("acknowledge")}
            icon={<CheckCircle2 className="size-3.5" />}
          />
          <DialogAction
            action={acknowledgeAssignmentAction}
            assetId={assetId}
            label={t("decline")}
            title={t("decline")}
            description={t("acknowledgeHint")}
            icon={<XCircle className="size-3.5" />}
            variant="ghost"
            submitLabel={t("decline")}
            danger
          >
            <input type="hidden" name="assignmentId" value={pendingAssignmentId} />
            <input type="hidden" name="decision" value="DECLINED" />
            <div>
              <Label htmlFor={`decline-note-${assetId}`}>Reason</Label>
              <Textarea id={`decline-note-${assetId}`} name="note" rows={3} maxLength={1000} />
            </div>
          </DialogAction>
        </>
      ) : null}

      {permissions.assign && canAssignStatus ? (
        <DialogAction
          action={assignAssetAction}
          assetId={assetId}
          label={t("assign")}
          title={t("assignTitle")}
          description={t("assignHint")}
          icon={<UserPlus className="size-3.5" />}
          variant="primary"
          submitLabel={t("assign")}
        >
          <div>
            <Label>{t("assignedEmployee")}</Label>
            <Combobox
              name="employeeId"
              options={employees.map((employee) => ({
                value: employee.id,
                label: `${employee.user.name} (${employee.employeeCode})`,
                hint: employee.department.name,
              }))}
              placeholder={t("selectEmployee")}
              searchPlaceholder="Search employees…"
            />
          </div>
          <div>
            <Label htmlFor={`assign-room-${assetId}`}>{t("selectRoom")}</Label>
            <Select id={`assign-room-${assetId}`} name="roomId" defaultValue="">
              <option value="">—</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.number} — {room.name} ({room.department.name})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`assign-condition-${assetId}`}>{t("conditionAtHandover")}</Label>
            <Select id={`assign-condition-${assetId}`} name="conditionAtHandover" defaultValue={condition}>
              {ASSET_CONDITIONS.map((value) => (
                <option key={value} value={value}>
                  {tcond(value)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`assign-notes-${assetId}`}>{t("handoverNotes")}</Label>
            <Textarea id={`assign-notes-${assetId}`} name="handoverNotes" rows={3} maxLength={1000} />
          </div>
        </DialogAction>
      ) : null}

      {permissions.transferRequest && ["ASSIGNED", "IN_USE", "AVAILABLE"].includes(status) ? (
        <DialogAction
          action={requestTransferAction}
          assetId={assetId}
          label={t("transfer")}
          title={t("transferTitle")}
          description={t("transferHint")}
          icon={<ArrowLeftRight className="size-3.5" />}
          submitLabel={tc("submit")}
        >
          <div>
            <Label>{t("transferDestination")}</Label>
            <Combobox
              name="toEmployeeId"
              options={employees.map((employee) => ({
                value: employee.id,
                label: `${employee.user.name} (${employee.employeeCode})`,
                hint: employee.department.name,
              }))}
              placeholder={t("selectEmployee")}
              searchPlaceholder="Search employees…"
            />
          </div>
          <div>
            <Label htmlFor={`transfer-room-${assetId}`}>{t("selectRoom")}</Label>
            <Select id={`transfer-room-${assetId}`} name="toRoomId" defaultValue="">
              <option value="">—</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.number} — {room.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`transfer-reason-${assetId}`} required>{t("transferReason")}</Label>
            <Textarea id={`transfer-reason-${assetId}`} name="reason" required minLength={5} rows={3} maxLength={1000} />
          </div>
          <div>
            <Label htmlFor={`transfer-notes-${assetId}`}>Additional notes</Label>
            <Textarea id={`transfer-notes-${assetId}`} name="notes" rows={2} maxLength={1000} />
          </div>
        </DialogAction>
      ) : null}

      {permissions.maintenance && canMaintainStatus ? (
        <DialogAction
          action={recordMaintenanceAction}
          assetId={assetId}
          label={t("newMaintenance")}
          title={t("newMaintenance")}
          icon={<MonitorCog className="size-3.5" />}
          submitLabel={tc("save")}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`maint-type-${assetId}`} required>{t("maintenanceType")}</Label>
              <Select id={`maint-type-${assetId}`} name="type" defaultValue="CORRECTIVE">
                {MAINTENANCE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type.charAt(0) + type.slice(1).toLowerCase()}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor={`maint-date-${assetId}`}>{t("maintenanceDate")}</Label>
              <Input id={`maint-date-${assetId}`} name="maintenanceDate" type="date" />
            </div>
          </div>
          <div>
            <Label htmlFor={`maint-problem-${assetId}`} required>{t("problemDescription")}</Label>
            <Textarea id={`maint-problem-${assetId}`} name="problemDescription" required minLength={5} rows={3} maxLength={2000} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`maint-provider-${assetId}`}>{t("serviceProvider")}</Label>
              <Input id={`maint-provider-${assetId}`} name="serviceProvider" maxLength={150} />
            </div>
            <div>
              <Label htmlFor={`maint-cost-${assetId}`}>{t("cost")}</Label>
              <Input id={`maint-cost-${assetId}`} name="cost" type="number" min="0" step="0.01" />
            </div>
          </div>
          <div>
            <Label htmlFor={`maint-parts-${assetId}`}>{t("partsReplaced")}</Label>
            <Input id={`maint-parts-${assetId}`} name="partsReplaced" maxLength={1000} />
          </div>
          <div>
            <Label htmlFor={`maint-work-${assetId}`}>{t("workPerformed")}</Label>
            <Textarea id={`maint-work-${assetId}`} name="workPerformed" rows={2} maxLength={3000} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`maint-downtime-${assetId}`}>{t("downtime")}</Label>
              <Input id={`maint-downtime-${assetId}`} name="downtimeHours" type="number" min="0" step="0.5" />
            </div>
            <div>
              <Label htmlFor={`maint-next-${assetId}`}>{t("nextMaintenance")}</Label>
              <Input id={`maint-next-${assetId}`} name="nextMaintenanceDate" type="date" />
            </div>
          </div>
          <div>
            <Label htmlFor={`maint-resolution-${assetId}`}>{t("resolution")}</Label>
            <Textarea id={`maint-resolution-${assetId}`} name="resolution" rows={2} maxLength={2000} />
          </div>
          <div>
            <Label htmlFor={`maint-status-${assetId}`}>Status</Label>
            <Select id={`maint-status-${assetId}`} name="status" defaultValue="COMPLETED">
              <option value="COMPLETED">Completed</option>
              <option value="OPEN">Open</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>
        </DialogAction>
      ) : null}

      {permissions.update && transitions.length > 0 ? (
        <DialogAction
          action={changeAssetStatusAction}
          assetId={assetId}
          label={t("statusChange")}
          title={t("statusChange")}
          icon={<Settings2 className="size-3.5" />}
          submitLabel={tc("save")}
        >
          <div>
            <Label htmlFor={`status-select-${assetId}`} required>{t("status")}</Label>
            <Select id={`status-select-${assetId}`} name="status" defaultValue={transitions[0]}>
              {transitions.map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll("_", " ")}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`status-reason-${assetId}`}>Reason</Label>
            <Textarea id={`status-reason-${assetId}`} name="reason" rows={2} maxLength={500} />
          </div>
        </DialogAction>
      ) : null}

      {permissions.dispose && status !== "DISPOSED" ? (
        <DialogAction
          action={disposeAssetAction}
          assetId={assetId}
          label={t("dispose")}
          title={t("disposeTitle")}
          description={t("disposeHint")}
          icon={<Trash2 className="size-3.5" />}
          variant="ghost"
          submitLabel={t("dispose")}
          danger
        >
          <div>
            <Label htmlFor={`dispose-reason-${assetId}`} required>{t("disposalReason")}</Label>
            <Textarea id={`dispose-reason-${assetId}`} name="reason" required minLength={5} rows={3} maxLength={1000} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`dispose-method-${assetId}`}>{t("disposalMethod")}</Label>
              <Input id={`dispose-method-${assetId}`} name="method" maxLength={100} placeholder="Auction, write-off, recycling…" />
            </div>
            <div>
              <Label htmlFor={`dispose-proceeds-${assetId}`}>{t("proceeds")}</Label>
              <Input id={`dispose-proceeds-${assetId}`} name="proceeds" type="number" min="0" step="0.01" />
            </div>
          </div>
          <div>
            <Label htmlFor={`dispose-date-${assetId}`}>{t("maintenanceDate")}</Label>
            <Input id={`dispose-date-${assetId}`} name="disposedAt" type="date" />
          </div>
          <div>
            <Label htmlFor={`dispose-notes-${assetId}`}>Notes</Label>
            <Textarea id={`dispose-notes-${assetId}`} name="notes" rows={2} maxLength={1000} />
          </div>
          <p className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
            <CircleSlash className="mr-1 inline size-3" /> Disposal is permanent and retains the audit record.
          </p>
        </DialogAction>
      ) : null}
    </div>
  );
}
