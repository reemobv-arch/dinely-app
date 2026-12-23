import { describe, it, expect } from "vitest";
import { cardTags } from "./cardTags";

describe("cardTags", () => {
  it("geeft categorie, keuken en prijs in vaste volgorde", () => {
    expect(cardTags({ categorie: "Restaurant", keuken: "Italiaans", prijs: "€€" })).toEqual([
      "Restaurant",
      "Italiaans",
      "€€",
    ]);
  });

  it("laat lege en ontbrekende waarden weg", () => {
    expect(cardTags({ categorie: "Bar", keuken: "", prijs: undefined })).toEqual(["Bar"]);
    expect(cardTags({ categorie: null, keuken: "  ", prijs: null })).toEqual([]);
  });

  it("trimt en ontdubbelt", () => {
    expect(cardTags({ categorie: " Café ", keuken: "Café", prijs: "€" })).toEqual(["Café", "€"]);
  });

  it("splitst meerdere keukens in losse pills (op komma, niet op slash)", () => {
    expect(
      cardTags({ categorie: "Restaurant", keuken: "Japans / Sushi, Aziatisch, Fusion", prijs: "€€" })
    ).toEqual(["Restaurant", "Japans / Sushi", "Aziatisch", "€€"]);
  });

  it("beperkt het aantal keukens (standaard 2)", () => {
    expect(cardTags({ keuken: "A, B, C, D" })).toEqual(["A", "B"]);
    expect(cardTags({ keuken: "A, B, C, D" }, 3)).toEqual(["A", "B", "C"]);
  });

  it("geeft een lege lijst bij een leeg object", () => {
    expect(cardTags({})).toEqual([]);
  });
});
