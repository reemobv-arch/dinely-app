"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/appauth";
import { getMyCreator } from "@/lib/appdata";
import { creatorTier, nextTier, TIER_MIN, TIER_LABEL, TIER_COLOR, TIER_ORDER } from "@/lib/tier";
import { NIVEAU_PUNTEN } from "@/lib/puntenUitleg";
import { useT } from "@/lib/i18n";
import BottomNav from "../BottomNav";
import styles from "../mij/mij.module.css";

export default function PuntenPage() {
  const t = useT();
  const { uid } = useApp();
  const [punten, setPunten] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [puntenOpen, setPuntenOpen] = useState(false); // "lees meer": puntentabel

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const cre = await getMyCreator(uid);
      setPunten(cre?.punten ?? 0);
      setBonus(cre?.bonuspunten ?? 0);
    })();
  }, [uid]);

  const tier = creatorTier(punten);
  const next = nextTier(punten);
  const doel = next ? TIER_MIN[next.tier] : TIER_MIN.gold;
  const vorig = tier ? TIER_MIN[tier] : 0;
  const pct = Math.max(4, Math.min(100, Math.round(((punten - vorig) / Math.max(1, doel - vorig)) * 100)));

  return (
    <div className={styles.wrap}>
      <header className={styles.subHead}>
        <Link href="/mij" className={styles.backBtn} aria-label={t("Terug")}>‹</Link>
        <h1 className={styles.subTitle}>{t("Punten & niveau")}</h1>
        <span style={{ width: 40 }} />
      </header>

      <div className={styles.puntenHero}>
        <div className={styles.puntenStar} style={tier ? { color: TIER_COLOR[tier] } : undefined}>★</div>
        <div className={styles.puntenVal}>{punten.toLocaleString("nl-NL")}</div>
        <div className={styles.puntenLbl}>
          {tier ? (
            <span className={styles.tierChip} style={{ color: TIER_COLOR[tier], borderColor: TIER_COLOR[tier] }}>{TIER_LABEL[tier]}</span>
          ) : (
            <span className={styles.tierChip} style={{ color: "var(--muted)", borderColor: "var(--line-2)" }}>{t("Starter")}</span>
          )}
        </div>
        <div className={styles.puntenTrack}>
          <div className={styles.puntenFill} style={{ width: `${pct}%`, background: `linear-gradient(90deg, var(--au-2), var(--au))` }} />
        </div>
        <div className={styles.puntenNext}>
          {next
            ? `${t("Nog")} ${next.over} ${t("punten tot")} ${TIER_LABEL[next.tier]}`
            : t("Je hebt het hoogste niveau bereikt. Blijf top content leveren!")}
        </div>
      </div>

      <div className={styles.tierLadder}>
        {TIER_ORDER.map((tv) => {
          const bereikt = punten >= TIER_MIN[tv];
          return (
            <div key={tv} className={`${styles.tierRow} ${bereikt ? styles.tierRowOn : ""}`}>
              <span className={styles.tierDot} style={bereikt ? { background: TIER_COLOR[tv], borderColor: TIER_COLOR[tv] } : undefined} />
              <span className={styles.tierName}>{TIER_LABEL[tv]}</span>
              <span className={styles.tierMin}>{TIER_MIN[tv]} {t("punten")}</span>
              {bereikt && <span className={styles.tierCheck}>✓</span>}
            </div>
          );
        })}
      </div>

      <div className={styles.puntenInfo}>
        <div className={styles.puntenInfoTitle}>{t("Hoe bouw je je niveau op?")}</div>
        <ul className={styles.puntenList}>
          <li>{t("Elke afgeronde deal levert punten op.")}</li>
          <li>{t("Goede beoordelingen van restaurants tellen extra mee.")}</li>
          <li>{t("Op tijd content en bereik leveren houdt je niveau sterk.")}</li>
        </ul>

        {puntenOpen && (
          <div className={styles.puntTabel}>
            {NIVEAU_PUNTEN.map((r) => (
              <div key={r.actie} className={styles.puntRij}>
                <span className={styles.puntActie}>{t(r.actie)}</span>
                <span className={styles.puntWaarde}>{r.punten}</span>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className={styles.puntMeer}
          onClick={() => setPuntenOpen((o) => !o)}
          aria-expanded={puntenOpen}
        >
          {puntenOpen ? t("Minder") : t("Lees meer: hoeveel levert wat op?")}
          <span aria-hidden>{puntenOpen ? " ▴" : " ▾"}</span>
        </button>

        <p className={styles.puntenSub}>{t("Je niveau laat restaurants zien hoe betrouwbaar je bent. Hoe hoger je niveau, hoe sneller ze je kiezen.")}</p>
      </div>

      {/* Bonuspunten: aparte beloning (referral, reserveringen). Telt NIET mee
          voor je niveau, maar levert credits/voordelen op. */}
      <div className={styles.puntenInfo}>
        <div className={styles.bonusHead}>
          <span className={styles.puntenInfoTitle} style={{ marginBottom: 0 }}>{t("Bonuspunten")}</span>
          <span className={styles.bonusVal}>{bonus.toLocaleString("nl-NL")}</span>
        </div>
        <ul className={styles.puntenList}>
          <li>{t("Nodig een creator uit: +15 bonuspunten zodra die zich aanmeldt.")}</li>
          <li>{t("Reserveringen via jouw deel-link leveren bonuspunten op.")}</li>
        </ul>
        <p className={styles.puntenSub}>{t("Bonuspunten zijn een beloning en verhogen je niveau niet, zodat je niveau altijd je échte samenwerkingen weerspiegelt.")}</p>
      </div>

      <BottomNav />
    </div>
  );
}
