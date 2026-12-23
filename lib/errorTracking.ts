// SYNC: gedeelde domeinlogica. Canonieke bron = tably-dashboard/lib/errorTracking.ts.
// Houd dinely-app/lib/errorTracking.ts hieraan identiek (controleer met `npm run drift`).
//
// Lichte foutrapportage-laag. Nu (zonder Sentry) logt dit naar de console, dus
// zichtbaar in de browser en in de Vercel-serverlogs. Zodra Sentry is
// geinstalleerd (zie STAGING-EN-SENTRY.md) zet zijn SDK zichzelf op
// globalThis.Sentry; vanaf dan sturen captureError/captureMessage de fout ook
// daarheen -- zonder dat de aanroepende code verandert. Een no-op-scaffold dus:
// veilig om nu overal aan te roepen, en later meteen actief.

export type Level = "error" | "warning" | "info";

export interface SentryLike {
  captureException?: (error: unknown, hint?: { extra?: Record<string, unknown> }) => void;
  captureMessage?: (message: string, level?: string) => void;
}

// De Sentry-SDK (indien geladen) zet zichzelf op globalThis.Sentry.
export function activeSentry(): SentryLike | null {
  const s = (globalThis as unknown as { Sentry?: SentryLike }).Sentry;
  if (s && (typeof s.captureException === "function" || typeof s.captureMessage === "function")) {
    return s;
  }
  return null;
}

export function captureError(error: unknown, context?: Record<string, unknown>): void {
  const s = activeSentry();
  if (s?.captureException) {
    s.captureException(error, context ? { extra: context } : undefined);
    return;
  }
  console.error("[dinely] fout:", error, context ?? "");
}

export function captureMessage(message: string, level: Level = "info", context?: Record<string, unknown>): void {
  const s = activeSentry();
  if (s?.captureMessage) {
    s.captureMessage(message, level);
    return;
  }
  const log = level === "error" ? console.error : level === "warning" ? console.warn : console.log;
  log("[dinely]", message, context ?? "");
}
