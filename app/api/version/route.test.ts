import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

describe("the version route", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("names the commit the deployment was built from", async () => {
    // #given a deployment made with its commit
    vi.stubEnv("LAMPHOUR_COMMIT", "abc1234");
    // #when asked
    const body: unknown = await GET().json();
    // #then it answers with that commit
    expect(body).toEqual({ commit: "abc1234" });
  });

  it("says null when the deployment wasn't given one", async () => {
    vi.stubEnv("LAMPHOUR_COMMIT", undefined);
    expect(await GET().json()).toEqual({ commit: null });
  });
});
