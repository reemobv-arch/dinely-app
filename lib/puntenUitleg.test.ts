import { describe, it, expect } from "vitest";
import { NIVEAU_PUNTEN, BONUS_PUNTEN } from "./puntenUitleg";

describe("puntenuitleg-tabellen", () => {
  it("niveau-tabel heeft de juiste kernwaarden (sync met dashboard points.ts)", () => {
    const map = Object.fromEntries(NIVEAU_PUNTEN.map((r) => [r.actie, r.punten]));
    expect(map["Gratis diner afronden"]).toBe("5");
    expect(map["Betaalde deal t/m € 100"]).toBe("7");
    expect(map["Betaalde deal t/m € 1.000"]).toBe("10");
    expect(map["Betaalde deal boven € 1.000"]).toBe("20");
    expect(map["Content binnen 24 uur plaatsen"]).toBe("+6");
    expect(map["Bereik-bewijs aanleveren"]).toBe("+10");
  });
  it("bonus-tabel heeft invite/reservering/ambassadeur", () => {
    const vals = BONUS_PUNTEN.map((r) => r.punten);
    expect(vals).toContain("+15");
    expect(vals).toContain("+25");
    expect(vals).toContain("+50");
  });
});
