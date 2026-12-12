const MAX_DIMENSION = 1000;
const MAX_CLIENT_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  DESKTOP: "/images/assets/desktop.svg",
  LAPTOP: "/images/assets/laptop.svg",
  PRINTER: "/images/assets/printer.svg",
  SCANNER: "/images/assets/scanner.svg",
  MONITOR: "/images/assets/monitor.svg",
  UPS: "/images/assets/ups.svg",
  ROUTER: "/images/assets/router.svg",
  SWITCH: "/images/assets/switch.svg",
  NETWORK: "/images/assets/access-point.svg",
  SERVER: "/images/assets/server.svg",
  PROJECTOR: "/images/assets/projector.svg",
  PHOTOCOPIER: "/images/assets/photocopier.svg",
  KEYBOARD: "/images/assets/keyboard.svg",
  MOUSE: "/images/assets/mouse.svg",
  STORAGE: "/images/assets/storage.svg",
  OTHER: "/images/assets/rack.svg",
};

/**
 * Resolves a crisp built-in studio SVG illustration matching an asset's
 * specific hardware model/name or category when no custom photo is uploaded.
 */
export function defaultAssetImagePath(
  categoryCode?: string | null,
  assetName?: string | null,
  manufacturer?: string | null,
): string {
  const haystack = `${assetName ?? ""} ${manufacturer ?? ""}`.toLowerCase();
  if (haystack.includes("macbook")) return "/images/assets/macbook.svg";
  if (haystack.includes("nas") || haystack.includes("synology") || haystack.includes("qnap")) {
    return "/images/assets/nas.svg";
  }
  if (haystack.includes("imagerunner") || haystack.includes("copier") || haystack.includes("ricoh")) {
    return "/images/assets/photocopier.svg";
  }
  if (haystack.includes("access point") || haystack.includes("unifi")) {
    return "/images/assets/access-point.svg";
  }
  if (haystack.includes("rack")) return "/images/assets/rack.svg";

  const code = categoryCode?.toUpperCase() ?? "OTHER";
  return CATEGORY_IMAGE_MAP[code] ?? "/images/assets/other.svg";
}

export type PreparedImage = {
  dataUrl: string;
  file: File;
};

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(blob);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Invalid or unreadable image file."));
    img.src = src;
  });
}

/**
 * Compresses and resizes large images in the browser so uploads stay fast and compact
 * while preserving crisp visual quality for inventory cards and detail views.
 */
export async function prepareAssetImage(file: File): Promise<PreparedImage> {
  if (!ACCEPTED_TYPES.has(file.type)) {
    throw new Error("Unsupported image format. Please choose PNG, JPG, WEBP, or GIF.");
  }

  // Keep small GIFs intact so animations aren't stripped.
  if (file.type === "image/gif") {
    if (file.size > MAX_CLIENT_BYTES) {
      throw new Error("GIF images must be under 2 MB.");
    }
    const dataUrl = await readAsDataUrl(file);
    return { dataUrl, file };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    // If image is already small and compact, keep original bytes when under 400 KB.
    if (scale === 1 && file.size <= 400 * 1024) {
      const dataUrl = await readAsDataUrl(file);
      return { dataUrl, file };
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (file.size > MAX_CLIENT_BYTES) {
        throw new Error("Image exceeds the 2 MB limit.");
      }
      const dataUrl = await readAsDataUrl(file);
      return { dataUrl, file };
    }

    ctx.drawImage(img, 0, 0, width, height);

    const preferredMime = file.type === "image/png" ? "image/webp" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), preferredMime, 0.84);
    });

    const finalBlob =
      blob && blob.type.startsWith("image/")
        ? blob
        : await new Promise<Blob | null>((resolve) => canvas.toBlob((r) => resolve(r), "image/jpeg", 0.84));

    if (!finalBlob) {
      throw new Error("Could not process the selected image.");
    }
    if (finalBlob.size > MAX_CLIENT_BYTES) {
      throw new Error("Image is still larger than 2 MB after compression. Please choose a smaller image.");
    }

    const ext = finalBlob.type === "image/webp" ? ".webp" : finalBlob.type === "image/png" ? ".png" : ".jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "asset-image";
    const preparedFile = new File([finalBlob], `${baseName}${ext}`, { type: finalBlob.type });
    const dataUrl = await readAsDataUrl(finalBlob);
    return { dataUrl, file: preparedFile };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
