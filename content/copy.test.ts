import { describe, expect, it } from "vitest";
import { copy } from "./copy";

function collectStrings(node: unknown, path: string, out: Array<[string, string]>): void {
  if (typeof node === "string") {
    out.push([path, node]);
  } else if (typeof node === "function") {
    const args = Array.from({ length: node.length }, (_, i) => `ARG${i}`);
    const result: unknown = Reflect.apply(node, undefined, args);
    collectStrings(result, `${path}()`, out);
  } else if (Array.isArray(node)) {
    node.forEach((item, i) => collectStrings(item, `${path}[${i}]`, out));
  } else if (node !== null && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) collectStrings(value, `${path}.${key}`, out);
  }
}

const strings: Array<[string, string]> = [];
collectStrings(copy, "copy", strings);

describe("copy", () => {
  it("has strings to check", () => {
    expect(strings.length).toBeGreaterThan(100);
  });

  it.each(strings)("%s keeps to the voice rules", (_path, text) => {
    expect(text).not.toMatch(/\u2014/);
    expect(text).not.toMatch(/\bbeta\b/i);
    expect(text.toLowerCase()).not.toContain("a second opinion on any solar quote");
  });
});
