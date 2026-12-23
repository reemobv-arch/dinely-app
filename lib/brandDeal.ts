import type { Deal } from "./types";

// Een restaurant-loze brand-deal (type "eigen" of "online"): die verschijnt als
// losse kaart in de feed met het merk-logo i.p.v. een restaurantfoto, en opent
// een eigen brand-deal-detailpagina (/bd/[id]) i.p.v. een restaurantprofiel.
export function isBrandDeal(d: Pick<Deal, "brandId" | "restaurantId">): boolean {
  return !!d.brandId && !d.restaurantId;
}

// Locatie-label voor een brand-deal: "Online" bij type online, anders adres + stad.
export function brandDealLocatie(
  d: Pick<Deal, "dealType" | "externAdres" | "externeStad">
): string {
  if (d.dealType === "online") return "Online";
  return [d.externAdres, d.externeStad].filter(Boolean).join(", ");
}

// Heeft deze brand-deal een fysiek bezoek (type eigen) of is het puur online?
export function brandDealHeeftBezoek(d: Pick<Deal, "dealType">): boolean {
  return d.dealType !== "online";
}
