"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/appauth";
import { coverFoto } from "@/lib/restaurantProfile";
import {
  listAllContent,
  listRestaurants,
  listCreatorFotos,
  listAllDeals,
  type PublicRestaurant,
} from "@/lib/appdata";
import { feedBoost } from "@/lib/feedBoost";
import type { ContentItem } from "@/lib/types";
import { useT } from "@/lib/i18n";
import BottomNav from "../BottomNav";
import styles from "./feed.module.css";

type FeedSlide = {
  key: string;
  media: ContentItem; // altijd een video
  creatorNaam: string;
  creatorFoto?: string;
  creatorUid?: string;
  caption: string;
  restaurantId: string;
  restNaam: string;
  restFoto?: string;
  locatie: string;
  prijs: string;
  type: string;
  dealTitel?: string;
  datum?: { seconds?: number };
};

// Wat we per creator uit de publieke content afleiden voor de popup.
type CreatorStat = { deals: number; restaurants: { id: string; naam: string }[] };

export default function FeedPage() {
  const router = useRouter();
  const t = useT();
  const { session, loading } = useApp();
  const [slides, setSlides] = useState<FeedSlide[]>([]);
  // Per-creator stats worden nog verzameld voor mogelijk later gebruik; de
  // creator opent nu een volledige profielpagina (/c/[uid]) i.p.v. een sheet.
  const [, setStats] = useState<Record<string, CreatorStat>>({});
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [session, loading, router]);

  useEffect(() => {
    (async () => {
      try {
        const [content, rests, fotos, alleDeals] = await Promise.all([
          listAllContent(),
          listRestaurants(),
          listCreatorFotos(),
          listAllDeals(),
        ]);
        const dtitel: Record<string, string> = {};
        alleDeals.forEach((d) => {
          if (d.id) dtitel[d.id] = d.titel;
        });
        const rmap: Record<string, PublicRestaurant> = {};
        rests.forEach((r) => (rmap[r.id] = r));
        const coverOf = (id: string) => coverFoto(rmap[id]?.media) ?? undefined;
        const s: FeedSlide[] = [];

        // Restaurant-eigen video's komen ook in de feed (de sfeervideo van het profiel).
        rests.forEach((r) => {
          const v = r.media?.video;
          if (v) {
            s.push({
              key: `rest-${r.id}`,
              media: { url: v, type: "video" },
              creatorNaam: r.naam || "Restaurant",
              creatorFoto: coverFoto(r.media) ?? undefined,
              caption: r.omschrijving || "",
              restaurantId: r.id,
              restNaam: r.naam ?? "Restaurant",
              restFoto: coverOf(r.id),
              locatie: r.adres || "",
              prijs: r.prijs || "",
              type: r.keuken || "",
            });
          }
        });

        // Per creator: hoeveel deals en bij welke restaurants (uit publieke content).
        const st: Record<string, { deals: Set<string>; rest: Map<string, string> }> = {};

        content.forEach((c) => {
          const r = rmap[c.restaurantId];
          if (c.creatorUid) {
            if (!st[c.creatorUid]) st[c.creatorUid] = { deals: new Set(), rest: new Map() };
            if (c.dealId) st[c.creatorUid].deals.add(c.dealId);
            if (c.restaurantId) st[c.creatorUid].rest.set(c.restaurantId, r?.naam ?? "Restaurant");
          }
          // Alleen video's komen in de feed (geen foto's).
          (c.media ?? []).forEach((m, i) => {
            if (m?.url && m.type === "video") {
              s.push({
                key: `${c.id}-${i}`,
                media: m,
                creatorNaam: c.naam,
                creatorFoto: c.creatorUid ? fotos[c.creatorUid] : undefined,
                creatorUid: c.creatorUid,
                caption: c.caption,
                restaurantId: c.restaurantId,
                restNaam: r?.naam ?? "Restaurant",
                restFoto: coverOf(c.restaurantId),
                locatie: r?.adres || "",
                prijs: r?.prijs || "",
                type: r?.keuken || "",
                dealTitel: c.dealId ? dtitel[c.dealId] : undefined,
                datum: (c as { createdAt?: { seconds?: number } }).createdAt ?? (c as { contentPostedAt?: { seconds?: number } }).contentPostedAt,
              });
            }
          });
        });

        const statsOut: Record<string, CreatorStat> = {};
        for (const [uid, v] of Object.entries(st)) {
          statsOut[uid] = {
            deals: v.deals.size,
            restaurants: [...v.rest.entries()].map(([id, naam]) => ({ id, naam })),
          };
        }
        setStats(statsOut);

        // Gebooste restaurants (feed-add-on) naar voren, verder stabiel.
        const geboost = s
          .map((slide, i) => ({ slide, i, b: feedBoost(rmap[slide.restaurantId]) }))
          .sort((a, b) => b.b - a.b || a.i - b.i)
          .map((x) => x.slide);
        setSlides(geboost);
      } finally {
        setBusy(false);
      }
    })();
  }, []);

  return (
    <div className={styles.wrap}>
      {busy ? (
        <div className={styles.center}>
          <div className={styles.spinner} />
        </div>
      ) : slides.length === 0 ? (
        <div className={styles.center}>
          <div className={styles.emptyTitle}>{t("Nog geen video's")}</div>
          <p className={styles.emptyText}>
            {t("Zodra creators hun reels plaatsen, zie je ze hier voorbijkomen.")}
          </p>
          <Link href="/discover" className={styles.emptyBtn}>{t("Ontdek restaurants")} →</Link>
        </div>
      ) : (
        <div className={styles.feed}>
          {slides.map((s) => (
            <FeedItem key={s.key} slide={s} />
          ))}
        </div>
      )}
      <BottomNav />
    </div>
  );
}

