import {
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  query,
  where,
  addDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { ref, uploadBytes, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { auth, db, storage, firebaseReady } from "./firebase";
import { resizeImageFile } from "./resizeImage";
import { normaliseerVolgers } from "./volgers";
import { isProfielCompleet } from "./restaurantProfile";
import type {
  Restaurant,
  Deal,
  Review,
  Application,
  Content,
  ContentItem,
  ReferralLink,
  Reservation,
  Tegenvoorstel,
} from "./types";

export type NewApplication = {
  dealId: string;
  restaurantId: string;
  handle: string;
  volgers: number;
  platform: string;
  regio: string;
  geslacht: "vrouw" | "man" | "";
  bezoekDatum: string;
  bezoekTijd?: string; // tijdstip (HH:MM)
  toelichting?: string; // motivatie als de creator (nog) niet aan de bereik-eis voldoet
  tegenvoorstel?: Tegenvoorstel; // creator doet een tegenbod (ander bedrag of levering)
};

// Datum en/of tijd van het bezoek wijzigen (na acceptatie). Zet de vlag zodat het
// restaurant weet dat het om een wijziging gaat en opnieuw moet bevestigen.
export async function wijzigBezoek(applicationId: string, datum: string, tijd: string): Promise<void> {
  if (!firebaseReady) return;
  await updateDoc(doc(db, "applications", applicationId), {
    bezoekDatum: datum,
    bezoekTijd: tijd,
    datumGewijzigd: true,
    bezoekBevestigd: false, // oude bevestiging vervalt bij een nieuwe datum
  });
  // Best-effort: het restaurant mailen dat het het nieuwe moment moet bevestigen.
  try {
    const base = process.env.NEXT_PUBLIC_DASHBOARD_URL;
    const idToken = await auth.currentUser?.getIdToken();
    if (base && idToken) {
      void fetch(`${base}/api/notify-datewijziging`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, applicationId }),
      }).catch(() => {});
    }
  } catch {
    /* melding is bijzaak, nooit de wijziging blokkeren */
  }
}

/**
 * Sollicitatie wegschrijven. Vereist een (anonieme) Firebase-login.
 * Gooit een fout als dat niet lukt, zodat de UI het kan melden.
 */
export async function createApplication(app: NewApplication): Promise<void> {
  if (!firebaseReady) throw new Error("firebase-not-ready");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("not-signed-in");
  await addDoc(collection(db, "applications"), {
    ...app,
    creatorUid: uid,
    reviewed: false,
    status: "wacht",
    createdAt: serverTimestamp(),
  });
  // Best-effort: het restaurant een mail sturen over de nieuwe sollicitatie.
  try {
    const base = process.env.NEXT_PUBLIC_DASHBOARD_URL;
    const idToken = await auth.currentUser?.getIdToken();
    if (base && idToken) {
      void fetch(`${base}/api/notify-application`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          restaurantId: app.restaurantId,
          dealId: app.dealId,
          handle: app.handle,
        }),
      }).catch(() => {});
    }
  } catch {
    /* mail is bijzaak, nooit de sollicitatie-flow blokkeren */
  }
}

// Een creator die in de onboarding afvalt op te weinig volgers: we bewaren toch
// alle ingevulde gegevens (voor de admin, tab "Ontoereikend"). NOOIT zichtbaar
// voor restaurants/brands (zie firestore.rules: alleen admin leest deze collectie).
export async function saveOntoereikendeAanmelding(d: {
  naam: string;
  email: string;
  instagram: string;
  tiktok: string;
  volgers: number;
  igVolgers: number;
  ttVolgers: number;
  categorie?: string;
  regio: string;
  geslacht: "vrouw" | "man" | "";
  leeftijd?: number;
  telefoon?: string;
  foto?: string;
  statsFoto?: string;
}): Promise<void> {
  if (!firebaseReady) return;
  const uid = auth.currentUser?.uid;
  // Eén document per creator (op uid); een nieuwe poging overschrijft netjes.
  const ref = uid ? doc(db, "creatorOntoereikend", uid) : doc(collection(db, "creatorOntoereikend"));
  await setDoc(ref, { ...d, uid: uid ?? "", bron: "onboarding", createdAt: serverTimestamp() }, { merge: true });
}

