import { describe, expect, it } from "vitest";
import { isQuoteBlobUrl, MAX_QUOTE_PDF_BYTES, quoteUploadPolicy, storeIdFromToken, UPLOAD_TOKEN_LIFETIME_MS } from "./blob";

const STORE = "LjcEf08H2qbjpPPS";
const OWN = "https://ljcef08h2qbjppps.private.blob.vercel-storage.com/quotes/quote-AbC123.pdf";

describe("storeIdFromToken", () => {
  it("reads the store id out of a read-write token", () => {
    // #given a token in Vercel's format
    // #when the store id is read
    // #then it is the third part
    expect(storeIdFromToken(`vercel_blob_rw_${STORE}_secretpart`)).toBe(STORE);
  });

  it("refuses anything that isn't a read-write token", () => {
    // #given a missing token and one of another shape
    // #when they are read
    // #then neither gives a store
    expect([storeIdFromToken(undefined), storeIdFromToken("eyJ2IjoidjIifQ")]).toEqual([null, null]);
  });
});

describe("isQuoteBlobUrl", () => {
  it("accepts a quote PDF in this project's private store", () => {
    // #given an upload URL from this store
    // #when it is checked
    // #then it passes
    expect(isQuoteBlobUrl(OWN, STORE)).toBe(true);
  });

  it("refuses another store, even another Vercel Blob store", () => {
    // #given URLs on other Blob hosts
    const others = [
      "https://otherstore123.private.blob.vercel-storage.com/quotes/q.pdf",
      "https://ljcef08h2qbjppps.public.blob.vercel-storage.com/quotes/q.pdf",
      "https://ljcef08h2qbjppps.private.blob.vercel-storage.com.evil.example/quotes/q.pdf",
    ];
    // #when they are checked
    // #then all are refused
    expect(others.map((u) => isQuoteBlobUrl(u, STORE))).toEqual([false, false, false]);
  });

  it("refuses plain http, a port, credentials and paths outside quotes", () => {
    // #given URLs on the right host with the wrong shape
    const wrong = [
      OWN.replace("https:", "http:"),
      OWN.replace(".com/", ".com:8443/"),
      OWN.replace("https://", "https://user:pw@"),
      OWN.replace("/quotes/", "/other/"),
      OWN.replace(".pdf", ".html"),
      "https://ljcef08h2qbjppps.private.blob.vercel-storage.com/quotes/%2E%2E/secret.pdf",
      "not a url",
    ];
    // #when they are checked
    // #then every one is refused
    expect(wrong.map((u) => isQuoteBlobUrl(u, STORE))).toEqual(wrong.map(() => false));
  });
});

describe("quoteUploadPolicy", () => {
  it("issues a five-minute token for one PDF under 30 MB that expires in the store after a day", () => {
    // #given a quote PDF path
    // #when the policy is made at a fixed time
    const policy = quoteUploadPolicy("quotes/my_quote.pdf", false, 1_000);
    // #then it allows only that
    expect(policy).toEqual({
      allowedContentTypes: ["application/pdf"],
      maximumSizeInBytes: MAX_QUOTE_PDF_BYTES,
      validUntil: 1_000 + UPLOAD_TOKEN_LIFETIME_MS,
      addRandomSuffix: true,
      allowOverwrite: false,
      ttlDays: 1,
    });
  });

  it("refuses other paths, other file types and multipart uploads", () => {
    // #given requests the app never makes
    const refused = [
      quoteUploadPolicy("photos/x.pdf", false, 0),
      quoteUploadPolicy("quotes/x.exe", false, 0),
      quoteUploadPolicy("quotes/../x.pdf", false, 0),
      quoteUploadPolicy("quotes/x.pdf", true, 0),
    ];
    // #when policies are made
    // #then none is issued
    expect(refused).toEqual([null, null, null, null]);
  });
});