function FeedItem({ slide }: { slide: FeedSlide }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = ref.current;
    const v = videoRef.current;
    if (!el || !v) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.intersectionRatio > 0.6) v.play().catch(() => {});
          else v.pause();
        });
      },
      { threshold: [0, 0.6, 1] }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const initial = (slide.creatorNaam || "?").replace(/[@.]/g, "").slice(0, 1).toUpperCase();
  const restMeta = [slide.locatie, slide.prijs, slide.type].filter(Boolean).join(" · ");
  const restInitial = (slide.restNaam || "?").replace(/[@.]/g, "").slice(0, 1).toUpperCase();

  return (
    <div className={styles.slide} ref={ref}>
      <video
        ref={videoRef}
        src={slide.media.url}
        className={styles.media}
        muted
        loop
        playsInline
        preload="metadata"
      />
      <div className={styles.grad} />

      {/* Bovenin: restaurant-info met klein fotobolletje (zoals TikTok/Insta) */}
      <Link href={`/r/${slide.restaurantId}`} className={styles.topbar}>
        <span
          className={styles.restAvatar}
          style={slide.restFoto ? { backgroundImage: `url(${slide.restFoto})` } : undefined}
        >
          {!slide.restFoto && restInitial}
        </span>
        <span className={styles.topText}>
          <span className={styles.restNaam}>{slide.restNaam}</span>
          {restMeta && <span className={styles.restMeta}>{restMeta}</span>}
        </span>
      </Link>

      {/* Onderin: creator-bolletje (klikbaar) + caption */}
      <div className={styles.overlay}>
        {slide.creatorUid ? (
          <Link
            href={`/c/${slide.creatorUid}`}
            className={styles.creator}
            aria-label={`${slide.creatorNaam} — ${t("bekijk profiel")}`}
          >
            <span
              className={styles.avatar}
              style={slide.creatorFoto ? { backgroundImage: `url(${slide.creatorFoto})` } : undefined}
            >
              {!slide.creatorFoto && initial}
            </span>
            <span className={styles.creatorText}>
              <span className={styles.creatorRol}>{t("creator")}</span>
              <span className={styles.creatorNaam}>{slide.creatorNaam || "Creator"}</span>
            </span>
          </Link>
        ) : (
          <Link
            href={`/r/${slide.restaurantId}`}
            className={styles.creator}
            aria-label={`${slide.creatorNaam} — ${t("bekijk profiel")}`}
          >
            <span
              className={styles.avatar}
              style={slide.creatorFoto ? { backgroundImage: `url(${slide.creatorFoto})` } : undefined}
            >
              {!slide.creatorFoto && initial}
            </span>
            <span className={styles.creatorText}>
              <span className={styles.creatorRol}>{t("restaurant")}</span>
              <span className={styles.creatorNaam}>{slide.creatorNaam || "Restaurant"}</span>
            </span>
          </Link>
        )}
        {slide.dealTitel && (
          <div className={styles.dealTag}>
            {t("Gemaakt voor")} <b>{slide.dealTitel}</b>
            {slide.datum?.seconds
              ? ` · ${new Date(slide.datum.seconds * 1000).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" })}`
              : ""}
          </div>
        )}
        {slide.caption && <p className={styles.caption}>{slide.caption}</p>}
      </div>
    </div>
  );
}
