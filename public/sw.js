// Service worker DEFINITIEF uitgeschakeld.
//
// Een actieve SW gaf op iOS (PWA + zwakke verbinding) herhaaldelijk "This page
// couldn't load". De SW leverde voor Dinely weinig op (offline-cache, grotendeels
// dubbelop met de normale browser-cache), dus we halen 'm er helemaal uit.
//
// Deze versie onderschept GEEN enkel verzoek (geen fetch-handler), ruimt de oude
// app-caches op en deregistreert zichzelf — rustig, zonder vensters te herladen.
// Bestaande toestellen die nog een oude SW hadden, worden hiermee schoon; nieuwe
// bezoekers krijgen sowieso geen SW (RegisterSW registreert niets meer).
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith("dinely-")).map((k) => caches.delete(k)));
      } catch {
        /* negeer */
      }
      try {
        await self.registration.unregister();
      } catch {
        /* negeer */
      }
    })()
  );
});
