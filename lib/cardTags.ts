export type CardTagSource = {
  categorie?: string | null;
  keuken?: string | null;
  prijs?: string | null;
};

/**
 * Losse pills voor de ontdek-kaart: categorie, de losse keukens en de prijs,
 * elk als eigen pill die over de foto zweeft. Het keuken-veld kan meerdere
 * keukens bevatten (komma-gescheiden, bijv. "Japans / Sushi, Aziatisch, Fusion");
 * die splitsen we op komma (niet op de slash, want "Japans / Sushi" is één label).
 * Lege waarden en duplicaten vallen weg, vaste volgorde. Keukens worden beperkt
 * zodat een kaart niet volloopt (standaard maximaal 2).
 */
export function cardTags(r: CardTagSource, maxCuisines = 2): string[] {
  const out: string[] = [];
  const push = (v?: string | null) => {
    const s = (v ?? "").trim();
    if (s && !out.includes(s)) out.push(s);
  };

  push(r.categorie);
  const cuisines = (r.keuken ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, Math.max(0, maxCuisines));
  for (const c of cuisines) push(c);
  push(r.prijs);

  return out;
}
