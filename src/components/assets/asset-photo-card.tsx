"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { prepareAssetImage } from "@/lib/client-image";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AssetImage } from "@/components/assets/asset-image";

export function AssetPhotoCard({
  assetId,
  assetName,
  categoryCode,
  categoryName,
  manufacturer,
  initialImageUrl,
  canUpdate,
}: {
  assetId: string;
  assetName: string;
  categoryCode?: string | null;
  categoryName?: string | null;
  manufacturer?: string | null;
  initialImageUrl: string | null;
  canUpdate: boolean;
}) {
  const t = useTranslations("assets");
  const tc = useTranslations("common");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl);
  const [busy, setBusy] = useState(false);

  async function uploadFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const prepared = await prepareAssetImage(file);
      const fd = new FormData();
      fd.append("file", prepared.file);
      const res = await fetch(`/api/assets/${assetId}/image`, { method: "POST", body: fd });
      const body = (await res.json()) as { success?: boolean; data?: { imageUrl?: string }; error?: { message?: string } };
      if (!res.ok || !body.success || !body.data?.imageUrl) {
        toast.error(body.error?.message ?? tc("error"));
        return;
      }
      setImageUrl(body.data.imageUrl);
      toast.success(t("imageUploaded"));
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("error"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function removePhoto() {
    setBusy(true);
    try {
      const res = await fetch(`/api/assets/${assetId}/image`, { method: "DELETE" });
      const body = (await res.json()) as { success?: boolean; error?: { message?: string } };
      if (!res.ok || !body.success) {
        toast.error(body.error?.message ?? tc("error"));
        return;
      }
      setImageUrl(null);
      toast.success(t("imageRemoved"));
      router.refresh();
    } catch {
      toast.error(tc("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle>{t("image")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          onDragOver={(event) => {
            if (canUpdate) event.preventDefault();
          }}
          onDrop={(event) => {
            if (!canUpdate) return;
            event.preventDefault();
            const dropped = event.dataTransfer.files?.[0];
            if (dropped) void uploadFile(dropped);
          }}
          className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-border bg-surface-muted/40"
        >
          <AssetImage
            src={imageUrl}
            alt={assetName}
            categoryCode={categoryCode}
            categoryName={categoryName}
            manufacturer={manufacturer}
            variant="detail"
            className="h-full w-full"
          />
          {busy ? (
            <div className="absolute inset-0 flex items-center justify-center bg-surface/75 backdrop-blur-xs">
              <Loader2 className="size-5 animate-spin text-primary" />
            </div>
          ) : null}
        </div>

        {canUpdate ? (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(event) => void uploadFile(event.target.files?.[0])}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className="flex-1"
              >
                {imageUrl ? <Upload className="size-3.5" /> : <ImagePlus className="size-3.5" />}
                {imageUrl ? t("changeImage") : t("uploadImage")}
              </Button>
              {imageUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => void removePhoto()}
                  className="text-critical hover:text-critical"
                >
                  <Trash2 className="size-3.5" /> {t("removeImage")}
                </Button>
              ) : null}
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
