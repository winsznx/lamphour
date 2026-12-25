import { describe, expect, it } from "vitest";
import { targetSize } from "./images";

describe("photo size", () => {
  it("keeps a photo the model reads as is", () => {
    expect(targetSize(2000, 1500)).toEqual({ width: 2000, height: 1500 });
  });

  it("shrinks a square photo to fit the visual token limit", () => {
    // #given a 2,000 px square, which would be 5,184 visual tokens
    const size = targetSize(2000, 2000);
    // #then it fits within 4,784
    expect(Math.ceil(size.width / 28) * Math.ceil(size.height / 28)).toBeLessThanOrEqual(4784);
  });

  it("caps the long edge of a phone photo at 2,000 px", () => {
    const size = targetSize(3024, 4032);
    expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(2000);
  });
});