export type NewReview = {
  restaurantId: string;
  naam: string;
  communicatie: number; // 0-5
  voedsel: number; // 0-5
  sfeer: number; // 0-5
  waarde: number; // 0-5 (waard voor je geld)
  toelichting?: string;
};

/** Review wegschrijven. De creator geeft sterren op vier categorieën.
 *  food/vibe/service worden afgeleid zodat bestaande dashboard-weergaven blijven werken. */
export async function createReview(r: NewReview): Promise<void> {
  if (!firebaseReady) throw new Error("firebase-not-ready");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("not-signed-in");
  const cats = [r.communicatie, r.voedsel, r.sfeer, r.waarde];
  const sterren = Math.round(cats.reduce((a, b) => a + b, 0) / cats.length);
  await addDoc(collection(db, "reviews"), {
    restaurantId: r.restaurantId,
    creatorUid: uid,
    naam: r.naam || "Creator",
    communicatie: r.communicatie,
    voedsel: r.voedsel,
    sfeer: r.sfeer,
    waarde: r.waarde,
    sterren,
    // Afgeleid voor compatibiliteit (overzicht/preview gebruiken deze nog):
    food: r.voedsel,
    vibe: Math.round(r.sfeer * 2 * 10) / 10, // op schaal /10
    service: r.communicatie,
    tekst: r.toelichting?.trim() || "",
    createdAt: serverTimestamp(),
  });
}

export async function markApplicationReviewed(id: string): Promise<void> {
  if (!firebaseReady) return;
  await updateDoc(doc(db, "applications", id), { reviewed: true });
}

// ---------- content (foto's/video die de creator plaatst) ----------
export async function uploadContentFile(file: File): Promise<ContentItem> {
  if (!firebaseReady) throw new Error("firebase-not-ready");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("not-signed-in");
  const type: "image" | "video" = file.type.startsWith("video") ? "video" : "image";
  const name = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const r = ref(storage, `content/${uid}/${name}`);
  // Foto's verkleinen; video's ongemoeid laten.
  const data = type === "image" ? await resizeImageFile(file, { maxDim: 1600, quality: 0.85 }) : file;
  await uploadBytes(r, data, data instanceof Blob && data.type ? { contentType: data.type } : undefined);
  const url = await getDownloadURL(r);
  return { url, type };
}

// Resumable variant: begint direct met uploaden en meldt voortgang (0-100).
// Zo kan de content-pagina al uploaden zodra een bestand gekozen wordt (i.p.v.
// pas bij 'Plaatsen'), wat het kwetsbare moment bij een app-switch verkleint.
// Firebase's resumable upload pikt een korte onderbreking bovendien weer op.
export async function uploadContentFileResumable(
  file: File,
  onProgress?: (pct: number) => void
): Promise<ContentItem> {
  if (!firebaseReady) throw new Error("firebase-not-ready");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("not-signed-in");
  const type: "image" | "video" = file.type.startsWith("video") ? "video" : "image";
  const name = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const r = ref(storage, `content/${uid}/${name}`);
  const data = type === "image" ? await resizeImageFile(file, { maxDim: 1600, quality: 0.85 }) : file;
  const meta = data instanceof Blob && data.type ? { contentType: data.type } : undefined;
  const task = uploadBytesResumable(r, data, meta);
  await new Promise<void>((resolve, reject) => {
    task.on(
      "state_changed",
      (snap) => onProgress?.(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      reject,
      () => resolve()
    );
  });
  const url = await getDownloadURL(r);
  return { url, type };
}

export async function createContent(c: {
  restaurantId: string;
  dealId: string;
  naam: string;
  caption: string;
  media: ContentItem[];
  soort?: "food" | "sfeer";
  gerecht?: string;
}): Promise<void> {
  if (!firebaseReady) throw new Error("firebase-not-ready");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("not-signed-in");
  await addDoc(collection(db, "content"), {
    ...c,
    soort: c.soort ?? "sfeer",
    gerecht: c.gerecht ?? "",
    creatorUid: uid,
    createdAt: serverTimestamp(),
  });
  // Best-effort: het restaurant een mail sturen over de nieuwe content.
  try {
    const base = process.env.NEXT_PUBLIC_DASHBOARD_URL;
    const idToken = await auth.currentUser?.getIdToken();
    if (base && idToken) {
      void fetch(`${base}/api/notify-content`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          restaurantId: c.restaurantId,
          dealId: c.dealId,
          naam: c.naam,
        }),
      }).catch(() => {});
    }
  } catch {
    /* mail is bijzaak, nooit de content-flow blokkeren */
  }
}

