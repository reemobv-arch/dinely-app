"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/appauth";
import {
  getCreatorProfile,
  listMyContent,
  listAllDeals,
  listRestaurants,
  type PublicCreator,
} from "@/lib/appdata";
import { coverFoto } from "@/lib/restaurantProfile";
import { creatorTier, TIER_LABEL } from "@/lib/tier";
import { isOnline } from "@/lib/online";
import { creatorDealsUitContent, creatorRestaurantIdsUitContent } from "@/lib/creatorDeals";
import type { Content, Deal } from "@/lib/types";
import { useT } from "@/lib/i18n";
import styles from "./creator.module.css";

// 12.345 -> "12K", 2.459.595 -> "2,5M"
function kort(n?: number): string {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(".", ",")}M`;
  if (v >= 1000) return `${Math.round(v / 1000)}K`;
  return String(v);
}
function maandJaar(sec?: number): string {
  if (!sec) return "";
  return new Date(sec * 1000).toLocaleDateString("nl-NL", { month: "short", year: "numeric" });
}

export default function CreatorProfielPage() {
  const router = useRouter();
  const params = useParams<{ uid: string }>();
  const uid = params?.uid ? String(params.uid) : "";
  const t = useT();
  const { session, loading } = useApp();

  const [creator, setCreator] = useState<PublicCreator | null>(null);
  const [content, setContent] = useState<Content[]>([]);
  const [deals, setDeals] = useState<Record<string, Deal>>({});
  const [rests, setRests] = useState<Record<string, { naam: string; foto?: string }>>({});
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      try {
        const [c, cont, dl, rs] = await Promise.all([
          getCreatorProfile(uid),
          listMyContent(uid),
          listAllDeals(),
          listRestaurants(),
        ]);
        setCreator(c);
        setContent(cont.filter((x) => x.goedgekeurd !== false));
        const dm: Record<string, Deal> = {};
        dl.forEach((d) => { if (d.id) dm[d.id] = d; });
        setDeals(dm);
        const rm: Record<string, { naam: string; foto?: string }> = {};
        rs.forEach((r) => { rm[r.id] = { naam: r.naam, foto: coverFoto(r.media) ?? undefined }; });
        setRests(rm);
      } finally {
        setBusy(false);
      }
    })();
  }, [uid]);

  const cc = creator as (PublicCreator & { gemBereik?: number; statsFoto?: string; lastActiveAt?: { seconds?: number } }) | null;
  const dealRijen = useMemo(() => creatorDealsUitContent(content, deals), [content, deals]);
  const samenIds = useMemo(() => creatorRestaurantIdsUitContent(content), [content]);
  const mediaTiles = useMemo(
    () =>
      [...content]
        .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))
        .map((c) => c.media?.[0])
        .filter((m): m is NonNullable<typeof m> => !!m?.url)
        .slice(0, 9),
    [content]
  );

  if (loading || !session || busy) return <div className={styles.loading}>{t("Laden…")}</div>;
  if (!creator)
    return (
      <div className={styles.notFound}>
        <p className={styles.nfTitle}>{t("Creator niet gevonden")}</p>
        <p className={styles.nfText}>{t("Deze creator heeft (nog) geen openbaar profiel.")}</p>
        <button className="btn btn-gold" onClick={() => router.back()}>{t("Terug")}</button>
      </div>
    );

  const naam = creator.naam || "Creator";
  const tier = creatorTier(creator.punten);
  const volgers = (creator.igVolgers || 0) + (creator.ttVolgers || 0) || creator.volgers || 0;
  const bereik = cc?.gemBereik || creator.bereikTotaal || 0;
  const heroFoto = mediaTiles.find((m) => m.type === "image")?.url || cc?.statsFoto || creator.foto;
  const initial = naam.replace(/[@.]/g, "").slice(0, 1).toUpperCase();
  const online = isOnline(cc?.lastActiveAt?.seconds);

  return (
    <div className={styles.wrap}>
      <div
        className={styles.hero}
        style={heroFoto ? { backgroundImage: `url(${heroFoto})` } : undefined}
      >
        <button className={styles.back} onClick={() => router.back()} aria-label={t("Terug")}>‹</button>
        <div className={styles.head}>
          <span className={styles.avatar} style={creator.foto ? { backgroundImage: `url(${creator.foto})` } : undefined}>
            {!creator.foto && initial}
            {online && <span className={styles.onlineDot} aria-hidden />}
          </span>
          <div className={styles.who}>
            <div className={styles.name}>{naam}</div>
            {online ? (
              <div className={styles.onlineText}>{t("Nu online")}</div>
            ) : (
              creator.instagram && <div className={styles.handle}>@{creator.instagram.replace(/^@/, "")}</div>
            )}
          </div>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.meta}>
          {tier && (
            <span className={styles.tier}><span className={styles.tierDot} />{t(TIER_LABEL[tier])}</span>
          )}
          {creator.regio && <span className={styles.chip}>{creator.regio}</span>}
          {creator.categorie && <span className={styles.chip}>{creator.categorie}</span>}
        </div>

        <div className={styles.stats}>
          <div className={styles.stat}><b>{kort(volgers)}</b><span>{t("Volgers")}</span></div>
          <div className={styles.stat}><b>{bereik ? kort(bereik) : "—"}</b><span>{t("Gem. bereik")}</span></div>
          <div className={styles.stat}><b>{dealRijen.length}</b><span>{t("Samenwerkingen")}</span></div>
        </div>

        {(creator.instagram || creator.tiktok) && (
          <div className={styles.socials}>
            {creator.instagram && (
              <a className={styles.soc} href={`https://instagram.com/${creator.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer">
                Instagram <small>@{creator.instagram.replace(/^@/, "")}</small>
              </a>
            )}
            {creator.tiktok && (
              <a className={styles.soc} href={`https://tiktok.com/@${creator.tiktok.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer">
                TikTok <small>@{creator.tiktok.replace(/^@/, "")}</small>
              </a>
            )}
          </div>
        )}

        {samenIds.length > 0 && (
          <>
            <div className={styles.sectitle}>{t("Werkte samen met")}</div>
            <div className={styles.rests}>
              {samenIds.slice(0, 6).map((id) => {
                const r = rests[id];
                if (!r) return null;
                return (
                  <Link key={id} href={`/r/${id}`} className={styles.rest}>
                    <i style={r.foto ? { backgroundImage: `url(${r.foto})` } : undefined} />
                    <span>{r.naam}</span>
                  </Link>
                );
              })}
            </div>
          </>
        )}

        {mediaTiles.length > 0 && (
          <>
            <div className={`${styles.sectitle} ${styles.secGap}`}>{t("Content")}</div>
            <div className={styles.grid}>
              {mediaTiles.map((m, i) => (
                <div key={i} className={styles.tile}>
                  {m.type === "video" ? (
                    <>
                      <video src={m.url} muted playsInline preload="metadata" />
                      <span className={styles.tilePlay} aria-hidden>▶</span>
                    </>
                  ) : (
                    <img src={m.url} alt="" loading="lazy" />
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {dealRijen.length > 0 && (
          <>
            <div className={`${styles.sectitle} ${styles.secGap}`}>{t("Deals")}</div>
            <div className={styles.dealcards}>
              {dealRijen.map((d) => {
                const r = rests[d.restaurantId];
                return (
                  <div key={d.dealId} className={`${styles.dcard} ${styles.dcardPast}`}>
                    <span className={styles.ic} style={r?.foto ? { backgroundImage: `url(${r.foto})` } : undefined} />
                    <div className={styles.info}>
                      <div className={styles.dt}>{d.titel}</div>
                      <div className={styles.dr}>
                        {r?.naam || t("Restaurant")}{d.datumSec ? ` · ${maandJaar(d.datumSec)}` : ""}
                      </div>
                    </div>
                    <span className={`${styles.dstat} ${styles.dstatDone}`}>{t("Afgerond")}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
