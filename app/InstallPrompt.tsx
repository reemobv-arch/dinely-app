"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

type BIPEvent = Event & {
  prompt: () => void;
  userChoice: Promise<{ outcome: string }>;
};

// v2: slaat een tijdstempel op i.p.v. een permanente vlag, zodat de prompt na
// een tijdje weer verschijnt als iemand 'm wegklikte maar nog niet installeerde.
// De nieuwe sleutel zorgt dat oude (permanente) vlaggen genegeerd worden.
const DISMISS_KEY = "dinely:install-dismissed-v2";
const SESSION_KEY = "dinely:install-shown"; // 1x per sessie tonen, niet bij elke navigatie
const HERHAAL_NA_MS = 24 * 60 * 60 * 1000; // na wegklikken 1 dag rust, daarna weer

// Pop-up (modal) die helpt de app op het beginscherm te zetten. Verschijnt gecentreerd
// met een donkere waas over het hele scherm, alleen als de app nog niet is geïnstalleerd.
// De gebruiker kiest z'n toestel (iPhone / Android); daarachter staat de uitleg per systeem.
export default function InstallPrompt() {
  const t = useT();
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [show, setShow] = useState(false);
  const [choice, setChoice] = useState<"ios" | "android" | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
    // Al als app op het beginscherm (standalone)? Dan nooit tonen.
    if (standalone) return;
    try {
      // Deze sessie al getoond -> niet opnieuw bij elke navigatie.
      if (sessionStorage.getItem(SESSION_KEY)) return;
      // Recent weggeklikt -> even rust (daarna verschijnt 'ie weer zolang je
      // de app niet op je beginscherm hebt staan).
      const ts = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (ts && Date.now() - ts < HERHAAL_NA_MS) return;
    } catch {
      /* geen storage */
    }

    // Android/Chrome geeft dit signaal; we bewaren het voor de echte install-knop.
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    const timer = setTimeout(() => {
      setShow(true);
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        /* negeer */
      }
    }, 1200);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      clearTimeout(timer);
    };
  }, []);

  function dismiss() {
    setShow(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* negeer */
    }
  }

  async function androidInstall() {
    if (!deferred) return;
    deferred.prompt();
    try {
      await deferred.userChoice;
    } catch {
      /* negeer */
    }
    dismiss();
  }

  if (!show) return null;

  const goldBtn: React.CSSProperties = {
    width: "100%",
    padding: "14px 18px",
    borderRadius: 100,
    fontFamily: "var(--ff-mono,inherit)",
    fontSize: 12,
    letterSpacing: ".12em",
    textTransform: "uppercase",
    fontWeight: 600,
    color: "#20180a",
    background: "linear-gradient(180deg, var(--gold-2,#EDF1F5), var(--gold,#B9C0C9))",
    boxShadow: "0 12px 30px -10px rgba(200,208,218,.55)",
  };
  const stepBox: React.CSSProperties = {
    textAlign: "left",
    fontSize: 14,
    color: "var(--text,#f5f0e7)",
    lineHeight: 1.7,
    background: "var(--bg-2,#202327)",
    border: "1px solid var(--line-2,#3A4046)",
    borderRadius: 14,
    padding: "14px 16px",
  };

  return (
    <div
      onClick={dismiss}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 3000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 22,
        background: "rgba(6,4,3,.72)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={t("Zet Dinely op je beginscherm")}
        style={{
          width: "100%",
          maxWidth: 380,
          background: "linear-gradient(180deg, var(--surface-2,#262A2F), var(--surface,#202327))",
          border: "1px solid var(--gold-dim,#71767E)",
          borderRadius: 22,
          boxShadow: "0 40px 90px -24px rgba(0,0,0,.85)",
          padding: "26px 24px 24px",
          textAlign: "center",
          position: "relative",
          // 15% hoger dan gecentreerd, zodat de uitleg leesbaar blijft wanneer
          // de iOS-deelsheet van onderaf omhoogkomt.
          transform: "translateY(-15vh)",
        }}
      >
        <button
          onClick={dismiss}
          aria-label={t("Sluiten")}
          style={{
            position: "absolute",
            top: 14,
            right: 14,
            width: 30,
            height: 30,
            borderRadius: "50%",
            color: "var(--muted,#b4a797)",
            border: "1px solid var(--line-2,#3A4046)",
            fontSize: 16,
          }}
        >
          ×
        </button>

        <div
          style={{
            fontFamily: "var(--ff-display)",
            fontSize: 22,
            color: "var(--text,#f5f0e7)",
            marginBottom: 6,
          }}
        >
          {t("Zet Dinely op je beginscherm")}
        </div>

        {choice === null && (
          <>
            <p style={{ fontSize: 14, lineHeight: 1.5, color: "var(--muted,#b4a797)", margin: "0 0 20px" }}>
              {t("Open Dinely voortaan als een echte app. Welk toestel heb je?")}
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <DeviceTile label="iPhone" onClick={() => setChoice("ios")} icon={<AppleIcon />} />
              <DeviceTile label="Android" onClick={() => setChoice("android")} icon={<AndroidIcon />} />
            </div>
          </>
        )}

        {choice === "ios" && (
          <>
            <div style={{ margin: "6px auto 16px" }}>
              <AppleIcon size={40} />
            </div>
            <div style={stepBox}>
              <div>
                {t("1. Tik rechtsonderin op")} <b>...</b>
              </div>
              <div>
                {t("2. Tik op")} <b>{t("Deel")}</b>{" "}
                <ShareIosIcon />
              </div>
              <div>
                {t("3. Tik op")} <b>{t("Toon meer")}</b>{" "}
                <ShowMoreIcon />
              </div>
              <div>
                {t("4. Kies")} <b>{t("Zet op beginscherm")}</b>
              </div>
            </div>
            <BackLink onClick={() => setChoice(null)} />
          </>
        )}

        {choice === "android" && (
          <>
            <div style={{ margin: "6px auto 16px" }}>
              <AndroidIcon size={40} />
            </div>
            {deferred ? (
              <button onClick={androidInstall} style={goldBtn}>
                {t("Installeer de app")}
              </button>
            ) : (
              <div style={stepBox}>
                <div>
                  {t("1. Tik rechtsboven op het")} <b>{t("menu")}</b> {t("(⋮)")}
                </div>
                <div>
                  {t("2. Kies")} <b>{t("App installeren")}</b> {t("of")} <b>{t("Toevoegen aan startscherm")}</b>
                </div>
                <div>
                  {t("3. Tik op")} <b>{t("Installeren")}</b>
                </div>
              </div>
            )}
            <BackLink onClick={() => setChoice(null)} />
          </>
        )}
      </div>
    </div>
  );
}

