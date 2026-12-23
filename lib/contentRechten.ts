// Contentrechten van een deal: wat mag het restaurant met de content? De creator
// ziet dit vooraf, want het zijn wezenlijk verschillende rechten. Gespiegeld met
// tably-dashboard/lib/contentRechten.ts.

export type ContentRecht = "profiel" | "posten" | "ads";

export const CONTENT_RECHT_UITLEG: Record<ContentRecht, string> = {
  profiel: "Alleen te zien op het Dinely-profiel van het restaurant.",
  posten: "Het restaurant mag je content ook zelf posten (organisch).",
  ads: "Het restaurant mag je content ook als betaalde advertentie gebruiken.",
};

export function contentRechtUitleg(r?: string): string {
  return CONTENT_RECHT_UITLEG[(r as ContentRecht)] ?? CONTENT_RECHT_UITLEG.profiel;
}
