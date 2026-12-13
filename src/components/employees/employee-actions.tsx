"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowLeftRight, Loader2, Pencil, UserPlus } from "lucide-react";
import type { RoleKey } from "@prisma/client";
import type { ActionState } from "@/lib/form";
import {
  createEmployeeAction,
  transferEmployeeAction,
  updateEmployeeAction,
} from "@/server/actions/organisation";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type WingOption = { id: string; name: string };
type DeptOption = { id: string; name: string; wingId: string };
type RoomOption = { id: string; name: string; number: string; departmentId: string };

type Action = (prev: ActionState | undefined, formData: FormData) => Promise<ActionState>;

function useActionSubmit(action: Action, onDone?: () => void) {
  const [state, setState] = useState<ActionState | undefined>(undefined);
  const [pending, startTransition] = useTransition();

  function formAction(formData: FormData) {
    startTransition(async () => {
      const next = await action(undefined, formData);
      setState(next);
      if (next.ok) {
        toast.success(next.message ?? "Saved.");
        onDone?.();
      } else if (!next.fieldErrors) {
        toast.error(next.message ?? "Something went wrong.");
      }
    });
  }

  return { state, formAction, pending };
}

export function EmployeeFormDialog({
  employee,
  wings,
  departments,
  rooms,
  canAssignAdminRoles = false,
}: {
  employee?: {
    id: string;
    employeeCode: string;
    wingId: string;
    departmentId: string;
    roomId: string | null;
    jobTitle: string | null;
    phone: string | null;
    user: { name: string; email: string; status: string; roles: { role: { key: RoleKey } }[] };
  };
  wings: WingOption[];
  departments: DeptOption[];
  rooms: RoomOption[];
  canAssignAdminRoles?: boolean;
}) {
  const t = useTranslations("employees");
  const tc = useTranslations("common");
  const tr = useTranslations("roles");
  const [open, setOpen] = useState(false);
  const [wingId, setWingId] = useState(employee?.wingId ?? wings[0]?.id ?? "");
  const initialDept = employee?.departmentId ?? departments.find((d) => d.wingId === (employee?.wingId ?? wings[0]?.id))?.id ?? "";
  const [departmentId, setDepartmentId] = useState(initialDept);

  const action = employee ? updateEmployeeAction : createEmployeeAction;
  const { state, formAction, pending } = useActionSubmit(action, () => setOpen(false));

  const visibleDepartments = useMemo(() => departments.filter((d) => d.wingId === wingId), [departments, wingId]);
  const visibleRooms = useMemo(() => rooms.filter((r) => r.departmentId === departmentId), [rooms, departmentId]);
  const currentRoles = employee?.user.roles.map((r) => r.role.key) ?? ["EMPLOYEE"];

  function handleWingChange(nextWing: string) {
    setWingId(nextWing);
    const firstDept = departments.find((d) => d.wingId === nextWing)?.id ?? "";
    setDepartmentId(firstDept);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant={employee ? "secondary" : "primary"} size="sm" onClick={() => setOpen(true)}>
        {employee ? <Pencil className="size-3.5" /> : <UserPlus className="size-3.5" />}
        {employee ? t("editEmployee") : t("newEmployee")}
      </Button>
      <DialogContent wide>
        <form action={formAction}>
          {employee ? <input type="hidden" name="employeeId" value={employee.id} /> : null}
          <DialogHeader>
            <DialogTitle>{employee ? t("editEmployee") : t("newEmployee")}</DialogTitle>
            <DialogDescription>{t("subtitle")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {state?.message && !state.ok ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={`emp-name-${employee?.id ?? "new"}`} required>{t("name")}</Label>
                <Input id={`emp-name-${employee?.id ?? "new"}`} name="name" defaultValue={employee?.user.name ?? ""} required />
                {state?.fieldErrors?.name ? <p className="text-[11px] text-critical">{state.fieldErrors.name[0]}</p> : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor={`emp-code-${employee?.id ?? "new"}`} required>{t("employeeCode")}</Label>
                <Input id={`emp-code-${employee?.id ?? "new"}`} name="employeeCode" defaultValue={employee?.employeeCode ?? ""} placeholder="EMP-0101" required />
                {state?.fieldErrors?.employeeCode ? <p className="text-[11px] text-critical">{state.fieldErrors.employeeCode[0]}</p> : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor={`emp-email-${employee?.id ?? "new"}`} required>{t("email")}</Label>
                <Input id={`emp-email-${employee?.id ?? "new"}`} name="email" type="email" defaultValue={employee?.user.email ?? ""} required />
                {state?.fieldErrors?.email ? <p className="text-[11px] text-critical">{state.fieldErrors.email[0]}</p> : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor={`emp-phone-${employee?.id ?? "new"}`}>{t("phone")}</Label>
                <Input id={`emp-phone-${employee?.id ?? "new"}`} name="phone" defaultValue={employee?.phone ?? ""} />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`emp-title-${employee?.id ?? "new"}`}>{t("jobTitle")}</Label>
                <Input id={`emp-title-${employee?.id ?? "new"}`} name="jobTitle" defaultValue={employee?.jobTitle ?? ""} />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`emp-status-${employee?.id ?? "new"}`}>{t("status")}</Label>
                <Select id={`emp-status-${employee?.id ?? "new"}`} name="status" defaultValue={employee?.user.status ?? "ACTIVE"}>
                  <option value="ACTIVE">{t("accountActive")}</option>
                  <option value="INACTIVE">{t("accountInactive")}</option>
                  <option value="SUSPENDED">Suspended</option>
                </Select>
              </div>
            </div>

            {!employee ? (
              <div className="space-y-1">
                <Label htmlFor="emp-password-new" required>{t("temporaryPassword")}</Label>
                <Input id="emp-password-new" name="password" type="password" minLength={10} required />
                <p className="text-[11px] text-muted">{t("temporaryPasswordHint")}</p>
                {state?.fieldErrors?.password ? <p className="text-[11px] text-critical">{state.fieldErrors.password[0]}</p> : null}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor={`emp-wing-${employee?.id ?? "new"}`} required>{t("wing")}</Label>
                <Select
                  id={`emp-wing-${employee?.id ?? "new"}`}
                  name="wingId"
                  value={wingId}
                  onChange={(e) => handleWingChange(e.target.value)}
                  required
                >
                  {wings.map((wing) => (
                    <option key={wing.id} value={wing.id}>
                      {wing.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`emp-dept-${employee?.id ?? "new"}`} required>{t("department")}</Label>
                <Select
                  id={`emp-dept-${employee?.id ?? "new"}`}
                  name="departmentId"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  required
                >
                  {visibleDepartments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`emp-room-${employee?.id ?? "new"}`}>{t("room")}</Label>
                <Select id={`emp-room-${employee?.id ?? "new"}`} name="roomId" defaultValue={employee?.roomId ?? ""}>
                  <option value="">{tc("none")}</option>
                  {visibleRooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.number} · {room.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label required>{t("roles")}</Label>
              <div className="grid gap-2 rounded-md border border-border bg-surface-muted/50 p-3 sm:grid-cols-2">
                {ROLE_DEFINITIONS.filter((role) => {
                  const isAdminRole = role.key === "SUPER_ADMIN" || role.key === "ICT_ADMIN";
                  return canAssignAdminRoles || !isAdminRole || currentRoles.includes(role.key);
                }).map((role) => {
                  const isAdminRole = role.key === "SUPER_ADMIN" || role.key === "ICT_ADMIN";
                  const locked = !canAssignAdminRoles && isAdminRole;
                  return (
                    <label key={role.key} className="flex items-start gap-2 text-xs">
                      {locked && currentRoles.includes(role.key) ? (
                        <input type="hidden" name="roleKeys[]" value={role.key} />
                      ) : null}
                      <input
                        type="checkbox"
                        name={locked ? undefined : "roleKeys[]"}
                        value={role.key}
                        defaultChecked={currentRoles.includes(role.key)}
                        disabled={locked}
                        className="mt-0.5 rounded border-border-strong"
                      />
                      <span>
                        <span className="font-medium text-foreground">{tr(role.key)}</span>
                        <span className="block text-[10.5px] text-muted">{role.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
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

export function EmployeeTransferDialog({
  employee,
  wings,
  departments,
  rooms,
}: {
  employee: { id: string; wingId: string; departmentId: string; roomId: string | null };
  wings: WingOption[];
  departments: DeptOption[];
  rooms: RoomOption[];
}) {
  const t = useTranslations("employees");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [wingId, setWingId] = useState(employee.wingId);
  const [departmentId, setDepartmentId] = useState(employee.departmentId);
  const { state, formAction, pending } = useActionSubmit(transferEmployeeAction, () => setOpen(false));

  const visibleDepartments = useMemo(() => departments.filter((d) => d.wingId === wingId), [departments, wingId]);
  const visibleRooms = useMemo(() => rooms.filter((r) => r.departmentId === departmentId), [rooms, departmentId]);

  function handleWingChange(nextWing: string) {
    setWingId(nextWing);
    setDepartmentId(departments.find((d) => d.wingId === nextWing)?.id ?? "");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant="primary" size="sm" onClick={() => setOpen(true)}>
        <ArrowLeftRight className="size-3.5" /> {t("transfer")}
      </Button>
      <DialogContent>
        <form action={formAction}>
          <input type="hidden" name="employeeId" value={employee.id} />
          <DialogHeader>
            <DialogTitle>{t("transferTitle")}</DialogTitle>
            <DialogDescription>{t("transferHint")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {state?.message && !state.ok ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
            ) : null}
            <div className="space-y-1">
              <Label htmlFor="tr-wing" required>{t("wing")}</Label>
              <Select id="tr-wing" name="toWingId" value={wingId} onChange={(e) => handleWingChange(e.target.value)} required>
                {wings.map((wing) => (
                  <option key={wing.id} value={wing.id}>
                    {wing.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="tr-dept" required>{t("department")}</Label>
              <Select id="tr-dept" name="toDepartmentId" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
                {visibleDepartments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="tr-room">{t("room")}</Label>
              <Select id="tr-room" name="toRoomId" defaultValue={employee.roomId ?? ""}>
                <option value="">{tc("none")}</option>
                {visibleRooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.number} · {room.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="tr-reason" required>{t("transferReason")}</Label>
              <Textarea id="tr-reason" name="reason" rows={3} minLength={5} required />
              {state?.fieldErrors?.reason ? <p className="text-[11px] text-critical">{state.fieldErrors.reason[0]}</p> : null}
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {tc("cancel")}
            </Button>
            <Button type="submit" variant="primary" disabled={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("transfer")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
