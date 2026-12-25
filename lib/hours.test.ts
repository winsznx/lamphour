import { describe, expect, it } from "vitest";
import { hourBlocks } from "./hours";

const hours = (on: number[]): boolean[] => Array.from({ length: 24 }, (_, h) => on.includes(h));

describe("hour blocks", () => {
  it("joins a block across midnight", () => {
    // #given the grid off from 22:00 to 06:00
    const off = hours([22, 23, 0, 1, 2, 3, 4, 5]);
    // #then it is one block from 22 to 30
    expect(hourBlocks(off)).toEqual([[22, 30]]);
  });

  it("keeps separate blocks apart", () => {
    expect(hourBlocks(hours([7, 8, 19, 20]))).toEqual([
      [7, 9],
      [19, 21],
    ]);
  });

  it("treats every hour as one block", () => {
    expect(hourBlocks(hours(Array.from({ length: 24 }, (_, h) => h)))).toEqual([[0, 24]]);
  });

  it("returns nothing when no hour is on", () => {
    expect(hourBlocks(hours([]))).toEqual([]);
  });
});
