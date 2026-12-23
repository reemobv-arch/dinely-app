"use client";

import Link from "next/link";
import { useApp } from "@/lib/appauth";
import { useT } from "@/lib/i18n";
import BottomNav from "../BottomNav";
import styles from "../mij/mij.module.css";

function WhatsAppIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path d="M16.04 3.2c-7.1 0-12.86 5.76-12.86 12.86 0 2.27.6 4.48 1.73 6.43L3.2 28.8l6.5-1.7a12.8 12.8 0 0 0 6.34 1.62h.01c7.1 0 12.86-5.76 12.86-12.86 0-3.44-1.34-6.67-3.77-9.1a12.78 12.78 0 0 0-9.1-3.76zm0 23.5h-.01a10.66 10.66 0 0 1-5.43-1.49l-.39-.23-3.86 1.01 1.03-3.76-.25-.39a10.63 10.63 0 0 1-1.63-5.68c0-5.9 4.8-10.7 10.7-10.7 2.86 0 5.55 1.11 7.57 3.13a10.63 10.63 0 0 1 3.13 7.57c0 5.9-4.8 10.7-10.7 10.7zm5.87-8.01c-.32-.16-1.9-.94-2.2-1.05-.3-.11-.51-.16-.72.16-.21.32-.83 1.05-1.02 1.26-.19.21-.37.24-.69.08-.32-.16-1.36-.5-2.59-1.6-.96-.85-1.6-1.9-1.79-2.22-.19-.32-.02-.5.14-.66.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.74-.99-2.38-.26-.62-.52-.54-.72-.55l-.61-.01c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.14 3.08 1.3 3.29.16.21 2.25 3.43 5.45 4.81.76.33 1.36.53 1.82.68.77.24 1.46.21 2.01.13.61-.09 1.9-.78 2.17-1.53.27-.75.27-1.39.19-1.53-.08-.13-.29-.21-.61-.37z"/>
    </svg>
  );
}

export default function UitnodigenPage() {
  const t = useT();
  const { uid } = useApp();
  const link = `https://app.dinely.nl/?ref=${uid ?? ""}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(
    `${t("Ben jij content creator en wil je samenwerken met restaurants? Meld je aan bij Dinely en ontdek deals: van gratis diners tot betaalde samenwerkingen 👇")}\n\n${link}`
  )}`;

  return (
    <div className={styles.wrap}>
      <header className={styles.subHead}>
        <Link href="/mij" className={styles.backBtn} aria-label={t("Terug")}>‹</Link>
        <h1 className={styles.subTitle}>{t("Nodig uit")}</h1>
        <span style={{ width: 40 }} />
      </header>

      <div className={styles.inviteHero}>
        <div className={styles.inviteBadge}>+15 {t("punten")}</div>
        <div className={styles.inviteTitle}>{t("Nodig een creator uit")}</div>
        <p className={styles.inviteSub}>
          {t("Levert jou 15 bonuspunten op zodra iemand zich via jouw link aanmeldt. Bonuspunten zijn een beloning bovenop je niveau.")}
        </p>
      </div>

      <a className={styles.waBtn} href={wa} target="_blank" rel="noopener noreferrer">
        <WhatsAppIcon />
        {t("Deel via WhatsApp")}
      </a>

      <div className={styles.inviteSteps}>
        <div className={styles.inviteStep}><span className={styles.inviteNum}>1</span>{t("Deel je link met een creator die je kent.")}</div>
        <div className={styles.inviteStep}><span className={styles.inviteNum}>2</span>{t("Zij melden zich aan via jouw link.")}</div>
        <div className={styles.inviteStep}><span className={styles.inviteNum}>3</span>{t("Jij krijgt automatisch 15 bonuspunten.")}</div>
      </div>

      <BottomNav />
    </div>
  );
}
