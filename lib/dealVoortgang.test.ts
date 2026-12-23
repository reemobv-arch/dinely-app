import { describe, it, expect } from "vitest";
import { dealVoortgang, dealTab, volgendeStap, dealStatusLabel, korteStap, VOORTGANG_LABELS } from "./dealVoortgang";

describe("korteStap (actie-pill)", () => {
  it("geaccepteerd, bezoek nog niet geweest -> Ga langs", () => {
    expect(korteStap({ status: "geaccepteerd" })).toBe("Ga langs");
  });
  it("bezoek geweest, geen content -> Upload content", () => {
    expect(korteStap({ status: "geaccepteerd", bezoekBevestigd: true })).toBe("Upload content");
  });
  it("content er, geen bereik -> Deel je bereik", () => {
    expect(korteStap({ status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true })).toBe(
      "Deel je bereik"
    );
  });
  it("wacht op restaurant / afgerond", () => {
    expect(korteStap({ status: "wacht" })).toBe("Wacht op restaurant");
    expect(
      korteStap({ status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true, reachSubmitted: true }, false)
    ).toBe("Afgerond");
  });
});

describe("dealStatusLabel (specifieke status i.p.v. 'Gesloten')", () => {
  it("in afwachting van keuze", () => {
    expect(dealStatusLabel({ status: "wacht" })).toBe("In afwachting");
  });
  it("afgewezen", () => {
    expect(dealStatusLabel({ status: "afgewezen" })).toBe("Niet gekozen");
  });
  it("geaccepteerd, bezoek nog niet bevestigd -> Bezoek gepland", () => {
    expect(dealStatusLabel({ status: "geaccepteerd" })).toBe("Bezoek gepland");
  });
  it("bezoek bevestigd, geen content -> Wacht op content", () => {
    expect(dealStatusLabel({ status: "geaccepteerd", bezoekBevestigd: true })).toBe("Wacht op content");
  });
  it("content geplaatst, geen resultaten -> Wacht op resultaten", () => {
    expect(
      dealStatusLabel({ status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true })
    ).toBe("Wacht op resultaten");
  });
  it("gratis diner afgerond na resultaten", () => {
    expect(
      dealStatusLabel(
        { status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true, reachSubmitted: true },
        false
      )
    ).toBe("Afgerond");
  });
  it("betaalde deal wacht op uitbetaling", () => {
    expect(
      dealStatusLabel(
        { status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true, reachSubmitted: true },
        true
      )
    ).toBe("Wacht op uitbetaling");
  });
  it("in escrow (betaald) -> wacht op goedkeuring restaurant", () => {
    expect(
      dealStatusLabel(
        { status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true, reachSubmitted: true, betaalStatus: "betaald" },
        true
      )
    ).toBe("Wacht op goedkeuring restaurant");
  });
  it("vrijgegeven (uitbetaald) -> uitbetaling onderweg", () => {
    expect(
      dealStatusLabel(
        { status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true, reachSubmitted: true, betaalStatus: "uitbetaald" },
        true
      )
    ).toBe("Uitbetaling onderweg");
  });
});

describe("volgendeStap + VOORTGANG_LABELS", () => {
  it("heeft 6 menselijke stap-labels", () => {
    expect(VOORTGANG_LABELS).toHaveLength(6);
    expect(VOORTGANG_LABELS[0]).toBe("Aangevraagd");
    expect(VOORTGANG_LABELS[5]).toBe("Uitbetaald");
  });
  it("aangevraagd -> wacht op reactie", () => {
    expect(volgendeStap({ status: "wacht" })).toMatch(/Wacht op reactie/);
  });
  it("bezoek bevestigd, geen content -> plaats content", () => {
    expect(volgendeStap({ status: "geaccepteerd", bezoekBevestigd: true })).toBe("Plaats je content");
  });
  it("content geplaatst, geen stats -> lever statistieken", () => {
    expect(
      volgendeStap({ status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true })
    ).toBe("Lever je statistieken aan");
  });
  it("betaalde deal, alles gedaan maar nog niet uitbetaald -> wacht op uitbetaling", () => {
    expect(
      volgendeStap({ status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true, reachSubmitted: true }, true)
    ).toBe("Wacht op je uitbetaling");
  });
  it("gratis deal, alles gedaan -> afgerond", () => {
    expect(
      volgendeStap({ status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true, reachSubmitted: true }, false)
    ).toBe("Afgerond");
  });
});

describe("dealVoortgang (6 stappen)", () => {
  it("aangevraagd: nog niet geaccepteerd", () => {
    const r = dealVoortgang({ status: "wacht" });
    expect(r.fase).toBe("aangevraagd");
    expect(r.gedaan).toBe(1);
    expect(r.totaal).toBe(6);
    expect(r.klaar).toBe(false);
  });

  it("gepland: geaccepteerd, bezoek nog niet bevestigd", () => {
    const r = dealVoortgang({ status: "geaccepteerd", bezoekDatum: "2026-12-01" });
    expect(r.fase).toBe("gepland");
    expect(r.gedaan).toBe(2);
  });

  it("gewijzigd: datum aangepast na acceptatie", () => {
    expect(dealVoortgang({ status: "geaccepteerd", datumGewijzigd: true }).fase).toBe("gewijzigd");
  });

  it("teDoen: bezoek bevestigd, content nog niet", () => {
    const r = dealVoortgang({ status: "geaccepteerd", bezoekBevestigd: true });
    expect(r.fase).toBe("teDoen");
    expect(r.gedaan).toBe(3);
  });

  it("content geplaatst -> stap 5 (statistieken) is de volgende", () => {
    const r = dealVoortgang({ status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true });
    expect(r.gedaan).toBe(4);
    expect(r.fase).toBe("teDoen");
  });

  it("gratis diner: klaar zodra statistieken zijn geleverd", () => {
    const r = dealVoortgang(
      { status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true, reachSubmitted: true },
      false
    );
    expect(r.gedaan).toBe(6);
    expect(r.klaar).toBe(true);
    expect(r.fase).toBe("klaar");
  });

  it("betaalde deal: pas klaar als het geld echt is overgemaakt (payoutGedaan)", () => {
    const base = { status: "geaccepteerd" as const, bezoekBevestigd: true, contentPosted: true, reachSubmitted: true };
    // Vrijgegeven uit escrow, maar nog niet overgemaakt -> stap 5, nog niet klaar.
    expect(dealVoortgang({ ...base, betaalStatus: "uitbetaald" }, true).klaar).toBe(false);
    expect(dealVoortgang({ ...base, betaalStatus: "uitbetaald" }, true).gedaan).toBe(5);
    // Echt overgemaakt -> stap 6, klaar.
    expect(dealVoortgang({ ...base, payoutGedaan: true }, true).klaar).toBe(true);
    expect(dealVoortgang({ ...base, payoutGedaan: true }, true).gedaan).toBe(6);
  });
});

describe("dealTab", () => {
  it("wacht/afgewezen -> aangevraagd", () => {
    expect(dealTab({ status: "wacht" })).toBe("aangevraagd");
    expect(dealTab({ status: "afgewezen" })).toBe("aangevraagd");
  });
  it("geaccepteerd + niet klaar -> lopend", () => {
    expect(dealTab({ status: "geaccepteerd" })).toBe("lopend");
  });
  it("geaccepteerd + klaar (gratis, alles gedaan) -> klaar", () => {
    expect(
      dealTab({ status: "geaccepteerd", bezoekBevestigd: true, contentPosted: true, reachSubmitted: true }, false)
    ).toBe("klaar");
  });
});
