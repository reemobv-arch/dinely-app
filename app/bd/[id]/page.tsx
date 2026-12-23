"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useApp } from "@/lib/appauth";
import { getDealById, createApplication, listMyApplications, getMyCreator } from "@/lib/appdata";
import { creatorShare, isGratisDiner } from "@/lib/money";
import { brandDealLocatie, brandDealHeeftBezoek } from "@/lib/brandDeal";
import { magTegenvoorstel } from "@/lib/tegenvoorstel";
import { formatNL } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Deal, Tegenvoorstel } from "@/lib/types";
import BottomNav from "../../BottomNav";
import TegenvoorstelSheet from "../../TegenvoorstelSheet";

export default function BrandDealPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const t = useT();
  const { profile, uid, session, loading } = useApp();

  const [deal, setDeal] = useState<Deal | null>(null);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState<string>(""); // "" | wacht | geaccepteerd | afgewezen
  const [appId, setAppId] = useState<string | null>(null);
  const [contentPosted, setContentPosted] = useState(false);
  const [approved, setApproved] = useState<boolean | null>(null);
  const [heeftIban, setHeeftIban] = useState(true);
  const [pending, setPending] = useState(false);
  const [fout, setFout] = useState(false);
  const [tvOpen, setTvOpen] = useState(false);

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router]);

  useEffect(() => {
    (async () => {
      try {
        const d = await getDealById(id);
        setDeal(d);
      } finally {
        setBusy(false);
      }
    })();
  }, [id]);

  useEffect(() => {
    if (!uid) return;
    listMyApplications(uid).then((apps) => {
      const mine = apps.find((a) => a.dealId === id);
      if (mine) {
        setStatus(mine.status);
        setAppId(mine.id ?? null);
        setContentPosted(!!mine.contentPosted);
      }
    });
    getMyCreator(uid)
      .then((c) => {
        setApproved(c?.status === "approved");
        setHeeftIban(!!(c?.iban && String(c.iban).trim()));
      })
      .catch(() => setApproved(false));
  }, [uid, id]);

  async function aanvragen(tegenvoorstel?: Tegenvoorstel) {
    if (!deal?.id || pending) return;
    setPending(true);
    setFout(false);
    try {
      await createApplication({
        dealId: deal.id,
        restaurantId: "", // brand-deal zonder restaurant
        handle: profile.instagram || profile.naam || "Creator",
        volgers: profile.volgers,
        platform: profile.instagram ? "Instagram" : "TikTok",
        regio: profile.regio,
        geslacht: profile.geslacht,
        bezoekDatum: deal.bezoekDatum || "",
        ...(deal.bezoekTijd ? { bezoekTijd: deal.bezoekTijd } : {}),
        ...(tegenvoorstel ? { tegenvoorstel } : {}),
      });
      setStatus("wacht");
      setTvOpen(false);
    } catch {
      setFout(true);
    } finally {
      setPending(false);
    }
  }

  const canTegen = magTegenvoorstel(profile.igVolgers, profile.ttVolgers);

  if (busy || loading) return <div style={sLoad}>{t("Laden…")}</div>;
  if (!deal) return <div style={sLoad}>{t("Deze deal is niet gevonden.")}</div>;

  const online = deal.dealType === "online";
  const beloning = !isGratisDiner(deal.beloningstype, deal.bedrag)
    ? `€ ${creatorShare(deal.bedrag).toLocaleString("nl-NL")}`
    : t("Gratis diner");
  const locatie = brandDealLocatie(deal);
  const deliverables: string[] = [];
  if (deal.gevraagd && !online) deliverables.push(deal.gevraagd);
  if ((deal.aantalStories ?? 0) > 0) deliverables.push(`${deal.aantalStories} ${t("stories")}`);
  if ((deal.aantalPosts ?? 0) > 0) deliverables.push(`${deal.aantalPosts} ${(deal.aantalPosts ?? 0) === 1 ? t("post") : t("posts")}`);
  if (online && deal.opdracht) deliverables.unshift(deal.opdracht);
  if ((deal.inhoud?.length ?? 0) > 0) deliverables.push(`${t("Laat zien:")} ${deal.inhoud!.join(", ")}`);
  deliverables.push(t("Tag @DinelyApp in je content"));

  return (
    <div style={{ minHeight: "100dvh", paddingBottom: "calc(92px + env(safe-area-inset-bottom))", background: "var(--bg)" }}>
      <header style={sHead}>
        <button onClick={() => router.back()} style={sBack} aria-label={t("Terug")}>‹</button>
        <div style={{ fontFamily: "var(--ff-display)", fontSize: 18 }}>{t("Deal")}</div>
        <span style={{ width: 34 }} />
      </header>

      <div style={{ padding: "6px 20px 30px" }}>
        {/* Merk-header */}
        <div style={sBrandRow}>
          <div style={{ ...sLogo, backgroundImage: deal.brandLogo ? `url(${deal.brandLogo})` : undefined }}>
            {!deal.brandLogo && <span style={{ fontSize: 12, color: "var(--muted)" }}>{deal.brandNaam || t("Merk")}</span>}
          </div>
          <div>
            <div style={{ fontFamily: "var(--ff-mono)", fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--gold)" }}>
              {deal.brandNaam || t("Merk")} · {online ? t("Online") : t("Eigen locatie")}
            </div>
            <h1 style={{ fontFamily: "var(--ff-display)", fontSize: 26, margin: "4px 0 0" }}>{deal.titel}</h1>
          </div>
        </div>

        {deal.omschrijving && <p style={sDesc}>{deal.omschrijving}</p>}

        {/* Kerninfo */}
        <div style={sInfo}>
          <div style={sInfoRow}>
            <span style={sInfoK}>{t("Beloning")}</span>
            <b>{beloning}</b>
          </div>
          {online ? (
            <div style={sInfoRow}>
              <span style={sInfoK}>{t("Waar")}</span>
              <b>{t("Online")}</b>
            </div>
          ) : locatie ? (
            <div style={sInfoRow}>
              <span style={sInfoK}>{t("Locatie")}</span>
              <b>{locatie}</b>
            </div>
          ) : null}
          {deal.bezoekDatum && (
            <div style={sInfoRow}>
              <span style={sInfoK}>{online ? t("Content geplaatst vóór") : t("Bezoek")}</span>
              <b>{formatNL(deal.bezoekDatum)}{deal.bezoekTijd && brandDealHeeftBezoek(deal) ? ` ${t("om")} ${deal.bezoekTijd}` : ""}</b>
            </div>
          )}
        </div>

        {/* Wat jij hiervoor doet */}
        <div style={sTodo}>
          <span style={sTodoTitle}>{t("Wat jij hiervoor doet")}</span>
          <ul style={sTodoList}>
            {deliverables.map((x, i) => (
              <li key={i} style={{ margin: "3px 0" }}>{x}</li>
            ))}
          </ul>
        </div>

        {/* Reageer-blok */}
        {status === "geaccepteerd" ? (
          <>
            <div style={{ ...sStatus, borderColor: "var(--gold-dim)" }}>
              ✓ {t("Je bent gekozen")}{deal.bezoekDatum && brandDealHeeftBezoek(deal) ? ` — ${formatNL(deal.bezoekDatum)}` : ""}.
            </div>
            {appId && !contentPosted && (
              <a href={`/content/${appId}`} style={sBtn}>{t("Ben je geweest? Upload je content")}</a>
            )}
          </>
        ) : status === "wacht" ? (
          <div style={sStatus}>{t("Aangevraagd — je hoort het snel.")}</div>
        ) : status === "afgewezen" ? (
          <div style={sStatus}>{t("Deze keer niet gelukt, volgende kans komt snel.")}</div>
        ) : deal.status !== "open" ? (
          <div style={sReq}>{t("Deze deal is gesloten en niet meer beschikbaar.")}</div>
        ) : approved === false ? (
          <div style={sReq}>{t("Je profiel moet eerst worden goedgekeurd voordat je een deal kunt aanvragen. Rond je aanmelding af in")} <b>{t("Mijn")}</b>.</div>
        ) : !heeftIban ? (
          <div style={sReqCrit}>
            {t("Vul eerst je IBAN in bij je profiel, dan kun je op deals reageren en word je na een deal uitbetaald.")}{" "}
            <a href="/instellingen" style={{ color: "var(--gold)", textDecoration: "underline" }}>{t("Naar profiel")}</a>
          </div>
        ) : fout ? (
          <div style={sReq}>{t("Versturen lukte net niet. Ververs en probeer opnieuw.")}</div>
        ) : (
          <>
            <button style={sBtn} onClick={() => aanvragen()} disabled={pending}>
              {pending ? t("Versturen…") : t("Ik wil deze deal →")}
            </button>
            {canTegen && (
              <button style={sBtnGhost} onClick={() => setTvOpen(true)} disabled={pending}>
                {t("Tegenvoorstel doen")}
              </button>
            )}
          </>
        )}
      </div>

      {tvOpen && (
        <TegenvoorstelSheet
          huidigBedrag={creatorShare(deal.bedrag)}
          bezig={pending}
          onClose={() => setTvOpen(false)}
          onSend={(tv) => aanvragen(tv)}
        />
      )}

      <BottomNav />
    </div>
  );
}

