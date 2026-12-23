import type { Content, Deal } from "./types";

// Deal-rijtjes voor het publieke creator-profiel. We leiden ze af uit de
// GEPLAATSTE content van de creator (collectie `content` is publiek leesbaar);
// `applications` is privé (alleen admin). Content bestaat = de deal is gedaan,
// dus dit zijn afgeronde samenwerkingen (in de UI niet klikbaar).

export type CreatorDealRij = {
  dealId: string;
  restaurantId: string;
  titel: string;
  datumSec?: number;
};

// Unieke deals uit de content, nieuwste eerst. Titel uit de deals-map (publiek),
// met fallback op de content-caption als de deal niet (meer) bestaat.
export function creatorDealsUitContent(
  content: Content[],
  dealsById: Record<string, Deal>
): CreatorDealRij[] {
  const perDeal = new Map<string, CreatorDealRij>();
  for (const c of content) {
    if (!c.dealId) continue;
    const bestaand = perDeal.get(c.dealId);
    const sec = c.createdAt?.seconds;
    if (bestaand) {
      if ((sec ?? 0) > (bestaand.datumSec ?? 0)) bestaand.datumSec = sec;
      continue;
    }
    const deal = dealsById[c.dealId];
    perDeal.set(c.dealId, {
      dealId: c.dealId,
      restaurantId: c.restaurantId || deal?.restaurantId || "",
      titel: deal?.titel || c.caption || "Samenwerking",
      datumSec: sec,
    });
  }
  return [...perDeal.values()].sort((a, b) => (b.datumSec ?? 0) - (a.datumSec ?? 0));
}

// Unieke restaurants waar de creator content voor plaatste (nieuwste eerst),
// voor het "werkte samen met"-rijtje.
export function creatorRestaurantIdsUitContent(content: Content[]): string[] {
  const laatste = new Map<string, number>();
  for (const c of content) {
    if (!c.restaurantId) continue;
    const sec = c.createdAt?.seconds ?? 0;
    if (sec >= (laatste.get(c.restaurantId) ?? -1)) laatste.set(c.restaurantId, sec);
  }
  return [...laatste.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}
