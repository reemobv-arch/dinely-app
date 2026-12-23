"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  listRestaurants,
  listAllDeals,
  listAllReviews,
  coordsFor,
  avgVibe,
  type PublicRestaurant,
} from "@/lib/appdata";
import type { Deal, Review } from "@/lib/types";
import BottomNav from "../BottomNav";
import EmptyState from "../EmptyState";
import LangToggle from "../LangToggle";
import { useT } from "@/lib/i18n";
import { filterRestaurants, categorieHeeftKeuken, SFEER_FILTER, GELEGENHEDEN } from "@/lib/discoverFilter";
import { sorteerOpBoost } from "@/lib/feedBoost";
import { coverFoto } from "@/lib/restaurantProfile";
import { cardTags } from "@/lib/cardTags";
import { readSnapshot, writeSnapshot } from "@/lib/snapshotCache";
import styles from "./discover.module.css";

const MapView = dynamic(() => import("./MapView"), { ssr: false });

// Steden voor de dropdown. We tonen alleen die ook echt in de adressen voorkomen.
const STEDEN = [
  "Amsterdam", "Rotterdam", "Den Haag", "Utrecht", "Eindhoven", "Groningen",
  "Tilburg", "Almere", "Breda", "Nijmegen", "Haarlem", "Arnhem", "Amersfoort",
  "Zaanstad", "Den Bosch", "Zwolle", "Maastricht", "Leiden", "Dordrecht", "Delft",
];

// Categorieën in vaste volgorde (zelfde set als in het restaurantprofiel).
const CATEGORIEEN = [
  "Restaurant", "Bistro", "Brasserie", "Lunchroom",
  "Café", "Koffiezaak", "Bar", "Cafetaria",
];

// Vaste keuken-lijst (zelfde als in het restaurantprofiel), geen data-gestuurde opties.
const KEUKENS = [
  "Bistro", "Italiaans", "Frans", "Grieks", "Turks", "Japans / Sushi",
  "Aziatisch", "Mediterraan", "Spaans", "Mexicaans", "Vega / Vegan",
  "Vlees / Grill", "Vis / Seafood", "Modern Europees", "Fusion", "Café / Brasserie",
];

