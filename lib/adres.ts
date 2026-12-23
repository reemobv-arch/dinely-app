// Adres netjes tonen: alleen straat + huisnummer (geen postcode), plus de stad
// apart. Restaurants vullen soms de volledige regel in het adresveld
// ("Kleine-Gartmanplantsoen 11-H, 1017 RP"), dat is te veel voor een kaartje.

// Straat + huisnummer, zonder postcode/plaats.
export function straatNummer(adres?: string | null): string {
  if (!adres) return "";
  let s = String(adres).trim();
  // Alles vanaf de eerste komma weg (postcode/plaats staan daar meestal achter).
  const komma = s.indexOf(",");
  if (komma >= 0) s = s.slice(0, komma);
  // Geen komma? Strip dan een NL-postcode (1234 AB) en wat erna komt.
  s = s.replace(/\s+\d{4}\s?[A-Za-z]{2}\b.*$/, "");
  return s.trim();
}

// Stad bepalen: het aparte stad-veld heeft voorrang; anders proberen we de plaats
// achter de postcode uit het adres te halen ("..., 1017 RP Amsterdam").
export function stadUit(adres?: string | null, stad?: string | null): string {
  if (stad && String(stad).trim()) return String(stad).trim();
  if (!adres) return "";
  const m = String(adres).match(/\d{4}\s?[A-Za-z]{2}[,\s]+(.+)$/);
  return m ? m[1].replace(/^[,\s]+/, "").trim() : "";
}

// "Straat 11 · Amsterdam" (stad weggelaten als 'ie onbekend is).
export function adresLabel(adres?: string | null, stad?: string | null): string {
  return [straatNummer(adres), stadUit(adres, stad)].filter(Boolean).join(" · ");
}
