// Next.js server-instrumentatie. Laadt de Sentry-server-init bij het opstarten
// en koppelt de App Router server-fouthook aan Sentry. Zonder DSN is dit inert.
import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.server.config");
  }
}

// Vangt fouten in server components / route handlers (no-op zonder DSN).
export const onRequestError = Sentry.captureRequestError;
