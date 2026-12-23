"use client";

import { useEffect } from "react";

// De app-service-worker is definitief uitgeschakeld. We registreren geen SW meer
// en ruimen een eventuele bestaande app-SW (/sw.js) + z'n caches rustig op, zonder
// te herladen. De push-SW (/firebase-messaging-sw.js) laten we met rust.
export default function RegisterSW() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    try {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) =>
          regs.forEach((r) => {
            const url =
              r.active?.scriptURL || r.waiting?.scriptURL || r.installing?.scriptURL || "";
            if (url.endsWith("/sw.js")) r.unregister();
          })
        )
        .catch(() => {});
    } catch {
      /* negeer */
    }
    try {
      if (typeof caches !== "undefined") {
        caches
          .keys()
          .then((ks) => ks.filter((k) => k.startsWith("dinely-")).forEach((k) => caches.delete(k)))
          .catch(() => {});
      }
    } catch {
      /* negeer */
    }
  }, []);
  return null;
}
