"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/appauth";
import { creatorShare, isGratisDiner } from "@/lib/money";
import {
  getRestaurantById,
  listDealsFor,
  listReviewsFor,
  listContentFor,
  listMyApplications,
  listMyInvites,
  createApplication,
  getMyCreator,
  type PublicRestaurant,
} from "@/lib/appdata";
import type { Deal, Review, Content } from "@/lib/types";
import { adresLabel } from "@/lib/adres";
import { contentRechtUitleg } from "@/lib/contentRechten";
import { qualifiesForDeal } from "@/lib/qualify";
import { isInviteLocked } from "@/lib/dealVisibility";
import { todayISO, addDays, formatNL, isPastISO } from "@/lib/format";
import { contentDeadlineUren } from "@/lib/contentDeadline";
import { normaliseerOpeningstijden, DAG_KEYS, DAG_LABEL } from "@/lib/openingstijden";
import { magTegenvoorstel } from "@/lib/tegenvoorstel";
import type { Tegenvoorstel } from "@/lib/types";
import { useT } from "@/lib/i18n";
import Waiting from "../../Waiting";
import TegenvoorstelSheet from "../../TegenvoorstelSheet";
import styles from "./restaurant.module.css";

const STATUS: Record<string, { label: string; cls: string }> = {
  wacht: { label: "Aangevraagd", cls: "wacht" },
  geaccepteerd: { label: "Je bent gekozen ✓", cls: "ok" },
  afgewezen: { label: "Deze keer niet", cls: "no" },
};

function avg(arr: number[]) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
}

