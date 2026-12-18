// Besucherbericht aus GoatCounter. Läuft alle paar Stunden in GitHub Actions.
// Ohne Spielstarts im Zeitraum gibt es keinen Bericht. Mit Spielstarts entsteht ein
// Kommentar im Sammel-Issue „Besucherberichte“, und GitHub schickt dir dazu eine E-Mail.

export interface Window { start: string; end: string }
export interface Numbers { visits: number; started: number }

const HOUR = 3_600_000;

/** Der Zeitraum der letzten vollen Stunden, auf die Stunde gerundet, wie es die Schnittstelle will. */
export function windowOf(now: Date, hours: number): Window {
  const end = new Date(Math.floor(now.getTime() / HOUR) * HOUR);
  return { start: new Date(end.getTime() - hours * HOUR).toISOString().replace(/\.\d+Z$/, "Z"), end: end.toISOString().replace(/\.\d+Z$/, "Z") };
}

/** Liest die Zahlen aus der Antwort von /stats/total. Gibt null zurück, wenn die Antwort anders aussieht als erwartet. */
export function totalOf(body: unknown): { pages: number; events: number } | null {
  if (typeof body !== "object" || body === null) return null;
  const record = body as Record<string, unknown>;
  if (typeof record.total !== "number" && typeof record.total_events !== "number") return null;
  return { pages: typeof record.total === "number" ? record.total : 0, events: typeof record.total_events === "number" ? record.total_events : 0 };
}

async function ask(site: string, token: string, window: Window, path: string) {
  const query = new URLSearchParams({ start: window.start, end: window.end, path_by_name: "true", include_paths: path });
  const response = await fetch(`${site}/api/v0/stats/total?${query}`, { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  if (!response.ok) throw new Error(`GoatCounter antwortet mit ${response.status} auf ${path}: ${(await response.text()).slice(0, 200)}`);
  const body = await response.json();
  const total = totalOf(body);
  if (total === null) throw new Error(`Unerwartete Antwort für ${path}: ${JSON.stringify(body).slice(0, 200)}`);
  return total;
}

export async function fetchNumbers(site: string, token: string, window: Window): Promise<Numbers> {
  const visits = await ask(site, token, window, "/");
  const started = await ask(site, token, window, "spiel");
  // Ereignisse stehen je nach Auswertung bei „events“ oder bei den Seiten, dann zählt, was gefüllt ist.
  return { visits: visits.pages, started: started.events > 0 ? started.events : started.pages };
}

/** Der Text des Berichts, oder null, wenn niemand gespielt hat. */
export function messageOf(numbers: Numbers, window: Window, hours: number, owner: string, always = false): string | null {
  if (numbers.started <= 0 && !always) return null;
  const time = (iso: string) => new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  return [
    `@${owner} In den letzten ${hours} Stunden (${time(window.start)} bis ${time(window.end)} Uhr):`,
    "",
    `- **${numbers.started}** Mal wurde ein Casino eröffnet oder betreten`,
    `- ${numbers.visits} Besuche der Seite`,
  ].join("\n");
}

async function main() {
  const site = process.env.GOATCOUNTER_URL ?? "";
  const token = process.env.GOATCOUNTER_TOKEN ?? "";
  const hours = Number(process.env.HOURS ?? 3);
  const owner = process.env.OWNER ?? "";
  if (!site || !token) {
    console.log("GOATCOUNTER_URL oder GOATCOUNTER_TOKEN fehlt, kein Bericht.");
    return;
  }
  const window = windowOf(new Date(), hours);
  const numbers = await fetchNumbers(site.replace(/\/$/, ""), token, window);
  console.log(JSON.stringify({ window, numbers }));
  const message = messageOf(numbers, window, hours, owner, process.env.ALWAYS === "1");
  if (!message) {
    console.log("Niemand hat gespielt, kein Bericht.");
    return;
  }
  const { writeFileSync } = await import("node:fs");
  writeFileSync("bericht.md", message);
  console.log("Bericht geschrieben.");
}

if (process.argv[1]?.endsWith("bericht.ts")) await main();
