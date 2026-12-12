import { describe, expect, it } from "vitest";
import {
  assetImageUrl,
  decodeAssetImageDataUrl,
  defaultAssetImagePath,
  encodeAssetImageFile,
  validateAssetImageDataUrl,
} from "@/lib/asset-image";
import {
  mergeManufacturerOptions,
  mergeSupplierOptions,
  WELL_KNOWN_BD_SUPPLIERS,
  WELL_KNOWN_MANUFACTURERS,
} from "@/lib/constants";
import { UploadError } from "@/lib/storage";

const VALID_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const VALID_WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

describe("Asset image encoding & validation", () => {
  it("encodes and decodes valid PNG and WebP image files", async () => {
    const png = new File([VALID_PNG], "laptop.png", { type: "image/png" });
    const dataUrl = await encodeAssetImageFile(png);
    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);

    const decoded = decodeAssetImageDataUrl(dataUrl);
    expect(decoded).not.toBeNull();
    expect(decoded?.mimeType).toBe("image/png");
    expect(decoded?.bytes.length).toBe(VALID_PNG.length);

    const webp = new File([VALID_WEBP], "monitor.webp", { type: "image/webp" });
    const webpUrl = await encodeAssetImageFile(webp);
    expect(validateAssetImageDataUrl(webpUrl)).toBe(webpUrl);
  });

  it("rejects spoofed image magic bytes and unsupported MIME types", async () => {
    const fakePng = new File([Buffer.from("<svg><script>alert(1)</script></svg>")], "xss.png", {
      type: "image/png",
    });
    await expect(encodeAssetImageFile(fakePng)).rejects.toThrow(UploadError);

    const svg = new File([Buffer.from("<svg/>")], "logo.svg", { type: "image/svg+xml" });
    await expect(encodeAssetImageFile(svg)).rejects.toThrow(UploadError);

    expect(() => validateAssetImageDataUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).toThrow(UploadError);
  });

  it("builds cache-busted asset image URLs", () => {
    expect(assetImageUrl("asset_1", new Date(1700000000000))).toBe("/api/files/asset-image/asset_1?v=1700000000000");
  });

  it("resolves built-in studio SVG illustrations by model/name and category", () => {
    expect(defaultAssetImagePath("LAPTOP", "Apple MacBook Air M2", "Apple")).toBe("/images/assets/macbook.svg");
    expect(defaultAssetImagePath("STORAGE", "Synology DS920+ NAS", "Synology")).toBe("/images/assets/nas.svg");
    expect(defaultAssetImagePath("PRINTER", "Canon imageRUNNER 2630", "Canon")).toBe("/images/assets/photocopier.svg");
    expect(defaultAssetImagePath("DESKTOP", "Dell OptiPlex Desktop", "Dell")).toBe("/images/assets/desktop.svg");
    expect(defaultAssetImagePath("SWITCH", "Cisco Catalyst 9200 Switch", "Cisco")).toBe("/images/assets/switch.svg");
  });
});

describe("Well-known manufacturers & BD suppliers catalogs", () => {
  it("merges custom manufacturers case-insensitively without duplicating built-in companies", () => {
    const merged = mergeManufacturerOptions(["dell", "  Custom Hardware Corp  ", null, "HP", ""]);
    expect(merged.length).toBe(WELL_KNOWN_MANUFACTURERS.length + 1);
    expect(merged.some((m) => m.name === "Custom Hardware Corp" && m.focus === "Custom")).toBe(true);
    expect(merged.filter((m) => m.name.toLowerCase() === "dell").length).toBe(1);
  });

  it("merges custom suppliers case-insensitively without duplicating built-in BD vendors", () => {
    const merged = mergeSupplierOptions(["star tech ltd.", "  Dhaka Local Vendor  ", null, "Ryans Computers Ltd.", ""]);
    expect(merged.length).toBe(WELL_KNOWN_BD_SUPPLIERS.length + 1);
    expect(merged.some((s) => s.name === "Dhaka Local Vendor" && s.focus === "Custom")).toBe(true);
    expect(merged.filter((s) => s.name.toLowerCase() === "star tech ltd.").length).toBe(1);
  });
});
