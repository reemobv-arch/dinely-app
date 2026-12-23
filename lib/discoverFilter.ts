// Pure filter-logica voor Ontdek. Los van React/Firebase zodat het testbaar is.
// Vaste (niet data-gestuurde) filteropties: gelegenheid + sfeer.

export type RestaurantFilter = {
  q?: string;
  stad?: string;
  categorie?: string;
  keuken?: string;
  prijs?: string;
  gelegenheid?: string[]; // Diner / Lunch / Borrel
  sfeer?: string[]; // vaste sfeer-filterkeuzes (zie SFEER_FILTER)
  metDeals?: boolean;
};

type FilterRow = {
  id: string;
  naam?: string;
  categorie?: string;
  keuken?: string;
  prijs?: string;
  adres?: string;
  stad?: string;
  gelegenheid?: string; // komma-gescheiden
  sfeer?: string; // komma-gescheiden tags
};
type DealRef = { owner: string; status: string };

// Bij deze categorieën is het type keuken relevant; bij café/bar/koffiezaak niet.
export const KEUKEN_CATEGORIEEN = ["Restaurant", "Bistro", "Brasserie", "Lunchroom"];

export function categorieHeeftKeuken(categorie?: string): boolean {
  if (!categorie) return false;
  return KEUKEN_CATEGORIEEN.some((c) => c.toLowerCase() === categorie.toLowerCase());
}

// Gelegenheid-opties (vast).
export const GELEGENHEDEN = ["Diner", "Lunch", "Borrel"];

// Vaste sfeer-filteropties. Elke keuze matcht op één of meer sfeer-tags die een
// restaurant in z'n profiel kan hebben (zodat de profiel-tags rijker mogen zijn
// dan de filterknoppen).
export const SFEER_FILTER: { key: string; tags: string[] }[] = [
  { key: "Restaurant", tags: ["restaurant"] },
  { key: "DJ/dansen", tags: ["dj", "dansen"] },
  { key: "Bar", tags: ["bar"] },
  { key: "Terras", tags: ["terras"] },
  { key: "Cocktails", tags: ["cocktails"] },
  { key: "Wijn", tags: ["wijn", "wijnbar"] },
  { key: "Luxe", tags: ["luxe"] },
];

function csvTags(csv?: string): string[] {
  return (csv || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}

// Matcht een sfeer-filterkeuze op de tags van een restaurant (één van de
// gekoppelde tags is genoeg).
export function sfeerKeyMatcht(key: string, restaurantTags: string[]): boolean {
  const def = SFEER_FILTER.find((s) => s.key.toLowerCase() === key.toLowerCase());
  const tags = def ? def.tags : [key.toLowerCase()];
  return tags.some((tag) => restaurantTags.includes(tag));
}

export function heeftOpenDeal(restaurantId: string, deals: DealRef[]): boolean {
  return deals.some((d) => d.owner === restaurantId && d.status === "open");
}

export function matchtRestaurant(r: FilterRow, f: RestaurantFilter, deals: DealRef[]): boolean {
  const qq = (f.q ?? "").trim().toLowerCase();
  const ss = (f.stad ?? "").trim().toLowerCase();
  const okQ = !qq || `${r.naam ?? ""} ${r.keuken ?? ""}`.toLowerCase().includes(qq);
  const stadHaystack = `${r.stad ?? ""} ${r.adres ?? ""}`.toLowerCase();
  const okStad = !ss || stadHaystack.includes(ss) || (!r.stad && !r.adres);
  const okCategorie = !f.categorie || (r.categorie ?? "") === f.categorie;
  const okKeuken = !f.keuken || r.keuken === f.keuken;
  const okPrijs = !f.prijs || r.prijs === f.prijs;
  // Gelegenheid: het restaurant moet ALLE gekozen gelegenheden hebben (AND).
  const gel = csvTags(r.gelegenheid);
  const okGelegenheid = !f.gelegenheid || f.gelegenheid.length === 0 || f.gelegenheid.every((g) => gel.includes(g.toLowerCase()));
  // Sfeer: het restaurant moet ALLE gekozen sfeer-keuzes hebben (AND, elk via de koppeling).
  const tags = csvTags(r.sfeer);
  const okSfeer = !f.sfeer || f.sfeer.length === 0 || f.sfeer.every((key) => sfeerKeyMatcht(key, tags));
  const okDeals = !f.metDeals || heeftOpenDeal(r.id, deals);
  return okQ && okStad && okCategorie && okKeuken && okPrijs && okGelegenheid && okSfeer && okDeals;
}

export function filterRestaurants<T extends FilterRow>(
  rows: T[],
  f: RestaurantFilter,
  deals: DealRef[]
): T[] {
  return rows.filter((r) => matchtRestaurant(r, f, deals));
}
