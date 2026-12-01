import { describe, expect, it } from "vitest";
import { personaSchema, startSchema } from "@/contracts/demo";
import { readJson } from "@/server/data/http";

describe("demo contracts", () => {
  it("accepts only the three scoped personas and a strictly empty start body", () => {
    for (const persona of ["guardian", "teacher", "scout"]) {
      expect(personaSchema.parse({ persona })).toEqual({ persona });
    }
    expect(personaSchema.safeParse({ persona: "admin" }).success).toBe(false);
    expect(personaSchema.safeParse({ persona: "scout", workspaceId: "other" }).success).toBe(false);
    expect(startSchema.safeParse({ email: "alias@example.invalid" }).success).toBe(false);
  });

  it("requires UTF-8 JSON and bounds streamed bytes independently of Content-Length", async () => {
    const request = (body: BodyInit, headers: HeadersInit = { "content-type": "application/json" }) =>
      new Request("http://localhost/demo", { method: "POST", headers, body });
    await expect(readJson(request("{}"), startSchema, 2)).resolves.toEqual({});
    await expect(readJson(request("{} "), startSchema, 2)).rejects.toMatchObject({ status: 413 });
    await expect(readJson(request("{"), startSchema)).rejects.toMatchObject({ status: 400 });
    await expect(readJson(request(new Uint8Array([0xff])), startSchema)).rejects.toMatchObject({ status: 400 });
    await expect(readJson(request("{}", { "content-type": "video/mp4" }), startSchema))
      .rejects.toMatchObject({ status: 415 });
  });
});
