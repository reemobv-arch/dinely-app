import { describe, it, expect } from "vitest";
import { isBrandDeal, brandDealLocatie, brandDealHeeftBezoek } from "./brandDeal";

describe("isBrandDeal", () => {
  it("brand zonder restaurant = true", () => {
    expect(isBrandDeal({ brandId: "b1", restaurantId: "" })).toBe(true);
  });
  it("gewone (restaurant) deal = false", () => {
    expect(isBrandDeal({ brandId: "", restaurantId: "r1" })).toBe(false);
    expect(isBrandDeal({ restaurantId: "r1" } as never)).toBe(false);
  });
  it("brand-deal via restaurant (type dinely) = false", () => {
    expect(isBrandDeal({ brandId: "b1", restaurantId: "r1" })).toBe(false);
  });
});

describe("brandDealLocatie", () => {
  it("online -> 'Online'", () => {
    expect(brandDealLocatie({ dealType: "online", externAdres: "x", externeStad: "y" })).toBe("Online");
  });
  it("eigen -> adres + stad", () => {
    expect(brandDealLocatie({ dealType: "eigen", externAdres: "Kerkstraat 1", externeStad: "Amsterdam" })).toBe(
      "Kerkstraat 1, Amsterdam"
    );
  });
  it("eigen zonder adres -> alleen wat er is", () => {
    expect(brandDealLocatie({ dealType: "eigen", externAdres: "", externeStad: "Utrecht" })).toBe("Utrecht");
  });
});

describe("brandDealHeeftBezoek", () => {
  it("online = geen bezoek", () => {
    expect(brandDealHeeftBezoek({ dealType: "online" })).toBe(false);
  });
  it("eigen = wel bezoek", () => {
    expect(brandDealHeeftBezoek({ dealType: "eigen" })).toBe(true);
  });
});
