import { describe, it, expect } from "vitest";
import { straatNummer, stadUit, adresLabel } from "./adres";

describe("straatNummer", () => {
  it("strip postcode na een komma", () => {
    expect(straatNummer("Kleine-Gartmanplantsoen 11-H, 1017 RP")).toBe("Kleine-Gartmanplantsoen 11-H");
  });
  it("strip postcode + plaats zonder komma", () => {
    expect(straatNummer("Damstraat 5 1012 AB Amsterdam")).toBe("Damstraat 5");
  });
  it("laat een schoon adres met rust", () => {
    expect(straatNummer("Haarlemmerdijk 1")).toBe("Haarlemmerdijk 1");
  });
  it("gaat om met lege/ontbrekende invoer", () => {
    expect(straatNummer("")).toBe("");
    expect(straatNummer(undefined)).toBe("");
    expect(straatNummer(null)).toBe("");
  });
  it("komma met plaats erachter", () => {
    expect(straatNummer("Stationsplein 3, 3511 ED Utrecht")).toBe("Stationsplein 3");
  });
});

describe("stadUit", () => {
  it("stad-veld heeft voorrang", () => {
    expect(stadUit("Kleine-Gartmanplantsoen 11-H, 1017 RP", "Amsterdam")).toBe("Amsterdam");
  });
  it("haalt plaats achter de postcode als er geen stad-veld is", () => {
    expect(stadUit("Damstraat 5, 1012 AB Amsterdam")).toBe("Amsterdam");
    expect(stadUit("Stationsplein 3 3511 ED Utrecht")).toBe("Utrecht");
  });
  it("geen stad bekend -> lege string", () => {
    expect(stadUit("Kleine-Gartmanplantsoen 11-H, 1017 RP")).toBe("");
    expect(stadUit("Haarlemmerdijk 1")).toBe("");
    expect(stadUit(undefined, undefined)).toBe("");
  });
});

describe("adresLabel", () => {
  it("straat + stad uit het stad-veld", () => {
    expect(adresLabel("Kleine-Gartmanplantsoen 11-H, 1017 RP", "Amsterdam")).toBe(
      "Kleine-Gartmanplantsoen 11-H · Amsterdam"
    );
  });
  it("zonder stad alleen de straat", () => {
    expect(adresLabel("Haarlemmerdijk 1")).toBe("Haarlemmerdijk 1");
  });
  it("stad uit adres als stad-veld leeg is", () => {
    expect(adresLabel("Damstraat 5, 1012 AB Amsterdam")).toBe("Damstraat 5 · Amsterdam");
  });
});
