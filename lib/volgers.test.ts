import { describe, it, expect } from "vitest";
import { totaalVolgers, perChannelVolgers, parseVolgers, normaliseerVolgers } from "./volgers";

describe("volgers", () => {
  it("telt intern het totaal op", () => {
    expect(totaalVolgers(1000, 2000)).toBe(3000);
    expect(totaalVolgers(1000)).toBe(1000);
    expect(totaalVolgers()).toBe(0);
  });

  it("totaal is altijd heel, ook bij per ongeluk opgeslagen kommagetal", () => {
    // Noa-bug: IG stond als 1.669 (decimaal) i.p.v. 1669. Elk kanaal wordt
    // apart afgerond, dus 2 + 2089 = 2091 (nooit een kommagetal).
    expect(totaalVolgers(1.669, 2089)).toBe(2091);
    expect(Number.isInteger(totaalVolgers(1.669, 2089))).toBe(true);
  });

  describe("parseVolgers", () => {
    it("negeert punten/komma's/spaties als duizend-scheiding", () => {
      expect(parseVolgers("1.669")).toBe(1669);
      expect(parseVolgers("24.000")).toBe(24000);
      expect(parseVolgers("2,089")).toBe(2089);
      expect(parseVolgers("1 234 567")).toBe(1234567);
    });
    it("laat kale getallen heel", () => {
      expect(parseVolgers("1669")).toBe(1669);
      expect(parseVolgers(1669)).toBe(1669);
    });
    it("rondt een echt kommagetal af naar heel", () => {
      expect(parseVolgers(1.669)).toBe(2);
      expect(parseVolgers(2089.4)).toBe(2089);
    });
    it("geeft 0 bij lege of onzinnige invoer", () => {
      expect(parseVolgers("")).toBe(0);
      expect(parseVolgers(null)).toBe(0);
      expect(parseVolgers(undefined)).toBe(0);
      expect(parseVolgers("abc")).toBe(0);
    });
    it("negeert een negatief teken (volgers zijn nooit negatief)", () => {
      expect(parseVolgers("-50")).toBe(50);
    });
  });

  describe("normaliseerVolgers (vangnet bij opslaan)", () => {
    it("rondt alles af en telt kanalen op tot het totaal", () => {
      expect(normaliseerVolgers(13822, 1967)).toEqual({ ig: 13822, tt: 1967, volgers: 15789 });
    });
    it("voorkomt een decimaal totaal ook als een oude client kommagetallen doorstuurt", () => {
      // Katya-bug: IG kwam binnen als 13.822 (float) via een gecachete client.
      const r = normaliseerVolgers(13.822, 1967, 1980.822);
      expect(Number.isInteger(r.ig)).toBe(true);
      expect(Number.isInteger(r.tt)).toBe(true);
      expect(Number.isInteger(r.volgers)).toBe(true);
      expect(r.volgers).toBe(r.ig + r.tt);
    });
    it("parset ook string-invoer met duizend-scheiding", () => {
      expect(normaliseerVolgers("13.822", "1.967")).toEqual({ ig: 13822, tt: 1967, volgers: 15789 });
    });
    it("valt terug op het losse totaal als beide kanalen 0 zijn", () => {
      expect(normaliseerVolgers(0, 0, 5000)).toEqual({ ig: 0, tt: 0, volgers: 5000 });
      expect(normaliseerVolgers(null, undefined, undefined)).toEqual({ ig: 0, tt: 0, volgers: 0 });
    });
  });

  it("toont beide kanalen apart, nooit opgeteld", () => {
    expect(perChannelVolgers(1000, 2000)).toBe("Instagram 1.000 · TikTok 2.000");
    expect(perChannelVolgers(1000, 2000)).not.toContain("3.000");
  });

  it("toont alleen het kanaal dat is ingevuld", () => {
    expect(perChannelVolgers(24000, 0)).toBe("Instagram 24.000");
    expect(perChannelVolgers(0, 12000)).toBe("TikTok 12.000");
  });

  it("is leeg als er geen volgers zijn", () => {
    expect(perChannelVolgers(0, 0)).toBe("");
    expect(perChannelVolgers()).toBe("");
  });
});