export default function DiscoverPage() {
  const router = useRouter();
  const t = useT();
  const [rows, setRows] = useState<PublicRestaurant[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [busy, setBusy] = useState(true);

  const [q, setQ] = useState("");
  const [stad, setStad] = useState(""); // standaard heel Nederland
  const [categorie, setCategorie] = useState("");
  const [keuken, setKeuken] = useState("");
  const [prijs, setPrijs] = useState("");
  const [gelegenheid, setGelegenheid] = useState<string[]>([]);
  const [sfeer, setSfeer] = useState<string[]>([]); // vaste sfeer-filterkeuzes (SFEER_FILTER-keys)
  const [metDeals, setMetDeals] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false); // filters achter de ≡-knop

  // Volledige vaste categorie-lijst altijd tonen (plus eventuele afwijkende
  // waarden die al in de data staan), zodat de filter compleet voelt.
  const categorieen = useMemo(() => {
    const aanwezig = [...new Set(rows.map((r) => r.categorie).filter(Boolean) as string[])];
    const extra = aanwezig.filter((c) => !CATEGORIEEN.includes(c));
    return [...CATEGORIEEN, ...extra];
  }, [rows]);
  // Keuken-filter alleen tonen bij categorieën waar keuken relevant is.
  const toonKeuken = categorieHeeftKeuken(categorie);
  function toggleSfeer(key: string) {
    setSfeer((prev) => (prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]));
  }
  function toggleGelegenheid(g: string) {
    setGelegenheid((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));
  }
  // Bij een categorie zonder keuken vervalt een eerder gekozen keuken.
  function kiesCategorie(v: string) {
    setCategorie(v);
    if (!categorieHeeftKeuken(v)) setKeuken("");
  }
  // Steden voor de dropdown: bekende NL-steden die ook echt in de adressen
  // voorkomen (anders de volledige lijst als er nog geen data is).
  const steden = useMemo(() => {
    const inData = STEDEN.filter((c) =>
      rows.some((r) => `${r.stad || ""} ${r.adres || ""}`.toLowerCase().includes(c.toLowerCase()))
    );
    return inData.length ? inData : STEDEN;
  }, [rows]);
  const filtersActief = !!(categorie || keuken || prijs || gelegenheid.length || sfeer.length || metDeals);
  const aantalActief =
    [stad, categorie, keuken, prijs, metDeals ? "d" : ""].filter(Boolean).length +
    gelegenheid.length +
    sfeer.length;
  function wisFilters() {
    setCategorie("");
    setKeuken("");
    setPrijs("");
    setGelegenheid([]);
    setSfeer([]);
    setMetDeals(false);
  }

  useEffect(() => {
    // Meteen de laatst bekende data tonen (stale-while-revalidate).
    const cached = readSnapshot<{ r: PublicRestaurant[]; d: Deal[]; rv: Review[] }>("dinely:discover");
    if (cached) {
      setRows(cached.r);
      setDeals(cached.d);
      setReviews(cached.rv);
      setBusy(false);
    }
    (async () => {
      try {
        const [r, d, rv] = await Promise.all([
          listRestaurants(),
          listAllDeals(),
          listAllReviews(),
        ]);
        setRows(r);
        setDeals(d);
        setReviews(rv);
        writeSnapshot("dinely:discover", { r, d, rv });
      } finally {
        setBusy(false);
      }
    })();
  }, []);

  const filtered = useMemo(
    () => sorteerOpBoost(filterRestaurants(rows, { q, stad, categorie, keuken, prijs, gelegenheid, sfeer, metDeals }, deals)),
    [rows, q, stad, categorie, keuken, prijs, gelegenheid, sfeer, metDeals, deals]
  );

  const points = useMemo(
    () =>
      filtered.map((r) => {
        const [lat, lng] =
          typeof r.lat === "number" && typeof r.lng === "number"
            ? [r.lat, r.lng]
            : coordsFor(r.id);
        const open = deals.filter((d) => d.owner === r.id && d.status === "open").length;
        return { id: r.id, name: r.naam || "Restaurant", lat, lng, hasDeal: open > 0, deals: open };
      }),
    [filtered, deals]
  );

  function dealCount(id: string) {
    return deals.filter((d) => d.owner === id && d.status === "open").length;
  }
  function vibe(id: string) {
    return avgVibe(reviews.filter((r) => r.restaurantId === id));
  }
  function cover(r: PublicRestaurant) {
    return coverFoto(r.media);
  }

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <Link href="/start" className={styles.back}>‹</Link>
        <div className={styles.brand}>Dine<span>ly</span></div>
        <LangToggle />
      </header>

      <div className={styles.mapBig}>
        {!busy && points.length > 0 && (
          <MapView points={points} onSelect={(id) => router.push(`/r/${id}`)} />
        )}
        {!busy && points.length === 0 && (
          <div className={styles.mapEmpty}>{t("Nog geen restaurants om te tonen.")}</div>
        )}
        <div className={styles.floatBar}>
          <div className={styles.searchRow}>
            <span className={styles.si}>⌕</span>
            <input
              className={styles.sInput}
              placeholder={t("Zoek een restaurant")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && (
              <button type="button" className={styles.sClear} onClick={() => setQ("")} aria-label={t("Zoekopdracht wissen")}>✕</button>
            )}
          </div>
          <button type="button" className={styles.filterBtn} onClick={() => setSheetOpen(true)} aria-label={t("Filters")}>
            <span className={styles.burger}><i /><i /><i /></span>
            {aantalActief > 0 && <span className={styles.filterDot}>{aantalActief}</span>}
          </button>
        </div>
      </div>

      {aantalActief > 0 && (
        <div className={styles.activeChips}>
          {stad && <button type="button" className={styles.aChip} onClick={() => setStad("")}>{stad} <span>✕</span></button>}
          {categorie && <button type="button" className={styles.aChip} onClick={() => kiesCategorie("")}>{t(categorie)} <span>✕</span></button>}
          {keuken && <button type="button" className={styles.aChip} onClick={() => setKeuken("")}>{keuken} <span>✕</span></button>}
          {prijs && <button type="button" className={styles.aChip} onClick={() => setPrijs("")}>{prijs} <span>✕</span></button>}
          {gelegenheid.map((g) => (
            <button key={g} type="button" className={styles.aChip} onClick={() => toggleGelegenheid(g)}>{t(g)} <span>✕</span></button>
          ))}
          {sfeer.map((s) => (
            <button key={s} type="button" className={styles.aChip} onClick={() => toggleSfeer(s)}>{t(s)} <span>✕</span></button>
          ))}
          {metDeals && <button type="button" className={styles.aChip} onClick={() => setMetDeals(false)}>{t("Met deals")} <span>✕</span></button>}
        </div>
      )}

      <div className={styles.listHead}>
        <span>{filtered.length} {filtered.length === 1 ? t("restaurant") : t("restaurants")}</span>
        <span className={styles.mut}>{stad ? `${t("in")} ${stad}` : t("in heel Nederland")}</span>
      </div>

      <div className={styles.list}>
        {busy ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={styles.card} aria-hidden>
              <div className={styles.thumb}>
                <span className="sk" style={{ position: "absolute", inset: 0 }} />
                <div className={styles.cardGlass}>
                  <span className="sk" style={{ display: "block", height: 18, width: "55%", marginBottom: 9 }} />
                  <span className="sk" style={{ display: "block", height: 12, width: "72%" }} />
                </div>
              </div>
            </div>
          ))
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="⌕"
            title={t("Niks gevonden")}
            text={t("Geen restaurants voor deze zoekopdracht of filters. Pas je selectie aan.")}
            actionLabel={q || filtersActief ? t("Wis filters") : undefined}
            onAction={() => {
              setQ("");
              wisFilters();
            }}
          />
        ) : (
          filtered.map((r) => {
            const img = cover(r);
            const v = vibe(r.id);
            const dc = dealCount(r.id);
            const tags = cardTags(r);
            return (
              <Link key={r.id} href={`/r/${r.id}`} className={styles.card}>
                <div className={styles.thumb} style={img ? { backgroundImage: `url(${img})` } : undefined}>
                  {!img && <span className={styles.thumbFallback}>Dinely</span>}
                  {dc > 0 && <span className={styles.dealBadge}>{dc} deal{dc === 1 ? "" : "s"}</span>}
                  <div className={styles.cardGlass}>
                    <div className={styles.cardTop}>
                      <h3>{r.naam || t("Naamloos restaurant")}</h3>
                      {v != null && (() => {
                        const s5 = Math.max(0, Math.min(5, v / 2)); // vibe /10 -> /5
                        return (
                          <span className={styles.rating} title={t("Gemiddelde beoordeling uit reviews")}>
                            <span className={styles.stars} aria-label={`${s5.toFixed(1)} ${t("van 5")}`}>
                              <span className={styles.starsBg}>★★★★★</span>
                              <span className={styles.starsFg} style={{ width: `${(s5 / 5) * 100}%` }}>★★★★★</span>
                            </span>
                            <span className={styles.ratingNum}>{s5.toFixed(1)}</span>
                          </span>
                        );
                      })()}
                    </div>
                    {tags.length > 0 ? (
                      <div className={styles.tagRow}>
                        {tags.map((tg) => (
                          <span key={tg} className={styles.tag}>{t(tg)}</span>
                        ))}
                      </div>
                    ) : (
                      <div className={styles.cardMeta}>{t("Nog geen gegevens")}</div>
                    )}
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </div>

      <BottomNav />

      {sheetOpen && (
        <div className={styles.sheetOverlay} onClick={() => setSheetOpen(false)}>
          <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
            <div className={styles.sheetGrip} />
            <div className={styles.sheetHead}>
              <b>{t("Filters")}</b>
              <button type="button" className={styles.sheetClose} onClick={() => setSheetOpen(false)} aria-label={t("Sluiten")}>✕</button>
            </div>

            <div className={styles.sLabel}>{t("Stad")}</div>
            <select className={styles.sSelect} value={steden.includes(stad) ? stad : ""} onChange={(e) => setStad(e.target.value)}>
              <option value="">{t("Heel Nederland")}</option>
              {steden.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <div className={styles.sLabel}>{t("Categorie")}</div>
            <select className={styles.sSelect} value={categorie} onChange={(e) => kiesCategorie(e.target.value)}>
              <option value="">{t("Alle categorieën")}</option>
              {categorieen.map((c) => (
                <option key={c} value={c}>{t(c)}</option>
              ))}
            </select>

            {toonKeuken && (
              <>
                <div className={styles.sLabel}>{t("Keuken")}</div>
                <select className={styles.sSelect} value={keuken} onChange={(e) => setKeuken(e.target.value)}>
                  <option value="">{t("Alle keukens")}</option>
                  {KEUKENS.map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </>
            )}

            <div className={styles.sLabel}>{t("Gelegenheid")}</div>
            <div className={styles.priceRow} style={{ flexWrap: "wrap" }}>
              {GELEGENHEDEN.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`${styles.pBtn} ${gelegenheid.includes(g) ? styles.pBtnOn : ""}`}
                  onClick={() => toggleGelegenheid(g)}
                >
                  {t(g)}
                </button>
              ))}
            </div>

            <div className={styles.sLabel}>{t("Sfeer")}</div>
            <div className={styles.priceRow} style={{ flexWrap: "wrap" }}>
              {SFEER_FILTER.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className={`${styles.pBtn} ${sfeer.includes(s.key) ? styles.pBtnOn : ""}`}
                  onClick={() => toggleSfeer(s.key)}
                >
                  {t(s.key)}
                </button>
              ))}
            </div>

            <div className={styles.sLabel}>{t("Prijs")}</div>
            <div className={styles.priceRow}>
              {["€", "€€", "€€€", "€€€€"].map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`${styles.pBtn} ${prijs === p ? styles.pBtnOn : ""}`}
                  onClick={() => setPrijs(prijs === p ? "" : p)}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className={styles.sLabel}>{t("Tonen")}</div>
            <div className={styles.priceRow}>
              <button
                type="button"
                className={`${styles.pBtn} ${!metDeals ? styles.pBtnOn : ""}`}
                onClick={() => setMetDeals(false)}
              >
                {t("Alle restaurants")}
              </button>
              <button
                type="button"
                className={`${styles.pBtn} ${metDeals ? styles.pBtnOn : ""}`}
                onClick={() => setMetDeals(true)}
              >
                {t("Alleen met deals")}
              </button>
            </div>

            <div className={styles.sheetActions}>
              {aantalActief > 0 && (
                <button type="button" className={styles.sWis} onClick={() => { setStad(""); wisFilters(); }}>{t("Wis alles")}</button>
              )}
              <button type="button" className={styles.applyBtn} onClick={() => setSheetOpen(false)}>
                {t("Toon")} {filtered.length} {filtered.length === 1 ? t("restaurant") : t("restaurants")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