const sLoad: React.CSSProperties = { display: "grid", placeItems: "center", minHeight: "60dvh", color: "var(--muted)" };
const sHead: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "calc(env(safe-area-inset-top,0px) + 14px) 18px 10px" };
const sBack: React.CSSProperties = { width: 34, height: 34, borderRadius: "50%", border: "1px solid var(--line-2)", background: "transparent", color: "var(--text)", fontSize: 20, cursor: "pointer" };
const sBrandRow: React.CSSProperties = { display: "flex", alignItems: "center", gap: 14, marginTop: 8 };
const sLogo: React.CSSProperties = { width: 64, height: 64, flex: "none", borderRadius: 14, background: "#14100b", border: "1px solid var(--line-2)", backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center", display: "grid", placeItems: "center", overflow: "hidden" };
const sDesc: React.CSSProperties = { color: "var(--muted)", fontSize: 14.5, lineHeight: 1.55, margin: "18px 0 0" };
const sInfo: React.CSSProperties = { marginTop: 18, border: "1px solid var(--line-2)", borderRadius: 14, padding: "6px 16px" };
const sInfoRow: React.CSSProperties = { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, padding: "9px 0", borderBottom: "1px solid var(--line-2)" };
const sInfoK: React.CSSProperties = { fontSize: 13.5, color: "var(--muted)" };
const sTodo: React.CSSProperties = { marginTop: 16, border: "1px solid var(--gold-dim)", background: "rgba(200,208,218,0.05)", borderRadius: 12, padding: "14px 16px" };
const sTodoTitle: React.CSSProperties = { display: "block", fontFamily: "var(--ff-mono)", fontSize: 10.5, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--gold)", marginBottom: 8 };
const sTodoList: React.CSSProperties = { margin: 0, paddingLeft: 18, color: "var(--text)", fontSize: 14, lineHeight: 1.6 };
const sStatus: React.CSSProperties = { marginTop: 16, fontFamily: "var(--ff-mono)", fontSize: 12.5, lineHeight: 1.5, border: "1px solid var(--line-2)", borderRadius: 12, padding: "12px 14px", color: "var(--text)" };
const sReq: React.CSSProperties = { marginTop: 16, fontSize: 13.5, lineHeight: 1.55, border: "1px solid var(--line-2)", borderRadius: 12, padding: "12px 14px", color: "var(--muted)" };
// Lichtrode variant voor een melding die echt moet opvallen (bv. IBAN nodig).
const sReqCrit: React.CSSProperties = { ...sReq, color: "var(--crit)", border: "1px solid rgba(206, 116, 96, 0.5)", background: "rgba(206, 116, 96, 0.08)" };
const sBtn: React.CSSProperties = { display: "block", width: "100%", textAlign: "center", marginTop: 16, padding: "14px", borderRadius: 100, fontFamily: "var(--ff-mono)", fontSize: 12, letterSpacing: ".1em", textTransform: "uppercase", color: "#20180a", background: "linear-gradient(180deg, var(--gold-2,#E4C67E), var(--gold,#C9A24B))", border: "none", cursor: "pointer" };
const sBtnGhost: React.CSSProperties = { display: "block", width: "100%", textAlign: "center", marginTop: 10, padding: "13px", borderRadius: 100, fontFamily: "var(--ff-mono)", fontSize: 11.5, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--gold)", background: "transparent", border: "1px solid var(--line-2)", cursor: "pointer" };
