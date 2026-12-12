"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Power } from "lucide-react";
import type { ActionState } from "@/lib/form";
import {
  saveDepartmentAction,
  saveRoomAction,
  saveWingAction,
  toggleDepartmentActiveAction,
  toggleRoomActiveAction,
  toggleWingActiveAction,
} from "@/server/actions/organisation";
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

export function WingDialog({
  wing,
}: {
  wing?: { id: string; name: string; code: string; description: string | null; sortOrder: number };
}) {
  const t = useTranslations("org");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const { state, formAction, pending } = useActionSubmit(saveWingAction, () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant={wing ? "ghost" : "primary"} size="sm" onClick={() => setOpen(true)}>
        {wing ? <Pencil className="size-3.5" /> : <Plus className="size-3.5" />}
        {wing ? tc("edit") : t("newWing")}
      </Button>
      <DialogContent>
        <form action={formAction}>
          {wing ? <input type="hidden" name="id" value={wing.id} /> : null}
          <DialogHeader>
            <DialogTitle>{wing ? `${tc("edit")} · ${wing.name}` : t("newWing")}</DialogTitle>
            <DialogDescription>{t("wingsSubtitle")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {state?.message && !state.ok ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={`wing-name-${wing?.id ?? "new"}`} required>{t("name")}</Label>
                <Input id={`wing-name-${wing?.id ?? "new"}`} name="name" defaultValue={wing?.name ?? ""} required />
                {state?.fieldErrors?.name ? <p className="text-[11px] text-critical">{state.fieldErrors.name[0]}</p> : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor={`wing-code-${wing?.id ?? "new"}`} required>{t("code")}</Label>
                <Input id={`wing-code-${wing?.id ?? "new"}`} name="code" defaultValue={wing?.code ?? ""} placeholder="W08" required />
                {state?.fieldErrors?.code ? <p className="text-[11px] text-critical">{state.fieldErrors.code[0]}</p> : null}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`wing-order-${wing?.id ?? "new"}`}>{t("sortOrder")}</Label>
              <Input id={`wing-order-${wing?.id ?? "new"}`} name="sortOrder" type="number" min={0} max={999} defaultValue={wing?.sortOrder ?? 10} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`wing-desc-${wing?.id ?? "new"}`}>{t("description")}</Label>
              <Textarea id={`wing-desc-${wing?.id ?? "new"}`} name="description" rows={2} defaultValue={wing?.description ?? ""} />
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

export function DepartmentDialog({
  department,
  wings,
}: {
  department?: { id: string; wingId: string; name: string; code: string; description: string | null };
  wings: { id: string; name: string }[];
}) {
  const t = useTranslations("org");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const { state, formAction, pending } = useActionSubmit(saveDepartmentAction, () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant={department ? "ghost" : "primary"} size="sm" onClick={() => setOpen(true)}>
        {department ? <Pencil className="size-3.5" /> : <Plus className="size-3.5" />}
        {department ? tc("edit") : t("newDepartment")}
      </Button>
      <DialogContent>
        <form action={formAction}>
          {department ? <input type="hidden" name="id" value={department.id} /> : null}
          <DialogHeader>
            <DialogTitle>{department ? `${tc("edit")} · ${department.name}` : t("newDepartment")}</DialogTitle>
            <DialogDescription>{t("departmentsSubtitle")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {state?.message && !state.ok ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
            ) : null}
            <div className="space-y-1">
              <Label htmlFor={`dept-wing-${department?.id ?? "new"}`} required>{t("wing")}</Label>
              <Select id={`dept-wing-${department?.id ?? "new"}`} name="wingId" defaultValue={department?.wingId ?? wings[0]?.id ?? ""} required>
                {wings.map((wing) => (
                  <option key={wing.id} value={wing.id}>
                    {wing.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={`dept-name-${department?.id ?? "new"}`} required>{t("name")}</Label>
                <Input id={`dept-name-${department?.id ?? "new"}`} name="name" defaultValue={department?.name ?? ""} required />
                {state?.fieldErrors?.name ? <p className="text-[11px] text-critical">{state.fieldErrors.name[0]}</p> : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor={`dept-code-${department?.id ?? "new"}`} required>{t("code")}</Label>
                <Input id={`dept-code-${department?.id ?? "new"}`} name="code" defaultValue={department?.code ?? ""} placeholder="FIN-ACC" required />
                {state?.fieldErrors?.code ? <p className="text-[11px] text-critical">{state.fieldErrors.code[0]}</p> : null}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`dept-desc-${department?.id ?? "new"}`}>{t("description")}</Label>
              <Textarea id={`dept-desc-${department?.id ?? "new"}`} name="description" rows={2} defaultValue={department?.description ?? ""} />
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

export function RoomDialog({
  room,
  departments,
}: {
  room?: { id: string; departmentId: string; name: string; number: string; floor: string | null; building: string | null; capacity: number | null };
  departments: { id: string; name: string; wing: { name: string } }[];
}) {
  const t = useTranslations("org");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const { state, formAction, pending } = useActionSubmit(saveRoomAction, () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant={room ? "ghost" : "primary"} size="sm" onClick={() => setOpen(true)}>
        {room ? <Pencil className="size-3.5" /> : <Plus className="size-3.5" />}
        {room ? tc("edit") : t("newRoom")}
      </Button>
      <DialogContent>
        <form action={formAction}>
          {room ? <input type="hidden" name="id" value={room.id} /> : null}
          <DialogHeader>
            <DialogTitle>{room ? `${tc("edit")} · ${room.number}` : t("newRoom")}</DialogTitle>
            <DialogDescription>{t("roomsSubtitle")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {state?.message && !state.ok ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
            ) : null}
            <div className="space-y-1">
              <Label htmlFor={`room-dept-${room?.id ?? "new"}`} required>{t("department")}</Label>
              <Select id={`room-dept-${room?.id ?? "new"}`} name="departmentId" defaultValue={room?.departmentId ?? departments[0]?.id ?? ""} required>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.wing.name} · {dept.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={`room-num-${room?.id ?? "new"}`} required>{t("room")}</Label>
                <Input id={`room-num-${room?.id ?? "new"}`} name="number" defaultValue={room?.number ?? ""} placeholder="304" required />
                {state?.fieldErrors?.number ? <p className="text-[11px] text-critical">{state.fieldErrors.number[0]}</p> : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor={`room-name-${room?.id ?? "new"}`} required>{t("name")}</Label>
                <Input id={`room-name-${room?.id ?? "new"}`} name="name" defaultValue={room?.name ?? ""} placeholder="Accounts Bay" required />
                {state?.fieldErrors?.name ? <p className="text-[11px] text-critical">{state.fieldErrors.name[0]}</p> : null}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor={`room-floor-${room?.id ?? "new"}`}>{t("floor")}</Label>
                <Input id={`room-floor-${room?.id ?? "new"}`} name="floor" defaultValue={room?.floor ?? ""} placeholder="3rd" />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`room-building-${room?.id ?? "new"}`}>{t("building")}</Label>
                <Input id={`room-building-${room?.id ?? "new"}`} name="building" defaultValue={room?.building ?? ""} placeholder="Annex A" />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`room-cap-${room?.id ?? "new"}`}>{t("capacity")}</Label>
                <Input id={`room-cap-${room?.id ?? "new"}`} name="capacity" type="number" min={1} max={500} defaultValue={room?.capacity ?? ""} />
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

export function OrgToggleButton({
  kind,
  id,
  isActive,
}: {
  kind: "wing" | "department" | "room";
  id: string;
  isActive: boolean;
}) {
  const action =
    kind === "wing" ? toggleWingActiveAction : kind === "department" ? toggleDepartmentActiveAction : toggleRoomActiveAction;
  const { formAction, pending } = useActionSubmit(action);

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        disabled={pending}
        title={isActive ? "Deactivate" : "Activate"}
        className={isActive ? "text-muted hover:text-critical" : "text-success"}
      >
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Power className="size-3.5" />}
      </Button>
    </form>
  );
}
