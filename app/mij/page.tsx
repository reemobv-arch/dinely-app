"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/appauth";
import {
  listMyApplications,
  listMyAmbassadeurInvites,
  listAllDeals,
  getMyCreator,
} from "@/lib/appdata";
import type { Application, Deal } from "@/lib/types";
import { dealTab } from "@/lib/dealVoortgang";
import { isProfileComplete } from "@/lib/profileGaps";
import { creatorShare } from "@/lib/money";
import { perChannelVolgers } from "@/lib/volgers";
import { creatorTier, nextTier, TIER_LABEL, TIER_COLOR, TIER_MIN } from "@/lib/tier";
import { useT } from "@/lib/i18n";
import BottomNav from "../BottomNav";
import styles from "./mij.module.css";

export default function MijPage() {
  const router = useRouter();
  const t = useT();
  const { session, uid, loading, profile, logout } = useApp();
  const [apps, setApps] = useState<Application[]>([]);
  const [deals, setDeals] = useState<Record<string, Deal>>({});
  const [punten, setPunten] = useState(0);
  const [incompleet, setIncompleet] = useState(false);
  const [ambInvites, setAmbInvites] = useState(0);

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const [mine, d, cre, invs] = await Promise.all([
        listMyApplications(uid),
        listAllDeals(),
        getMyCreator(uid),
        listMyAmbassadeurInvites(uid),
      ]);
      const dmap: Record<string, Deal> = {};
      d.forEach((x) => { if (x.id) dmap[x.id] = x; });
      setDeals(dmap);
      setApps(mine);
      setPunten(cre?.punten ?? 0);
      setAmbInvites(invs.length);
      setIncompleet(
        !isProfileComplete({
          iban: cre?.iban,
          ibanNaam: cre?.ibanNaam,
          instagram: profile.instagram,
          tiktok: profile.tiktok,
        })
      );
    })();
  }, [uid, profile.instagram, profile.tiktok]);

  const initial = (profile.naam || profile.instagram || "?").replace(/[@.]/g, "").slice(0, 1).toUpperCase();
  const isBetaald = (a: Application) => deals[a.dealId]?.beloningstype === "betaald";
  const lopend = apps.filter((a) => dealTab(a, isBetaald(a)) === "lopend").length;
  // Openstaande taak: geaccepteerde deal waar nog content of bereik voor moet.
  const heeftDealTodo = apps.some(
    (a) => a.status === "geaccepteerd" && (!a.contentPosted || !a.reachSubmitted)
  );
  // "Verdiend" = alleen wat écht is uitbetaald (gelijk aan Mijn deals), niet
  // wat nog loopt — anders lijkt de administratie onbetrouwbaar.
  const verdiend = apps.reduce((s, a) => {
    const dd = deals[a.dealId];
    const uitbetaald = a.betaalStatus === "uitbetaald" || a.payoutGedaan === true;
    return s + (uitbetaald && dd && dd.beloningstype === "betaald" ? creatorShare(dd.bedrag) : 0);
  }, 0);

  const tier = creatorTier(punten);
  const next = nextTier(punten);
  const doel = next ? TIER_MIN[next.tier] : TIER_MIN.gold;
  const vorig = tier ? TIER_MIN[tier] : 0;
  const pct = Math.max(4, Math.min(100, Math.round(((punten - vorig) / Math.max(1, doel - vorig)) * 100)));

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <h1 className={styles.title}>{t("Mijn")}</h1>
      </header>

      {/* Profielkaart */}
      <div className={styles.profCard}>
        <div
          className={styles.avatar}
          style={profile.foto ? { backgroundImage: `url(${profile.foto})` } : undefined}
        >
          {!profile.foto && initial}
        </div>
        <div className={styles.pInfo}>
          <div className={styles.pName}>{profile.naam || t("Nog geen profiel")}</div>
          <div className={styles.pMeta}>
            {perChannelVolgers(profile.igVolgers, profile.ttVolgers) ||
              (profile.volgers > 0 ? `${profile.regio || "—"}` : t("Koppel je socials om deals aan te vragen"))}
          </div>
        </div>
        <Link href={profile.naam ? "/profiel" : "/creator"} className={styles.edit}>{profile.naam ? t("Bewerk") : t("Start")}</Link>
      </div>

      {/* Niveau-strip */}
      <Link href="/punten" className={styles.tierBar}>
        <span className={styles.tierBarStar} style={tier ? { color: TIER_COLOR[tier] } : undefined}>★</span>
        <span className={styles.tierBarInfo}>
          <span className={styles.tierBarRow}>
            <b>{punten.toLocaleString("nl-NL")} {t("punten")}</b>
            <span>{next ? `${t("nog")} ${next.over} ${t("tot")} ${TIER_LABEL[next.tier]}` : TIER_LABEL.gold}</span>
          </span>
          <span className={styles.tierBarTrack}><span className={styles.tierBarFill} style={{ width: `${pct}%` }} /></span>
        </span>
      </Link>

      {ambInvites > 0 && (
        <Link href="/ambassadeur" className={styles.ambBanner}>
          <span className={styles.ambStar}>★</span>
          <span>
            {ambInvites === 1 ? t("Je hebt een ambassadeur-uitnodiging") : `${t("Je hebt")} ${ambInvites} ${t("ambassadeur-uitnodigingen")}`}
          </span>
          <span className={styles.ambArrow}>→</span>
        </Link>
      )}

      <div className={styles.secLbl}>{t("Snel naar")}</div>
      <div className={styles.menuList}>
        <Link href="/mijn-deals" className={styles.row}>
          <span className={styles.rowLbl}>
            {t("Mijn deals")}
            {heeftDealTodo && <span className={styles.dot} aria-label={t("Je moet nog iets doen")} />}
          </span>
          <span className={styles.rowRight}>
            <span className={styles.rowVal}>{heeftDealTodo ? t("actie nodig") : `${lopend} ${t("lopend")}`}</span>
            <span className={styles.rowChev}>›</span>
          </span>
        </Link>
        <Link href="/mijn-deals?tab=klaar" className={styles.row}>
          <span className={styles.rowLbl}>{t("Verdiend")}</span>
          <span className={styles.rowRight}>
            <span className={styles.rowVal}>€ {Math.round(verdiend).toLocaleString("nl-NL")}</span>
            <span className={styles.rowChev}>›</span>
          </span>
        </Link>
        <Link href="/punten" className={styles.row}>
          <span className={styles.rowLbl}>{t("Punten & niveau")}</span>
          <span className={styles.rowRight}>
            <span className={styles.rowVal}>{tier ? TIER_LABEL[tier] : t("Starter")}</span>
            <span className={styles.rowChev}>›</span>
          </span>
        </Link>
        <Link href="/uitnodigen" className={styles.row}>
          <span className={styles.rowLbl}>{t("Nodig uit")}</span>
          <span className={styles.rowRight}>
            <span className={styles.rowVal}>+15 {t("bonuspunten")}</span>
            <span className={styles.rowChev}>›</span>
          </span>
        </Link>
        <Link href="/instellingen" className={styles.row}>
          <span className={styles.rowLbl}>
            {t("Instellingen & notificaties")}
            {incompleet && <span className={styles.dot} aria-label={t("Profiel afmaken")} />}
          </span>
          <span className={styles.rowRight}>
            <span className={styles.rowChev}>›</span>
          </span>
        </Link>
      </div>

      <button className={styles.logout} onClick={async () => { logout(); router.replace("/login"); }}>
        {t("Uitloggen")}
      </button>

      <BottomNav />
    </div>
  );
}
