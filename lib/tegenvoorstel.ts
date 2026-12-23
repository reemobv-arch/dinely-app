// Tegenvoorstel: een creator met genoeg bereik mag op een deal een tegenbod doen.
// Dat is OF een ander bedrag OF een andere levering (nooit allebei, nooit de hele
// deal). Het restaurant/merk accepteert of wijst af; alleen die creator krijgt dan
// de aangepaste voorwaarden, de rest van de deal blijft zoals origineel.

import type { Tegenvoorstel } from "./types";
export type { Tegenvoorstel } from "./types";
export type TegenvoorstelSoort = Tegenvoorstel["soort"];

export const IG_DREMPEL = 10000; // vanaf 10k Instagram-volgers
export const TT_DREMPEL = 20000; // of vanaf 20k TikTok-volgers

// Mag deze creator een tegenvoorstel doen? Eén van beide drempels is genoeg.
export function magTegenvoorstel(igVolgers?: number, ttVolgers?: number): boolean {
  return (igVolgers ?? 0) >= IG_DREMPEL || (ttVolgers ?? 0) >= TT_DREMPEL;
}

// Korte samenvatting van een tegenvoorstel voor weergave.
export function tegenvoorstelSamenvatting(tv: Tegenvoorstel): string {
  if (tv.soort === "prijs") {
    return `€ ${(tv.bedrag ?? 0).toLocaleString("nl-NL")}`;
  }
  const delen: string[] = [];
  if ((tv.aantalReels ?? 0) > 0) delen.push(`${tv.aantalReels} reels`);
  if ((tv.aantalStories ?? 0) > 0) delen.push(`${tv.aantalStories} stories`);
  if ((tv.aantalTiktoks ?? 0) > 0) delen.push(`${tv.aantalTiktoks} tiktoks`);
  if ((tv.aantalPosts ?? 0) > 0) delen.push(`${tv.aantalPosts} posts`);
  return delen.join(", ") || "geen content";
}

// Heeft een leverings-tegenvoorstel minstens iets (> 0)?
export function leveringNietLeeg(tv: Pick<Tegenvoorstel, "aantalStories" | "aantalReels" | "aantalTiktoks" | "aantalPosts">): boolean {
  return (tv.aantalStories ?? 0) + (tv.aantalReels ?? 0) + (tv.aantalTiktoks ?? 0) + (tv.aantalPosts ?? 0) > 0;
}