export default function RestaurantPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const t = useT();
  const { uid, profile } = useApp();

  const [r, setR] = useState<PublicRestaurant | null>(null);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [content, setContent] = useState<Content[]>([]);
  const [busy, setBusy] = useState(true);
  const [platforms, setPlatforms] = useState("Instagram");
  const [heroIdx, setHeroIdx] = useState(0);
  const [lb, setLb] = useState<{ photos: string[]; start: number } | null>(null);
  const heroRef = useRef<HTMLDivElement>(null);

  const [statusByDeal, setStatusByDeal] = useState<Record<string, string>>({});
  const [dateByDeal, setDateByDeal] = useState<Record<string, string>>({});
  // Ingeklapte deal-omschrijvingen (lange tekst achter "lees meer").
  const [omsOpen, setOmsOpen] = useState<Set<string>>(new Set());
  const toggleOms = (id?: string) =>
    setOmsOpen((prev) => {
      const n = new Set(prev);
      if (!id) return n;
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  // Uitgeklapte deal-cards. Standaard staat alleen de bovenste open; de rest is
  // een compacte kaart (titel + status) die uitklapt als je erop tikt.
  const [openDeals, setOpenDeals] = useState<Set<string>>(new Set());
  const dealsSeeded = useRef(false);
  useEffect(() => {
    if (!dealsSeeded.current && deals.length) {
      dealsSeeded.current = true;
      setOpenDeals(new Set(deals[0]?.id ? [deals[0].id] : []));
    }
  }, [deals]);
  const toggleDeal = (id?: string) =>
    setOpenDeals((prev) => {
      const n = new Set(prev);
      if (!id) return n;
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  // Bij meer dan 4 deals tonen we er eerst 4; de rest komt achter "Toon meer".
  const [toonAlleDeals, setToonAlleDeals] = useState(false);
  const MAX_DEALS_INGEKLAPT = 4;
  // Tegenvoorstel (alleen voor creators met genoeg bereik).
  const [tvDeal, setTvDeal] = useState<string | null>(null);
  const canTegen = magTegenvoorstel(profile.igVolgers, profile.ttVolgers);

  async function verstuurTegenvoorstel(d: Deal, tv: Tegenvoorstel) {
    if (!d.id) return;
    const isBrand = !!(d.brandId && d.bezoekDatum);
    const datum = isBrand ? (d.bezoekDatum as string) : "";
    setPending(d.id);
    try {
      await createApplication({
        dealId: d.id,
        restaurantId: id,
        handle: profile.instagram || profile.naam || "Creator",
        volgers: profile.volgers,
        platform: platforms,
        regio: profile.regio,
        geslacht: profile.geslacht,
        bezoekDatum: datum,
        ...(isBrand && d.bezoekTijd ? { bezoekTijd: d.bezoekTijd } : {}),
        tegenvoorstel: tv,
      });
      setStatusByDeal((p) => ({ ...p, [d.id!]: "wacht" }));
      if (datum) setDateByDeal((p) => ({ ...p, [d.id!]: datum }));
      setTvDeal(null);
    } catch {
      setStatusByDeal((p) => ({ ...p, [d.id!]: "err" }));
    } finally {
      setPending(null);
    }
  }
  // Per deal: de eigen aanmelding (id + of content al geplaatst is), voor de to-do.
  const [appByDeal, setAppByDeal] = useState<Record<string, { id: string; contentPosted: boolean }>>({});
  const [pickDeal, setPickDeal] = useState<string | null>(null);
  const [pickDate, setPickDate] = useState("");
  const [pickTime, setPickTime] = useState("");
  const [motivatie, setMotivatie] = useState("");
  // Toont een rood randje om het motivatie-veld als iemand op verstuur klikt
  // zonder iets te typen (het placeholdertekstje lijkt anders al ingevuld).
  const [motivErr, setMotivErr] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [approved, setApproved] = useState<boolean | null>(null);
  const [heeftIban, setHeeftIban] = useState(true); // tot we het tegendeel weten niet blokkeren
  const [invited, setInvited] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!uid) return;
    getMyCreator(uid)
      .then((c) => {
        setApproved(c?.status === "approved");
        setHeeftIban(!!(c?.iban && String(c.iban).trim()));
      })
      .catch(() => setApproved(false));
    listMyInvites(uid).then(setInvited).catch(() => {});
  }, [uid]);

  useEffect(() => {
    try {
      const p = localStorage.getItem("dinely-app:platforms");
      if (p) setPlatforms(p);
    } catch {
      /* negeer */
    }
    (async () => {
      try {
        const [rr, d, rv, c] = await Promise.all([
          getRestaurantById(id),
          listDealsFor(id),
          listReviewsFor(id),
          listContentFor(id),
        ]);
        setR(rr);
        // Op het restaurantprofiel tonen we alle deals (open eerst, gesloten erna).
        setDeals([...d].sort((a, b) => (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1)));
        setReviews(rv);
        // Alleen content die het restaurant zelf op zijn profiel heeft gezet.
        setContent(c.filter((x) => x.uitgelicht));
      } finally {
        setBusy(false);
      }
    })();
  }, [id]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const mine = await listMyApplications(uid);
      const s: Record<string, string> = {};
      const dt: Record<string, string> = {};
      const abd: Record<string, { id: string; contentPosted: boolean }> = {};
      mine.forEach((a) => {
        if (a.dealId) {
          s[a.dealId] = a.status;
          if (a.bezoekDatum) dt[a.dealId] = a.bezoekDatum;
          if (a.id) abd[a.dealId] = { id: a.id, contentPosted: !!a.contentPosted };
        }
      });
      setStatusByDeal(s);
      setDateByDeal(dt);
      setAppByDeal(abd);
    })();
  }, [uid]);

  function qualifies(d: Deal): boolean {
    return qualifiesForDeal(d.eisen, platforms, profile.volgers);
  }

  async function apply(d: Deal) {
    if (!d.id || !r) return;
    // Brand-deal: de datum is door het merk opgelegd; de creator accepteert die.
    const isBrand = !!(d.brandId && d.bezoekDatum);
    const datum = isBrand ? (d.bezoekDatum as string) : pickDate;
    const tijd = isBrand ? d.bezoekTijd : pickTime || undefined;
    if (!datum || isPastISO(datum)) return;
    setPending(d.id);
    const toel = motivatie.trim();
    try {
      await createApplication({
        dealId: d.id,
        restaurantId: id,
        handle: profile.instagram || profile.naam || "Creator",
        volgers: profile.volgers,
        platform: platforms,
        regio: profile.regio,
        geslacht: profile.geslacht,
        bezoekDatum: datum,
        ...(tijd ? { bezoekTijd: tijd } : {}),
        ...(toel ? { toelichting: toel } : {}),
      });
      setStatusByDeal((p) => ({ ...p, [d.id!]: "wacht" }));
      setDateByDeal((p) => ({ ...p, [d.id!]: datum }));
      setPickDeal(null);
      setPickDate("");
      setPickTime("");
      setMotivatie("");
    } catch {
      setStatusByDeal((p) => ({ ...p, [d.id!]: "err" }));
    } finally {
      setPending(null);
    }
  }

  if (busy) return <div className={styles.loading}>{t("Laden…")}</div>;
  if (!r) return <div className={styles.loading}>{t("Restaurant niet gevonden.")}</div>;

  const photos = (r.media?.sfeer ?? []).filter(Boolean) as string[];
  const eten = (r.media?.eten ?? []).filter(Boolean) as string[];
  const sfeerVideo = (r.media?.video || "").trim();
  const cover = photos[0];
  // Alles op één schaal /10. vibe staat al op /10 (sfeer x2); food en service
  // komen uit sterren (/5) en schalen we hier naar /10, zodat de drie tegels
  // dezelfde noemer hebben en "X/10" klopt.
  const vibe = avg(reviews.map((x) => x.vibe ?? 0));
  const food = avg(reviews.map((x) => (x.food ?? 0) * 2));
  const service = avg(reviews.map((x) => (x.service ?? 0) * 2));

  return (
    <div className={styles.wrap}>
      <div className={styles.hero}>
        {photos.length > 0 ? (
          <div
            className={styles.heroTrack}
            ref={heroRef}
            onScroll={() => {
              const el = heroRef.current;
              if (el) setHeroIdx(Math.round(el.scrollLeft / el.clientWidth));
            }}
          >
            {photos.map((p, i) => (
              <div
                key={i}
                className={styles.heroSlide}
                onClick={() => setLb({ photos, start: i })}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className={styles.heroImg}
                  src={p}
                  alt=""
                  loading={i === 0 ? "eager" : "lazy"}
                  onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.heroSlide} style={cover ? { backgroundImage: `url(${cover})` } : undefined} />
        )}
        <div className={styles.heroGrad} />
        <button className={styles.back} onClick={() => router.back()} aria-label={t("Terug")}>‹</button>
        {photos.length > 1 && (
          <div className={styles.dots}>
            {photos.map((_, i) => (
              <span key={i} className={`${styles.dot} ${i === heroIdx ? styles.dotOn : ""}`} />
            ))}
          </div>
        )}
        <div className={styles.heroText}>
          {(r.categorie || r.keuken) && (
            <span className="eyebrow">{[r.categorie, r.keuken].filter(Boolean).join(" · ")}</span>
          )}
          <h1 className={styles.name}>{r.naam || t("Naamloos restaurant")}</h1>
          <div className={styles.sub}>{[r.prijs, adresLabel(r.adres, r.stad)].filter(Boolean).join(" · ")}</div>
        </div>
      </div>

      {(vibe != null || food != null) && (
        <div className={styles.scores}>
          {vibe != null && <div className={styles.score}><b>{vibe.toFixed(1)}<i className={styles.scoreMax}>/10</i></b><span>vibe</span></div>}
          {food != null && <div className={styles.score}><b>{food.toFixed(1)}<i className={styles.scoreMax}>/10</i></b><span>food</span></div>}
          {service != null && <div className={styles.score}><b>{service.toFixed(1)}<i className={styles.scoreMax}>/10</i></b><span>service</span></div>}
        </div>
      )}

      {reviews.length > 0 && (
        <div className={styles.trustStrip}>
          <span className={styles.trustItem}>
            ✓ <b>{reviews.length}</b>{" "}
            {reviews.length === 1 ? t("creator werkte hier al samen") : t("creators werkten hier al samen")}
          </span>
        </div>
      )}

      {(r.sfeer || r.omschrijving) && (
        <div className={styles.section}>
          {r.sfeer && (
            <div className={styles.sfeerChips}>
              {r.sfeer
                .split(/[,;]/)
                .map((w) => w.trim())
                .filter(Boolean)
                .map((w, i) => (
                  <span key={i} className={styles.sfeerChip}>{w}</span>
                ))}
            </div>
          )}
          {r.omschrijving && <p className={styles.desc}>{r.omschrijving}</p>}
        </div>
      )}

      {(() => {
        const ot = normaliseerOpeningstijden(r.openingstijden, r.categorie);
        const vandaag = (new Date().getDay() + 6) % 7; // JS: 0=zo -> onze index 0=ma
        return (
          <div className={styles.section}>
            <h2 className={styles.h2}>{t("Openingstijden")}</h2>
            <div className={styles.openRows}>
              {DAG_KEYS.map((key, i) => (
                <div
                  key={key}
                  className={`${styles.openRow} ${i === vandaag ? styles.openVandaag : ""}`}
                >
                  <span className={styles.openDag}>{t(DAG_LABEL[key])}</span>
                  <span className={styles.openTijd}>
                    {ot[i].gesloten ? t("Gesloten") : `${ot[i].open} ${t("tot")} ${ot[i].dicht}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {sfeerVideo && (
        <div className={styles.section}>
          <h2 className={styles.h2}>{t("Sfeervideo")}</h2>
          <video
            className={styles.sfeerVideo}
            src={`${sfeerVideo}#t=0.1`}
            controls
            playsInline
            preload="metadata"
          />
        </div>
      )}

      {eten.length > 0 && (
        <div className={styles.section}>
          <h2 className={styles.h2}>{t("Eten & drinken")}</h2>
          <div className={styles.gallery}>
            {eten.map((p, i) => (
              <div
                key={i}
                className={styles.gphoto}
                style={{ backgroundImage: `url(${p})` }}
                onClick={() => setLb({ photos: eten, start: i })}
              />
            ))}
          </div>
        </div>
      )}

      {(["sfeer", "food"] as const).map((soort) => {
        const items = content.filter((c) =>
          soort === "food" ? c.soort === "food" : c.soort !== "food"
        );
        if (items.length === 0) return null;
        return (
          <div key={soort} className={styles.section}>
            <h2 className={styles.h2}>{soort === "food" ? "Food" : t("Sfeer")}</h2>
            <div className={styles.creators}>
              {items.map((c) => {
                const m = c.media?.[0];
                return (
                  <div key={c.id} className={styles.cItem}>
                    <div className={styles.cMediaWrap}>
                      {m?.type === "video" ? (
                        <video src={m.url} className={styles.cMedia} controls playsInline />
                      ) : m ? (
                        <img src={m.url} alt="" className={styles.cMedia} loading="lazy" decoding="async" />
                      ) : null}
                      {c.media && c.media.length > 1 && (
                        <span className={styles.cCount}>+{c.media.length - 1}</span>
                      )}
                    </div>
                    {soort === "food" && c.gerecht && <div className={styles.cDish}>{c.gerecht}</div>}
                    {c.creatorUid ? (
                      <Link href={`/c/${c.creatorUid}`} className={styles.cName}>{c.naam}</Link>
                    ) : (
                      <div className={styles.cName}>{c.naam}</div>
                    )}
                    {c.caption && <p className={styles.cCap}>{c.caption}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      <div className={styles.section}>
        <h2 className={styles.h2}>Reviews</h2>
        {reviews.length === 0 ? (
          <div className={styles.empty}>
            <b>{t("Nieuw op Dinely")}</b>
            <br />
            {t("Nog geen creators hebben met dit restaurant samengewerkt.")}
          </div>
        ) : (
          <div className={styles.reviews}>
            {reviews.map((rv) => (
              <div key={rv.id} className={styles.reviewCard}>
                <div className={styles.rvTop}>
                  {rv.creatorUid ? (
                    <Link href={`/c/${rv.creatorUid}`} className={styles.rvAuthor}>
                      <div className={styles.rvAv}>{(rv.naam || "?").slice(0, 1).toUpperCase()}</div>
                      <div className={styles.rvName}>{rv.naam || t("Gast")}</div>
                    </Link>
                  ) : (
                    <>
                      <div className={styles.rvAv}>{(rv.naam || "?").slice(0, 1).toUpperCase()}</div>
                      <div className={styles.rvName}>{rv.naam || t("Gast")}</div>
                    </>
                  )}
                  <div className={styles.rvStars}>
                    {"★".repeat(Math.round(rv.sterren))}
                    <span className={styles.rvEmpty}>{"★".repeat(5 - Math.round(rv.sterren))}</span>
                  </div>
                </div>
                {rv.tekst && rv.tekst.trim() && <p className={styles.rvText}>{rv.tekst}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={styles.section} style={{ paddingBottom: 40, order: 1 }}>
        <div className={styles.dealsHead}>
          <h2 className={styles.h2}>{t("Deals")}</h2>
          {deals.length > 0 && (
            <span className={styles.dealsCount}>
              {deals.length} {t("in totaal")}
            </span>
          )}
        </div>
        {deals.length === 0 ? (
          <div className={styles.empty}>{t("Dit restaurant heeft nog geen deals.")}</div>
        ) : (
          <>
          <div className={styles.deals}>
            {(toonAlleDeals ? deals : deals.slice(0, MAX_DEALS_INGEKLAPT)).map((d) => {
              const stKey = statusByDeal[d.id ?? ""];
              const st = STATUS[stKey ?? ""];
              const applied = !!stKey && stKey !== "err";
              const ok = qualifies(d);
              const inviteLocked = isInviteLocked(d, invited, applied);
              const gesloten = d.status !== "open";
              const open = openDeals.has(d.id ?? "");
              return (
                <div key={d.id} className={`${styles.deal} ${inviteLocked ? styles.dealLocked : ""} ${gesloten ? styles.dealLocked : ""} ${open ? "" : styles.dealCollapsed}`}>
                  <button
                    type="button"
                    className={styles.dealTop}
                    onClick={() => toggleDeal(d.id)}
                    aria-expanded={open}
                  >
                    <h3>{d.titel}</h3>
                    <span className={styles.reward}>
                      {/* Ben je al gekozen/aangemeld? Dan is 'Gesloten' verwarrend:
                          toon je beloning. 'Gesloten' alleen voor niet-aangemelde. */}
                      {applied
                        ? !isGratisDiner(d.beloningstype, d.bedrag)
                          ? `€ ${creatorShare(d.bedrag).toLocaleString("nl-NL")} + ${t("diner")}`
                          : t("Gratis diner")
                        : gesloten
                        ? t("Aanmeldingen gesloten")
                        : inviteLocked
                        ? "🔒 Invite only"
                        : !isGratisDiner(d.beloningstype, d.bedrag)
                        ? `€ ${creatorShare(d.bedrag).toLocaleString("nl-NL")} + ${t("diner")}`
                        : t("Gratis diner")}
                    </span>
                    <span className={styles.dealChev} aria-hidden>{open ? "▴" : "▾"}</span>
                  </button>
                  {open && (<>
                  {/* Volgerseisen alleen relevant vóór het aanmelden; verberg ze
                      zodra je bent aangemeld/gekozen. */}
                  {!applied && (d.eisen ?? []).length > 0 && (
                    <div className={styles.dealChips}>
                      {(d.eisen ?? []).map((e, i) => (
                        <span key={i} className={styles.dealChip}>{e.platform} ≥ {e.minVolgers.toLocaleString("nl-NL")}</span>
                      ))}
                    </div>
                  )}

                  {d.omschrijving && (() => {
                    const open = omsOpen.has(d.id ?? "");
                    // Alleen inklappen bij een echt lange tekst; korte blijft heel.
                    const lang = d.omschrijving.length > 160;
                    return (
                      <div className={styles.dealDescWrap}>
                        <p className={`${styles.dealDesc} ${lang && !open ? styles.dealDescClamp : ""}`}>
                          {d.omschrijving}
                        </p>
                        {lang && (
                          <button type="button" className={styles.leesMeer} onClick={() => toggleOms(d.id)}>
                            {open ? t("Minder") : t("Lees meer")}
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  {/* Wat de creator hiervoor levert: vóór aanmelden duidelijk en
                      dikgedrukt, zodat je weet wat je terugdoet voor de beloning. */}
                  {!applied &&
                    (d.gevraagd ||
                      (d.aantalStories ?? 0) > 0 ||
                      (d.aantalPosts ?? 0) > 0 ||
                      (d.inhoud?.length ?? 0) > 0) && (
                      <div className={styles.todo}>
                        <span className={styles.todoTitle}>{t("Wat jij hiervoor doet")}</span>
                        <ul className={styles.todoList}>
                          {d.gevraagd && <li>{d.gevraagd}</li>}
                          {(d.aantalStories ?? 0) > 0 && <li>{d.aantalStories} {t("stories")}</li>}
                          {(d.aantalPosts ?? 0) > 0 && (
                            <li>{d.aantalPosts} {(d.aantalPosts ?? 0) === 1 ? t("post") : t("posts")}</li>
                          )}
                          {(d.inhoud?.length ?? 0) > 0 && (
                            <li>{t("Laat zien:")} {d.inhoud!.join(", ")}</li>
                          )}
                          <li>{t("Tag @DinelyApp in je content")}</li>
                          <li>{t("Plaatsen binnen")} {contentDeadlineUren(d.gevraagd)} {t("uur na je bezoek")}</li>
                        </ul>
                      </div>
                    )}

                  {/* Contentrechten: wat het restaurant met je content mag (vooraf duidelijk). */}
                  <p className={styles.dealRechten}>
                    📄 {t("Rechten")}: {t(contentRechtUitleg(d.contentRechten))}
                  </p>

                  {inviteLocked ? (
                    <div className={styles.reqBox}>
                      {t("Deze deal is")} <b>{t("exclusief")}</b> {t("en alleen op uitnodiging. Word je uitgenodigd door dit restaurant, dan kun je hier reageren.")}
                    </div>
                  ) : applied ? (
                    <>
                      <div className={`${styles.statusBox} ${styles[st?.cls ?? "wacht"]}`}>
                        {stKey === "geaccepteerd"
                          ? `✓ ${t("Je bent gekozen — je komt op")} ${formatNL(dateByDeal[d.id ?? ""])}.`
                          : stKey === "afgewezen"
                          ? t("Deze keer niet gelukt, volgende kans komt snel.")
                          : `${t("Aangevraagd — je koos")} ${formatNL(dateByDeal[d.id ?? ""])}.`}
                      </div>
                      {stKey !== "afgewezen" &&
                        (d.gevraagd || (d.inhoud?.length ?? 0) > 0 || (d.aantalStories ?? 0) > 0 || (d.aantalPosts ?? 0) > 0) && (
                          <div className={styles.todo}>
                            <span className={styles.todoTitle}>
                              {stKey === "geaccepteerd" ? t("Je to-do") : t("Wat je maakt")}
                            </span>
                            {stKey === "geaccepteerd" && (
                              <div className={styles.todoInfo}>
                                {dateByDeal[d.id ?? ""] && (
                                  <span>{t("Bezoek")}: <b>{formatNL(dateByDeal[d.id ?? ""])}</b></span>
                                )}
                                <span>
                                  {t("Beloning")}:{" "}
                                  <b>
                                    {!isGratisDiner(d.beloningstype, d.bedrag)
                                      ? `€ ${creatorShare(d.bedrag).toLocaleString("nl-NL")} + ${t("diner")}`
                                      : t("Gratis diner")}
                                  </b>
                                </span>
                                <span>
                                  {t("Publiceer")}: <b>{t("binnen")} {contentDeadlineUren(d.gevraagd)} {t("uur na je bezoek")}</b>
                                </span>
                              </div>
                            )}
                            <ul className={styles.todoList}>
                              {d.gevraagd && <li>{d.gevraagd}</li>}
                              {(d.aantalStories ?? 0) > 0 && <li>{d.aantalStories} {t("stories")}</li>}
                              {(d.aantalPosts ?? 0) > 0 && (
                                <li>{d.aantalPosts} {(d.aantalPosts ?? 0) === 1 ? t("post") : t("posts")}</li>
                              )}
                              {(d.inhoud?.length ?? 0) > 0 && (
                                <li>{t("Laat zien:")} {d.inhoud!.join(", ")}</li>
                              )}
                            </ul>
                          </div>
                        )}
                      {/* Zelfde to-do als in Mijn deals: content uploaden. */}
                      {stKey === "geaccepteerd" && d.id && appByDeal[d.id] && !appByDeal[d.id].contentPosted && (
                        <a href={`/content/${appByDeal[d.id].id}`} className={styles.applyBtn} style={{ display: "block", textAlign: "center", marginTop: 10 }}>
                          {t("Ben je geweest? Upload je content")}
                        </a>
                      )}
                    </>
                  ) : gesloten ? (
                    <div className={styles.reqBox}>{t("Deze deal is gesloten en niet meer beschikbaar.")}</div>
                  ) : approved === false ? (
                    <div className={styles.reqBox}>
                      {t("Je profiel moet eerst worden goedgekeurd voordat je een deal kunt aanvragen. Rond je aanmelding af in")} <b>{t("Mijn")}</b>.
                    </div>
                  ) : !heeftIban && !isGratisDiner(d.beloningstype, d.bedrag) ? (
                    // IBAN is alleen nodig bij een betaalde deal (dan word je
                    // uitbetaald). Bij een gratis diner is er geen uitbetaling,
                    // dus blokkeer het reageren daar niet op een ontbrekende IBAN.
                    <div className={`${styles.reqBox} ${styles.reqBoxCrit}`}>
                      {t("Vul eerst je IBAN in bij je profiel, dan kun je op deals reageren en word je na een deal uitbetaald.")}{" "}
                      <a href="/instellingen" style={{ color: "var(--gold)", textDecoration: "underline" }}>{t("Naar profiel")}</a>
                    </div>
                  ) : stKey === "err" ? (
                    <div className={styles.reqBox}>{t("Versturen lukte net niet. Ververs en probeer opnieuw.")}</div>
                  ) : pickDeal === d.id ? (
                    <div className={styles.pick}>
                      {!ok && (
                        <>
                          <div className={styles.reqBox} style={{ marginBottom: 10 }}>
                            {t("Je zit nog onder de bereik-eis. Vertel kort waarom je tóch een goede match bent, dan kan het restaurant je alsnog kiezen.")}
                          </div>
                          <textarea
                            className={`${styles.pickInput} ${motivErr ? styles.pickInputErr : ""}`}
                            rows={3}
                            placeholder={t("Bijv. ik heb 1.000 volgers, maar het zijn allemaal echte food-fans uit de buurt.")}
                            value={motivatie}
                            onChange={(e) => {
                              setMotivatie(e.target.value);
                              if (motivErr) setMotivErr(false);
                            }}
                          />
                          {motivErr && (
                            <div className={styles.motivHint}>
                              {t("Typ eerst kort waarom je een goede match bent.")}
                            </div>
                          )}
                        </>
                      )}
                      {ok && (
                        <>
                          <label className={styles.pickLbl}>{t("Notitie voor het restaurant (optioneel)")}</label>
                          <textarea
                            className={styles.pickInput}
                            rows={2}
                            placeholder={t("Bijv. ik ben jarig, of ik kom met een grote groep.")}
                            value={motivatie}
                            onChange={(e) => setMotivatie(e.target.value)}
                          />
                        </>
                      )}
                      {d.brandId && d.bezoekDatum ? (
                        <div className={styles.reqBox} style={{ marginBottom: 10 }}>
                          <b>{d.brandNaam || t("Een merk")}</b> {t("bij")} {r.naam} {t("op")}{" "}
                          <b>{formatNL(d.bezoekDatum)}{d.bezoekTijd ? ` ${t("om")} ${d.bezoekTijd}` : ""}</b>.
                          {(d.aantalStories || d.aantalPosts) ? (
                            <div style={{ marginTop: 6 }}>
                              Content: {d.aantalStories || 0} {t("stories en")} {d.aantalPosts || 0} {(d.aantalPosts || 0) === 1 ? t("post") : t("posts")}.
                            </div>
                          ) : null}
                          <div style={{ marginTop: 6 }}>
                            Tag: @dinely{d.brandNaam ? `, @${d.brandNaam}` : ""} {t("en")} @{r.naam}.
                          </div>
                          <div style={{ marginTop: 6, opacity: 0.8 }}>{t("De datum staat vast — je accepteert of niet.")}</div>
                        </div>
                      ) : (
                        <>
                          <label className={styles.pickLbl}>{t("Wanneer kom je langs?")}</label>
                          <input
                            className={styles.pickInput}
                            type="date"
                            min={todayISO()}
                            max={addDays(todayISO(), d.looptijdDagen || 30)}
                            value={pickDate}
                            onChange={(e) => setPickDate(e.target.value)}
                          />
                          <label className={styles.pickLbl}>{t("Hoe laat?")}</label>
                          <input
                            className={styles.pickInput}
                            type="time"
                            value={pickTime}
                            onChange={(e) => setPickTime(e.target.value)}
                          />
                        </>
                      )}
                      <button
                        className={styles.applyBtn}
                        disabled={
                          (d.brandId && d.bezoekDatum
                            ? false
                            : !pickDate || !pickTime || isPastISO(pickDate)) ||
                          pending === d.id
                        }
                        onClick={() => {
                          // Onder de bereik-eis? Dan is een motivatie verplicht.
                          // Maak dat zichtbaar met een rood randje i.p.v. de knop
                          // stil uit te schakelen.
                          if (!ok && !motivatie.trim()) {
                            setMotivErr(true);
                            return;
                          }
                          apply(d);
                        }}
                      >
                        {pending === d.id ? (
                          <Waiting label={t("Versturen")} />
                        ) : d.brandId && d.bezoekDatum ? (
                          t("Accepteren →")
                        ) : (
                          t("Verstuur aanvraag →")
                        )}
                      </button>
                      <button
                        type="button"
                        className={styles.pickCancel}
                        onClick={() => { setPickDeal(null); setPickDate(""); setPickTime(""); setMotivatie(""); }}
                        disabled={pending === d.id}
                      >
                        {t("Annuleren")}
                      </button>
                    </div>
                  ) : (
                    <>
                      <button className={styles.applyBtn} onClick={() => { setPickDeal(d.id ?? null); setPickDate(""); setMotivatie(""); }}>
                        {ok ? t("Ik wil deze deal →") : t("Ik wil deze deal (kort toelichten) →")}
                      </button>
                      {canTegen && (
                        <button type="button" className={styles.pickCancel} onClick={() => setTvDeal(d.id ?? null)}>
                          {t("Tegenvoorstel doen")}
                        </button>
                      )}
                    </>
                  )}
                  </>)}
                </div>
              );
            })}
          </div>
          {deals.length > MAX_DEALS_INGEKLAPT && !toonAlleDeals && (
            <button
              type="button"
              className={styles.toonMeerDeals}
              onClick={() => setToonAlleDeals(true)}
            >
              {t("Toon meer")} ({deals.length - MAX_DEALS_INGEKLAPT})
            </button>
          )}
          </>
        )}
      </div>

      {tvDeal && (() => {
        const d = deals.find((x) => x.id === tvDeal);
        if (!d) return null;
        return (
          <TegenvoorstelSheet
            huidigBedrag={creatorShare(d.bedrag)}
            bezig={pending === tvDeal}
            onClose={() => setTvDeal(null)}
            onSend={(tv) => verstuurTegenvoorstel(d, tv)}
          />
        );
      })()}

      {lb && <Lightbox photos={lb.photos} start={lb.start} onClose={() => setLb(null)} />}
    </div>
  );
}

function Lightbox({ photos, start, onClose }: { photos: string[]; start: number; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = start * el.clientWidth;
  }, [start]);
  return (
    <div className={styles.lb} onClick={onClose}>
      <button className={styles.lbClose} onClick={onClose} aria-label={t("Sluiten")}>✕</button>
      <div className={styles.lbTrack} ref={ref} onClick={(e) => e.stopPropagation()}>
        {photos.map((p, i) => (
          <div key={i} className={styles.lbSlide}>
            <img src={p} alt="" className={styles.lbImg} />
          </div>
        ))}
      </div>
    </div>
  );
}
