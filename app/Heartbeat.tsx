"use client";

import { useEffect } from "react";
import { useApp } from "@/lib/appauth";
import { touchCreatorActive } from "@/lib/appdata";

const INTERVAL_MS = 90_000; // zachte verversing terwijl de app zichtbaar vooraan staat
const MIN_GAP_MS = 45_000; // nooit vaker dan dit schrijven (debounce)

// Schrijft af en toe een "nu actief"-heartbeat voor de ingelogde creator, zodat
// restaurants/admin kunnen zien of iemand online is.
//
// Bewust heel licht gehouden: dit component verandert NIETS aan de pagina
// (geen DOM, geen <head>, geen overlay). Het schrijft alleen bij echte
// momenten van activiteit — openen, terugkeren naar de app (focus/zichtbaar,
// ook na iOS bfcache) — plus een rustige verversing van 90s zolang de app op de
// voorgrond staat. In de achtergrond gebeurt er niets.
export default function Heartbeat() {
  const { uid, session } = useApp();

  useEffect(() => {
    if (!uid || !session) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    let laatste = 0;

    const beat = () => {
      if (typeof document === "undefined" || document.visibilityState !== "visible") return;
      const nu = Date.now();
      if (nu - laatste < MIN_GAP_MS) return; // debounce: niet te vaak
      laatste = nu;
      touchCreatorActive(uid);
    };

    const start = () => {
      if (timer) return;
      beat();
      timer = setInterval(beat, INTERVAL_MS);
    };
    const stop = () => {
      if (timer) { clearInterval(timer); timer = null; }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") { beat(); start(); }
      else stop();
    };
    const onFocusOrShow = () => { beat(); start(); };

    if (typeof document !== "undefined" && document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocusOrShow);
    window.addEventListener("pageshow", onFocusOrShow); // iOS: terug uit bfcache
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocusOrShow);
      window.removeEventListener("pageshow", onFocusOrShow);
      stop();
    };
  }, [uid, session]);

  return null;
}