// Bereik-bewijs indienen: slaat de posts op bij de sollicitatie (de deal) en
// werkt het totale bereik van de creator bij (voor restaurant + superadmin).
export async function submitReach(
  applicationId: string,
  creatorUid: string,
  entries: import("./reach").ReachEntry[]
): Promise<void> {
  if (!firebaseReady || !applicationId) return;
  const totaal = entries.reduce(
    (s, e) => s + (Number.isFinite(e.bereik) && e.bereik > 0 ? Math.floor(e.bereik) : 0),
    0
  );
  await updateDoc(doc(db, "applications", applicationId), {
    reachEntries: entries,
    reachTotaal: totaal,
    reachSubmitted: true,
    reachSubmittedAt: serverTimestamp(),
  });
  // Denormaliseer het totale bereik op het publieke creatorprofiel.
  if (creatorUid) {
    try {
      const apps = await listMyApplications(creatorUid);
      const bereikTotaal = apps.reduce(
        (s, a) => s + (a.id === applicationId ? totaal : a.reachTotaal || 0),
        0
      );
      await setDoc(doc(db, "creatorProfiles", creatorUid), { bereikTotaal }, { merge: true });
    } catch {
      /* denormalisatie is bijzaak */
    }
  }
}

export async function markApplicationContentPosted(id: string): Promise<void> {
  if (!firebaseReady) return;
  // contentPostedAt is het ankerpunt: 48u later mag de creator zijn statistieken
  // doorgeven en gaan daarna de reminders lopen.
  await updateDoc(doc(db, "applications", id), {
    contentPosted: true,
    contentPostedAt: serverTimestamp(),
  });
}

// Kent creator-punten toe voor een moment in de deal (server-side, veilig).
// "content" = deal- + op-tijd-punten bij het plaatsen; "stats" = punten voor het
// aanleveren van de statistieken. Best-effort: mag de flow nooit blokkeren.
export async function awardPoints(applicationId: string, event: "content" | "stats"): Promise<void> {
  if (!firebaseReady || !applicationId) return;
  try {
    const base = process.env.NEXT_PUBLIC_DASHBOARD_URL;
    const idToken = await auth.currentUser?.getIdToken();
    if (!base || !idToken) return;
    await fetch(`${base}/api/creator/award-points`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, applicationId, event }),
    });
  } catch {
    /* punten zijn bijzaak; nooit de actie blokkeren */
  }
}

