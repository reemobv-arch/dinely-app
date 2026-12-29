// Sentry server-init. Doet NIETS zolang er geen DSN is gezet, dus de build en
// productie blijven ongewijzigd tot je NEXT_PUBLIC_SENTRY_DSN invult (zie
// STAGING-EN-SENTRY.md). Wordt geladen vanuit instrumentation.ts.
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN;
if (dsn) {
  Sentry.init({ dsn, tracesSampleRate: 0 });
  // Zodat lib/errorTracking.ts (globalThis.Sentry) ook handmatige captures doorstuurt.
  (globalThis as unknown as { Sentry?: typeof Sentry }).Sentry = Sentry;
}
