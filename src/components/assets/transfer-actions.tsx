"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, Loader2, X } from "lucide-react";
import { decideTransferAction } from "@/server/actions/assets";
import type { ActionState } from "@/lib/form";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function TransferDecisionActions({ transferId }: { transferId: string }) {
  const t = useTranslations("assets");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<ActionState | undefined>(undefined);
  const [pending, startTransition] = useTransition();

  function formAction(formData: FormData) {
    startTransition(async () => {
      const next = await decideTransferAction(undefined, formData);
      setState(next);
      if (next.ok) {
        toast.success(next.message ?? "Saved.");
        setOpen(false);
      } else if (!next.fieldErrors) {
        toast.error(next.message ?? "Something went wrong.");
      }
    });
  }

  return (
    <div className="flex items-center gap-1.5">
      <form action={formAction}>
        <input type="hidden" name="transferId" value={transferId} />
        <input type="hidden" name="decision" value="APPROVED" />
        <Button type="submit" size="sm" variant="primary" disabled={pending}>
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
          {tc("approve")}
        </Button>
      </form>

      <Dialog open={open} onOpenChange={setOpen}>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(true)}>
          <X className="size-3.5" /> {tc("reject")}
        </Button>
        <DialogContent>
          <form action={formAction}>
            <input type="hidden" name="transferId" value={transferId} />
            <input type="hidden" name="decision" value="REJECTED" />
            <DialogHeader>
              <DialogTitle>{t("rejectTransfer")}</DialogTitle>
              <DialogDescription>{t("rejectionReason")}</DialogDescription>
            </DialogHeader>
            <DialogBody>
              {state?.message && !state.ok ? (
                <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
              ) : null}
              <div>
                <Label htmlFor={`reject-${transferId}`}>{t("rejectionReason")}</Label>
                <Textarea id={`reject-${transferId}`} name="rejectionReason" rows={3} maxLength={500} />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
                {tc("cancel")}
              </Button>
              <Button type="submit" variant="danger" disabled={pending}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : null}
                {tc("reject")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
