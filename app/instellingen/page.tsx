"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/appauth";
import { updateMyStad, getMyCreator, updateMyPayout, uploadCreatorPhoto, saveCreator } from "@/lib/appdata";
import { enablePush, savePushPrefs, DEFAULT_PREFS, type PushPrefs } from "@/lib/push";
import { profileGaps, GAP_LABEL } from "@/lib/profileGaps";
import { useT } from "@/lib/i18n";
import styles from "./instellingen.module.css";

export default function InstellingenPage() {
  const router = useRouter();
  const t = useT();
  const { session, uid, loading, profile, saveProfile } = useApp();

  const [stad, setStad] = useState(profile.regio || "Amsterdam");
  const [pushOn, setPushOn] = useState(false);
  const [prefs, setPrefs] = useState<PushPrefs>(DEFAULT_PREFS);
  const [iban, setIban] = useState("");
  const [ibanNaam, setIbanNaam] = useState("");
  const [ibanEdit, setIbanEdit] = useState(false); // gemaskeerd tonen tenzij je wijzigt
  const [fotoBusy, setFotoBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const ibanInputRef = useRef<HTMLInputElement>(null);
  const ibanNaamInputRef = useRef<HTMLInputElement>(null);

  // Klik op een ontbrekend veld in de checklist: scroll naar het invoerveld en
  // focus het. Voor IBAN zetten we eerst de bewerkmodus aan zodat het invoerveld
  // in de DOM staat; daarna (na de re-render) scrollen en focussen we.
  function goToField(gap: "iban" | "ibanNaam") {
    if (gap === "iban") setIbanEdit(true);
    const ref = gap === "iban" ? ibanInputRef : ibanNaamInputRef;
    setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus({ preventScroll: true });
    }, 60);
  }

  async function changeFoto(file: File) {
    setFotoBusy(true);
    setMsg(t("Foto uploaden…"));
    try {
      const url = await uploadCreatorPhoto(file);
      const next = { ...profile, foto: url };
      saveProfile(next);
      const tel = session?.phone ? { telefoon: session.phone } : {};
      await saveCreator({ ...next, ...tel });
      setMsg(t("Foto gewijzigd ✓"));
    } catch {
      setMsg(t("Foto uploaden lukte niet. Probeer het opnieuw."));
    } finally {
      setFotoBusy(false);
    }
  }

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router]);

  useEffect(() => {
    setStad(profile.regio || "Amsterdam");
    // Notificaties staan standaard AAN (alleen "0" = bewust uitgezet).
    let on = true;
    let storedPrefs = DEFAULT_PREFS;
    try {
      on = localStorage.getItem("dinely-app:pushOn") !== "0";
      const p = localStorage.getItem("dinely-app:pushPrefs");
      if (p) storedPrefs = { ...DEFAULT_PREFS, ...JSON.parse(p) };
    } catch {
      /* negeer */
    }
    setPrefs(storedPrefs);
    setPushOn(on);

    // Standaard aan: registreer zodra het kan, zonder te blijven vragen.
    if (on && typeof Notification !== "undefined") {
      const perm = Notification.permission;
      let autoTried = false;
      try {
        autoTried = localStorage.getItem("dinely-app:pushAutoTried") === "1";
      } catch {
        /* negeer */
      }
      if (perm === "granted" || (perm === "default" && !autoTried)) {
        try {
          localStorage.setItem("dinely-app:pushAutoTried", "1");
        } catch {
          /* negeer */
        }
        enablePush(storedPrefs).then((r) => {
          if (r === "ok") {
            setPushOn(true);
            persistPrefs(storedPrefs, true);
          } else if (r === "denied") {
            setPushOn(false);
            persistPrefs(storedPrefs, false);
          }
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.regio]);

  function persistPrefs(next: PushPrefs, on: boolean) {
    try {
      localStorage.setItem("dinely-app:pushPrefs", JSON.stringify(next));
      localStorage.setItem("dinely-app:pushOn", on ? "1" : "0");
    } catch {
      /* negeer */
    }
  }

  useEffect(() => {
    if (!uid) return;
    (async () => {
      try {
        const c = await getMyCreator(uid);
        if (c?.iban) setIban(c.iban);
        if (c?.ibanNaam) setIbanNaam(c.ibanNaam);
      } catch {
        /* negeer */
      }
    })();
  }, [uid]);

  async function saveStad() {
    saveProfile({ ...profile, regio: stad });
    try {
      await updateMyStad(stad);
    } catch {
      /* negeer */
    }
  }

  async function saveIban() {
    try {
      await updateMyPayout(iban.trim().toUpperCase(), ibanNaam.trim());
    } catch {
      /* negeer */
    }
  }

  async function toggleMaster() {
    if (!pushOn) {
      setMsg(t("Notificaties aanzetten…"));
      const res = await enablePush(prefs);
      if (res === "ok") {
        setPushOn(true);
        persistPrefs(prefs, true);
        setMsg(t("Notificaties staan aan ✓"));
      } else if (res === "denied") {
        setMsg(t("Je hebt meldingen geblokkeerd. Zet ze aan in je browser-/telefooninstellingen."));
      } else if (res === "unsupported") {
        setMsg(t("Deze browser ondersteunt geen push. Zet de app op je beginscherm en probeer opnieuw."));
      } else {
        setMsg(t("Aanzetten lukte niet. Probeer het opnieuw."));
      }
    } else {
      setPushOn(false);
      persistPrefs(prefs, false);
      await savePushPrefs(prefs, false);
      setMsg(t("Notificaties staan uit."));
    }
  }

  function togglePref(k: keyof PushPrefs) {
    const next = { ...prefs, [k]: !prefs[k] };
    setPrefs(next);
    persistPrefs(next, pushOn);
    if (pushOn) savePushPrefs(next, true);
  }

  const gaps = profileGaps({
    iban,
    ibanNaam,
    instagram: profile.instagram,
    tiktok: profile.tiktok,
  });
  const mist = (g: (typeof gaps)[number]) => gaps.includes(g);

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <Link href="/mij" className={styles.back}>‹</Link>
        <div className={styles.brand}>{t("Instellingen")}</div>
        <div style={{ width: 30 }} />
      </header>

      <div className={styles.body}>
        <div className={styles.hero}>
          <label
            className={styles.avatar}
            style={profile.foto ? { backgroundImage: `url(${profile.foto})` } : undefined}
            title={t("Foto wijzigen")}
          >
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={fotoBusy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.currentTarget.value = "";
                if (f) changeFoto(f);
              }}
            />
            {!profile.foto ? (
              <span>{(profile.naam || "?").replace(/[@.]/g, "").slice(0, 1).toUpperCase()}</span>
            ) : (
              fotoBusy && <span className={styles.avatarBusy}>…</span>
            )}
          </label>
          <div className={styles.heroName}>{profile.naam || t("Jouw profiel")}</div>
          <div className={styles.heroSub}>Creator{profile.regio ? ` · ${profile.regio}` : ""}</div>
        </div>

        {gaps.length > 0 && (
          <div className={styles.todoCard}>
            <div className={styles.todoTitle}>{t("Maak je profiel af")}</div>
            <p className={styles.todoLead}>
              {t("Dit ontbreekt nog. Vul het hieronder in, zodat restaurants je kunnen kiezen en we je kunnen uitbetalen.")}
            </p>
            <ul className={styles.todoList}>
              {gaps.map((g) => (
                <li key={g}>
                  {g === "socials" ? (
                    <Link href="/profiel" className={styles.todoLink}>
                      {t(GAP_LABEL[g])} <span className={styles.todoGo}>{t("Invullen")} ›</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.todoLink} ${styles.todoBtn}`}
                      onClick={() => goToField(g)}
                    >
                      {t(GAP_LABEL[g])} <span className={styles.todoGo}>{t("Invullen")} ›</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className={styles.groupLbl}>{t("Account")}</div>
        <div className={styles.card}>
          <div className={styles.rowStatic}>
            <span>{t("Telefoonnummer")}</span>
            <b>{session?.phone || "—"}</b>
          </div>
          <div className={styles.rowStatic}>
            <span>{t("E-mailadres")}</span>
            <b>{profile.email || "—"}</b>
          </div>
          <div className={styles.rowEdit}>
            <label className={styles.editLbl}>{t("Stad")}</label>
            <input
              className={styles.editInput}
              value={stad}
              onChange={(e) => setStad(e.target.value)}
              onBlur={saveStad}
              placeholder="Amsterdam"
            />
          </div>
        </div>
        <p className={styles.hint}>{t("Telefoonnummer en e-mail horen bij je account en kun je niet wijzigen. Je stad wel, bijvoorbeeld als je verhuist.")}</p>

        <div className={styles.groupLbl}>{t("Uitbetaling")}</div>
        <div className={styles.card}>
          <div className={`${styles.rowEdit} ${mist("iban") ? styles.rowNeed : ""}`}>
            <label className={styles.editLbl}>
              IBAN {mist("iban") && <span className={styles.needTag}>{t("Nog invullen")}</span>}
            </label>
            {iban && !ibanEdit ? (
              <div className={styles.maskedRow}>
                <span className={styles.maskedVal}>•••• {iban.replace(/\s+/g, "").slice(-4)}</span>
                <button type="button" className={styles.revealBtn} onClick={() => setIbanEdit(true)}>
                  {t("Wijzigen")}
                </button>
              </div>
            ) : (
              <input
                ref={ibanInputRef}
                className={styles.editInput}
                value={iban}
                onChange={(e) => setIban(e.target.value)}
                onBlur={() => { saveIban(); if (iban.trim()) setIbanEdit(false); }}
                placeholder="NL00 BANK 0000 0000 00"
                autoCapitalize="characters"
                spellCheck={false}
              />
            )}
          </div>
          <div className={`${styles.rowEdit} ${mist("ibanNaam") ? styles.rowNeed : ""}`}>
            <label className={styles.editLbl}>
              {t("Rekeninghouder")} {mist("ibanNaam") && <span className={styles.needTag}>{t("Nog invullen")}</span>}
            </label>
            <input
              ref={ibanNaamInputRef}
              className={styles.editInput}
              value={ibanNaam}
              onChange={(e) => setIbanNaam(e.target.value)}
              onBlur={saveIban}
              placeholder="J. Bakker"
            />
          </div>
        </div>
        <p className={styles.hint}>{t("Hierop maken we je verdiensten over zodra een restaurant je content heeft goedgekeurd.")}</p>

        <div className={styles.groupLbl}>{t("Notificaties")}</div>
        <div className={styles.card}>
          <Toggle label={t("Push-notificaties")} checked={pushOn} onChange={toggleMaster} strong />
          <div className={`${styles.subs} ${pushOn ? "" : styles.subsOff}`}>
            <Toggle label={t("Bij goedkeuring of afwijzing")} checked={prefs.approval} onChange={() => togglePref("approval")} />
            <Toggle label={t("Als een deal is geaccepteerd")} checked={prefs.accepted} onChange={() => togglePref("accepted")} />
            <Toggle label={t("Nieuwe deals in jouw stad")} checked={prefs.newDeals} onChange={() => togglePref("newDeals")} />
          </div>
        </div>
        {msg && <p className={styles.msg}>{msg}</p>}
      </div>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  strong,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  strong?: boolean;
}) {
  return (
    <button type="button" className={styles.toggleRow} onClick={onChange}>
      <span className={strong ? styles.toggleStrong : styles.toggleLbl}>{label}</span>
      <span className={`${styles.switch} ${checked ? styles.switchOn : ""}`}>
        <span className={styles.knob} />
      </span>
    </button>
  );
}
