// Anonyme Besucherzählung über GoatCounter (goatcounter.com), ohne Cookies.
// Es wird nichts auf dem Gerät gespeichert. Gesendet werden nur: der Name des Ereignisses,
// der Domainname der Seite, von der man kam, und eine Kennung aus dem Link (?ref=...).
// Ohne eingestellte Adresse, im Entwicklungsmodus, bei „Do Not Track“, „Global Privacy
// Control“ und bei Automaten passiert nichts.

const base: string = import.meta.env?.VITE_STATS_URL ?? "";

/** Baut die Adresse des Zählpixels. Ereignisnamen dürfen nicht mit „/“ beginnen. */
export function pixelUrl(site: string, path: string, referrer: string, event: boolean) {
  const url = new URL("count", site.endsWith("/") ? site : `${site}/`);
  url.searchParams.set("p", path);
  if (event) url.searchParams.set("e", "true");
  if (referrer) url.searchParams.set("r", referrer);
  url.searchParams.set("rnd", Math.random().toString(36).slice(2, 8));
  return url.toString();
}

/** Nur der Domainname, ohne Pfad und Abfrage. Die eigene Seite zählt nicht als Verweis. */
export function referrerHost(referrer: string, own: string) {
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    return host === own ? "" : host;
  } catch {
    return "";
  }
}

export const cleanSource = (value: string | null) => (value && /^[a-z0-9-]{1,20}$/i.test(value) ? value.toLowerCase() : "");

const refused = () => {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.doNotTrack === "1" || nav.globalPrivacyControl === true || nav.webdriver === true || /bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent);
};

function send(path: string, referrer: string, event: boolean) {
  if (!base || import.meta.env?.DEV || refused()) return;
  // Ein Bild als Zählpixel: Der Browser lädt es, mehr passiert nicht.
  new Image().src = pixelUrl(base, path, referrer, event);
}

export function countVisit() {
  send("/", referrerHost(document.referrer, location.hostname), false);
  const source = cleanSource(new URLSearchParams(location.search).get("ref"));
  if (source) send(`quelle-${source}`, "", true);
}
export type Count = "spiel" | "raum-blackjack" | "raum-roulette" | "raum-poker";
export const countEvent = (event: Count) => send(event, "", true);
