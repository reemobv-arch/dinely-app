// Voortgang van een aangevraagde/lopende deal voor de creator. Pure logica zodat
// het "Mijn deals"-scherm (Lopend/Aangevraagd/Klaar) testbaar blijft.

type App = {
  status?: "wacht" | "geaccepteerd" | "afgewezen";
  bezoekDatum?: string;
  bezoekTijd?: string;
  bezoekBevestigd?: boolean;
  contentPosted?: boolean;
  reachSubmitted?: boolean;
  betaalStatus?: "open" | "betaald" | "uitbetaald";
  payoutGedaan?: boolean;
  datumGewijzigd?: boolean;
};

// 6 stappen: content (binnen 48u) en statistieken (na 48u) zijn aparte stappen.
export const VOORTGANG_STAPPEN = [
  "Sollicitatie",
  "Geaccepteerd",
  "Datum gepland",
  "Content uploaden",
  "Statistieken",
  "Betaald",
];

// Menselijke stap-namen voor de tijdlijn (duidelijker dan "Datum/Content/Stats").
export const VOORTGANG_LABELS = [
  "Aangevraagd",
  "Geselecteerd",
  "Bezoek gepland",
  "Content ingediend",
  "Resultaten gecontroleerd",
  "Uitbetaald",
];

export type DealFase =
  | "aangevraagd" // wacht op accept van het restaurant
  | "gewijzigd" // datum aangepast, wacht op herbevestiging
  | "gepland" // geaccepteerd, bezoek staat in de toekomst -> instructies tonen
  | "teDoen" // bezoek bevestigd -> content/statistieken doorgeven
  | "klaar";

// isBetaald: bij een betaalde deal telt de laatste stap "Betaald" pas als het geld
// echt is overgemaakt (payoutGedaan); bij een gratis diner is de deal klaar zodra
// de statistieken zijn geleverd (er gaat geen cash naar de creator).
export function dealVoortgang(a: App, isBetaald = false): { gedaan: number; totaal: number; fase: DealFase; klaar: boolean } {
  const geaccepteerd = a.status === "geaccepteerd";
  // Content plaatsen kan direct zodra je geaccepteerd bent; dat impliceert dat je
  // langs bent geweest. De bezoekbevestiging van het restaurant is dus geen
  // blokkade meer voor uploaden.
  const bezoek = !!a.bezoekBevestigd || !!a.contentPosted;
  const content = !!a.contentPosted;
  const stats = !!a.reachSubmitted;
  const betaald = isBetaald ? !!a.payoutGedaan : stats;

  const flags = [true, geaccepteerd, bezoek, content, stats, betaald];
  let gedaan = 0;
  for (const f of flags) {
    if (f) gedaan++;
    else break;
  }
  const klaar = betaald && stats && content;

  let fase: DealFase;
  if (!geaccepteerd) fase = "aangevraagd";
  else if (klaar) fase = "klaar";
  else if (a.datumGewijzigd) fase = "gewijzigd";
  else if (!bezoek) fase = "gepland";
  else fase = "teDoen";

  return { gedaan, totaal: 6, fase, klaar };
}

// Concrete uitbetaal-status: maakt duidelijk WIE er nog iets moet doen en dat
// het geld al veilig staat. Val terug op het generieke label als de betaalstatus
// (nog) onbekend is. `kort` voor de compacte pil op de kaart.
export function uitbetaalLabel(a: Pick<App, "betaalStatus">, kort = false): string {
  if (a.betaalStatus === "uitbetaald") return "Uitbetaling onderweg";
  if (a.betaalStatus === "betaald") return kort ? "Wacht op goedkeuring" : "Wacht op goedkeuring restaurant";
  return "Wacht op uitbetaling";
}

// De eerstvolgende actie/status voor de creator, om bovenaan te tonen ("toon
// alleen de huidige actie; de volledige tijdlijn achter Bekijk voortgang").
export function volgendeStap(a: App, isBetaald = false): string {
  const vp = dealVoortgang(a, isBetaald);
  if (vp.klaar) return "Afgerond";
  switch (vp.fase) {
    case "aangevraagd":
      return "Wacht op reactie van het restaurant";
    case "gewijzigd":
      return "Wacht op herbevestiging van je nieuwe datum";
    case "gepland":
      return "Je bezoek staat gepland";
    case "teDoen":
      if (!a.contentPosted) return "Plaats je content";
      if (!a.reachSubmitted) return "Lever je statistieken aan";
      if (a.betaalStatus === "uitbetaald") return "Je uitbetaling is onderweg";
      if (a.betaalStatus === "betaald") return "Het restaurant keurt je content nog goed";
      return "Wacht op je uitbetaling";
    default:
      return "Afgerond";
  }
}

// Specifieke, ondubbelzinnige status van de samenwerking (niet "Gesloten", dat
// slaat op de deal, niet op jouw samenwerking). Voor pills/labels in de UI.
export function dealStatusLabel(a: App, isBetaald = false): string {
  const vp = dealVoortgang(a, isBetaald);
  if (vp.klaar) return "Afgerond";
  switch (vp.fase) {
    case "aangevraagd":
      return a.status === "afgewezen" ? "Niet gekozen" : "In afwachting";
    case "gewijzigd":
      return "Wacht op herbevestiging";
    case "gepland":
      return "Bezoek gepland";
    case "teDoen":
      if (!a.contentPosted) return "Wacht op content";
      if (!a.reachSubmitted) return "Wacht op resultaten";
      return isBetaald ? uitbetaalLabel(a) : "Afgerond";
    default:
      return "In afwachting";
  }
}

// Superkorte actie-label voor een pil op de samengevouwen dealkaart (bijv.
// "Upload content"). Actie-gericht, vanuit de creator gezien.
export function korteStap(a: App, isBetaald = false): string {
  const vp = dealVoortgang(a, isBetaald);
  if (vp.klaar) return "Afgerond";
  switch (vp.fase) {
    case "aangevraagd":
      return a.status === "afgewezen" ? "Niet gekozen" : "Wacht op restaurant";
    case "gewijzigd":
      return "Wacht op bevestiging";
    case "gepland":
      return "Ga langs";
    case "teDoen":
      if (!a.contentPosted) return "Upload content";
      if (!a.reachSubmitted) return "Deel je bereik";
      return uitbetaalLabel(a, true);
    default:
      return "Actief";
  }
}

// In welke tab hoort deze deal thuis.
export function dealTab(a: App, isBetaald = false): "lopend" | "aangevraagd" | "klaar" {
  if (a.status === "geaccepteerd") {
    return dealVoortgang(a, isBetaald).klaar ? "klaar" : "lopend";
  }
  return "aangevraagd"; // wacht of afgewezen
}
