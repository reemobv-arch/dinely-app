// Hoeveel uur een creator krijgt om de gevraagde content te maken na het bezoek.
// Een story is snel gemaakt (48 uur), maar een reel of TikTok kost meer
// productie, dus die krijgt 72 uur. We leiden het type af uit het 'gevraagd'-
// veld van de deal (bijv. "1 reel, 3 stories" of "1 story").

export function contentDeadlineUren(gevraagd?: string): number {
  const g = (gevraagd || "").toLowerCase();
  // Reel / TikTok / (video) = meer werk -> 72 uur.
  if (g.includes("reel") || g.includes("tiktok") || g.includes("video")) return 72;
  return 48;
}
