"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CirclePause,
  CirclePlay,
  Loader2,
  Lock,
  MessageSquare,
  Play,
  RotateCcw,
  ShieldAlert,
  Star,
  UserPlus,
  XCircle,
} from "lucide-react";
import type { ActionState } from "@/lib/form";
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
import { Avatar } from "@/components/ui/avatar";
import {
  acceptTicketAction,
  addTicketCommentAction,
  assignTicketAction,
  cancelTicketAction,
  changeTicketPriorityAction,
  closeTicketAction,
  confirmResolutionAction,
  escalateTicketAction,
  holdTicketAction,
  reopenTicketAction,
  resolveTicketAction,
  resumeTicketAction,
  startTicketAction,
} from "@/server/actions/tickets";
import { PRIORITIES } from "@/lib/constants";

type Action = (prev: ActionState | undefined, formData: FormData) => Promise<ActionState>;

export type TicketPermissions = {
  assign: boolean;
  update: boolean;
  resolve: boolean;
  close: boolean;
  reopen: boolean;
  hold: boolean;
  escalate: boolean;
  cancel: boolean;
  feedback: boolean;
  priorityChange: boolean;
  internalComment: boolean;
};

function useFormAction(action: Action, onSuccess?: () => void) {
  const [state, setState] = useState<ActionState | undefined>(undefined);
  const [pending, startTransition] = useTransition();

  function formAction(formData: FormData) {
    startTransition(async () => {
      try {
        const next = await action(undefined, formData);
        setState(next);
        if (next.ok) {
          toast.success(next.message ?? "Done.");
          onSuccess?.();
        } else {
          toast.error(next.message ?? "Something went wrong.");
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Something went wrong.");
      }
    });
  }

  return { state, formAction, pending };
}

const TERMINAL = ["CLOSED", "CANCELLED", "REJECTED"];

export function ActionButton({
  action,
  ticketId,
  label,
  icon,
  variant = "secondary",
  confirmText,
}: {
  action: Action;
  ticketId: string;
  label: string;
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "destructive";
  confirmText?: string;
}) {
  const { formAction, pending } = useFormAction(action);
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (confirmText && !window.confirm(confirmText)) event.preventDefault();
      }}
    >
      <input type="hidden" name="ticketId" value={ticketId} />
      <Button type="submit" variant={variant} size="sm" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : icon}
        {label}
      </Button>
    </form>
  );
}

