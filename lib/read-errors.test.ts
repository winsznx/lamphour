import { describe, expect, it } from "vitest";
import { classifyApiError } from "./read-errors";

describe("classifyApiError", () => {
  it("calls a broken image an unsupported file", () => {
    // #given what the API said for an image it could not decode
    const facts = { status: 400, code: null, message: "input_image image_url unsupported image format: unknown" };
    // #when it is classified
    // #then the file type is named as the problem
    expect(classifyApiError(facts)).toBe("unsupported-file");
  });

  it("calls a corrupt PDF an unsupported file", () => {
    // #given what the API said for a corrupt PDF
    const facts = { status: 400, code: "invalid_file", message: "The file you uploaded is badly formatted or corrupted." };
    // #when it is classified
    // #then the file is named as the problem
    expect(classifyApiError(facts)).toBe("unsupported-file");
  });

  it("does not blame the file for any other bad request", () => {
    // #given a bad request that has nothing to do with the file
    const facts = { status: 400, code: "invalid_value", message: "Invalid value for 'reasoning.effort'." };
    // #when it is classified
    // #then the request is named as rejected
    expect(classifyApiError(facts)).toBe("rejected");
  });

  it("names a size refusal as too large", () => {
    // #given the API refusing an oversized input
    const facts = { status: 400, code: null, message: "Image exceeds the maximum size allowed." };
    // #when it is classified
    // #then size is named
    expect(classifyApiError(facts)).toBe("too-large");
  });

  it("calls a missing model or key a site setup problem", () => {
    // #given the API not knowing the model
    const facts = { status: 404, code: "model_not_found", message: "The model `gpt-nope` does not exist." };
    // #when it is classified
    // #then it is the site's setup, not the person's file
    expect(classifyApiError(facts)).toBe("not-configured");
  });

  it("separates an empty account from a busy one", () => {
    // #given the two kinds of 429
    const quota = { status: 429, code: "insufficient_quota", message: "You exceeded your current quota." };
    const busy = { status: 429, code: "rate_limit_exceeded", message: "Rate limit reached." };
    // #when they are classified
    // #then only the busy one says to wait
    expect([classifyApiError(quota), classifyApiError(busy)]).toEqual(["not-configured", "rate-limited"]);
  });

  it("calls a server failure unavailable", () => {
    // #given a 503 from the API
    const facts = { status: 503, code: null, message: "Service unavailable" };
    // #when it is classified
    // #then the reader is named as down
    expect(classifyApiError(facts)).toBe("model-unavailable");
  });
});
