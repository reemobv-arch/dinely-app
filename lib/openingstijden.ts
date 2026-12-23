// Openingstijden tonen in de app. Zelfde defaults/logica als in het dashboard,
// zodat ook restaurants die (nog) niets invulden nette tijden tonen.

export type DagTijden = { open: string; dicht: string; gesloten: boolean };
export type Openingstijden = DagTijden[]; // exact 7 entries, index 0 = ma .. 6 = zo

export const DAG_KEYS = ["ma", "di", "wo", "do", "vr", "za", "zo"] as const;
export const DAG_LABEL: Record<(typeof DAG_KEYS)[number], string> = {
  ma: "Maandag",
  di: "Dinsdag",
  wo: "Woensdag",
  do: "Donderdag",
  vr: "Vrijdag",
  za: "Zaterdag",
  zo: "Zondag",
};

type Groep = "dag" | "nacht" | "eten";
function groepVanCategorie(categorie?: string): Groep {
  const c = (categorie || "").trim().toLowerCase();
  if (c === "koffiezaak" || c === "lunchroom") return "dag";
  if (c === "café" || c === "cafe" || c === "bar" || c === "cafetaria") return "nacht";
  return "eten";
}

export function defaultOpeningstijden(categorie?: string): Openingstijden {
  const groep = groepVanCategorie(categorie);
  return DAG_KEYS.map((_, i) => {
    const vrZa = i === 4 || i === 5;
    if (groep === "dag") return { open: "10:00", dicht: "18:00", gesloten: false };
    if (groep === "nacht") return { open: "15:00", dicht: vrZa ? "02:00" : "01:00", gesloten: false };
    return { open: "12:00", dicht: vrZa ? "01:00" : "23:00", gesloten: false };
  });
}

export function heeftOpeningstijden(v: unknown): v is Openingstijden {
  return Array.isArray(v) && v.length === 7;
}

export function normaliseerOpeningstijden(v: unknown, categorie?: string): Openingstijden {
  const def = defaultOpeningstijden(categorie);
  if (!heeftOpeningstijden(v)) return def;
  return v.map((d, i) => {
    const x = (d ?? {}) as Partial<DagTijden>;
    return {
      open: typeof x.open === "string" && x.open ? x.open : def[i].open,
      dicht: typeof x.dicht === "string" && x.dicht ? x.dicht : def[i].dicht,
      gesloten: x.gesloten === true,
    };
  });
}

export function dagWeergave(d: DagTijden): string {
  return d.gesloten ? "Gesloten" : `${d.open} tot ${d.dicht}`;
}