function DeviceTile({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
        padding: "22px 12px",
        borderRadius: 16,
        background: "var(--bg-2,#202327)",
        border: `1px solid ${hover ? "var(--gold,#B9C0C9)" : "var(--line-2,#3A4046)"}`,
        transition: ".18s",
        transform: hover ? "translateY(-2px)" : "none",
      }}
    >
      {icon}
      <span
        style={{
          fontFamily: "var(--ff-mono,inherit)",
          fontSize: 12,
          letterSpacing: ".1em",
          textTransform: "uppercase",
          color: hover ? "var(--gold,#B9C0C9)" : "var(--text,#f5f0e7)",
        }}
      >
        {label}
      </span>
    </button>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <button onClick={onClick} style={{ marginTop: 16, fontSize: 13, color: "var(--muted-2,#867b6c)" }}>
      ‹ {t("Ander toestel")}
    </button>
  );
}

// Het echte iOS-deel-icoon: een vierkantje met een pijl die er bovenuit komt
// (niet alleen een pijltje), zoals in de Safari-werkbalk.
function ShareIosIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--gold,#B9C0C9)"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ verticalAlign: "-3px", margin: "0 1px" }}
    >
      <path d="M12 15V3" />
      <path d="M8 7l4-4 4 4" />
      <path d="M8 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-2" />
    </svg>
  );
}

// "Toon meer"-icoon in de iOS-sheet: een chevron naar beneden (uitklappen).
function ShowMoreIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--gold,#B9C0C9)"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ verticalAlign: "-2px", margin: "0 1px" }}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function AppleIcon({ size = 46 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="var(--text,#f5f0e7)" aria-hidden>
      <path d="M16.365 1.43c0 1.14-.42 2.2-1.12 2.98-.75.84-1.98 1.49-3.02 1.41-.13-1.1.42-2.26 1.09-3 .76-.83 2.06-1.44 3.05-1.39zM20.5 17.02c-.55 1.27-.82 1.84-1.53 2.96-.99 1.57-2.39 3.52-4.12 3.53-1.54.02-1.94-1-4.03-.99-2.09.01-2.53 1.01-4.07.99-1.73-.01-3.05-1.77-4.04-3.34C-.13 16.9-.34 12.02 1.4 9.47c1.02-1.5 2.63-2.38 4.15-2.38 1.55 0 2.52 1 3.8 1 1.24 0 2-1 3.8-1 1.36 0 2.8.74 3.83 2.02-3.36 1.84-2.82 6.64.52 7.91z" />
    </svg>
  );
}

function AndroidIcon({ size = 46 }: { size?: number }) {
  const g = "#7cbb3a";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={g} aria-hidden>
      <path d="M6 9v7a1.5 1.5 0 0 0 1.5 1.5H8V20a1 1 0 1 0 2 0v-2.5h4V20a1 1 0 1 0 2 0v-2.5h.5A1.5 1.5 0 0 0 18 16V9H6zM3.5 9A1.5 1.5 0 0 0 2 10.5v4a1.5 1.5 0 0 0 3 0v-4A1.5 1.5 0 0 0 3.5 9zm17 0A1.5 1.5 0 0 0 19 10.5v4a1.5 1.5 0 0 0 3 0v-4A1.5 1.5 0 0 0 20.5 9zM15.6 3.2l.9-1.3a.3.3 0 1 0-.5-.35l-.94 1.34A6.3 6.3 0 0 0 12 2.2c-1.1 0-2.14.24-3.06.69L8 1.55a.3.3 0 0 0-.5.35l.9 1.3A5.6 5.6 0 0 0 6 8h12a5.6 5.6 0 0 0-2.4-4.8zM9.5 6.2a.7.7 0 1 1 0-1.4.7.7 0 0 1 0 1.4zm5 0a.7.7 0 1 1 0-1.4.7.7 0 0 1 0 1.4z" />
    </svg>
  );
}
