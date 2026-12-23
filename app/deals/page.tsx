"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/appauth";
import { coverFoto } from "@/lib/restaurantProfile";
import { adresLabel } from "@/lib/adres";
import { creatorShare, isGratisDiner } from "@/lib/money";
import {
  listAllDeals,
  listRestaurants,
  listMyApplications,
  listMyInvites,
  getMyCreator,
  type PublicRestaurant,
} from "@/lib/appdata";
import type { Deal } from "@/lib/types";
import { showsInFeed } from "@/lib/dealVisibility";
import { isBrandDeal, brandDealLocatie } from "@/lib/brandDeal";
import { useT } from "@/lib/i18n";
import BottomNav from "../BottomNav";
import EmptyState from "../EmptyState";
import styles from "./deals.module.css";

const STATUS: Record<string, { label: string; cls: string }> = {
  wacht: { label: "Aangevraagd", cls: "wacht" },
  geaccepteerd: { label: "Je bent gekozen ✓", cls: "ok" },
  afgewezen: { label: "Deze keer niet", cls: "no" },
};

export default function DealsPage() {
  const router = useRouter();
  const t = useT();
  const { session, uid, loading } = useApp();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [rest, setRest] = useState<Record<string, PublicRestaurant>>({});
  const [statusByDeal, setStatusByDeal] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(true);
  const [approved, setApproved] = useState<boolean | null>(null);
  const [invited, setInvited] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router]);

  useEffect(() => {
    (async () => {
      try {
        const [d, r] = await Promise.all([listAllDeals(), listRestaurants()]);
        // Alle deals tonen (ook gesloten/gepauzeerd), open bovenaan.
        setDeals([...d].sort((a, b) => (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1)));
        const m: Record<string, PublicRestaurant> = {};
        r.forEach((x) => (m[x.id] = x));
        setRest(m);
      } finally {
        setBusy(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const mine = await listMyApplications(uid);
      const s: Record<string, string> = {};
      mine.forEach((a) => {
        if (a.dealId) s[a.dealId] = a.status;
      });
      setStatusByDeal(s);
    })();
    getMyCreator(uid)
      .then((c) => setApproved(c?.status === "approved"))
      .catch(() => setApproved(false));
    listMyInvites(uid).then(setInvited).catch(() => {});
  }, [uid]);

  // In de algemene feed tonen we alleen open deals en invite-only deals waarvoor
  // je bent uitgenodigd. (Op de restaurantpagina zie je invite-only deals wél,
  // maar grijs.)
  const zichtbaar = (d: Deal) => showsInFeed(d, invited);

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <Link href="/start" className={styles.back}>‹</Link>
        <div className={styles.brand}>{t("Deals")}</div>
        <div style={{ width: 30 }} />
      </header>

      {approved === false && (
        <div className={styles.lockNote}>
          {t("Je account wacht op goedkeuring. Je kunt deals alvast bekijken, maar pas reageren zodra je bent goedgekeurd.")}
        </div>
      )}

      <div className={styles.list}>
        {busy ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={styles.deal} aria-hidden>
              <div className={styles.thumb}>
                <span className="sk" style={{ position: "absolute", inset: 0, borderRadius: 0 }} />
              </div>
              <div className={styles.body}>
                <span className="sk" style={{ display: "block", height: 12, width: "30%", marginBottom: 12 }} />
                <span className="sk" style={{ display: "block", height: 20, width: "70%", marginBottom: 14 }} />
                <span className="sk" style={{ display: "block", height: 30, width: "60%", borderRadius: 100 }} />
              </div>
            </div>
          ))
        ) : deals.filter((d) => rest[d.owner] && zichtbaar(d)).length === 0 ? (
          <EmptyState
            icon="✦"
            title={t("Nog geen deals")}
            text={t("Zodra restaurants nieuwe deals plaatsen, verschijnen ze hier. Ontdek intussen restaurants bij jou in de buurt.")}
            actionLabel={t("Ontdek restaurants")}
            actionHref="/discover"
          />
        ) : (
          (() => {
            const zichtbaar_ = deals.filter((d) => (rest[d.owner] || isBrandDeal(d)) && zichtbaar(d));
            const actief = zichtbaar_.filter((d) => d.status === "open");
            const gesloten = zichtbaar_.filter((d) => d.status !== "open");
            const kaart = (d: Deal) => {
              const brand = isBrandDeal(d);
              const r = rest[d.owner];
              const cover = brand ? d.brandLogo || "" : coverFoto(r?.media);
              const st = STATUS[statusByDeal[d.id ?? ""] ?? ""];
              const dicht = d.status !== "open";
              const locked = approved === false;
              const chosen = !locked && statusByDeal[d.id ?? ""] === "geaccepteerd";
              const inner = (
                <>
                  <div
                    className={`${styles.thumb} ${brand ? styles.thumbLogo : ""}`}
                    style={cover ? { backgroundImage: `url(${cover})` } : undefined}
                  >
                    {!cover && <span className={styles.thumbFallback}>{brand ? d.brandNaam || t("Merk") : "Dinely"}</span>}
                    <span className={styles.reward}>
                      {!isGratisDiner(d.beloningstype, d.bedrag) ? `€ ${creatorShare(d.bedrag).toLocaleString("nl-NL")} + ${t("diner")}` : t("Gratis diner")}
                    </span>
                    {dicht && <span className={styles.closedBadge}>{t("Gesloten")}</span>}
                    {!locked && !dicht && <span className={styles.openBadge}>{t("Open")}</span>}
                    {locked && <span className={styles.lockBadge}>🔒 {t("In afwachting")}</span>}
                    {!locked && !dicht && st && <span className={`${styles.status} ${styles[st.cls]}`}>{t(st.label)}</span>}
                  </div>
                  <div className={styles.body}>
                    <div className={styles.rest}>
                      {brand
                        ? [d.brandNaam || t("Merk"), t("Merk")].filter(Boolean).join(" · ")
                        : [r?.naam ?? "Restaurant", r?.categorie].filter(Boolean).join(" · ")}
                    </div>
                    <h3 className={styles.title}>{d.titel}</h3>
                    <div className={styles.meta}>
                      {brand
                        ? brandDealLocatie(d) || t("Online")
                        : [r?.keuken, adresLabel(r?.adres, r?.stad)].filter(Boolean).join(" · ") || "Amsterdam"}
                    </div>
                    <div className={styles.chips}>
                      {(d.eisen ?? []).map((e, i) => (
                        <span key={i} className={styles.chip}>
                          {e.platform} ≥ {e.minVolgers.toLocaleString("nl-NL")}
                        </span>
                      ))}
                      {d.gevraagd && <span className={styles.chip}>{d.gevraagd}</span>}
                    </div>
                  </div>
                </>
              );
              return locked ? (
                <div key={d.id} className={`${styles.deal} ${styles.locked}`} aria-disabled="true">
                  {inner}
                </div>
              ) : (
                <Link key={d.id} href={brand ? `/bd/${d.id}` : `/r/${d.owner}`} className={`${styles.deal} ${chosen ? styles.chosen : ""} ${dicht ? styles.gesloten : ""}`}>
                  {inner}
                </Link>
              );
            };
            return (
              <>
                {actief.length > 0 && (
                  <>
                    <div className={styles.sectieKop}>{t("Actieve deals")}</div>
                    {actief.map(kaart)}
                  </>
                )}
                {gesloten.length > 0 && (
                  <>
                    <div className={`${styles.sectieKop} ${styles.sectieKopDicht}`}>{t("Gesloten deals")}</div>
                    {gesloten.map(kaart)}
                  </>
                )}
              </>
            );
          })()
        )}
      </div>

      <BottomNav />
    </div>
  );
}
