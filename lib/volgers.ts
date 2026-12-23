// Volgers-logica: intern tellen we een totaal op, maar in de UI tonen we ze
// ALTIJD per kanaal (nooit opgeteld) als iemand twee kanalen heeft.

/**
 * Zet ingetypte volgers-tekst om naar een HEEL getal. Volgers hebben nooit
 * decimalen, dus punten, komma's en spaties zijn duizend-scheidingstekens en
 * worden genegeerd: "1.669" -> 1669, "24.000" -> 24000, "2,089" -> 2089.
 * Een <input type="number"> deed "1.669" -> 1.669 (punt als decimaal); dat is
 * precies de bug die dit voorkomt.
 */
export function parseVolgers(raw: string | number | null | undefined): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
  const digits = (raw ?? "").replace(/\D/g, "");
  if (!digits) return 0;
  const n = parseInt(digits, 10);
  return Number.isFinite(n) ? n : 0;
}

export function totaalVolgers(ig?: number, tt?: number): number {
  return Math.round(ig || 0) + Math.round(tt || 0);
}

/**
 * Normaliseert een volgers-trio tot hele getallen voordat het wordt opgeslagen.
 * Het totaal is de som van de kanalen; alleen als beide kanalen 0 zijn valt 'ie
 * terug op het losse totaalveld. Dit is het vangnet dat voorkomt dat een oude,
 * gecachete client ooit een decimaal volgersaantal wegschrijft.
 */
export function normaliseerVolgers(
  ig: string | number | null | undefined,
  tt: string | number | null | undefined,
  volgers?: string | number | null | undefined
): { ig: number; tt: number; volgers: number } {
  const igV = parseVolgers(ig);
  const ttV = parseVolgers(tt);
  return { ig: igV, tt: ttV, volgers: igV + ttV > 0 ? igV + ttV : parseVolgers(volgers) };
}

/** "Instagram 24.000 · TikTok 12.000", of alleen het kanaal dat is ingevuld. */
export function perChannelVolgers(ig?: number, tt?: number): string {
  const parts: string[] = [];
  if (ig && ig > 0) parts.push(`Instagram ${ig.toLocaleString("nl-NL")}`);
  if (tt && tt > 0) parts.push(`TikTok ${tt.toLocaleString("nl-NL")}`);
  return parts.join(" · ");
}
