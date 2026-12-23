// Betaalde deals: Dinely houdt 15%, met een minimum van €25 per deal. De creator
// krijgt de rest. Dit is gelijk aan het dashboard, zodat "wat de creator in de app
// ziet = wat de creator uitbetaald krijgt".
export const DINELY_FEE = 0.15;
export const MIN_DEAL_FEE = 25;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Commissie voor Dinely: 15% met een minimum van €25 (nooit meer dan het bedrag). */
export function dinelyFee(bedrag: number): number {
  const b = round2(bedrag || 0);
  return Math.min(b, Math.max(round2(b * DINELY_FEE), MIN_DEAL_FEE));
}

/** Bedrag dat de creator ontvangt (het dealbedrag minus de commissie). */
export function creatorShare(bedrag: number): number {
  return round2(round2(bedrag || 0) - dinelyFee(bedrag));
}

/**
 * Toont deze deal zich als "gratis diner"? Ja bij een gratis deal, én bij een
 * betaalde deal waar de creator netto niets overhoudt (bedrag 0 of zo laag dat
 * de fee alles opslokt) — dan is "€0 + diner" verwarrend.
 */
export function isGratisDiner(beloningstype: "betaald" | "gratis", bedrag: number): boolean {
  return beloningstype !== "betaald" || creatorShare(bedrag) <= 0;
}
