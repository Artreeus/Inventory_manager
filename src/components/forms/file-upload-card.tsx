"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Download, FileText, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

export type FileItem = {
  id: string;
  name: string;
  size: number;
  uploadedBy: { name: string };
  createdAtLabel: string;
};

export function FileUploadList({
  uploadUrl,
  downloadKind,
  files,
  canUpload,
  emptyLabel,
}: {
  uploadUrl: string;
  downloadKind: "asset-doc" | "ticket-attachment";
  files: FileItem[];
  canUpload: boolean;
  emptyLabel: string;
}) {
  const tc = useTranslations("common");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(uploadUrl, { method: "POST", body: fd });
      const body = (await res.json()) as { success?: boolean; error?: { message?: string } };
      if (!res.ok || !body.success) {
        toast.error(body.error?.message ?? tc("error"));
        return;
      }
      toast.success(tc("saved"));
      router.refresh();
    } catch {
      toast.error(tc("error"));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      {canUpload ? (
        <div>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.csv,.docx,.xlsx,.pptx"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="w-full"
          >
            {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
            {uploading ? tc("saving") : tc("upload")}
          </Button>
        </div>
      ) : null}

      {files.length === 0 ? (
        <p className="py-2 text-center text-xs text-muted">{emptyLabel}</p>
      ) : (
        <ul className="space-y-2">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-2 rounded-md border border-border p-2">
              <FileText className="size-4 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-medium text-foreground">{file.name}</p>
                <p className="text-[10px] text-muted">
                  {file.uploadedBy.name} · {file.createdAtLabel} · {Math.max(1, Math.round(file.size / 1024))} KB
                </p>
              </div>
              <a
                href={`/api/files/${downloadKind}/${file.id}`}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded border border-border text-muted hover:bg-surface-muted hover:text-foreground"
                title={tc("download")}
              >
                <Download className="size-3.5" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
