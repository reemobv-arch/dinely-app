import { describe, it, expect } from "vitest";
import { magTegenvoorstel, tegenvoorstelSamenvatting, leveringNietLeeg } from "./tegenvoorstel";

describe("magTegenvoorstel", () => {
  it("vanaf 10k instagram", () => {
    expect(magTegenvoorstel(10000, 0)).toBe(true);
    expect(magTegenvoorstel(9999, 0)).toBe(false);
  });
  it("of vanaf 20k tiktok", () => {
    expect(magTegenvoorstel(0, 20000)).toBe(true);
    expect(magTegenvoorstel(0, 19999)).toBe(false);
  });
  it("onder beide drempels = nee", () => {
    expect(magTegenvoorstel(5000, 5000)).toBe(false);
    expect(magTegenvoorstel(undefined, undefined)).toBe(false);
  });
});

describe("tegenvoorstelSamenvatting", () => {
  it("prijs", () => {
    expect(tegenvoorstelSamenvatting({ soort: "prijs", bedrag: 1500, status: "pending" })).toBe("€ 1.500");
  });
  it("levering", () => {
    expect(
      tegenvoorstelSamenvatting({ soort: "levering", aantalReels: 2, aantalStories: 3, status: "pending" })
    ).toBe("2 reels, 3 stories");
  });
  it("lege levering", () => {
    expect(tegenvoorstelSamenvatting({ soort: "levering", status: "pending" })).toBe("geen content");
  });
});

describe("leveringNietLeeg", () => {
  it("iets > 0", () => {
    expect(leveringNietLeeg({ aantalPosts: 1 })).toBe(true);
  });
  it("alles 0/leeg", () => {
    expect(leveringNietLeeg({})).toBe(false);
    expect(leveringNietLeeg({ aantalStories: 0, aantalReels: 0 })).toBe(false);
  });
});
