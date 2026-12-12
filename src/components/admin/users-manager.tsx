"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { KeyRound, Loader2, Pencil, Power, UserPlus } from "lucide-react";
import type { RoleKey } from "@prisma/client";
import type { ActionState } from "@/lib/form";
import {
  adminSendPasswordResetAction,
  createUserAction,
  toggleUserStatusAction,
  updateUserAction,
} from "@/server/actions/admin";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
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

export function UserFormDialog({
  user,
}: {
  user?: {
    id: string;
    name: string;
    email: string;
    status: string;
    roles: { role: { key: RoleKey } }[];
  };
}) {
  const t = useTranslations("users");
  const tc = useTranslations("common");
  const tr = useTranslations("roles");
  const [open, setOpen] = useState(false);
  const action = user ? updateUserAction : createUserAction;
  const { state, formAction, pending } = useActionSubmit(action, () => setOpen(false));
  const currentRoles = user?.roles.map((r) => r.role.key) ?? ["EMPLOYEE"];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant={user ? "ghost" : "primary"} size="sm" onClick={() => setOpen(true)}>
        {user ? <Pencil className="size-3.5" /> : <UserPlus className="size-3.5" />}
        {user ? tc("edit") : t("newUser")}
      </Button>
      <DialogContent wide>
        <form action={formAction}>
          {user ? <input type="hidden" name="userId" value={user.id} /> : null}
          <DialogHeader>
            <DialogTitle>{user ? t("editUser") : t("newUser")}</DialogTitle>
            <DialogDescription>{t("subtitle")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {state?.message && !state.ok ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={`u-name-${user?.id ?? "new"}`} required>{t("name")}</Label>
                <Input id={`u-name-${user?.id ?? "new"}`} name="name" defaultValue={user?.name ?? ""} required />
                {state?.fieldErrors?.name ? <p className="text-[11px] text-critical">{state.fieldErrors.name[0]}</p> : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor={`u-email-${user?.id ?? "new"}`} required>{t("email")}</Label>
                <Input id={`u-email-${user?.id ?? "new"}`} name="email" type="email" defaultValue={user?.email ?? ""} required />
                {state?.fieldErrors?.email ? <p className="text-[11px] text-critical">{state.fieldErrors.email[0]}</p> : null}
              </div>
            </div>

            {!user ? (
              <div className="space-y-1">
                <Label htmlFor="u-pass-new" required>{t("temporaryPassword")}</Label>
                <Input id="u-pass-new" name="password" type="password" minLength={10} required />
                {state?.fieldErrors?.password ? <p className="text-[11px] text-critical">{state.fieldErrors.password[0]}</p> : null}
              </div>
            ) : null}

            <div className="space-y-1">
              <Label htmlFor={`u-status-${user?.id ?? "new"}`}>{t("statusLabel")}</Label>
              <Select id={`u-status-${user?.id ?? "new"}`} name="status" defaultValue={user?.status ?? "ACTIVE"}>
                <option value="ACTIVE">{t("active")}</option>
                <option value="INACTIVE">{t("inactive")}</option>
                <option value="SUSPENDED">{t("suspended")}</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label required>{t("roles")}</Label>
              <div className="grid gap-2 rounded-md border border-border bg-surface-muted/50 p-3 sm:grid-cols-2">
                {ROLE_DEFINITIONS.map((role) => (
                  <label key={role.key} className="flex items-start gap-2 text-xs">
                    <input
                      type="checkbox"
                      name="roleKeys[]"
                      value={role.key}
                      defaultChecked={currentRoles.includes(role.key)}
                      className="mt-0.5 rounded border-border-strong"
                    />
                    <span>
                      <span className="font-medium text-foreground">{tr(role.key)}</span>
                      <span className="block text-[10.5px] text-muted">{role.description}</span>
                    </span>
                  </label>
                ))}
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

export function UserRowActions({
  userId,
  status,
  isSelf,
}: {
  userId: string;
  status: string;
  isSelf: boolean;
}) {
  const t = useTranslations("users");
  const { formAction: toggleAction, pending: togglePending } = useActionSubmit(toggleUserStatusAction);
  const { formAction: resetAction, pending: resetPending } = useActionSubmit(adminSendPasswordResetAction);

  const nextStatus = status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

  return (
    <div className="inline-flex items-center gap-1">
      {!isSelf ? (
        <form action={toggleAction}>
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="status" value={nextStatus} />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            disabled={togglePending}
            title={status === "ACTIVE" ? t("deactivate") : t("activate")}
            className={status === "ACTIVE" ? "text-muted hover:text-critical" : "text-success"}
          >
            {togglePending ? <Loader2 className="size-3.5 animate-spin" /> : <Power className="size-3.5" />}
          </Button>
        </form>
      ) : null}

      {status === "ACTIVE" ? (
        <form action={resetAction}>
          <input type="hidden" name="userId" value={userId} />
          <Button type="submit" variant="ghost" size="sm" disabled={resetPending} title={t("resetPassword")}>
            {resetPending ? <Loader2 className="size-3.5 animate-spin" /> : <KeyRound className="size-3.5" />}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