// Kent de uitnodiger 15 punten toe als deze (nieuwe) creator via zijn link kwam.
// Best-effort; de server bepaalt of het terecht is en telt maar één keer.
export async function creditInvite(inviterUid: string): Promise<void> {
  if (!firebaseReady || !inviterUid) return;
  try {
    const base = process.env.NEXT_PUBLIC_DASHBOARD_URL;
    const idToken = await auth.currentUser?.getIdToken();
    if (!base || !idToken) return;
    await fetch(`${base}/api/creator/invite-credit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, inviterUid }),
    });
    // De ref is verzilverd; opruimen zodat het niet nog eens gebeurt.
    try {
      localStorage.removeItem("dinely:ref");
    } catch {
      /* negeren */
    }
  } catch {
    /* punten zijn bijzaak; nooit de signup blokkeren */
  }
}

export async function listContentFor(restaurantId: string): Promise<Content[]> {
  if (!firebaseReady) return [];
  const snap = await getDocs(
    query(collection(db, "content"), where("restaurantId", "==", restaurantId))
  );
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Content) }))
    .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
}

// ---------- deel-links + reserveringen (gast-flow) ----------

// Haalt een deel-link op via zijn code. Publiek leesbaar (geen login nodig).
export async function getReferralLink(code: string): Promise<ReferralLink | null> {
  if (!firebaseReady || !code) return null;
  const snap = await getDoc(doc(db, "links", code));
  return snap.exists() ? (snap.data() as ReferralLink) : null;
}

export type NewReservation = {
  naam: string;
  email: string;
  telefoon: string;
  leeftijd?: number;
  aantal: number;
  metWie?: string;
};

// Legt een reservering vast die aan een deel-link (en dus creator/deal) hangt.
// Geen login nodig: de gast komt binnen via de link.
export async function createReservation(
  link: ReferralLink,
  data: NewReservation
): Promise<void> {
  if (!firebaseReady) throw new Error("firebase-not-ready");
  const payload: Omit<Reservation, "id"> = {
    restaurantId: link.restaurantId,
    dealId: link.dealId,
    creatorUid: link.creatorUid,
    linkCode: link.code,
    naam: data.naam,
    email: data.email,
    telefoon: data.telefoon,
    aantal: data.aantal,
    ...(data.leeftijd != null ? { leeftijd: data.leeftijd } : {}),
    ...(data.metWie ? { metWie: data.metWie } : {}),
    createdAt: serverTimestamp() as unknown as Reservation["createdAt"],
  };
  const ref = await addDoc(collection(db, "reservations"), payload);
  // Best-effort: het restaurant mailen over de nieuwe reservering. Vaste fallback
  // naar het dashboard-domein zodat de mail ook afgaat als de env-var ontbreekt.
  try {
    const base = process.env.NEXT_PUBLIC_DASHBOARD_URL || "https://business.dinely.nl";
    void fetch(`${base}/api/notify-reservation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reservationId: ref.id }),
    }).catch(() => {});
  } catch {
    /* mail is bijzaak, nooit de reservering blokkeren */
  }
}

// Publieke leeslaag voor de app. Restaurants/deals/reviews zijn publiek leesbaar
// (zie firestore.rules), dus hier is geen login nodig om te browsen.

export type PublicRestaurant = Restaurant & { id: string };

// Leest de PUBLIEKE spiegel `restaurantProfiles` (alleen veilige profielvelden).
// Het account-document `restaurants` (met e-mail/IBAN/Mollie) is afgeschermd en
// wordt door de app niet meer gelezen. Verwijderde restaurants hebben geen
// publiek profiel meer, dus die verschijnen vanzelf niet.
export async function listRestaurants(): Promise<PublicRestaurant[]> {
  if (!firebaseReady) return [];
  const snap = await getDocs(collection(db, "restaurantProfiles"));
  // Alleen restaurants met een afgemaakt profiel verschijnen in de app en op de
  // kaart. Zo staan half-ingevulde accounts er niet tussen.
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Restaurant) }))
    .filter((r) => isProfielCompleet(r));
}

export async function getRestaurantById(id: string): Promise<PublicRestaurant | null> {
  if (!firebaseReady) return null;
  const snap = await getDoc(doc(db, "restaurantProfiles", id));
  if (!snap.exists()) return null; // geen publiek profiel (onbekend of verwijderd)
  return { id, ...(snap.data() as Restaurant) };
}

export async function listAllDeals(): Promise<Deal[]> {
  if (!firebaseReady) return [];
  const snap = await getDocs(collection(db, "deals"));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Deal) }));
}

export async function listDealsFor(id: string): Promise<Deal[]> {
  if (!firebaseReady) return [];
  const snap = await getDocs(query(collection(db, "deals"), where("owner", "==", id)));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Deal) }));
}

// Eén deal ophalen (voor de brand-deal-detailpagina /bd/[id]).
export async function getDealById(id: string): Promise<Deal | null> {
  if (!firebaseReady || !id) return null;
  const snap = await getDoc(doc(db, "deals", id));
  if (!snap.exists()) return null;
  return { id, ...(snap.data() as Deal) };
}

export async function listReviewsFor(id: string): Promise<Review[]> {
  if (!firebaseReady) return [];
  const snap = await getDocs(
    query(collection(db, "reviews"), where("restaurantId", "==", id))
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Review) }));
}

