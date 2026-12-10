import { afterAll, describe, expect, it } from "vitest";
import { deleteStoredFile, readStoredFile, resolveStoragePath, saveUpload, UploadError } from "@/lib/storage";

const createdKeys: string[] = [];

afterAll(async () => {
  await Promise.all(createdKeys.map((k) => deleteStoredFile(k)));
});

describe("File upload security", () => {
  it("accepts valid PNG magic bytes and assigns a random storage key", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const file = new File([pngBytes], "../../evil.png", { type: "image/png" });
    const stored = await saveUpload(file);
    createdKeys.push(stored.storageKey);

    expect(stored.storageKey).toMatch(/^[a-f0-9]{40}\.png$/);
    expect(stored.name).toBe("evil.png");
    const readBack = await readStoredFile(stored.storageKey);
    expect(readBack.length).toBe(pngBytes.length);
  });

  it("rejects spoofed MIME types where magic bytes do not match", async () => {
    const fakePdf = new File([Buffer.from("MZ-executable-payload")], "payload.pdf", { type: "application/pdf" });
    await expect(saveUpload(fakePdf)).rejects.toThrow(UploadError);
  });

  it("rejects unsupported executable MIME types", async () => {
    const exe = new File([Buffer.from("echo hi")], "script.sh", { type: "application/x-sh" });
    await expect(saveUpload(exe)).rejects.toThrow(UploadError);
  });

  it("blocks path traversal in storage keys", () => {
    expect(() => resolveStoragePath("../secret.txt")).toThrow(UploadError);
    expect(() => resolveStoragePath("abc.png")).toThrow(UploadError);
  });
});
