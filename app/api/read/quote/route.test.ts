import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ get: vi.fn(), del: vi.fn() }));
const reader = vi.hoisted(() => ({ readQuote: vi.fn() }));
vi.mock("@vercel/blob", () => blob);
vi.mock("@/lib/reader", () => reader);

const { POST } = await import("./route");

const OWN = "https://ljcef08h2qbjppps.private.blob.vercel-storage.com/quotes/quote-AbC123.pdf";
let address = 0;

function request(body: unknown, ip = `10.0.0.${++address}`): NextRequest {
  return new NextRequest("http://localhost/api/read/quote", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

function pdfStream(): ReadableStream<Uint8Array> {
  return new Response(new Uint8Array([37, 80, 68, 70])).body ?? new ReadableStream();
}

beforeEach(() => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_LjcEf08H2qbjpPPS_secret");
  blob.get.mockResolvedValue({ statusCode: 200, stream: pdfStream() });
  blob.del.mockResolvedValue(undefined);
  reader.readQuote.mockResolvedValue({ kind: "not-a-quote" });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("POST /api/read/quote with an uploaded PDF", () => {
  it("deletes the upload once it has been read", async () => {
    // #given an upload in this project's store
    // #when the route reads it
    await POST(request({ kind: "blob", url: OWN }));
    // #then the reader got the PDF and the blob was deleted
    expect([reader.readQuote.mock.calls[0]?.[0]?.kind, blob.del.mock.calls]).toEqual(["pdf", [[OWN]]]);
  });

  it("deletes the upload when the download fails", async () => {
    // #given a store that errors on download
    blob.get.mockRejectedValue(new Error("network"));
    // #when the route tries to read it
    const response = await POST(request({ kind: "blob", url: OWN }));
    // #then it still deleted the blob and said the upload failed
    expect([response.status, (await response.json()).error, blob.del.mock.calls]).toEqual([502, "upload-failed", [[OWN]]]);
  });

  it("deletes the upload when the caller is rate limited", async () => {
    // #given a caller who has used up their reads
    const ip = "10.9.9.9";
    for (let i = 0; i < 20; i++) await POST(request({ kind: "text", text: "3.5kVA inverter, 2 x 200Ah" }, ip));
    blob.del.mockClear();
    // #when they send an upload
    const response = await POST(request({ kind: "blob", url: OWN }, ip));
    // #then it is refused, never downloaded, and deleted
    expect([response.status, blob.get.mock.calls.length, blob.del.mock.calls]).toEqual([429, 0, [[OWN]]]);
  });

  it("never touches a blob from another store", async () => {
    // #given a URL in someone else's Blob store
    const other = "https://otherstore123.private.blob.vercel-storage.com/quotes/q.pdf";
    // #when it is sent
    const response = await POST(request({ kind: "blob", url: other }));
    // #then the route refuses it without reading or deleting anything
    expect([response.status, blob.get.mock.calls.length, blob.del.mock.calls.length]).toEqual([400, 0, 0]);
  });

  it("refuses uploads when the store isn't configured", async () => {
    // #given no read-write token on the server
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    // #when an upload URL arrives
    const response = await POST(request({ kind: "blob", url: OWN }));
    // #then it is refused without a store call
    expect([response.status, blob.get.mock.calls.length]).toEqual([400, 0]);
  });
});
