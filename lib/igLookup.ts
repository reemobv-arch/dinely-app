import { auth } from "./firebase";
import { parseVolgers } from "./volgers";

// Haalt het volgersaantal van een Instagram-gebruikersnaam op via de dashboard-API
// (Business Discovery). In preview-modus wordt de call nagebootst zodat we de UX
// kunnen tonen zonder Meta-koppeling.

export type IgLookup =
  | { status: "ok"; followers: number; username: string; profilePicUrl?: string }
  | { status: "not-professional" } // persoonlijk/privé account: niet op te halen
  | { status: "unavailable" }; // niet geconfigureerd of fout -> handmatig invullen

/**
 * Deterministisch, plausibel volgersaantal voor PREVIEW-modus (geen echte API).
 * Zelfde handle geeft altijd hetzelfde getal; hoofdletters maken niet uit.
 */
export function demoFollowers(handle: string): number {
  const h = (handle || "").replace(/^@+/, "").toLowerCase().trim();
  if (!h) return 0;
  let hash = 0;
  for (let i = 0; i < h.length; i++) hash = (hash * 31 + h.charCodeAt(i)) >>> 0;
  const base = 1800 + (hash % 118000); // ~1.800 tot ~120.000
  return Math.round(base / 100) * 100; // afronden op honderdtallen
}

export async function lookupInstagram(
  handle: string,
  opts: { preview?: boolean } = {},
): Promise<IgLookup> {
  const clean = (handle || "").trim();
  if (!clean) return { status: "unavailable" };

  if (opts.preview) {
    await new Promise((r) => setTimeout(r, 900)); // nabootsing laadtijd
    const h = clean.replace(/^@+/, "").toLowerCase();
    // één demo-handle die "persoonlijk" is, om die UI-staat te laten zien
    if (h.includes("prive") || h.includes("privé")) return { status: "not-professional" };
    return { status: "ok", followers: demoFollowers(clean), username: h };
  }

  try {
    const base = process.env.NEXT_PUBLIC_DASHBOARD_URL || "https://business.dinely.nl";
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) return { status: "unavailable" };
    const res = await fetch(`${base}/api/instagram/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, handle: clean }),
    });
    const j = await res.json();
    if (!j?.ok) return { status: "unavailable" };
    if (j.professional === false) return { status: "not-professional" };
    return {
      status: "ok",
      followers: parseVolgers(String(j.followersCount ?? 0)),
      username: String(j.username ?? ""),
      profilePicUrl: j.profilePicUrl,
    };
  } catch {
    return { status: "unavailable" };
  }
}
