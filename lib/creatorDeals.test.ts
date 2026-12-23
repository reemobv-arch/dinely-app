import { describe, it, expect } from "vitest";
import { creatorDealsUitContent, creatorRestaurantIdsUitContent } from "./creatorDeals";
import type { Content, Deal } from "./types";

const deal = (o: Partial<Deal>): Deal => ({ id: "d", titel: "Deal", restaurantId: "r", beloningstype: "gratis", bedrag: 0, ...o } as Deal);
const cont = (o: Partial<Content>): Content =>
  ({ restaurantId: "r", dealId: "d", creatorUid: "c", naam: "C", caption: "", media: [], ...o } as Content);

describe("creatorDealsUitContent", () => {
  const deals = {
    d1: deal({ id: "d1", titel: "Lunch", restaurantId: "rA" }),
    d2: deal({ id: "d2", titel: "Diner", restaurantId: "rB" }),
  };

  it("unieke deals uit content, nieuwste eerst, titel uit deals-map", () => {
    const rows = creatorDealsUitContent(
      [
        cont({ dealId: "d1", restaurantId: "rA", createdAt: { seconds: 10 } }),
        cont({ dealId: "d2", restaurantId: "rB", createdAt: { seconds: 20 } }),
        cont({ dealId: "d1", restaurantId: "rA", createdAt: { seconds: 5 } }), // dubbel, ouder
      ],
      deals
    );
    expect(rows.map((r) => r.titel)).toEqual(["Diner", "Lunch"]);
    expect(rows.find((r) => r.dealId === "d1")?.datumSec).toBe(10); // nieuwste behouden
  });

  it("valt terug op caption als de deal onbekend is", () => {
    const rows = creatorDealsUitContent([cont({ dealId: "weg", caption: "Mooie avond" })], deals);
    expect(rows[0].titel).toBe("Mooie avond");
  });
});

describe("creatorRestaurantIdsUitContent", () => {
  it("unieke restaurants, nieuwste eerst", () => {
    const ids = creatorRestaurantIdsUitContent([
      cont({ restaurantId: "rA", createdAt: { seconds: 1 } }),
      cont({ restaurantId: "rB", createdAt: { seconds: 5 } }),
      cont({ restaurantId: "rA", createdAt: { seconds: 9 } }),
    ]);
    expect(ids).toEqual(["rA", "rB"]);
  });
});
