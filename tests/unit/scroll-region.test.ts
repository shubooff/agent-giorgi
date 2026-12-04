import { describe, expect, it } from "vitest";
import { type ScrollBox, scrollsByKeyboard } from "@/lib/ui/scroll-region";

// #177 and D-061: the run timeline's lanes take focus exactly where they scroll. The boxes below are
// the lanes' own, read from a flagged build in the `answer` state: they scroll down at 820 and 390
// (177 px shown of 202) and fit at 1440, where the content reports one pixel more across than the box.

type Overflow = Pick<ScrollBox, "overflowX" | "overflowY">;

const LANES: Overflow = { overflowX: "hidden", overflowY: "auto" };

function box(sizes: Omit<ScrollBox, keyof Overflow>, overflow: Overflow = LANES): ScrollBox {
  return { ...sizes, ...overflow };
}

describe("scrollsByKeyboard", () => {
  it("is true for the lanes at 820 and 390, which scroll down", () => {
    const at820 = box({ clientWidth: 482, scrollWidth: 483, clientHeight: 177, scrollHeight: 202 });
    const at390 = box({ clientWidth: 332, scrollWidth: 333, clientHeight: 177, scrollHeight: 202 });
    expect(scrollsByKeyboard(at820)).toBe(true);
    expect(scrollsByKeyboard(at390)).toBe(true);
  });

  it("is false for the lanes at 1440, which fit", () => {
    const at1440 = box({
      clientWidth: 701,
      scrollWidth: 702,
      clientHeight: 280,
      scrollHeight: 280,
    });
    expect(scrollsByKeyboard(at1440)).toBe(false);
  });

  it("ignores one pixel of overflow, which hides nothing", () => {
    const sizes = { clientWidth: 300, scrollWidth: 301, clientHeight: 177, scrollHeight: 178 };
    const scrolling = { overflowX: "auto", overflowY: "auto" };
    expect(scrollsByKeyboard(box(sizes, scrolling))).toBe(false);
    expect(scrollsByKeyboard(box({ ...sizes, scrollHeight: 179 }, scrolling))).toBe(true);
    expect(scrollsByKeyboard(box({ ...sizes, scrollWidth: 302 }, scrolling))).toBe(true);
  });

  it("counts only an axis the box scrolls on", () => {
    const sizes = { clientWidth: 300, scrollWidth: 400, clientHeight: 177, scrollHeight: 300 };
    expect(scrollsByKeyboard(box(sizes, { overflowX: "hidden", overflowY: "hidden" }))).toBe(false);
    expect(scrollsByKeyboard(box(sizes, { overflowX: "clip", overflowY: "visible" }))).toBe(false);
    expect(scrollsByKeyboard(box(sizes, { overflowX: "scroll", overflowY: "hidden" }))).toBe(true);
    expect(scrollsByKeyboard(box(sizes, { overflowX: "hidden", overflowY: "scroll" }))).toBe(true);
  });

  it("is false for an empty box", () => {
    const empty = { clientWidth: 0, scrollWidth: 0, clientHeight: 0, scrollHeight: 0 };
    expect(scrollsByKeyboard(box(empty, { overflowX: "auto", overflowY: "auto" }))).toBe(false);
  });
});
