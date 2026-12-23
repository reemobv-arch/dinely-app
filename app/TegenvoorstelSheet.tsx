"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n";
import type { Tegenvoorstel } from "@/lib/types";

// Popup waarmee een creator (met genoeg bereik) een tegenvoorstel doet: OF een
// ander bedrag OF een andere levering (nooit allebei). Verschijnt als bottom-sheet.
export default function TegenvoorstelSheet({
  huidigBedrag,
  bezig,
  onClose,
  onSend,
}: {
  huidigBedrag: number;
  bezig?: boolean;
  onClose: () => void;
  onSend: (tv: Tegenvoorstel) => void;
}) {
  const t = useT();
  const [soort, setSoort] = useState<"" | "prijs" | "levering">("");
  const [bedrag, setBedrag] = useState("");
  const [reels, setReels] = useState(0);
  const [stories, setStories] = useState(0);
  const [tiktoks, setTiktoks] = useState(0);
  const [posts, setPosts] = useState(0);
  const [fout, setFout] = useState("");

  function verstuur() {
    setFout("");
    if (soort === "prijs") {
      const n = Math.round(Number(bedrag.replace(",", ".")) || 0);
      if (n <= 0) {
        setFout(t("Vul een geldig bedrag in."));
        return;
      }
      onSend({ soort: "prijs", bedrag: n, status: "pending" });
    } else if (soort === "levering") {
      if (reels + stories + tiktoks + posts <= 0) {
        setFout(t("Kies minstens één item."));
        return;
      }
      onSend({
        soort: "levering",
        aantalReels: reels,
        aantalStories: stories,
        aantalTiktoks: tiktoks,
        aantalPosts: posts,
        status: "pending",
      });
    }
  }

  return (
    <div onClick={onClose} style={sOverlay}>
      <div onClick={(e) => e.stopPropagation()} style={sSheet} role="dialog" aria-label={t("Tegenvoorstel doen")}>
        <div style={sGrip} />
        <div style={sHead}>
          <b style={{ fontFamily: "var(--ff-display)", fontSize: 20 }}>{t("Tegenvoorstel doen")}</b>
          <button onClick={onClose} aria-label={t("Sluiten")} style={sClose}>✕</button>
        </div>

        {soort === "" && (
          <>
            <p style={sInfo}>{t("Pas óf het bedrag óf je levering aan. Het restaurant kiest of het akkoord gaat.")}</p>
            <button style={sKeuze} onClick={() => setSoort("prijs")}>
              <b>{t("Ander bedrag voorstellen")}</b>
              <span>{t("Stel een eigen vergoeding voor")}</span>
            </button>
            <button style={sKeuze} onClick={() => setSoort("levering")}>
              <b>{t("Andere levering voorstellen")}</b>
              <span>{t("Kies zelf hoeveel content je maakt")}</span>
            </button>
          </>
        )}

        {soort === "prijs" && (
          <>
            <label style={sLabel}>{t("Jouw voorgestelde bedrag (€)")}</label>
            <input
              inputMode="decimal"
              value={bedrag}
              onChange={(e) => setBedrag(e.target.value)}
              placeholder={huidigBedrag ? String(huidigBedrag) : "1500"}
              style={sInput}
              autoFocus
            />
            <span style={sHint}>{t("Huidige vergoeding")}: € {huidigBedrag.toLocaleString("nl-NL")}</span>
          </>
        )}

        {soort === "levering" && (
          <>
            <label style={sLabel}>{t("Wat ga je maken?")}</label>
            {([
              [t("Reels"), reels, setReels],
              [t("Stories"), stories, setStories],
              [t("TikToks"), tiktoks, setTiktoks],
              [t("Posts"), posts, setPosts],
            ] as [string, number, (n: number) => void][]).map(([label, val, set]) => (
              <div key={label} style={sLevRow}>
                <span style={{ fontSize: 14.5 }}>{label}</span>
                <select value={val} onChange={(e) => set(Number(e.target.value))} style={sSelect}>
                  {[0, 1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            ))}
          </>
        )}

        {fout && <div style={sFout}>{fout}</div>}

        {soort !== "" && (
          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button onClick={() => { setSoort(""); setFout(""); }} style={sTerug}>‹ {t("Terug")}</button>
            <button onClick={verstuur} disabled={bezig} style={sVerstuur}>
              {bezig ? t("Versturen…") : `${t("Verstuur")} →`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const sOverlay: React.CSSProperties = { position: "fixed", inset: 0, zIndex: 3000, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(6,4,3,.72)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)" };
const sSheet: React.CSSProperties = { width: "100%", maxWidth: 460, background: "linear-gradient(180deg, var(--surface-2,#262A2F), var(--surface,#202327))", borderTopLeftRadius: 22, borderTopRightRadius: 22, border: "1px solid var(--line-2,#3A4046)", padding: "10px 22px calc(26px + env(safe-area-inset-bottom))", };
const sGrip: React.CSSProperties = { width: 40, height: 4, borderRadius: 100, background: "var(--line-2)", margin: "4px auto 10px" };
const sHead: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 };
const sClose: React.CSSProperties = { width: 30, height: 30, borderRadius: "50%", border: "1px solid var(--line-2)", background: "transparent", color: "var(--muted)", fontSize: 14, cursor: "pointer" };
const sInfo: React.CSSProperties = { fontSize: 14, color: "var(--muted)", lineHeight: 1.5, margin: "0 0 14px" };
const sKeuze: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 4, textAlign: "left", width: "100%", padding: "15px 16px", marginBottom: 10, borderRadius: 14, border: "1px solid var(--line-2)", background: "rgba(255,255,255,.03)", color: "var(--text)", cursor: "pointer" };
const sLabel: React.CSSProperties = { display: "block", fontFamily: "var(--ff-mono)", fontSize: 11, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--muted)", margin: "4px 0 10px" };
const sInput: React.CSSProperties = { width: "100%", background: "rgba(255,255,255,.05)", border: "1px solid var(--line-2)", borderRadius: 11, padding: "13px 15px", color: "var(--text)", fontSize: 16, colorScheme: "dark" };
const sHint: React.CSSProperties = { display: "block", fontSize: 12.5, color: "var(--muted-2)", marginTop: 8 };
const sLevRow: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "9px 0", borderBottom: "1px solid var(--line-2)" };
const sSelect: React.CSSProperties = { background: "rgba(255,255,255,.05)", border: "1px solid var(--line-2)", borderRadius: 10, padding: "8px 12px", color: "var(--text)", fontSize: 15, colorScheme: "dark", minWidth: 70 };
const sFout: React.CSSProperties = { marginTop: 12, fontFamily: "var(--ff-mono)", fontSize: 12.5, color: "var(--crit,#CE7460)" };
const sTerug: React.CSSProperties = { flex: "none", padding: "13px 18px", borderRadius: 100, border: "1px solid var(--line-2)", background: "transparent", color: "var(--muted)", fontSize: 13, cursor: "pointer" };
const sVerstuur: React.CSSProperties = { flex: 1, padding: "14px", borderRadius: 100, border: "none", fontFamily: "var(--ff-mono)", fontSize: 12, letterSpacing: ".1em", textTransform: "uppercase", color: "#20180a", background: "linear-gradient(180deg, var(--gold-2,#E4C67E), var(--gold,#C9A24B))", cursor: "pointer" };
