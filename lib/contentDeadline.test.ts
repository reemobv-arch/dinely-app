import { describe, it, expect } from "vitest";
import { contentDeadlineUren } from "./contentDeadline";

describe("contentDeadlineUren", () => {
  it("story = 48 uur", () => {
    expect(contentDeadlineUren("1 story")).toBe(48);
    expect(contentDeadlineUren("3 stories")).toBe(48);
  });

  it("reel of TikTok = 72 uur", () => {
    expect(contentDeadlineUren("1 reel")).toBe(72);
    expect(contentDeadlineUren("2 reels")).toBe(72);
    expect(contentDeadlineUren("1 TikTok")).toBe(72);
    expect(contentDeadlineUren("1 video")).toBe(72);
  });

  it("mix met een reel telt als 72 uur", () => {
    expect(contentDeadlineUren("1 reel, 3 stories")).toBe(72);
  });

  it("onbekend/leeg valt terug op 48 uur", () => {
    expect(contentDeadlineUren("")).toBe(48);
    expect(contentDeadlineUren(undefined)).toBe(48);
  });
});
