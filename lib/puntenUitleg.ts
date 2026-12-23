// Uitleg-tabel "wat levert hoeveel punten op" voor het niveau-scherm. De waarden
// komen 1-op-1 uit de puntentoekenning in de dashboard-repo (lib/points.ts):
// puntenVoorDeal, puntenVoor (sterren), puntenVoorContent en STATS_PUNTEN.
// Hier als weergave-tabel zodat de app het kan tonen zonder de logica te dupliceren.

export type PuntRegel = { actie: string; punten: string };

// Telt mee voor je NIVEAU (echte samenwerkingen).
export const NIVEAU_PUNTEN: PuntRegel[] = [
  { actie: "Gratis diner afronden", punten: "5" },
  { actie: "Betaalde deal t/m € 100", punten: "7" },
  { actie: "Betaalde deal t/m € 1.000", punten: "10" },
  { actie: "Betaalde deal boven € 1.000", punten: "20" },
  { actie: "Beoordeling van het restaurant", punten: "1 per ster (5 sterren = 7)" },
  { actie: "Content binnen 24 uur plaatsen", punten: "+6" },
  { actie: "Content binnen 48 uur plaatsen", punten: "+3" },
  { actie: "Bereik-bewijs aanleveren", punten: "+10" },
];

// Aparte beloning (BONUS), telt niet mee voor je niveau.
export const BONUS_PUNTEN: PuntRegel[] = [
  { actie: "Een creator uitnodigen (meldt zich aan)", punten: "+15" },
  { actie: "Gast via jouw deel-link (per gast)", punten: "+25" },
  { actie: "Ambassadeur worden van een restaurant", punten: "+50" },
];
