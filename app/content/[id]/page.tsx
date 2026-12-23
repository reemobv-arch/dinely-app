"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useApp } from "@/lib/appauth";
import {
  listMyApplications,
  listAllDeals,
  getRestaurantById,
  uploadContentFileResumable,
  createContent,
  markApplicationContentPosted,
  awardPoints,
} from "@/lib/appdata";
import type { Application, ContentItem } from "@/lib/types";
import { useT } from "@/lib/i18n";
import Waiting from "../../Waiting";
import styles from "./content.module.css";

type Picked = {
  id: string; // stabiele sleutel voor updates tijdens uploaden
  file: File;
  url: string;
  type: "image" | "video";
  soort: "food" | "sfeer"; // per media: food of sfeer
  beschrijving: string; // per media: eigen omschrijving (eten, cocktail, sfeer…)
  progress: number; // 0-100 upload-voortgang
  uploaded?: ContentItem; // resultaat zodra de upload klaar is
  failed?: boolean;
};

export default function ContentPage() {
  const params = useParams();
  const id = String(params.id);
  const router = useRouter();
  const t = useT();
  const { uid, session, loading, profile } = useApp();

  const [app, setApp] = useState<Application | null>(null);
  const [restNaam, setRestNaam] = useState("");
  const [gevraagd, setGevraagd] = useState("");
  const [notFound, setNotFound] = useState(false);

  const [picked, setPicked] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const [mine, deals] = await Promise.all([listMyApplications(uid), listAllDeals()]);
      const found = mine.find((a) => a.id === id) ?? null;
      if (!found) { setNotFound(true); return; }
      setApp(found);
      const deal = deals.find((d) => d.id === found.dealId);
      setGevraagd(deal?.gevraagd ?? "");
      const r = await getRestaurantById(found.restaurantId);
      setRestNaam(r?.naam ?? "Restaurant");
    })();
  }, [uid, id]);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const next: Picked[] = files.map((f) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file: f,
      url: URL.createObjectURL(f),
      type: (f.type.startsWith("video") ? "video" : "image") as "image" | "video",
      soort: "food",
      beschrijving: "",
      progress: 0,
    }));
    setPicked((p) => [...p, ...next]);
    // Direct beginnen met uploaden (op de achtergrond), niet pas bij 'Plaatsen'.
    next.forEach((item) => {
      uploadContentFileResumable(item.file, (pct) => patchById(item.id, { progress: pct }))
        .then((uploaded) => patchById(item.id, { uploaded, progress: 100 }))
        .catch(() => patchById(item.id, { failed: true }));
    });
    e.target.value = "";
  }
  function patchById(pid: string, patch: Partial<Picked>) {
    setPicked((p) => p.map((x) => (x.id === pid ? { ...x, ...patch } : x)));
  }
  function removeById(pid: string) {
    setPicked((p) => p.filter((x) => x.id !== pid));
  }

  async function submit() {
    if (!app || picked.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      // Per media een eigen content-item: elk stuk kan food óf sfeer zijn en een
      // eigen beschrijving hebben (de ene over het eten, de ander over de cocktail).
      // De bestanden zijn al bij het kiezen geüpload; hier gebruiken we het
      // resultaat (of, mocht er nog eentje lopen, ronden we die eerst af).
      for (const p of picked) {
        const item = p.uploaded ?? (await uploadContentFileResumable(p.file));
        const besch = p.beschrijving.trim();
        await createContent({
          restaurantId: app.restaurantId,
          dealId: app.dealId,
          naam: profile.naam || app.handle || "Creator",
          caption: besch,
          media: [item],
          soort: p.soort,
          gerecht: p.soort === "food" ? besch : "",
        });
      }
      if (app.id) {
        await markApplicationContentPosted(app.id);
        awardPoints(app.id, "content"); // best-effort, blokkeert de flow niet
      }
      router.replace("/mij");
    } catch {
      setError(t("Uploaden mislukt. Staat Cloud Storage aan in Firebase? Probeer anders opnieuw."));
      setBusy(false);
    }
  }

  if (notFound) {
    return (
      <div className={styles.wrap}>
        <div className={styles.center}>
          <p className={styles.msg}>{t("Deze deal is niet gevonden.")}</p>
          <button className="btn btn-ghost" onClick={() => router.replace("/mij")}>{t("Terug")}</button>
        </div>
      </div>
    );
  }

  const bezigUploaden = picked.some((p) => !p.uploaded && !p.failed);
  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <button className={styles.close} onClick={() => router.replace("/mij")}>✕</button>
        <div className={styles.rest}>{restNaam}</div>
      </header>

      <div className={styles.body}>
        <h1 className={styles.h1}>{t("Plaats je content")}</h1>

        <div className={styles.note}>
          <b>{t("We waarderen het als je @DinelyApp tagt")}</b> {t("in je story/reel op Instagram of TikTok. Upload daarna dezelfde foto's of video hier")}{gevraagd ? ` (${t("gevraagd")}: ${gevraagd})` : ""}.
        </div>

        <p className={styles.soortHint}>
          {t("Kies per foto of video of het food of sfeer is, en geef een korte beschrijving (de ene kan over het eten gaan, de ander over de cocktail).")}
        </p>

        {bezigUploaden && (
          <div className={styles.note} style={{ marginTop: 12 }}>
            {t("Je bestanden uploaden nu. Houd Dinely open tot ze klaar zijn (✓), dan kun je plaatsen.")}
          </div>
        )}

        {picked.length > 0 && (
          <div className={styles.items}>
            {picked.map((p, i) => (
              <div key={i} className={styles.item}>
                <div className={styles.thumb}>
                  {p.type === "video" ? (
                    <video
                      src={p.url}
                      muted
                      playsInline
                      preload="metadata"
                      className={styles.media}
                      onLoadedMetadata={(e) => {
                        try {
                          e.currentTarget.currentTime = 0.1;
                        } catch {
                          /* niet kritiek */
                        }
                      }}
                    />
                  ) : (
                    <img src={p.url} alt="" className={styles.media} />
                  )}
                  <button className={styles.rm} onClick={() => removeById(p.id)}>✕</button>
                  {p.type === "video" && <span className={styles.vtag}>video</span>}
                  {/* Upload-voortgang per item (of 'klaar'/'mislukt'). */}
                  {p.failed ? (
                    <span className={styles.upState} style={{ color: "var(--crit)" }}>{t("mislukt")}</span>
                  ) : p.uploaded ? (
                    <span className={styles.upState} style={{ color: "var(--good)" }}>{t("klaar ✓")}</span>
                  ) : (
                    <span className={styles.upOverlay}>{p.progress}%</span>
                  )}
                </div>
                <div className={styles.itemCtrl}>
                  <div className={styles.soortRow}>
                    <button
                      type="button"
                      className={`${styles.soortMini} ${p.soort === "food" ? styles.soortOn : ""}`}
                      onClick={() => patchById(p.id, { soort: "food" })}
                    >
                      🍽️ Food
                    </button>
                    <button
                      type="button"
                      className={`${styles.soortMini} ${p.soort === "sfeer" ? styles.soortOn : ""}`}
                      onClick={() => patchById(p.id, { soort: "sfeer" })}
                    >
                      ✨ {t("Sfeer")}
                    </button>
                  </div>
                  <input
                    className={styles.inp}
                    value={p.beschrijving}
                    onChange={(e) => patchById(p.id, { beschrijving: e.target.value })}
                    placeholder={p.soort === "food" ? t("Bijv. Short rib met truffelpuree") : t("Bijv. het rooftop-terras")}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <button className={styles.addBtn} onClick={() => inputRef.current?.click()}>
          + {t("Foto of video toevoegen")}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          hidden
          onChange={onPick}
        />

        {error && <div className={styles.err}>{error}</div>}
      </div>

      <div className={styles.footer}>
        <button
          className="btn btn-gold"
          style={{ flex: 1 }}
          disabled={busy || picked.length === 0 || bezigUploaden}
          onClick={submit}
        >
          {busy ? (
            <Waiting label={t("Plaatsen")} />
          ) : bezigUploaden ? (
            <Waiting label={t("Uploaden")} />
          ) : (
            `${t("Plaats op")} ${restNaam}`
          )}
        </button>
      </div>
    </div>
  );
}