function DialogAction({
  action,
  ticketId,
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
  ticketId: string;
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
      <DialogContent>
        <form action={formAction}>
          <input type="hidden" name="ticketId" value={ticketId} />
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

export function TicketActionPanel({
  ticketId,
  status,
  priority,
  isRequester,
  isEscalated,
  technicians,
  currentAssigneeId,
  permissions,
}: {
  ticketId: string;
  status: string;
  priority: string;
  isRequester: boolean;
  isEscalated: boolean;
  technicians: { id: string; name: string }[];
  currentAssigneeId: string | null;
  permissions: TicketPermissions;
}) {
  const t = useTranslations("tickets");
  const tc = useTranslations("common");
  const ts = useTranslations("status.priority");
  const isOpen = !TERMINAL.includes(status);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {permissions.update && status === "ASSIGNED" ? (
        <ActionButton action={acceptTicketAction} ticketId={ticketId} label={t("accept")} icon={<CheckCircle2 className="size-3.5" />} variant="primary" />
      ) : null}
      {permissions.update && ["ASSIGNED", "ACCEPTED", "REOPENED"].includes(status) ? (
        <ActionButton action={startTicketAction} ticketId={ticketId} label={t("start")} icon={<Play className="size-3.5" />} variant="primary" />
      ) : null}
      {permissions.resolve && status === "IN_PROGRESS" ? (
        <DialogAction
          action={resolveTicketAction}
          ticketId={ticketId}
          label={t("resolve")}
          title={t("resolveTitle")}
          description={t("resolveHint")}
          icon={<CheckCircle2 className="size-3.5" />}
          variant="primary"
          submitLabel={t("resolve")}
        >
          <div>
            <Label htmlFor={`resolution-${ticketId}`} required>{t("resolutionNotes")}</Label>
            <Textarea
              id={`resolution-${ticketId}`}
              name="resolutionNotes"
              required
              minLength={10}
              rows={5}
              placeholder="What was diagnosed and what was done?"
            />
          </div>
          <div>
            <Label htmlFor={`resolution-category-${ticketId}`}>{t("resolutionCategory")}</Label>
            <Input id={`resolution-category-${ticketId}`} name="resolutionCategory" placeholder="e.g. Hardware repaired" maxLength={100} />
          </div>
          <input type="hidden" name="toStatus" value="RESOLVED" />
        </DialogAction>
      ) : null}
      {permissions.hold && ["ACCEPTED", "IN_PROGRESS"].includes(status) ? (
        <DialogAction
          action={holdTicketAction}
          ticketId={ticketId}
          label={t("hold")}
          title={t("hold")}
          icon={<CirclePause className="size-3.5" />}
          submitLabel={t("hold")}
        >
          <div>
            <Label htmlFor={`hold-${ticketId}`} required>{t("holdReason")}</Label>
            <Textarea id={`hold-${ticketId}`} name="holdReason" required minLength={3} rows={3} />
          </div>
        </DialogAction>
      ) : null}
      {permissions.update && status === "ON_HOLD" ? (
        <ActionButton action={resumeTicketAction} ticketId={ticketId} label={t("resume")} icon={<CirclePlay className="size-3.5" />} variant="primary" />
      ) : null}
      {permissions.close && ["RESOLVED", "EMPLOYEE_CONFIRMATION"].includes(status) ? (
        <ActionButton
          action={closeTicketAction}
          ticketId={ticketId}
          label={t("close")}
          icon={<Lock className="size-3.5" />}
          confirmText="Close this ticket without requester feedback?"
        />
      ) : null}
      {permissions.feedback && isRequester && ["RESOLVED", "EMPLOYEE_CONFIRMATION"].includes(status) ? (
        <DialogAction
          action={confirmResolutionAction}
          ticketId={ticketId}
          label={t("confirmResolution")}
          title={t("confirmTitle")}
          description={t("confirmHint")}
          icon={<Star className="size-3.5" />}
          variant="primary"
          submitLabel={t("confirmResolution")}
        >
          <FeedbackFields ticketId={ticketId} />
        </DialogAction>
      ) : null}
      {permissions.reopen && ["RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REJECTED"].includes(status) && (isRequester || permissions.update) ? (
        <DialogAction
          action={reopenTicketAction}
          ticketId={ticketId}
          label={t("reopen")}
          title={t("reopenTitle")}
          description={t("reopenHint")}
          icon={<RotateCcw className="size-3.5" />}
          submitLabel={t("reopen")}
        >
          <div>
            <Label htmlFor={`reopen-${ticketId}`} required>{t("reopenReason")}</Label>
            <Textarea id={`reopen-${ticketId}`} name="reason" required minLength={5} rows={4} />
          </div>
        </DialogAction>
      ) : null}
      {permissions.assign && isOpen ? (
        <DialogAction
          action={assignTicketAction}
          ticketId={ticketId}
          label={currentAssigneeId ? t("reassign") : t("assign")}
          title={t("assignTitle")}
          description={t("assignHint")}
          icon={<UserPlus className="size-3.5" />}
          submitLabel={t("assign")}
        >
          <div>
            <Label htmlFor={`technician-${ticketId}`} required>{t("assignee")}</Label>
            <Select id={`technician-${ticketId}`} name="technicianId" required defaultValue={currentAssigneeId ?? ""}>
              <option value="" disabled>
                Select a technician
              </option>
              {technicians.map((technician) => (
                <option key={technician.id} value={technician.id}>
                  {technician.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`assign-notes-${ticketId}`}>{t("assignmentNotes")}</Label>
            <Textarea id={`assign-notes-${ticketId}`} name="notes" rows={3} maxLength={1000} />
          </div>
          <div>
            <Label htmlFor={`assign-due-${ticketId}`}>{t("dueAt")}</Label>
            <Input id={`assign-due-${ticketId}`} name="dueAt" type="datetime-local" />
          </div>
        </DialogAction>
      ) : null}
      {permissions.priorityChange && isOpen ? (
        <DialogAction
          action={changeTicketPriorityAction}
          ticketId={ticketId}
          label={t("priority")}
          title="Change priority"
          description={t("priorityHint")}
          icon={<ArrowUpRight className="size-3.5" />}
          submitLabel={tc("save")}
        >
          <div>
            <Label htmlFor={`priority-${ticketId}`} required>{t("priority")}</Label>
            <Select id={`priority-${ticketId}`} name="priority" defaultValue={priority}>
              {PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {ts(value)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`priority-reason-${ticketId}`} required>Reason</Label>
            <Input id={`priority-reason-${ticketId}`} name="reason" required minLength={3} />
          </div>
        </DialogAction>
      ) : null}
      {permissions.escalate && isOpen && !isEscalated ? (
        <DialogAction
          action={escalateTicketAction}
          ticketId={ticketId}
          label={t("escalate")}
          title={t("escalate")}
          icon={<ShieldAlert className="size-3.5" />}
          submitLabel={t("escalate")}
        >
          <div>
            <Label htmlFor={`escalate-${ticketId}`} required>Escalation note</Label>
            <Textarea id={`escalate-${ticketId}`} name="note" required minLength={5} rows={3} />
          </div>
        </DialogAction>
      ) : null}
      {permissions.cancel && ["NEW", "SUBMITTED", "UNDER_REVIEW", "ASSIGNED", "ON_HOLD", "REOPENED"].includes(status) ? (
        <DialogAction
          action={cancelTicketAction}
          ticketId={ticketId}
          label={t("cancelTitle")}
          title={t("cancelTitle")}
          icon={<XCircle className="size-3.5" />}
          variant="ghost"
          submitLabel={tc("confirm")}
          danger
        >
          <p className="text-xs text-muted">This cancels the request. The ticket and its history remain visible.</p>
          <div>
            <Label htmlFor={`cancel-${ticketId}`}>Reason</Label>
            <Textarea id={`cancel-${ticketId}`} name="note" rows={3} maxLength={500} />
          </div>
        </DialogAction>
      ) : null}
    </div>
  );
}

function FeedbackFields({ ticketId }: { ticketId: string }) {
  const t = useTranslations("tickets");
  return (
    <>
      <div>
        <Label>{t("rating")}</Label>
        <div className="mt-1 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="group cursor-pointer">
              <input type="radio" name="rating" value={value} defaultChecked={value === 5} className="peer sr-only" />
              <Star className="size-6 text-[#d0d5dd] transition-colors group-hover:text-amber-400 peer-checked:fill-amber-400 peer-checked:text-amber-400" />
              <span className="sr-only">{value}</span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <Label htmlFor={`feedback-${ticketId}`}>{t("feedbackComment")}</Label>
        <Textarea id={`feedback-${ticketId}`} name="comment" rows={3} maxLength={1000} />
      </div>
      <input type="hidden" name="confirmed" value="true" />
    </>
  );
}

export function CommentComposer({ ticketId, canInternal }: { ticketId: string; canInternal: boolean }) {
  const t = useTranslations("tickets");
  const [visibility, setVisibility] = useState<"PUBLIC" | "INTERNAL">("PUBLIC");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { formAction, pending } = useFormAction(addTicketCommentAction, () => {
    if (textareaRef.current) textareaRef.current.value = "";
  });

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="ticketId" value={ticketId} />
      <input type="hidden" name="visibility" value={visibility} />
      {canInternal ? (
        <div className="flex items-center gap-1 rounded-md border border-border bg-surface-muted p-0.5">
          <button
            type="button"
            onClick={() => setVisibility("PUBLIC")}
            className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors ${
              visibility === "PUBLIC" ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            <MessageSquare className="size-3" /> {t("publicComment")}
          </button>
          <button
            type="button"
            onClick={() => setVisibility("INTERNAL")}
            className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors ${
              visibility === "INTERNAL" ? "bg-amber-100 text-amber-900 shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            <Lock className="size-3" /> {t("internalNote")}
          </button>
        </div>
      ) : null}
      <Textarea
        ref={textareaRef}
        name="body"
        required
        maxLength={5000}
        rows={3}
        placeholder={visibility === "INTERNAL" ? t("internalPlaceholder") : t("commentPlaceholder")}
      />
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-muted">
          {visibility === "INTERNAL" ? t("internalNotesHidden") : t("publicComment")}
        </p>
        <Button type="submit" size="sm" variant="primary" disabled={pending}>
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <MessageSquare className="size-3.5" />}
          {pending ? t("posting") : t("post")}
        </Button>
      </div>
    </form>
  );
}

export function RequesterCard({
  name,
  email,
  employeeCode,
  jobTitle,
  wing,
  department,
  room,
}: {
  name: string;
  email: string;
  employeeCode?: string | null;
  jobTitle?: string | null;
  wing?: string | null;
  department?: string | null;
  room?: string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <Avatar name={name} />
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium text-foreground">{name}</p>
        <p className="truncate text-[11px] text-muted">
          {[jobTitle, employeeCode].filter(Boolean).join(" · ") || "Employee"}
        </p>
        <p className="mt-1 text-[11px] text-muted">
          {[wing, department, room ? `Room ${room}` : null].filter(Boolean).join(" · ")}
        </p>
        <a href={`mailto:${email}`} className="mt-1 block truncate text-[11px] text-primary hover:underline">
          {email}
        </a>
      </div>
    </div>
  );
}

export function ContinueLink({ href, label }: { href: string; label: string }) {
  return (
    <Button variant="ghost" size="sm" asChild>
      <a href={href}>
        {label} <ArrowUpRight className="size-3.5" />
      </a>
    </Button>
  );
}

export const TicketActionIcons = { AlertTriangle };