// Profielfoto van de creator uploaden (verplicht in de onboarding).
export async function uploadCreatorPhoto(
  file: File,
  opts?: { maxDim?: number; quality?: number }
): Promise<string> {
  if (!firebaseReady) throw new Error("firebase-not-ready");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("not-signed-in");
  // Client-side verkleinen: scheelt megabytes en laadt overal sneller.
  const blob = await resizeImageFile(file, opts);
  const r = ref(storage, `creators/${uid}/foto-${Date.now()}.jpg`);
  await uploadBytes(r, blob, { contentType: blob.type || "image/jpeg" });
  return getDownloadURL(r);
}

export async function saveCreator(p: {
  naam: string;
  email?: string;
  instagram: string;
  tiktok: string;
  volgers: number;
  igVolgers?: number;
  ttVolgers?: number;
  regio: string;
  geslacht: "vrouw" | "man" | "";
  leeftijd?: number;
  telefoon?: string;
  foto?: string;
  statsFoto?: string;
  categorie?: string;
  // Gestructureerde bereik/doelgroep-data (zichtbaar voor restaurants).
  gemBereik?: number;
  gemViews?: number;
  engagementPct?: string;
  doelLeeftijd?: string;
  doelMV?: string;
  topLocaties?: string;
  bereikGecontroleerd?: string;
}): Promise<void> {
  if (!firebaseReady) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  // Foto is verplicht: zonder foto maken/updaten we geen creatorprofiel.
  if (!p.foto) throw new Error("foto-verplicht");

  // Volgers zijn altijd hele getallen. Hier centraal normaliseren zodat geen
  // enkel pad (ook niet een oude, in de PWA gecachete client die nog een
  // kommagetal doorstuurt) ooit een decimaal volgersaantal kan opslaan.
  const genorm = normaliseerVolgers(p.igVolgers, p.ttVolgers, p.volgers);
  p = { ...p, igVolgers: genorm.ig, ttVolgers: genorm.tt, volgers: genorm.volgers };
  const r = doc(db, "creators", uid);
  const snap = await getDoc(r);
  const isNew = !snap.exists();
  const base: Record<string, unknown> = { ...p, uid, updatedAt: serverTimestamp() };
  if (isNew) {
    base.status = "pending";
    base.createdAt = serverTimestamp();
  }
  await setDoc(r, base, { merge: true });

  // Publieke directory (leesbaar voor restaurants): geen telefoon/IBAN.
  const pub: Record<string, unknown> = {
    uid,
    naam: p.naam,
    regio: p.regio,
    instagram: p.instagram,
    tiktok: p.tiktok,
    volgers: p.volgers,
    igVolgers: p.igVolgers ?? 0,
    ttVolgers: p.ttVolgers ?? 0,
    geslacht: p.geslacht,
    updatedAt: serverTimestamp(),
  };
  if (p.foto) pub.foto = p.foto;
  if (p.statsFoto) pub.statsFoto = p.statsFoto;
  if (p.categorie) pub.categorie = p.categorie;
  if (typeof p.leeftijd === "number") pub.leeftijd = p.leeftijd;
  // Bereik/doelgroep meenemen naar de publieke directory (voor restaurants).
  if (typeof p.gemBereik === "number") pub.gemBereik = p.gemBereik;
  if (typeof p.gemViews === "number") pub.gemViews = p.gemViews;
  if (p.engagementPct) pub.engagementPct = p.engagementPct;
  if (p.doelLeeftijd) pub.doelLeeftijd = p.doelLeeftijd;
  if (p.doelMV) pub.doelMV = p.doelMV;
  if (p.topLocaties) pub.topLocaties = p.topLocaties;
  if (p.bereikGecontroleerd) pub.bereikGecontroleerd = p.bereikGecontroleerd;
  if (isNew) {
    pub.status = "pending";
    pub.createdAt = serverTimestamp();
  }
  await setDoc(doc(db, "creatorProfiles", uid), pub, { merge: true });

  // Nieuw account via een uitnodigingslink? De uitnodiger krijgt 15 punten.
  if (isNew) {
    try {
      const invRef = typeof localStorage !== "undefined" ? localStorage.getItem("dinely:ref") : null;
      if (invRef && invRef !== uid) void creditInvite(invRef);
    } catch {
      /* punten zijn bijzaak, nooit de signup blokkeren */
    }
  }

  // Nieuwe of gewijzigde stats-screenshot? Laat de cijfers automatisch uitlezen
  // (server-side via Claude vision). Best-effort — mag de flow nooit blokkeren.
  const vorigeStatsFoto = snap.data()?.statsFoto as string | undefined;
  if (p.statsFoto && (isNew || vorigeStatsFoto !== p.statsFoto)) {
    try {
      const base = process.env.NEXT_PUBLIC_DASHBOARD_URL;
      const idToken = await auth.currentUser?.getIdToken();
      if (base && idToken) {
        void fetch(`${base}/api/extract-stats`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        }).catch(() => {});
      }
    } catch {
      /* extractie is bijzaak */
    }
  }
}

