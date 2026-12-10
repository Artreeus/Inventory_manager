import { describe, expect, it } from "vitest";
import { z } from "zod";
import { pagination, parseJson, parseMultipart } from "@/lib/api";

describe("API request validation", () => {
  it("normalizes invalid pagination values before querying the database", () => {
    expect(pagination(new URLSearchParams("page=1.5&pageSize=Infinity"))).toEqual({
      page: 1, pageSize: 20, skip: 0, take: 20,
    });
    const large = pagination(new URLSearchParams("page=9007199254740991&pageSize=1000"));
    expect(large.take).toBe(100);
    expect(large.skip).toBeLessThanOrEqual(2_147_483_647);
  });

  it("enforces the JSON limit when Content-Length is absent", async () => {
    const request = new Request("http://localhost/api/tickets", {
      method: "POST",
      body: JSON.stringify("x".repeat(2 * 1024 * 1024)),
    });
    expect(request.headers.has("content-length")).toBe(false);
    await expect(parseJson(request, z.string())).rejects.toMatchObject({ status: 413 });
  });

  it("rejects an oversized multipart body and malformed multipart data", async () => {
    const form = new FormData();
    form.set("file", new File(["a".repeat(1024)], "test.txt"));
    const request = new Request("http://localhost/api/tickets", { method: "POST", body: form });
    await expect(parseMultipart(request, 1024)).rejects.toMatchObject({ status: 413 });
    const malformed = new Request("http://localhost/api/tickets", {
      method: "POST", headers: { "content-type": "multipart/form-data" }, body: "malformed",
    });
    await expect(parseMultipart(malformed, 1024)).rejects.toMatchObject({ status: 400 });
  });
});
