"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/appauth";
import { saveCreator, uploadCreatorPhoto, validateStatsImage, saveOntoereikendeAanmelding } from "@/lib/appdata";
import { useT } from "@/lib/i18n";
import { parseVolgers, totaalVolgers } from "@/lib/volgers";
import { lookupInstagram } from "@/lib/igLookup";
import Waiting from "../Waiting";
import styles from "./creator.module.css";

const MIN_VOLGERS = 3000;
const STEPS = 9;
const CATEGORIEEN = ["Food", "Lifestyle", "Fashion", "Travel", "Fitness", "Beauty", "Vegan", "Overig"];

export default function CreatorPage() {
  const router = useRouter();
  const t = useT();
  const { session, loading, profile, saveProfile } = useApp();

  // Preview-modus (?preview=1): bekijk de onboarding zonder login. ?step=N springt
  // meteen naar een stap. De Instagram-ophaal wordt dan nagebootst (geen echte API).
  const [preview] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("preview") === "1";
    } catch {
      return false;
    }
  });

  // Auto-ophaal van IG-volgers staat uit tot de Meta-koppeling live is. Zet
  // NEXT_PUBLIC_IG_LOOKUP_ENABLED=1 zodra de Meta-app + envs klaarstaan. In de
  // preview is het altijd aan zodat de UX getoond kan worden.
  const igLookupAan = preview || process.env.NEXT_PUBLIC_IG_LOOKUP_ENABLED === "1";

  const [step, setStep] = useState(0);
  const [naam, setNaam] = useState("");
  const [email, setEmail] = useState("");
  const [regio, setRegio] = useState("");
  const [geslacht, setGeslacht] = useState<"vrouw" | "man" | "">("");
  const [leeftijd, setLeeftijd] = useState<number | "">("");
  const [foto, setFoto] = useState("");
  const [fotoBusy, setFotoBusy] = useState(false);
  const [fotoError, setFotoError] = useState("");
  const [statsFoto, setStatsFoto] = useState("");
  const [statsBusy, setStatsBusy] = useState(false);
  const [statsError, setStatsError] = useState("");
  const [categorieen, setCategorieen] = useState<string[]>([]);
  function toggleCategorie(c: string) {
    setCategorieen((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : prev.length < 3 ? [...prev, c] : prev
    );
  }
  const [ig, setIg] = useState({ handle: "", vol: 0 });
  const [tt, setTt] = useState({ handle: "", vol: 0 });
  const [, setDealParam] = useState("");

  useEffect(() => {
    if (preview) return; // preview: geen login vereist
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router, preview]);

  useEffect(() => {
    if (profile.naam) setNaam(profile.naam);
    if (profile.email) setEmail(profile.email);
    if (profile.regio) setRegio(profile.regio);
    if (profile.geslacht) setGeslacht(profile.geslacht);
    if (profile.instagram) setIg((s) => ({ ...s, handle: profile.instagram }));
    if (profile.tiktok) setTt((s) => ({ ...s, handle: profile.tiktok }));
    if (profile.statsFoto) setStatsFoto(profile.statsFoto);
    if (profile.categorie)
      setCategorieen(profile.categorie.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3));
    try {
      const sp = new URLSearchParams(window.location.search);
      const p = sp.get("deal");
      if (p) setDealParam(`?deal=${p}`);
      const st = parseInt(sp.get("step") || "", 10);
      if (preview && Number.isFinite(st)) setStep(Math.max(0, Math.min(STEPS - 1, st)));
    } catch {
      /* negeer */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totaal = totaalVolgers(ig.vol, tt.vol);
  const genoeg = totaal >= MIN_VOLGERS;

  // Valt de creator op het laatste scherm af op te weinig volgers? Dan bewaren we
  // de ingevulde gegevens toch (voor de admin, tab "Ontoereikend"). Eenmalig.
  const ontoereikendBewaard = useRef(false);
  useEffect(() => {
    if (step !== 8 || genoeg || ontoereikendBewaard.current) return;
    ontoereikendBewaard.current = true;
    void saveOntoereikendeAanmelding({
      naam,
      email: email.trim(),
      instagram: ig.handle,
      tiktok: tt.handle,
      volgers: totaal,
      igVolgers: ig.vol || 0,
      ttVolgers: tt.vol || 0,
      categorie: categorieen.join(", "),
      regio: regio.trim() || "Amsterdam",
      geslacht,
      ...(typeof leeftijd === "number" && leeftijd > 0 ? { leeftijd } : {}),
      ...(session?.phone ? { telefoon: session.phone } : {}),
      ...(foto ? { foto } : {}),
      ...(statsFoto ? { statsFoto } : {}),
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, genoeg]);
  const leeftijdOk = typeof leeftijd === "number" && leeftijd >= 16 && leeftijd <= 100;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const canNext =
    step === 0
      ? !!naam.trim() && emailOk
      : step === 1
      ? true
      : step === 2
      ? !!geslacht
      : step === 3
      ? leeftijdOk
      : step === 4
      ? !!foto
      : true;
  const progress = ((step + 1) / STEPS) * 100;

  async function finish() {
    if (!genoeg) return;
    const platforms = [ig.handle ? "Instagram" : "", tt.handle ? "TikTok" : ""].filter(Boolean);
    const prof = {
      naam,
      email: email.trim(),
      instagram: ig.handle,
      tiktok: tt.handle,
      volgers: totaal,
      igVolgers: ig.vol || 0,
      ttVolgers: tt.vol || 0,
      foto,
      statsFoto,
      categorie: categorieen.join(", "),
      regio: regio.trim() || "Amsterdam",
      geslacht,
    };
    saveProfile(prof);
    try {
      localStorage.setItem("dinely-app:platforms", platforms.join(" · "));
    } catch {
      /* negeer */
    }
    try {
      const extra = typeof leeftijd === "number" && leeftijd > 0 ? { leeftijd } : {};
      const tel = session?.phone ? { telefoon: session.phone } : {};
      await saveCreator({ ...prof, ...extra, ...tel });
    } catch {
      /* opslaan ter goedkeuring best-effort */
    }
    router.push("/wachten");
  }

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <button
          type="button"
          className={styles.back}
          onClick={() => (step === 0 ? router.push("/start") : setStep((s) => s - 1))}
          aria-label={t("Terug")}
        >
          ‹
        </button>
        <div className={styles.progress}>
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
        <div style={{ width: 30 }} />
      </header>

      <div className={styles.body}>
        {step === 0 && (
          <div className={styles.stepBox}>
            <span className="eyebrow">{t("Stap")} 1 {t("van")} {STEPS}</span>
            <h1 className={styles.h1}>{t("Hoe heet je?")}</h1>
            <p className={styles.lead}>{t("Je naam of artiestennaam, zoals restaurants je zien.")}</p>
            <input
              className="inp"
              autoFocus
              value={naam}
              onChange={(e) => setNaam(e.target.value)}
              placeholder="Juul Bakker"
            />
            <label className="flabel" style={{ marginTop: 16 }}>{t("E-mailadres")}</label>
            <input
              className="inp"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jij@email.nl"
            />
            <p className={styles.lead} style={{ marginTop: 8, fontSize: 13 }}>
              {t("Hier laten we je weten zodra je bent goedgekeurd.")}
            </p>
            {email.trim() !== "" && !emailOk && (
              <p style={{ marginTop: 4, fontSize: 13, color: "var(--muted-2)" }}>
                {t("Vul een geldig e-mailadres in.")}
              </p>
            )}
          </div>
        )}

        {step === 1 && (
          <div className={styles.stepBox}>
            <span className="eyebrow">{t("Stap")} 2 {t("van")} {STEPS}</span>
            <h1 className={styles.h1}>{t("In welke stad zit je?")}</h1>
            <p className={styles.lead}>{t("Zo tonen we je deals bij jou in de buurt.")}</p>
            <input
              className="inp"
              autoFocus
              value={regio}
              onChange={(e) => setRegio(e.target.value)}
              placeholder="Amsterdam"
            />
          </div>
        )}

        {step === 2 && (
          <div className={styles.stepBox}>
            <span className="eyebrow">{t("Stap")} 3 {t("van")} {STEPS}</span>
            <h1 className={styles.h1}>{t("Ik ben…")}</h1>
            <p className={styles.lead}>{t("Restaurants filteren soms op wie ze zoeken.")}</p>
            <div className={styles.seg}>
              {(["vrouw", "man"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`${styles.segBtn} ${geslacht === g ? styles.segOn : ""}`}
                  onClick={() => setGeslacht(g)}
                >
                  {g === "vrouw" ? t("Vrouw") : t("Man")}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className={styles.stepBox}>
            <span className="eyebrow">{t("Stap")} 4 {t("van")} {STEPS}</span>
            <h1 className={styles.h1}>{t("Hoe oud ben je?")}</h1>
            <p className={styles.lead}>{t("We werken met creators van 16 jaar en ouder.")}</p>
            <input
              className="inp"
              type="number"
              min={16}
              max={100}
              inputMode="numeric"
              autoFocus
              value={leeftijd === "" ? "" : leeftijd}
              onChange={(e) => setLeeftijd(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="24"
            />
            {leeftijd !== "" && !leeftijdOk && (
              <p style={{ marginTop: 8, fontSize: 13, color: "var(--muted-2)" }}>
                {t("Vul een leeftijd tussen 16 en 100 in.")}
              </p>
            )}
          </div>
        )}

        {step === 4 && (
          <div className={styles.stepBox}>
            <span className="eyebrow">{t("Stap")} 5 {t("van")} {STEPS}</span>
            <h1 className={styles.h1}>{t("Zet je beste foto neer")}</h1>
            <p className={styles.lead}>{t("Deze foto zien restaurants als ze je uitkiezen. Kies er een die opvalt.")}</p>
            <label className={styles.fotoTile} style={foto ? { backgroundImage: `url(${foto})` } : undefined}>
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.currentTarget.value = "";
                  if (!f) return;
                  setFotoBusy(true);
                  setFotoError("");
                  try {
                    setFoto(await uploadCreatorPhoto(f));
                  } catch {
                    setFotoError(t("Uploaden mislukt. Probeer het opnieuw of kies een andere foto."));
                  } finally {
                    setFotoBusy(false);
                  }
                }}
              />
              {fotoBusy ? (
                <span className={styles.uploading}><Waiting label={t("Uploaden")} /></span>
              ) : foto ? (
                <span className={styles.fotoChange}>{t("Andere foto")}</span>
              ) : (
                <span className={styles.fotoHint}>＋ {t("Kies een foto")}</span>
              )}
            </label>
            {fotoError && (
              <p style={{ marginTop: 10, fontSize: 13, color: "var(--crit)" }}>{fotoError}</p>
            )}
          </div>
        )}

        {step === 7 && (
          <div className={styles.stepBox}>
            <span className="eyebrow">{t("Stap")} 8 {t("van")} {STEPS}</span>
            <h1 className={styles.h1}>{t("Bewijs je bereik")} <span style={{ color: "var(--muted-2)" }}>{t("(optioneel)")}</span></h1>
            <p className={styles.lead}>
              {t("Heb je een creator-/zakelijk account met statistieken? Upload dan een screenshot van je meest recente story of post (Instagram of TikTok). Zo zien restaurants je echte bereik. Geen statistieken? Sla deze stap gerust over.")}
            </p>
            <label
              className={styles.fotoTile}
              style={statsFoto ? { backgroundImage: `url(${statsFoto})` } : undefined}
            >
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.currentTarget.value = "";
                  if (!f) return;
                  setStatsBusy(true);
                  setStatsError("");
                  try {
                    const url = await uploadCreatorPhoto(f, { maxDim: 2200, quality: 0.85 });
                    const check = await validateStatsImage(url);
                    if (!check.ok) {
                      setStatsError(
                        `${t("Dit lijkt geen statistieken-screenshot.")} ${check.detail || ""} ${t("Zorg dat je bereik en de periode (bijv. 30 dagen) zichtbaar zijn, of sla deze stap over.")}`.trim()
                      );
                    } else {
                      setStatsFoto(url);
                    }
                  } catch {
                    setStatsError(t("Uploaden mislukt. Probeer het opnieuw."));
                  } finally {
                    setStatsBusy(false);
                  }
                }}
              />
              {statsBusy ? (
                <span className={styles.uploading}><Waiting label={t("Uploaden")} /></span>
              ) : statsFoto ? (
                <span className={styles.fotoChange}>{t("Andere screenshot")}</span>
              ) : (
                <span className={styles.fotoHint}>＋ {t("Upload screenshot")}</span>
              )}
            </label>
            {statsError && (
              <p style={{ marginTop: 10, fontSize: 13, color: "var(--crit)" }}>{statsError}</p>
            )}
            <label className="flabel" style={{ marginTop: 18, display: "block" }}>
              {t("Wat voor content maak je?")} <span style={{ color: "var(--muted-2)" }}>{t("(max 3)")}</span>
            </label>
            <div className={styles.cats}>
              {CATEGORIEEN.map((c) => {
                const on = categorieen.includes(c);
                const vol = categorieen.length >= 3 && !on;
                return (
                <button
                  key={c}
                  type="button"
                  className={`${styles.catChip} ${on ? styles.catChipOn : ""}`}
                  onClick={() => toggleCategorie(c)}
                  disabled={vol}
                  style={vol ? { opacity: 0.4 } : undefined}
                >
                  {t(c)}
                </button>
                );
              })}
            </div>
          </div>
        )}
        {step === 5 &&
          (igLookupAan ? (
            <InstagramStep
              nr={`${t("Stap")} 6 ${t("van")} ${STEPS}`}
              handle={ig.handle}
              vol={ig.vol}
              preview={preview}
              onHandle={(v) => setIg((s) => ({ ...s, handle: v }))}
              onVol={(v) => setIg((s) => ({ ...s, vol: v }))}
            />
          ) : (
            <PlatformStep
              label="Instagram"
              nr={`${t("Stap")} 6 ${t("van")} ${STEPS}`}
              color="#E1306C"
              handle={ig.handle}
              vol={ig.vol}
              onHandle={(v) => setIg((s) => ({ ...s, handle: v }))}
              onVol={(v) => setIg((s) => ({ ...s, vol: v }))}
            />
          ))}
        {step === 6 && (
          <PlatformStep
            label="TikTok"
            nr={`${t("Stap")} 7 ${t("van")} ${STEPS}`}
            color="#25F4EE"
            handle={tt.handle}
            vol={tt.vol}
            onHandle={(v) => setTt((s) => ({ ...s, handle: v }))}
            onVol={(v) => setTt((s) => ({ ...s, vol: v }))}
          />
        )}

        {step === 8 && (
          <div className={styles.stepBox}>
            {genoeg ? (
              <>
                <span className="eyebrow">{t("Klaar")}</span>
                <h1 className={styles.h1}>{t("Je profiel staat")}</h1>
                <p className={styles.lead}>{t("We tellen je bereik op. Later verifiëren we dit via de socials zelf.")}</p>
                <div className={styles.summary}>
                  <div className={styles.sumTotal}>
                    <b>{totaal.toLocaleString("nl-NL")}</b>
                    <span>{t("totaal bereik")}</span>
                  </div>
                  <div className={styles.sumRows}>
                    {ig.handle && <div><span>Instagram</span><b>{ig.vol.toLocaleString("nl-NL")}</b></div>}
                    {tt.handle && <div><span>TikTok</span><b>{tt.vol.toLocaleString("nl-NL")}</b></div>}
                  </div>
                </div>
                <div className={styles.note}>
                  {t("Je profiel wordt eerst door Dinely beoordeeld. Bereik is nu zelf ingevuld; straks koppelen we de echte Instagram- en TikTok-API voor een geverifieerd-badge.")}
                </div>
              </>
            ) : (
              <>
                <span className="eyebrow">{t("Bijna")}</span>
                <h1 className={styles.h1}>{t("Bedankt voor je interesse")}</h1>
                <p className={styles.lead}>
                  {t("Op dit moment werken we met creators vanaf")} <b>{MIN_VOLGERS.toLocaleString("nl-NL")} {t("volgers")}</b>.
                  {" "}{t("Jouw totaal is nu")} <b>{totaal.toLocaleString("nl-NL")}</b>.
                </p>
                <div className={styles.note}>
                  {t("Groei je nog even door? Kom dan terug, dan zetten we je meteen op weg. Je kunt intussen wel gewoon restaurants ontdekken.")}
                </div>
                <Link href="/discover" className={styles.altLink}>{t("Ontdek restaurants")} →</Link>
              </>
            )}
          </div>
        )}
      </div>

      <div className={styles.footer}>
        {step < 8 ? (
          <button
            className="btn btn-gold"
            style={{ flex: 1 }}
            disabled={!canNext}
            onClick={() => setStep((s) => s + 1)}
          >
            {t("Volgende")} →
          </button>
        ) : genoeg ? (
          <button className="btn btn-gold" style={{ flex: 1 }} onClick={finish}>
            {t("Volgende")} →
          </button>
        ) : null}
      </div>
    </div>
  );
}

function InstagramStep({
  nr, handle, vol, preview, onHandle, onVol,
}: {
  nr: string; handle: string; vol: number; preview: boolean;
  onHandle: (v: string) => void; onVol: (v: number) => void;
}) {
  const t = useT();
  // "ok" = automatisch opgehaald, "manual" = zelf invullen (persoonlijk/privé/fout)
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "manual">(
    vol > 0 ? "manual" : "idle"
  );
  const [opgehaald, setOpgehaald] = useState<number | null>(null);

  async function ophalen() {
    const h = handle.trim();
    if (!h || status === "loading") return;
    setStatus("loading");
    const res = await lookupInstagram(h, { preview });
    if (res.status === "ok") {
      onVol(res.followers);
      setOpgehaald(res.followers);
      setStatus("ok");
    } else {
      // persoonlijk/privé account of niet beschikbaar: handmatig invullen
      setStatus("manual");
    }
  }

  function reset() {
    setStatus("idle");
    setOpgehaald(null);
    onVol(0);
  }

  return (
    <div className={styles.stepBox}>
      <span className="eyebrow">{nr}</span>
      <h1 className={styles.h1}>
        {t("Koppel")} <span style={{ color: "#E1306C" }}>Instagram</span>
      </h1>
      <p className={styles.lead}>{t("Geen")} Instagram? {t("Laat dan leeg.")}</p>

      <label className="flabel">{t("Gebruikersnaam")}</label>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          className="inp"
          value={handle}
          placeholder="@jouwnaam"
          style={{ flex: 1 }}
          onChange={(e) => {
            onHandle(e.target.value);
            if (status === "ok") reset();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") ophalen();
          }}
          disabled={status === "loading"}
        />
        {status !== "ok" && (
          <button
            type="button"
            className="btn btn-gold"
            onClick={ophalen}
            disabled={!handle.trim() || status === "loading"}
            style={{ whiteSpace: "nowrap" }}
          >
            {status === "loading" ? t("Ophalen…") : t("Volgers ophalen")}
          </button>
        )}
      </div>

      {status === "loading" && (
        <div style={{ marginTop: 14 }}>
          <Waiting label={t("We halen je volgers op bij Instagram")} />
        </div>
      )}

      {status === "ok" && opgehaald !== null && (
        <div
          style={{
            marginTop: 16, padding: "14px 16px", borderRadius: 14,
            border: "1px solid color-mix(in srgb, var(--good) 55%, transparent)",
            background: "color-mix(in srgb, var(--good) 12%, transparent)",
            display: "flex", alignItems: "center", gap: 12,
          }}
        >
          <span style={{ fontSize: 20, color: "var(--good)" }}>✓</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 20, lineHeight: 1.1 }}>
              {opgehaald.toLocaleString("nl-NL")} <span style={{ fontWeight: 500 }}>{t("volgers")}</span>
            </div>
            <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>
              {t("automatisch opgehaald via Instagram")}
            </div>
          </div>
          <button type="button" onClick={reset}
            style={{ background: "none", border: "none", color: "var(--muted)", fontSize: 13, textDecoration: "underline", cursor: "pointer" }}>
            {t("Ander account")}
          </button>
        </div>
      )}

      {status === "manual" && (
        <>
          {opgehaald === null && handle.trim() && (
            <p style={{ marginTop: 10, fontSize: 13, color: "var(--muted)" }}>
              {t("We konden dit account niet automatisch ophalen (persoonlijk of privé account). Vul je volgers handmatig in.")}
            </p>
          )}
          <label className="flabel" style={{ marginTop: 16 }}>{t("Aantal volgers")}</label>
          <input className="inp" type="text" inputMode="numeric" value={vol || ""} placeholder="0"
            onChange={(e) => onVol(parseVolgers(e.target.value))} />
          <p className={styles.volgersHint}>
            {t("We controleren je aantal volgers, dus vul een eerlijk aantal in. Afronden mag.")}
          </p>
        </>
      )}
    </div>
  );
}

function PlatformStep({
  label, nr, color, handle, vol, onHandle, onVol,
}: {
  label: string; nr: string; color: string; handle: string; vol: number;
  onHandle: (v: string) => void; onVol: (v: number) => void;
}) {
  const t = useT();
  return (
    <div className={styles.stepBox}>
      <span className="eyebrow">{nr}</span>
      <h1 className={styles.h1}>
        {t("Koppel")} <span style={{ color }}>{label}</span>
      </h1>
      <p className={styles.lead}>{t("Geen")} {label}? {t("Laat dan leeg.")}</p>
      <label className="flabel">{t("Gebruikersnaam")}</label>
      <input className="inp" value={handle} placeholder="@jouwnaam" onChange={(e) => onHandle(e.target.value)} />
      <label className="flabel" style={{ marginTop: 16 }}>{t("Aantal volgers")}</label>
      <input className="inp" type="text" inputMode="numeric" value={vol || ""} placeholder="0"
        onChange={(e) => onVol(parseVolgers(e.target.value))} />
      <p className={styles.volgersHint}>
        {t("We controleren je aantal volgers, dus vul een eerlijk aantal in. Afronden mag.")}
      </p>
    </div>
  );
}
