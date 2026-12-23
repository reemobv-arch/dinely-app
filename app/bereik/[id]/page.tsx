"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useApp } from "@/lib/appauth";
import {
  listMyApplications,
  getRestaurantById,
  uploadCreatorPhoto,
  validateStatsImage,
  submitReach,
  awardPoints,
} from "@/lib/appdata";
import { canSubmitReach, isValidEntry, type ReachEntry } from "@/lib/reach";
import type { Application } from "@/lib/types";
import { useT } from "@/lib/i18n";
import Waiting from "../../Waiting";
import styles from "./bereik.module.css";

const KANALEN = ["Instagram", "TikTok", "YouTube", "Facebook", "Anders"];

type Entry = ReachEntry & { busy?: boolean; err?: string; correctie?: boolean };

export default function BereikPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const appId = params?.id;
  const t = useT();
  const { session, uid, loading } = useApp();

  const [app, setApp] = useState<Application | null>(null);
  const [restNaam, setRestNaam] = useState("");
  const [busy, setBusy] = useState(true);
  const [entries, setEntries] = useState<Entry[]>([{ bereik: 0 }]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router]);

  useEffect(() => {
    if (!uid || !appId) return;
    (async () => {
      try {
        const apps = await listMyApplications(uid);
        const a = apps.find((x) => x.id === appId) || null;
        setApp(a);
        if (a?.reachEntries?.length) setEntries(a.reachEntries.map((e) => ({ ...e })));
        if (a?.restaurantId) {
          const r = await getRestaurantById(a.restaurantId);
          if (r?.naam) setRestNaam(r.naam);
        }
      } finally {
        setBusy(false);
      }
    })();
  }, [uid, appId]);

  function patch(i: number, p: Partial<Entry>) {
    setEntries((prev) => prev.map((e, idx) => (idx === i ? { ...e, ...p } : e)));
  }
  function addEntry() {
    setEntries((prev) => [...prev, { bereik: 0 }]);
  }
  function removeEntry(i: number) {
    setEntries((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev));
  }

  async function uploadShot(i: number, f: File) {
    patch(i, { busy: true, err: "" });
    try {
      const url = await uploadCreatorPhoto(f, { maxDim: 2200, quality: 0.85 });
      const check = await validateStatsImage(url);
      if (!check.ok) {
        patch(i, { err: `${t("Dit lijkt geen statistieken-screenshot.")} ${check.detail || ""}`.trim() });
      } else {
        patch(i, {
          foto: url,
          statsGeldig: true,
          ...(typeof check.bereik === "number" ? { bereik: check.bereik } : {}),
          ...(check.kanaal ? { kanaal: check.kanaal } : {}),
        });
      }
    } catch {
      patch(i, { err: t("Uploaden mislukt. Probeer het opnieuw.") });
    } finally {
      patch(i, { busy: false });
    }
  }

  async function opslaan() {
    if (!appId || !uid || !canSubmitReach(entries)) return;
    setSaving(true);
    const schoon: ReachEntry[] = entries
      .filter(isValidEntry)
      .map((e) => ({
        datum: e.datum || undefined,
        kanaal: e.kanaal || undefined,
        bereik: Number(e.bereik) || 0,
        foto: e.foto || undefined,
        statsGeldig: e.statsGeldig,
      }));
    try {
      await submitReach(appId, uid, schoon);
      awardPoints(appId, "stats"); // best-effort, blokkeert de flow niet
      router.push("/mij");
    } catch {
      setSaving(false);
    }
  }

  if (loading || !session || busy) return <div className={styles.loading}>{t("Laden…")}</div>;
  if (!app)
    return (
      <div className={styles.notFound}>
        <p className={styles.nfTitle}>{t("Deze deal staat niet op dit account.")}</p>
        <p className={styles.nfText}>
          {t("Log je in met hetzelfde account waarmee je je hebt aangemeld? Je vindt al je deals terug onder Mijn deals.")}
        </p>
        <button className="btn btn-gold" onClick={() => router.push("/mijn-deals")}>
          {t("Naar mijn deals")}
        </button>
      </div>
    );

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <button className={styles.back} onClick={() => router.push("/mij")} aria-label={t("Terug")}>‹</button>
        <div className={styles.brand}>{t("Bereik doorgeven")}</div>
        <div style={{ width: 42 }} />
      </header>

      <div className={styles.body}>
        <h1 className={styles.h1}>{t("Hoeveel mensen heb je bereikt")}{restNaam ? ` ${t("voor")} ${restNaam}` : ""}?</h1>
        <p className={styles.lead}>
          {t("Upload een screenshot van je statistieken (dan lezen we het bereik automatisch uit), of vul het zelf in. Meerdere posts? Voeg ze los toe.")}
        </p>

        {entries.map((e, i) => {
          // Na herkenning tonen we de gevonden gegevens compact, met één knop om
          // te corrigeren. De losse velden verschijnen alleen als er (nog) geen
          // geldige screenshot is, als het bereik niet uitgelezen kon worden, of
          // als de creator zelf op "Corrigeer" tikt.
          const herkend = !!e.statsGeldig && !!e.foto;
          const bereikOk = Number(e.bereik) > 0;
          const toonVelden = !herkend || e.correctie || !bereikOk;
          return (
            <div key={i} className={styles.card}>
              <div className={styles.cardTop}>
                <span className={styles.postNr}>{t("Post")} {i + 1}</span>
                {entries.length > 1 && (
                  <button className={styles.remove} onClick={() => removeEntry(i)} aria-label={t("Verwijderen")}>✕</button>
                )}
              </div>

              {/* Screenshot (optioneel, met OCR) */}
              <label className={styles.shot} style={e.foto ? { backgroundImage: `url(${e.foto})` } : undefined}>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  disabled={e.busy}
                  onChange={(ev) => {
                    const f = ev.target.files?.[0];
                    ev.currentTarget.value = "";
                    if (f) uploadShot(i, f);
                  }}
                />
                {e.busy ? (
                  <span className={styles.shotHint}><Waiting label={t("Uitlezen")} /></span>
                ) : e.foto ? (
                  <span className={styles.shotChange}>{t("Andere screenshot")}</span>
                ) : (
                  <span className={styles.shotHint}>＋ {t("Upload statistieken-screenshot")}</span>
                )}
              </label>
              {e.err && <p className={styles.err}>{e.err}</p>}

              {/* Herkend uit de screenshot: compacte samenvatting + corrigeer-knop. */}
              {herkend && bereikOk && (
                <div className={styles.herkend}>
                  <div className={styles.herkendRij}>
                    <span className={styles.herkendCheck}>✓</span>
                    <div>
                      <div className={styles.herkendBereik}>
                        {Number(e.bereik).toLocaleString("nl-NL")} {t("mensen bereikt")}
                      </div>
                      <div className={styles.herkendMeta}>
                        {[e.kanaal, e.datum].filter(Boolean).join(" · ") || t("uit je screenshot")}
                      </div>
                    </div>
                  </div>
                  {!e.correctie && (
                    <button type="button" className={styles.corrigeer} onClick={() => patch(i, { correctie: true })}>
                      {t("Corrigeer")}
                    </button>
                  )}
                </div>
              )}

              {herkend && !bereikOk && (
                <p className={styles.herkendHint}>{t("We konden het bereik niet uit je screenshot lezen. Vul het hieronder even in.")}</p>
              )}

              {toonVelden && (
                <>
                  {!herkend && <div className={styles.or}>{t("of vul zelf in")}</div>}
                  <div className={styles.fields}>
                    <div className={styles.field}>
                      <label className={styles.lbl}>{t("Bereik (mensen bereikt)")}</label>
                      <input
                        className="inp"
                        type="number"
                        min={0}
                        inputMode="numeric"
                        placeholder={t("bijv. 25.000")}
                        value={e.bereik || ""}
                        onChange={(ev) => patch(i, { bereik: Number(ev.target.value) })}
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.lbl}>{t("Kanaal")}</label>
                      <select
                        className="inp"
                        value={e.kanaal || ""}
                        onChange={(ev) => patch(i, { kanaal: ev.target.value })}
                      >
                        <option value="">{t("Kies…")}</option>
                        {KANALEN.map((k) => (
                          <option key={k} value={k}>{t(k)}</option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.field}>
                      <label className={styles.lbl}>{t("Datum van de post")} <span className={styles.optioneel}>{t("(optioneel)")}</span></label>
                      <input
                        className="inp"
                        type="date"
                        value={e.datum || ""}
                        onChange={(ev) => patch(i, { datum: ev.target.value })}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}

        <button className={styles.add} onClick={addEntry}>＋ {t("Nog een post toevoegen")}</button>
      </div>

      <div className={styles.footer}>
        <button
          className="btn btn-gold"
          style={{ flex: 1 }}
          disabled={!canSubmitReach(entries) || saving}
          onClick={opslaan}
        >
          {saving ? <Waiting label={t("Versturen")} /> : t("Bereik doorgeven")}
        </button>
      </div>
    </div>
  );
}