// Valideert (via Claude vision op het dashboard) of een geüploade screenshot
// echt statistieken toont (periode + bereik). Blokkeert nooit hard: als de
// dienst niet bereikbaar is of geen sleutel heeft, geven we { ok: true } terug.
export async function validateStatsImage(
  imageUrl: string
): Promise<{ ok: boolean; reason?: string; detail?: string; bereik?: number; kanaal?: string }> {
  if (!firebaseReady || !imageUrl) return { ok: true };
  try {
    const base = process.env.NEXT_PUBLIC_DASHBOARD_URL;
    const idToken = await auth.currentUser?.getIdToken();
    if (!base || !idToken) return { ok: true };
    const res = await fetch(`${base}/api/extract-stats`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, imageUrl }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      reason?: string;
      detail?: string;
      stats?: { bereik?: number; weergaven?: number; platform?: string };
    };
    // Alleen een expliciet "not-stats" telt als afkeuring; overige fouten
    // (geen sleutel, netwerk) mogen de onboarding niet blokkeren.
    if (data.reason === "not-stats") return { ok: false, reason: "not-stats", detail: data.detail };
    // Bij geldige stats geven we het bereik (of anders weergaven) + kanaal terug,
    // zodat het bereik-veld automatisch gevuld kan worden.
    const s = data.stats;
    return {
      ok: true,
      bereik: typeof s?.bereik === "number" ? s.bereik : typeof s?.weergaven === "number" ? s.weergaven : undefined,
      kanaal: s?.platform,
    };
  } catch {
    return { ok: true };
  }
}

// Openstaande ambassadeur-uitnodigingen voor deze creator.
export async function listMyAmbassadeurInvites(
  uid: string
): Promise<import("./types").AmbassadeurInvite[]> {
  if (!firebaseReady || !uid) return [];
  const snap = await getDocs(
    query(
      collection(db, "ambassadeurInvites"),
      where("creatorUid", "==", uid),
      where("status", "==", "open")
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as import("./types").AmbassadeurInvite) }));
}

