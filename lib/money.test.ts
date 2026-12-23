import { describe, it, expect } from "vitest";
import { creatorShare, dinelyFee, isGratisDiner, DINELY_FEE, MIN_DEAL_FEE } from "./money";

describe("money (15% met minimum €25)", () => {
  it("creator krijgt het bedrag minus de commissie", () => {
    expect(creatorShare(100)).toBe(75); // fee = max(15, 25) = 25
    expect(creatorShare(75)).toBe(50); // fee = 25
    expect(creatorShare(250)).toBe(212.5); // fee = 37.5 (15% > minimum)
    expect(creatorShare(60)).toBe(35); // fee = 25
  });

  it("Dinely-commissie is 15% met een minimum van €25", () => {
    expect(dinelyFee(100)).toBe(25); // 15 < 25 -> minimum
    expect(dinelyFee(75)).toBe(25);
    expect(dinelyFee(250)).toBe(37.5); // 15% > minimum
    expect(MIN_DEAL_FEE).toBe(25);
  });

  it("share + fee telt op tot het bedrag", () => {
    for (const b of [10, 33, 49.99, 120, 250]) {
      expect(creatorShare(b) + dinelyFee(b)).toBeCloseTo(b, 2);
    }
  });

  it("nooit meer commissie dan het bedrag zelf (kleine deals)", () => {
    expect(dinelyFee(10)).toBe(10);
    expect(creatorShare(10)).toBe(0);
  });

  it("gaat netjes om met 0 en ongeldige invoer", () => {
    expect(creatorShare(0)).toBe(0);
    expect(dinelyFee(0)).toBe(0);
    // @ts-expect-error bewust ongeldige invoer
    expect(creatorShare(undefined)).toBe(0);
  });

  it("fee is 15%", () => {
    expect(DINELY_FEE).toBe(0.15);
  });

  it("isGratisDiner: gratis deal is altijd gratis diner", () => {
    expect(isGratisDiner("gratis", 0)).toBe(true);
    expect(isGratisDiner("gratis", 100)).toBe(true);
  });

  it("isGratisDiner: betaalde deal met netto 0 telt als gratis diner", () => {
    expect(isGratisDiner("betaald", 0)).toBe(true); // creatorShare 0
    expect(isGratisDiner("betaald", 10)).toBe(true); // fee slokt alles op
  });

  it("isGratisDiner: betaalde deal met echte vergoeding is niet gratis", () => {
    expect(isGratisDiner("betaald", 30)).toBe(false); // creator krijgt 5
    expect(isGratisDiner("betaald", 100)).toBe(false); // creator krijgt 75
  });
});
