import { describe, it, expect } from "vitest";
import {
  filterRestaurants,
  heeftOpenDeal,
  matchtRestaurant,
  categorieHeeftKeuken,
  sfeerKeyMatcht,
} from "./discoverFilter";

const rows = [
  { id: "a", naam: "Lumen", keuken: "Modern Europees", prijs: "€€€€", adres: "Prinsengracht 210, Amsterdam" },
  { id: "b", naam: "Noir", keuken: "Frans", prijs: "€€€", adres: "Reguliersdwarsstraat 12, Amsterdam" },
  { id: "c", naam: "Pasha", keuken: "Turks", prijs: "€€", adres: "Javastraat 41, Amsterdam" },
];
const deals = [
  { owner: "a", status: "open" },
  { owner: "b", status: "gesloten" },
];

describe("discoverFilter", () => {
  it("geen filters = alles", () => {
    expect(filterRestaurants(rows, {}, deals)).toHaveLength(3);
  });

  it("zoekt op naam en keuken", () => {
    expect(filterRestaurants(rows, { q: "noir" }, deals).map((r) => r.id)).toEqual(["b"]);
    expect(filterRestaurants(rows, { q: "turks" }, deals).map((r) => r.id)).toEqual(["c"]);
  });

  it("filtert op keuken en prijs", () => {
    expect(filterRestaurants(rows, { keuken: "Frans" }, deals).map((r) => r.id)).toEqual(["b"]);
    expect(filterRestaurants(rows, { prijs: "€€" }, deals).map((r) => r.id)).toEqual(["c"]);
  });

  it("'met deals' toont alleen restaurants met een open deal", () => {
    expect(filterRestaurants(rows, { metDeals: true }, deals).map((r) => r.id)).toEqual(["a"]);
  });

  it("combineert filters", () => {
    expect(filterRestaurants(rows, { stad: "amsterdam", keuken: "Turks" }, deals).map((r) => r.id)).toEqual(["c"]);
    expect(filterRestaurants(rows, { q: "zzz" }, deals)).toHaveLength(0);
  });

  it("heeftOpenDeal", () => {
    expect(heeftOpenDeal("a", deals)).toBe(true);
    expect(heeftOpenDeal("b", deals)).toBe(false);
    expect(heeftOpenDeal("c", deals)).toBe(false);
  });

  it("stad matcht op adres, ook zonder adres", () => {
    expect(matchtRestaurant({ id: "x", adres: "" }, { stad: "amsterdam" }, deals)).toBe(true);
    expect(matchtRestaurant({ id: "x", adres: "Rotterdam" }, { stad: "amsterdam" }, deals)).toBe(false);
  });

  it("stad matcht op het aparte stad-veld", () => {
    expect(matchtRestaurant({ id: "x", stad: "Amsterdam", adres: "Kerkstraat 1" }, { stad: "amsterdam" }, deals)).toBe(true);
    expect(matchtRestaurant({ id: "x", stad: "Utrecht", adres: "Kerkstraat 1" }, { stad: "amsterdam" }, deals)).toBe(false);
  });

  it("filtert op categorie", () => {
    const r = { id: "x", categorie: "Bistro" };
    expect(matchtRestaurant(r, { categorie: "Bistro" }, deals)).toBe(true);
    expect(matchtRestaurant(r, { categorie: "Café" }, deals)).toBe(false);
  });

  it("sfeer-filter: matcht via gekoppelde tags, AND over keuzes", () => {
    const r = { id: "x", sfeer: "Terras, DJ, Wijnbar" };
    expect(matchtRestaurant(r, { sfeer: ["Terras"] }, deals)).toBe(true);
    expect(matchtRestaurant(r, { sfeer: ["DJ/dansen"] }, deals)).toBe(true); // matcht op "dj"
    expect(matchtRestaurant(r, { sfeer: ["Wijn"] }, deals)).toBe(true); // matcht op "wijnbar"
    expect(matchtRestaurant(r, { sfeer: ["Terras", "Luxe"] }, deals)).toBe(false); // geen luxe
    expect(matchtRestaurant(r, { sfeer: [] }, deals)).toBe(true);
  });

  it("sfeerKeyMatcht: koppeling DJ/dansen en Wijn", () => {
    expect(sfeerKeyMatcht("DJ/dansen", ["dansen"])).toBe(true);
    expect(sfeerKeyMatcht("DJ/dansen", ["dj"])).toBe(true);
    expect(sfeerKeyMatcht("Wijn", ["wijnbar"])).toBe(true);
    expect(sfeerKeyMatcht("Wijn", ["wijn"])).toBe(true);
    expect(sfeerKeyMatcht("Luxe", ["terras"])).toBe(false);
  });

  it("gelegenheid: restaurant moet ALLE gekozen gelegenheden hebben", () => {
    const r = { id: "x", gelegenheid: "Diner, Lunch" };
    expect(matchtRestaurant(r, { gelegenheid: ["Lunch"] }, deals)).toBe(true);
    expect(matchtRestaurant(r, { gelegenheid: ["Diner", "Lunch"] }, deals)).toBe(true);
    expect(matchtRestaurant(r, { gelegenheid: ["Borrel"] }, deals)).toBe(false);
    expect(matchtRestaurant(r, { gelegenheid: [] }, deals)).toBe(true);
  });

  it("categorieHeeftKeuken: alleen restaurant/bistro/brasserie/lunchroom", () => {
    expect(categorieHeeftKeuken("Restaurant")).toBe(true);
    expect(categorieHeeftKeuken("Bistro")).toBe(true);
    expect(categorieHeeftKeuken("Brasserie")).toBe(true);
    expect(categorieHeeftKeuken("Lunchroom")).toBe(true);
    expect(categorieHeeftKeuken("Café")).toBe(false);
    expect(categorieHeeftKeuken("Bar")).toBe(false);
    expect(categorieHeeftKeuken("Koffiezaak")).toBe(false);
    expect(categorieHeeftKeuken("")).toBe(false);
    expect(categorieHeeftKeuken(undefined)).toBe(false);
  });
});