// Uitnodiging beantwoorden (accepteren of afwijzen) via het dashboard.
export async function respondAmbassadeurInvite(
  inviteId: string,
  accept: boolean
): Promise<{ ok: boolean; punten?: number; reason?: string; max?: number }> {
  if (!firebaseReady) return { ok: false };
  try {
    const base = process.env.NEXT_PUBLIC_DASHBOARD_URL;
    const idToken = await auth.currentUser?.getIdToken();
    if (!base || !idToken) return { ok: false };
    const res = await fetch(`${base}/api/ambassador/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, inviteId, accept }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      punten?: number;
      reason?: string;
      max?: number;
    };
    return { ok: !!data.ok, punten: data.punten, reason: data.reason, max: data.max };
  } catch {
    return { ok: false };
  }
}

type MyCreator = {
  status?: string; regio?: string; iban?: string; ibanNaam?: string;
  punten?: number; bonuspunten?: number; samenwerkingen?: number;
  gemBereik?: number; gemViews?: number; engagementPct?: string;
  doelLeeftijd?: string; doelMV?: string; topLocaties?: string; bereikGecontroleerd?: string;
};
export async function getMyCreator(uid: string): Promise<MyCreator | null> {
  if (!firebaseReady || !uid) return null;
  const snap = await getDoc(doc(db, "creators", uid));
  return snap.exists() ? (snap.data() as MyCreator) : null;
}

export async function updateMyPayout(iban: string, ibanNaam: string): Promise<void> {
  if (!firebaseReady) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await setDoc(doc(db, "creators", uid), { iban, ibanNaam }, { merge: true });
}

export async function updateMyStad(regio: string): Promise<void> {
  if (!firebaseReady) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await setDoc(doc(db, "creators", uid), { regio }, { merge: true });
}

// Publieke creator-foto's (uit creatorProfiles), voor het bolletje in de feed.
export async function listCreatorFotos(): Promise<Record<string, string>> {
  if (!firebaseReady) return {};
  const snap = await getDocs(collection(db, "creatorProfiles"));
  const m: Record<string, string> = {};
  snap.docs.forEach((d) => {
    const x = d.data() as { foto?: string };
    if (x.foto) m[d.id] = x.foto;
  });
  return m;
}

// Publiek creatorprofiel (uit creatorProfiles), voor de creator-popup in de feed.
export type PublicCreator = {
  uid: string;
  naam?: string;
  foto?: string;
  categorie?: string;
  regio?: string;
  instagram?: string;
  tiktok?: string;
  volgers?: number;
  igVolgers?: number;
  ttVolgers?: number;
  punten?: number;
  bereikTotaal?: number;
};

export async function getCreatorProfile(uid: string): Promise<PublicCreator | null> {
  if (!firebaseReady || !uid) return null;
  const snap = await getDoc(doc(db, "creatorProfiles", uid));
  return snap.exists() ? ({ uid, ...(snap.data() as Omit<PublicCreator, "uid">) }) : null;
}

// Heartbeat: markeert de creator als "nu actief" op z'n publieke profiel. De app
// roept dit periodiek aan terwijl 'ie zichtbaar vooraan staat. Best-effort: een
// mislukte schrijf mag nooit de app blokkeren.
export async function touchCreatorActive(uid: string): Promise<void> {
  if (!firebaseReady || !uid) return;
  try {
    await setDoc(doc(db, "creatorProfiles", uid), { lastActiveAt: serverTimestamp() }, { merge: true });
  } catch {
    /* heartbeat is bijzaak */
  }
}

export async function listAllContent(): Promise<Content[]> {
  if (!firebaseReady) return [];
  const snap = await getDocs(collection(db, "content"));
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Content) }))
    .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
}

// De deal-id's waarvoor deze creator een uitnodiging heeft gekregen (invite-only).
export async function listMyInvites(uid: string): Promise<Set<string>> {
  if (!firebaseReady || !uid) return new Set();
  try {
    const snap = await getDocs(
      query(collection(db, "invites"), where("creatorUid", "==", uid))
    );
    return new Set(snap.docs.map((d) => (d.data() as { dealId?: string }).dealId).filter(Boolean) as string[]);
  } catch {
    return new Set();
  }
}

export async function listMyApplications(uid: string): Promise<Application[]> {
  if (!firebaseReady || !uid) return [];
  const snap = await getDocs(
    query(collection(db, "applications"), where("creatorUid", "==", uid))
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Application) }));
}

export async function listMyContent(uid: string): Promise<Content[]> {
  if (!firebaseReady || !uid) return [];
  const snap = await getDocs(
    query(collection(db, "content"), where("creatorUid", "==", uid))
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Content) }));
}

export async function listAllReviews(): Promise<Review[]> {
  if (!firebaseReady) return [];
  const snap = await getDocs(collection(db, "reviews"));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Review) }));
}

// Deterministische pseudo-coordinaten rond Amsterdam op basis van het id,
// zodat de kaart gevuld is zolang restaurants nog geen echte lat/lng hebben.
const AMS: [number, number] = [52.3676, 4.9041];
export function coordsFor(id: string): [number, number] {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  const dLat = (((h & 0xff) / 255) - 0.5) * 0.055;
  const dLng = ((((h >> 8) & 0xff) / 255) - 0.5) * 0.10;
  return [AMS[0] + dLat, AMS[1] + dLng];
}

export function avgVibe(reviews: Review[]): number | null {
  if (!reviews.length) return null;
  const v = reviews.reduce((s, r) => s + (r.vibe ?? 0), 0) / reviews.length;
  return Math.round(v * 10) / 10;
}
