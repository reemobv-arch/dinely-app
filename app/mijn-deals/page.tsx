"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/appauth";
import { coverFoto } from "@/lib/restaurantProfile";
import {
  listMyApplications,
  listAllDeals,
  listRestaurants,
  wijzigBezoek,
  getMyCreator,
} from "@/lib/appdata";
import type { Application, Deal } from "@/lib/types";
import { todayISO, formatDatumTijd } from "@/lib/format";
import { dealVoortgang, dealTab, VOORTGANG_STAPPEN, VOORTGANG_LABELS, volgendeStap, dealStatusLabel, korteStap } from "@/lib/dealVoortgang";
import { reachBeschikbaar } from "@/lib/reachWindow";
import { contentDeadlineUren } from "@/lib/contentDeadline";
import { creatorShare, isGratisDiner } from "@/lib/money";
import { useT } from "@/lib/i18n";
import BottomNav from "../BottomNav";
import EmptyState from "../EmptyState";
import styles from "../mij/mij.module.css";


export default function MijnDealsPage() {
  const router = useRouter();
  const t = useT();
  const { session, uid, loading } = useApp();
  // IBAN (gemaskeerd getoond bij de uitbetaal-info).
  const [iban, setIban] = useState("");
  useEffect(() => {
    if (uid) getMyCreator(uid).then((c) => setIban(c?.iban || "")).catch(() => {});
  }, [uid]);
  const ibanEind = iban ? iban.replace(/\s+/g, "").slice(-4) : "";
  const [apps, setApps] = useState<Application[]>([]);
  const [deals, setDeals] = useState<Record<string, Deal>>({});
  const [rest, setRest] = useState<Record<string, string>>({});
  const [restMeta, setRestMeta] = useState<Record<string, { stad?: string; foto?: string }>>({});
  const [tab, setTab] = useState<"lopend" | "aangevraagd" | "klaar">("lopend");
  const [openVp, setOpenVp] = useState<Set<string>>(new Set()); // uitgeklapte voortgang per deal
  const toggleVp = (id?: string) =>
    setOpenVp((prev) => {
      const n = new Set(prev);
      if (!id) return n;
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  // Samengevouwen dealkaarten: klap details uit per deal.
  const [openDeal, setOpenDeal] = useState<Set<string>>(new Set());
  const toggleDeal = (id?: string) =>
    setOpenDeal((prev) => {
      const n = new Set(prev);
      if (!id) return n;
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const [editDatum, setEditDatum] = useState<string | null>(null);
  const [nieuweDatum, setNieuweDatum] = useState("");
  const [nieuweTijd, setNieuweTijd] = useState("");
  const [busy, setBusy] = useState(true);
  const [origin, setOrigin] = useState("https://app.dinely.nl");
  const [copied, setCopied] = useState<string | null>(null);

  // Begin-tab uit de query (bijv. de "Verdiend"-tegel opent ?tab=klaar).
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get("tab");
      if (q === "aangevraagd" || q === "klaar" || q === "lopend") setTab(q);
      setOrigin(window.location.origin);
    } catch {
      /* geen query */
    }
  }, []);

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      setBusy(true);
      try {
        const [mine, d, r] = await Promise.all([
          listMyApplications(uid),
          listAllDeals(),
          listRestaurants(),
        ]);
        const dmap: Record<string, Deal> = {};
        d.forEach((x) => { if (x.id) dmap[x.id] = x; });
        const rmap: Record<string, string> = {};
        const rmeta: Record<string, { stad?: string; foto?: string }> = {};
        r.forEach((x) => {
          rmap[x.id] = x.naam;
          rmeta[x.id] = { stad: x.stad, foto: coverFoto(x.media) ?? undefined };
        });
        setDeals(dmap);
        setRest(rmap);
        setRestMeta(rmeta);
        setApps(mine.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)));
      } finally {
        setBusy(false);
      }
    })();
  }, [uid]);

  async function saveDatum(a: Application) {
    if (!a.id || !nieuweDatum || !nieuweTijd) return;
    await wijzigBezoek(a.id, nieuweDatum, nieuweTijd);
    setApps((p) =>
      p.map((x) =>
        x.id === a.id
          ? { ...x, bezoekDatum: nieuweDatum, bezoekTijd: nieuweTijd, datumGewijzigd: true, bezoekBevestigd: false }
          : x
      )
    );
    setEditDatum(null);
    setNieuweDatum("");
    setNieuweTijd("");
  }

  async function copyLink(code: string) {
    try {
      await navigator.clipboard.writeText(`${origin}/b/${code}`);
      setCopied(code);
      setTimeout(() => setCopied((c) => (c === code ? null : c)), 1800);
    } catch {
      /* clipboard kan geblokkeerd zijn */
    }
  }

  const acceptedApps = apps.filter((a) => a.status === "geaccepteerd");
  // "Totaal verdiend" = alleen wat écht is uitbetaald, niet wat nog loopt.
  const verdiend = apps.reduce((s, a) => {
    const d = deals[a.dealId];
    const uitbetaald = a.betaalStatus === "uitbetaald" || a.payoutGedaan === true;
    return s + (uitbetaald && d && d.beloningstype === "betaald" ? creatorShare(d.bedrag) : 0);
  }, 0);

  const isBetaald = (a: Application) => {
    const d = deals[a.dealId];
    return d ? !isGratisDiner(d.beloningstype, d.bedrag) : false;
  };
  const lopend = apps.filter((a) => dealTab(a, isBetaald(a)) === "lopend");
  const aangevraagd = apps.filter((a) => dealTab(a, isBetaald(a)) === "aangevraagd");
  const klaar = apps.filter((a) => dealTab(a, isBetaald(a)) === "klaar");
  const lijst = tab === "lopend" ? lopend : tab === "aangevraagd" ? aangevraagd : klaar;

  return (
    <div className={styles.wrap}>
      <header className={styles.subHead}>
        <Link href="/mij" className={styles.backBtn} aria-label={t("Terug")}>‹</Link>
        <h1 className={styles.subTitle}>{t("Mijn deals")}</h1>
        <span style={{ width: 40 }} />
      </header>

      {/* All-time cijfers (informatief, geen tabs) — bewust rustig/secundair,
          zodat de actie per deal en de filters de aandacht krijgen. */}
      <div className={`${styles.stats} ${styles.statsQuiet}`}>
        <div className={styles.stat}>
          <b>{apps.length}</b><span>{t("Totaal aangevraagd")}</span>
        </div>
        <div className={styles.stat}>
          <b>{acceptedApps.length}</b><span>{t("Geaccepteerd")}</span>
        </div>
        <div className={styles.stat}>
          <b>{klaar.length}</b><span>{t("Afgerond")}</span>
        </div>
        <div className={styles.stat}>
          <b style={{ fontWeight: 700, fontFamily: "var(--ff-body)" }}>€ {Math.round(verdiend).toLocaleString("nl-NL")}</b><span>{t("Totaal verdiend")}</span>
        </div>
      </div>

      {/* Filter-tabs op de actuele lijst */}
      <div className={styles.dealTabs}>
        {([
          ["lopend", "Actief", lopend.length],
          ["aangevraagd", "In afwachting", aangevraagd.length],
          ["klaar", "Afgerond", klaar.length],
        ] as const).map(([key, label, n]) => (
          <button
            key={key}
            type="button"
            className={`${styles.dealTab} ${tab === key ? styles.dealTabOn : ""}`}
            onClick={() => setTab(key)}
          >
            {t(label)} · {n}
          </button>
        ))}
      </div>

      {busy ? (
        <div className={styles.subtle}>{t("Laden…")}</div>
      ) : lijst.length === 0 ? (
        <EmptyState
          icon={tab === "klaar" ? "◔" : "✦"}
          title={tab === "lopend" ? t("Geen lopende deals") : tab === "aangevraagd" ? t("Geen openstaande aanvragen") : t("Nog niets afgerond")}
          text={tab === "aangevraagd" ? t("Vind een deal die bij je past en vraag 'm aan in een tik.") : t("Zodra je een deal doet, verschijnt 'ie hier.")}
          actionLabel={tab === "aangevraagd" ? t("Naar deals") : undefined}
          actionHref={tab === "aangevraagd" ? "/deals" : undefined}
        />
      ) : (
        <div className={styles.list}>
          {lijst.map((a) => {
            const deal = deals[a.dealId];
            const meta = restMeta[a.restaurantId];
            // Alleen een deal met echte netto-vergoeding kent een uitbetaal-stap.
            // Een "gratis diner" (of €0 netto) is klaar zodra het bereik binnen is.
            const betaaldDeal = deal ? !isGratisDiner(deal.beloningstype, deal.bedrag) : false;
            const vp = dealVoortgang(a, betaaldDeal);
            const creatorKlaar = !!a.contentPosted && !!a.reachSubmitted;
            const korting = deal?.kortingPct ?? 20;
            // Geaccepteerd prijs-tegenvoorstel? Dan geldt het afgesproken bedrag.
            const tvOk = a.tegenvoorstel && a.tegenvoorstel.status === "geaccepteerd";
            const beloning =
              tvOk && a.tegenvoorstel!.soort === "prijs" && typeof a.tegenvoorstel!.bedrag === "number"
                ? `€ ${a.tegenvoorstel!.bedrag.toLocaleString("nl-NL")}`
                : deal && !isGratisDiner(deal.beloningstype, deal.bedrag)
                  ? `€ ${creatorShare(deal.bedrag).toLocaleString("nl-NL")}`
                  : t("Gratis diner");
            const editing = editDatum === a.id;
            const isOpen = openDeal.has(a.id ?? "");
            // Jouw zet? Rood bolletje bij elke deal waar nog content of bereik voor moet.
            const heeftZet = a.status === "geaccepteerd" && (!a.contentPosted || !a.reachSubmitted);
            // De ENE actie die de creator nu moet doen — zichtbaar op de ingeklapte
            // kaart, zodat "wat moet ik nu?" meteen duidelijk is. null = niets te
            // doen (wachten op restaurant / bezoek / 48u-venster).
            const act: { label: string; href: string } | null =
              a.status !== "geaccepteerd"
                ? null
                : !a.contentPosted
                  ? { label: "Upload je content", href: `/content/${a.id}` }
                  : !a.reachSubmitted && reachBeschikbaar(a.contentPosted, a.contentPostedAt?.seconds)
                    ? { label: "Deel je bereik", href: `/bereik/${a.id}` }
                    : null;
            return (
              <div key={a.id} className={styles.dealCard2} style={{ position: "relative" }}>
                {heeftZet && (
                  <span
                    aria-label={t("Jouw zet")}
                    style={{ position: "absolute", top: -6, left: -6, width: 16, height: 16, borderRadius: "50%", background: "#e2544a", border: "3px solid var(--bg, #0B0C0D)", zIndex: 2 }}
                  />
                )}
                <button
                  type="button"
                  className={styles.dc2Head}
                  style={{ width: "100%", textAlign: "left", background: "none", border: 0, cursor: "pointer" }}
                  onClick={() => toggleDeal(a.id)}
                  aria-expanded={isOpen}
                >
                  <span
                    className={styles.dc2Cover}
                    style={meta?.foto ? { backgroundImage: `url(${meta.foto})` } : undefined}
                  >
                    {!meta?.foto && "Dine"}
                  </span>
                  <div className={styles.dc2Info}>
                    <div className={styles.dc2Title}>{deal?.titel ?? "Deal"}</div>
                    <div className={styles.dc2Rest}>
                      {rest[a.restaurantId] ?? "Restaurant"}
                      {meta?.stad ? ` · ${meta.stad}` : ""}
                    </div>
                    {/* Bezoekmoment direct op de ingeklapte kaart (zolang niet afgerond). */}
                    {a.bezoekDatum && !vp.klaar && (
                      <div className={styles.dc2Visit}>
                        🗓 {formatDatumTijd(a.bezoekDatum, a.bezoekTijd)}
                      </div>
                    )}
                    <span className={`${styles.dc2Pill} ${styles[`fase_${vp.fase}`] ?? ""}`}>
                      {t(korteStap(a, betaaldDeal))}
                    </span>
                  </div>
                  <span className={styles.dc2Reward}>{beloning}</span>
                  <span className={styles.dc2Chev} aria-hidden>{isOpen ? "▴" : "▾"}</span>
                </button>

                {/* Primaire actie voorop: direct doen, zonder uitklappen. */}
                {!isOpen && act && (
                  <Link href={act.href} className={styles.dc2Act}>
                    {t(act.label)} <span aria-hidden>→</span>
                  </Link>
                )}

                {isOpen && (<>

                {!vp.klaar && (
                  <div className={styles.volgende}>
                    <span className={styles.volgendeLbl}>{t("Volgende stap")}</span>
                    <span className={styles.volgendeTxt}>
                      {vp.fase === "gepland" && a.bezoekDatum
                        ? `${t("Ga langs op")} ${formatDatumTijd(a.bezoekDatum, a.bezoekTijd)}`
                        : vp.fase === "teDoen" && !a.contentPosted
                          ? `${t("Plaats je content binnen")} ${contentDeadlineUren(deal?.gevraagd)} ${t("uur na je bezoek")}`
                          : t(volgendeStap(a, betaaldDeal))}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  className={styles.vpToggle}
                  onClick={() => toggleVp(a.id)}
                  aria-expanded={openVp.has(a.id ?? "")}
                >
                  {openVp.has(a.id ?? "") ? t("Verberg voortgang") : t("Bekijk voortgang")}
                  <span className={styles.vpChev}>{openVp.has(a.id ?? "") ? "▴" : "▾"}</span>
                </button>
                {openVp.has(a.id ?? "") && (
                  <div className={styles.timeline}>
                    {VOORTGANG_STAPPEN.map((s, i) => {
                      const done = i < vp.gedaan;
                      const current = i === vp.gedaan && !vp.klaar;
                      return (
                        <div
                          key={s}
                          className={`${styles.tlStep} ${done ? styles.tlStepDone : ""} ${current ? styles.tlStepNow : ""}`}
                        >
                          <span className={styles.tlDot}>{done ? "✓" : current ? "●" : ""}</span>
                          <span className={styles.tlLabel}>{t(VOORTGANG_LABELS[i] ?? s)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {(vp.fase === "gepland" || vp.fase === "gewijzigd") && (
                  <div className={styles.instr}>
                    {a.datumGewijzigd ? (
                      <div className={styles.instrNotice}>
                        {t("Datum gewijzigd — het restaurant moet je nieuwe moment nog bevestigen.")}
                      </div>
                    ) : (
                      <div className={styles.instrWhen}>
                        {t("Je wordt verwacht op")} <b>{formatDatumTijd(a.bezoekDatum ?? "", a.bezoekTijd)}</b>.
                      </div>
                    )}

                    {a.linkCode && (
                      <div className={styles.instrBlock}>
                        <div className={styles.instrLbl}>{t("Zet je reserveringslink in je story")}</div>
                        <div className={styles.shareRow}>
                          <input
                            readOnly
                            className={styles.shareInput}
                            value={`${origin.replace(/^https?:\/\//, "")}/b/${a.linkCode}`}
                            onFocus={(e) => e.currentTarget.select()}
                          />
                          <button type="button" className={styles.shareBtn} onClick={() => copyLink(a.linkCode!)}>
                            {copied === a.linkCode ? t("Gekopieerd ✓") : t("Kopieer")}
                          </button>
                        </div>
                        <p className={styles.instrHint}>{t("Zo kunnen je volgers met")} {korting}% {t("korting reserveren bij")} {rest[a.restaurantId] ?? t("het restaurant")}.</p>
                      </div>
                    )}

                    {deal?.gevraagd && (
                      <div className={styles.instrRow}>
                        <span className={styles.instrRowLbl}>{t("Plaats")}</span>
                        <b>{deal.gevraagd}</b>
                      </div>
                    )}
                    {deal?.inhoud && deal.inhoud.length > 0 && (
                      <div className={styles.instrRow}>
                        <span className={styles.instrRowLbl}>{t("Laat zien")}</span>
                        <b>{deal.inhoud.join(", ")}</b>
                      </div>
                    )}
                    {tvOk && a.tegenvoorstel!.soort === "levering" ? (
                      <div className={styles.instrRow}>
                        <span className={styles.instrRowLbl}>{t("Afgesproken")}</span>
                        <b>
                          {[
                            (a.tegenvoorstel!.aantalReels ?? 0) > 0 ? `${a.tegenvoorstel!.aantalReels} reels` : "",
                            (a.tegenvoorstel!.aantalStories ?? 0) > 0 ? `${a.tegenvoorstel!.aantalStories} stories` : "",
                            (a.tegenvoorstel!.aantalTiktoks ?? 0) > 0 ? `${a.tegenvoorstel!.aantalTiktoks} tiktoks` : "",
                            (a.tegenvoorstel!.aantalPosts ?? 0) > 0 ? `${a.tegenvoorstel!.aantalPosts} posts` : "",
                          ].filter(Boolean).join(", ")}
                        </b>
                      </div>
                    ) : deal?.brandId && (Number(deal.aantalStories) > 0 || Number(deal.aantalPosts) > 0) ? (
                      <div className={styles.instrRow}>
                        <span className={styles.instrRowLbl}>{t("Content")}</span>
                        <b>
                          {Number(deal.aantalStories) || 0} {t("stories en")} {Number(deal.aantalPosts) || 0} {Number(deal.aantalPosts) === 1 ? t("post") : t("posts")}
                        </b>
                      </div>
                    ) : null}
                    <div className={styles.instrRow}>
                      <span className={styles.instrRowLbl}>Tag</span>
                      <b>
                        {deal?.brandId
                          ? `@dinely, ${deal.brandNaam ? `@${deal.brandNaam}, ` : ""}@${rest[a.restaurantId] ?? t("het restaurant")}`
                          : t("@dinely op Instagram")}
                      </b>
                    </div>

                    {deal?.brandId ? null : editing ? (
                      <div className={styles.dateEdit}>
                        <input className={styles.dateInput} type="date" min={todayISO()} value={nieuweDatum} onChange={(e) => setNieuweDatum(e.target.value)} />
                        <input className={styles.dateInput} type="time" value={nieuweTijd} onChange={(e) => setNieuweTijd(e.target.value)} />
                        <button className={styles.dateSave} disabled={!nieuweDatum || !nieuweTijd} onClick={() => saveDatum(a)}>{t("Opslaan")}</button>
                        <button className={styles.dateCancel} onClick={() => setEditDatum(null)}>{t("Annuleer")}</button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={styles.dateChangeBtn}
                        onClick={() => { setEditDatum(a.id ?? null); setNieuweDatum(a.bezoekDatum ?? ""); setNieuweTijd(a.bezoekTijd ?? ""); }}
                      >
                        {t("Datum of tijd wijzigen")}
                      </button>
                    )}

                    {/* Uploaden kan direct zodra je geaccepteerd bent — handig
                        voor bijv. een koffiebar waar je meteen langsgaat. */}
                    {!a.contentPosted && (
                      <Link
                        href={`/content/${a.id}`}
                        className={styles.actBtnGold}
                        style={{ marginTop: 12, display: "block", textAlign: "center" }}
                      >
                        {t("Ben je geweest? Upload je content")}
                      </Link>
                    )}
                  </div>
                )}

                {vp.fase === "teDoen" && (
                  <>
                  {creatorKlaar ? (
                    betaaldDeal ? (
                      (() => {
                        const netto = creatorShare(deal?.bedrag ?? 0);
                        // Drie concrete toestanden, zodat duidelijk is WIE er nog
                        // iets moet doen en WANNEER je je geld krijgt.
                        //  - betaald (escrow): restaurant moet je content nog goedkeuren.
                        //  - uitbetaald (vrijgegeven): goedgekeurd, Dinely maakt over.
                        //  - payoutGedaan: staat op je rekening.
                        const betaald = a.payoutGedaan === true;
                        const vrijgegeven = a.betaalStatus === "uitbetaald";
                        const inEscrow = a.betaalStatus === "betaald";
                        const titel = betaald
                          ? t("✓ Uitbetaald")
                          : vrijgegeven
                            ? t("✓ Goedgekeurd — je geld is onderweg")
                            : inEscrow
                              ? t("🔒 Je vergoeding staat veilig")
                              : t("Je content en bereik staan er");
                        const statusTxt = betaald
                          ? t("Op je rekening gezet")
                          : vrijgegeven
                            ? t("Dinely maakt het over, meestal binnen 3 werkdagen")
                            : inEscrow
                              ? t("Wacht op goedkeuring van het restaurant")
                              : t("In behandeling");
                        const subTxt = betaald
                          ? t("Je vergoeding is naar je rekening overgemaakt. Afhankelijk van je bank staat het er binnen 1 tot 2 werkdagen op.")
                          : vrijgegeven
                            ? t("Het restaurant heeft je content goedgekeurd. Dinely betaalt je vergoeding binnen 3 werkdagen uit; je krijgt bericht zodra hij onderweg is.")
                            : inEscrow
                              ? t("Je vergoeding staat al veilig bij Dinely. Zodra het restaurant je content goedkeurt (meestal binnen enkele dagen), betalen we binnen 3 werkdagen uit. Je hoeft nergens achteraan.")
                              : t("Je krijgt bericht zodra je vergoeding is verwerkt.");
                        return (
                          <div className={styles.payoutBox}>
                            <div className={styles.payoutTitle}>{titel}</div>
                            <div className={styles.payoutRow}>
                              <span>{t("Netto uitbetaling")}</span>
                              <b>€ {netto.toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
                            </div>
                            <div className={styles.payoutRow}>
                              <span>{t("Status")}</span>
                              <b>{statusTxt}</b>
                            </div>
                            {ibanEind && (
                              <div className={styles.payoutRow}>
                                <span>{t("Rekening")}</span>
                                <b>•••• {ibanEind}</b>
                              </div>
                            )}
                            <div className={styles.payoutSub}>{subTxt}</div>
                          </div>
                        );
                      })()
                    ) : (
                      <div className={styles.tlHint}>
                        {t("Je bent klaar! Je content en bereik staan er. Je krijgt bericht zodra alles is verwerkt.")}
                      </div>
                    )
                  ) : (
                    <div className={styles.tlHint}>
                      {t("Upload je content")}{" "}
                      <b>{t("binnen")} {contentDeadlineUren(deal?.gevraagd)} {t("uur")}</b>{" "}
                      {t("na je bezoek. Je statistieken lever je")}
                      <b> {t("daarna")}</b> {t("aan, zodat het restaurant het bereik en resultaat ziet.")}
                    </div>
                  )}
                  <div className={styles.dealActions}>
                    {a.reviewed ? (
                      <span className={`${styles.badge} ${styles.ok}`}>{t("Beoordeeld ✓")}</span>
                    ) : (
                      <Link href={`/review/${a.id}`} className={styles.actBtn}>{creatorKlaar ? t("Restaurant beoordelen") : "Review"}</Link>
                    )}
                    {a.contentPosted ? (
                      <span className={`${styles.badge} ${styles.ok}`}>{t("Content ✓")}</span>
                    ) : (
                      <Link href={`/content/${a.id}`} className={styles.actBtnGold}>{t("Upload je content")}</Link>
                    )}
                    {a.reachSubmitted ? (
                      <span className={`${styles.badge} ${styles.ok}`}>{t("Bereik ✓")}</span>
                    ) : reachBeschikbaar(a.contentPosted, a.contentPostedAt?.seconds) ? (
                      <Link href={`/bereik/${a.id}`} className={styles.actBtnGold}>{t("Bereik doorgeven")}</Link>
                    ) : (
                      <span className={styles.tlHint}>{t("Bereik doorgeven kan vanaf 48 uur nadat je content hebt geplaatst")}</span>
                    )}
                  </div>
                  </>
                )}

                {vp.fase === "aangevraagd" && a.status === "afgewezen" && (
                  <div className={styles.dealActions}>
                    <span className={`${styles.badge} ${styles.no}`}>{t("Deze keer niet")}</span>
                  </div>
                )}
                </>)}
              </div>
            );
          })}
        </div>
      )}

      <BottomNav />
    </div>
  );
}
