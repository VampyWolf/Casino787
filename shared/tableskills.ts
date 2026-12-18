// Skills für Blackjack und Roulette. Wie bei den Slots rechnet nur der Gastgeber damit, die Anzeige nutzt dieselben Werte.
import type { Skill, Skills } from "./slots.ts";
import type { Room } from "./world.ts";

export type TableSkill =
  | "bj-bonus" | "bj-trost" | "bj-charlie" | "bj-geber" | "bj-glanz" | "bj-hai"
  | "rl-null" | "rl-farbe" | "rl-dutzend" | "rl-nachbar" | "rl-glanz" | "rl-koenig";

export const TABLE_SKILLS: Record<TableSkill, Skill> = {
  "bj-bonus": { name: "Blackjack-Bonus", text: "Ein Blackjack zahlt 2,75×, 3× und 3,25× statt 2,5×", costs: [600, 2500, 9000] },
  "bj-trost": { name: "Kartentrost", text: "Bei verlorener Hand kommen 10 % des Einsatzes je Stufe zurück", costs: [800, 3000], needs: "bj-bonus" },
  "bj-charlie": { name: "Fünf-Karten-Charlie", text: "Fünf Karten ohne Überkaufen gewinnen immer: 2×, dann 2,5×", costs: [3000, 12_000], needs: "bj-bonus" },
  "bj-geber": { name: "Müder Geber", text: "Der Geber bleibt schon bei 16 stehen, dann bei 15", costs: [6000, 25_000], needs: "bj-trost" },
  "bj-glanz": { name: "Kartenglanz", text: "Gewinne am Blackjack-Tisch 10 % höher je Stufe", costs: [15_000, 40_000, 100_000], needs: "bj-charlie" },
  "bj-hai": { name: "Kartenhai", text: "Meilenstein: alle Blackjack-Gewinne ×1,5", costs: [60_000], needs: "bj-glanz", star: 1.5 },

  "rl-null": { name: "Nullschutz", text: "Fällt die Null, kommt bei einfachen Chancen ein Viertel, dann die Hälfte des Einsatzes zurück", costs: [700, 4000] },
  "rl-farbe": { name: "Farbgespür", text: "Rot/Schwarz, Gerade/Ungerade und 1–18/19–36 zahlen 0,05× mehr je Stufe", costs: [1500, 6000, 20_000], needs: "rl-null" },
  "rl-dutzend": { name: "Dutzend-Bonus", text: "Dutzende und Kolonnen zahlen 0,15× mehr je Stufe", costs: [5000, 15_000, 45_000], needs: "rl-farbe" },
  "rl-nachbar": { name: "Nachbarn", text: "Fällt eine Nachbarzahl auf dem Kessel, kommt der halbe, dann der ganze Einsatz auf deine Zahl zurück", costs: [4000, 18_000], needs: "rl-null" },
  "rl-glanz": { name: "Kesselglanz", text: "Gewinne am Roulettetisch 10 % höher je Stufe", costs: [15_000, 40_000, 100_000], needs: "rl-nachbar" },
  "rl-koenig": { name: "Kesselkönig", text: "Meilenstein: alle Roulette-Gewinne ×1,5", costs: [60_000], needs: "rl-glanz", star: 1.5 },
};

/** Zu welchem Raum ein Skill gehört; ohne den Raum lässt er sich nicht kaufen. */
export const roomOfSkill = (id: string): Room | undefined => (id.startsWith("bj-") ? "blackjack" : id.startsWith("rl-") ? "roulette" : undefined);

const level = (skills: Skills, id: TableSkill) => skills[id] ?? 0;

export const blackjackNatural = (skills: Skills) => 2.5 + 0.25 * level(skills, "bj-bonus");
export const blackjackTrost = (skills: Skills) => 0.1 * level(skills, "bj-trost");
/** Auszahlung für fünf Karten ohne Überkaufen, 0 ohne den Skill. */
export const blackjackCharlie = (skills: Skills) => [0, 2, 2.5][level(skills, "bj-charlie")];
/** Der Geber zieht, solange er unter diesem Wert liegt. */
export const dealerLimit = (skills: Skills) => 17 - level(skills, "bj-geber");
export const blackjackFactor = (skills: Skills) => (1 + 0.1 * level(skills, "bj-glanz")) * (level(skills, "bj-hai") ? 1.5 : 1);

export const zeroRefund = (skills: Skills) => [0, 0.25, 0.5][level(skills, "rl-null")];
export const simpleBonus = (skills: Skills) => 0.05 * level(skills, "rl-farbe");
export const dozenBonus = (skills: Skills) => 0.15 * level(skills, "rl-dutzend");
export const neighbourRefund = (skills: Skills) => [0, 0.5, 1][level(skills, "rl-nachbar")];
export const rouletteFactor = (skills: Skills) => (1 + 0.1 * level(skills, "rl-glanz")) * (level(skills, "rl-koenig") ? 1.5 : 1);
