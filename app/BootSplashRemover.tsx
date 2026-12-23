"use client";

import { useEffect } from "react";

// Haalt de statische boot-splash (in de root-layout) weg zodra React is gemount.
// Op dat moment rendert SplashGate al z'n eigen (identieke) splash zolang de app
// nog laadt, dus de overgang is naadloos: geen wit scherm, geen flikkering.
export default function BootSplashRemover() {
  useEffect(() => {
    const el = document.getElementById("boot-splash");
    if (el) {
      el.style.transition = "opacity .25s ease";
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 260);
    }
  }, []);
  return null;
}
