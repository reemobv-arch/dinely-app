import { describe, it, expect } from "vitest";
import { demoFollowers } from "./igLookup";

describe("demoFollowers", () => {
  it("is deterministisch per handle", () => {
    expect(demoFollowers("noa.eats")).toBe(demoFollowers("noa.eats"));
  });
  it("negeert @ en hoofdletters", () => {
    expect(demoFollowers("@Noa.Eats")).toBe(demoFollowers("noa.eats"));
  });
  it("ligt in een plausibele range en is afgerond op honderdtallen", () => {
    for (const h of ["a", "semproeft", "lisa.amsterdam", "lucky.duck", "x".repeat(30)]) {
      const n = demoFollowers(h);
      expect(n).toBeGreaterThanOrEqual(1800);
      expect(n).toBeLessThanOrEqual(120000);
      expect(n % 100).toBe(0);
    }
  });
  it("lege invoer -> 0", () => {
    expect(demoFollowers("")).toBe(0);
    expect(demoFollowers("@")).toBe(0);
  });
  it("verschillende handles geven (meestal) verschillende getallen", () => {
    const a = demoFollowers("noa.eats");
    const b = demoFollowers("semproeft");
    expect(a).not.toBe(b);
  });
});
