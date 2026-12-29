// Next.js client-instrumentatie (browser). Initialiseert Sentry voor de
// frontend zodra er een DSN is; zonder DSN gebeurt er niets.
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({ dsn, tracesSampleRate: 0 });
  // Zodat lib/errorTracking.ts (globalThis.Sentry) ook handmatige captures doorstuurt.
  (globalThis as unknown as { Sentry?: typeof Sentry }).Sentry = Sentry;
}

// Koppelt client-side routewisselingen aan Sentry (no-op zonder DSN).
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
