import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_QUOTE_PDF_BYTES, UPLOAD_TOKEN_LIFETIME_MS } from "@/lib/blob";

type BeforeToken = (pathname: string, payload: string | null, multipart: boolean) => Promise<unknown>;
const client = vi.hoisted(() => ({ handleUpload: vi.fn() }));
vi.mock("@vercel/blob/client", () => client);

const { POST } = await import("./route");
let address = 0;

function tokenRequest(pathname: string, multipart = false): NextRequest {
  return new NextRequest("http://localhost/api/blob/token", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": `10.1.0.${++address}` },
    body: JSON.stringify({ type: "blob.generate-client-token", payload: { pathname, multipart, clientPayload: null } }),
  });
}

function issueWith(): void {
  client.handleUpload.mockImplementation(async ({ body, onBeforeGenerateToken }: { body: { payload: { pathname: string; multipart: boolean } }; onBeforeGenerateToken: BeforeToken }) => {
    const policy = await onBeforeGenerateToken(body.payload.pathname, null, body.payload.multipart);
    return { type: "blob.generate-client-token", clientToken: JSON.stringify(policy) };
  });
}

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("POST /api/blob/token", () => {
  it("issues a short-lived token for one PDF under the size cap", async () => {
    // #given a fixed clock and a quote PDF path
    vi.useFakeTimers({ now: 5_000 });
    issueWith();
    // #when a token is asked for
    const response = await POST(tokenRequest("quotes/my_quote.pdf"));
    const policy = JSON.parse((await response.json()).clientToken);
    // #then it allows one PDF, no overwrite, five minutes, under 30 MB
    expect(policy).toEqual({
      allowedContentTypes: ["application/pdf"],
      maximumSizeInBytes: MAX_QUOTE_PDF_BYTES,
      validUntil: 5_000 + UPLOAD_TOKEN_LIFETIME_MS,
      addRandomSuffix: true,
      allowOverwrite: false,
      ttlDays: 1,
    });
  });

  it("refuses a token for anything but a quote PDF", async () => {
    // #given the real policy behind the token
    issueWith();
    // #when a token is asked for another path and for a multipart upload
    const responses = await Promise.all([POST(tokenRequest("photos/x.png")), POST(tokenRequest("quotes/x.pdf", true))]);
    // #then both are refused
    expect(responses.map((r) => r.status)).toEqual([400, 400]);
  });

  it("refuses the upload-completed callback, which this app never asks for", async () => {
    // #given a completion event instead of a token request
    const body = { type: "blob.upload-completed", payload: { blob: { url: "x" }, tokenPayload: null } };
    // #when it is posted
    const response = await POST(new NextRequest("http://localhost/api/blob/token", { method: "POST", body: JSON.stringify(body) }));
    // #then it is refused before any store call
    expect([response.status, client.handleUpload.mock.calls.length]).toEqual([400, 0]);
  });
});
