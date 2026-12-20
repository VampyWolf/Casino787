// Skills für Blackjack und Roulette. Wie bei den Slots rechnet nur der Gastgeber damit, die Anzeige nutzt dieselben Werte.
import type { PokerSkill } from "./pokerskills.ts";
import type { Skill, Skills } from "./slots.ts";
import type { Room } from "./world.ts";

export type BlackjackSkill =
  | "bj-bonus" | "bj-trost" | "bj-charlie" | "bj-geber" | "bj-glanz" | "bj-hai" | "bj-koenig" | "bj-legende"
  | "bj-versicherung" | "bj-ausrutscher" | "bj-sechs"
  | "bj-ass" | "bj-zwanzig" | "bj-einundzwanzig" | "bj-siebener" | "bj-pikass"
  | "bj-verdoppeln" | "bj-geberpech" | "bj-straehne" | "bj-roentgen" | "bj-remis"
  | "bj-start" | "bj-dreier" | "bj-farbe" | "bj-herzdame";
export type RouletteSkill =
  | "rl-null" | "rl-farbe" | "rl-dutzend" | "rl-nachbar" | "rl-glanz" | "rl-koenig" | "rl-kaiser" | "rl-legende"
  | "rl-zahl" | "rl-heiss" | "rl-zwilling" | "rl-gruen" | "rl-kolonne"
  | "rl-rot" | "rl-gerade" | "rl-hoch" | "rl-schwarz" | "rl-ungerade" | "rl-tief"
  | "rl-bremse" | "rl-streuer" | "rl-fuenfte" | "rl-tempo";
export type TableSkill = BlackjackSkill | RouletteSkill;
export type { PokerSkill };

export const TABLE_SKILLS: Record<TableSkill, Skill> = {
  // Blackjack: vier Wurzeln. Karten und Geber, Asse und Zwanziger, Verdoppeln und Serien, Starthände.
  "bj-bonus": { name: "Blackjack-Bonus", text: "Ein Blackjack zahlt 2,75×, 3× und 3,25× statt 2,5×", costs: [600, 2500, 9000] },
  "bj-trost": { name: "Kartentrost", text: "Bei verlorener Hand kommen 10 % des Einsatzes je Stufe zurück", costs: [800, 3000], needs: "bj-bonus" },
  "bj-geber": { name: "Müder Geber", text: "Der Geber bleibt schon bei 16 stehen, dann bei 15", costs: [6000, 25_000], needs: "bj-trost" },
  "bj-versicherung": { name: "Versicherung", text: "Hat der Geber ein Blackjack, kommen ein Viertel, dann die Hälfte des Einsatzes zurück", costs: [9000, 40_000], needs: "bj-geber" },
  "bj-ausrutscher": { name: "Ausrutscher", text: "Wer mit genau 22 überkauft, bekommt den Einsatz zurück", costs: [50_000], needs: "bj-geber" },
  "bj-charlie": { name: "Fünf-Karten-Charlie", text: "Fünf Karten ohne Überkaufen gewinnen immer: 2×, dann 2,5×", costs: [3000, 12_000], needs: "bj-bonus" },
  "bj-sechs": { name: "Sechs-Karten-Wunder", text: "Sechs Karten ohne Überkaufen zahlen immer 3,5×", costs: [40_000], needs: "bj-charlie" },
  "bj-glanz": { name: "Kartenglanz", text: "Gewinne am Blackjack-Tisch 10 % höher je Stufe", costs: [15_000, 40_000, 100_000], needs: "bj-charlie" },
  "bj-hai": { name: "Kartenhai", text: "Meilenstein: alle Blackjack-Gewinne ×1,5", costs: [60_000], needs: "bj-glanz", star: 1.5 },
  "bj-koenig": { name: "Kartenkönig", text: "Meilenstein: alle Blackjack-Gewinne noch einmal ×2", costs: [700_000], needs: "bj-hai", star: 2 },
  "bj-legende": { name: "Kartenlegende", text: "Meilenstein: alle Blackjack-Gewinne noch einmal ×3", costs: [6_000_000], needs: "bj-koenig", star: 3 },

  "bj-ass": { name: "Ass im Ärmel", text: "Gewinnst du mit einem Ass auf der Hand, kommen 0,15× je Stufe dazu", costs: [900, 4000, 14_000] },
  "bj-zwanzig": { name: "Zwanzig!", text: "Ein Sieg mit genau 20 zahlt 0,2× mehr je Stufe", costs: [3000, 10_000, 30_000], needs: "bj-ass" },
  "bj-einundzwanzig": { name: "Einundzwanzig!", text: "Ein Sieg mit 21 (ohne Blackjack) zahlt 0,25× mehr je Stufe", costs: [8000, 25_000, 70_000], needs: "bj-zwanzig" },
  "bj-siebener": { name: "Glückssiebener", text: "Drei Siebenen auf der Hand zahlen 1,5×, dann 4× extra", costs: [20_000, 90_000], needs: "bj-einundzwanzig" },
  "bj-pikass": { name: "Pik-Ass", text: "Gewinnst du mit dem Pik-Ass auf der Hand, kommt 0,75× dazu", costs: [30_000], needs: "bj-ass" },

  "bj-verdoppeln": { name: "Doppelt hält besser", text: "Gewinne nach dem Verdoppeln zahlen 0,2× mehr je Stufe", costs: [1200, 5000, 16_000] },
  "bj-geberpech": { name: "Geberpech", text: "Überkauft der Geber, kommen 0,15× je Stufe dazu", costs: [4000, 14_000, 40_000], needs: "bj-verdoppeln" },
  "bj-straehne": { name: "Glückssträhne", text: "Jeder Sieg in Folge hebt den Gewinn um 5 % je Stufe, bis zu fünfmal", costs: [12_000, 40_000, 110_000], needs: "bj-geberpech" },
  "bj-roentgen": { name: "Röntgenblick", text: "Du siehst die verdeckte Karte des Gebers", costs: [90_000], needs: "bj-straehne" },
  "bj-remis": { name: "Remis-Bonus", text: "Bei Gleichstand gibt es 10 % des Einsatzes extra, je Stufe", costs: [3000, 11_000, 35_000], needs: "bj-verdoppeln" },

  "bj-start": { name: "Gute Starthand", text: "Starten deine ersten zwei Karten mit 10 oder 11 und du gewinnst, kommen 0,15× je Stufe dazu", costs: [1000, 4500, 15_000] },
  "bj-dreier": { name: "Dreierpack", text: "Ein Sieg mit genau drei Karten zahlt 0,2× mehr je Stufe", costs: [5000, 16_000, 45_000], needs: "bj-start" },
  "bj-farbe": { name: "Farbe bekennen", text: "Ein Sieg mit mindestens drei Karten einer Farbe zahlt 0,5× mehr je Stufe", costs: [25_000, 90_000], needs: "bj-dreier" },
  "bj-herzdame": { name: "Herzdame", text: "Gewinnst du mit der Herzdame auf der Hand, kommt 0,5× dazu", costs: [40_000], needs: "bj-farbe" },

  // Roulette: Nullschutz mit den Chancen, die Zahl mit ihren Folgen, ein schneller Kessel.
  "rl-null": { name: "Nullschutz", text: "Fällt die Null, kommt bei einfachen Chancen ein Viertel, dann die Hälfte des Einsatzes zurück", costs: [700, 4000] },
  "rl-farbe": { name: "Farbgespür", text: "Rot/Schwarz, Gerade/Ungerade und 1–18/19–36 zahlen 0,05× mehr je Stufe", costs: [1500, 6000, 20_000], needs: "rl-null" },
  "rl-dutzend": { name: "Dutzend-Bonus", text: "Dutzende und Kolonnen zahlen 0,15× mehr je Stufe", costs: [5000, 15_000, 45_000], needs: "rl-farbe" },
  "rl-kolonne": { name: "Kolonnen-Meister", text: "Kolonnen zahlen noch einmal 0,2× mehr je Stufe", costs: [8000, 24_000, 70_000], needs: "rl-dutzend" },
  "rl-rot": { name: "Rot-Fan", text: "Rot zahlt 0,1× mehr je Stufe", costs: [2500, 9000, 28_000], needs: "rl-farbe" },
  "rl-gerade": { name: "Gerade-Fan", text: "Gerade zahlt 0,1× mehr je Stufe", costs: [4000, 14_000, 40_000], needs: "rl-rot" },
  "rl-hoch": { name: "Hoch-Fan", text: "19–36 zahlt 0,1× mehr je Stufe", costs: [6000, 20_000, 60_000], needs: "rl-gerade" },
  "rl-schwarz": { name: "Schwarz-Fan", text: "Schwarz zahlt 0,1× mehr je Stufe", costs: [2500, 9000, 28_000], needs: "rl-farbe" },
  "rl-ungerade": { name: "Ungerade-Fan", text: "Ungerade zahlt 0,1× mehr je Stufe", costs: [4000, 14_000, 40_000], needs: "rl-schwarz" },
  "rl-tief": { name: "Tief-Fan", text: "1–18 zahlt 0,1× mehr je Stufe", costs: [6000, 20_000, 60_000], needs: "rl-ungerade" },
  "rl-gruen": { name: "Grünes Licht", text: "Ein Treffer auf die Null zahlt 10× mehr je Stufe", costs: [6000, 30_000], needs: "rl-null" },
  "rl-nachbar": { name: "Nachbarn", text: "Fällt eine Nachbarzahl auf dem Kessel, kommt der halbe, dann der ganze Einsatz auf deine Zahl zurück", costs: [4000, 18_000], needs: "rl-null" },
  "rl-bremse": { name: "Verlustbremse", text: "Bei einer Runde mit Verlust kommen 5 % des Einsatzes je Stufe zurück", costs: [3000, 10_000, 30_000], needs: "rl-nachbar" },
  "rl-streuer": { name: "Streuer", text: "Jedes belegte Feld hebt deine Gewinne um 1 % je Stufe, bis zu zehn Felder", costs: [15_000, 50_000, 140_000], needs: "rl-bremse" },
  "rl-fuenfte": { name: "Jede Fünfte", text: "Jede fünfte Drehung zahlt alle Gewinne 25 % höher, dann 50 %", costs: [25_000, 90_000], needs: "rl-streuer" },
  "rl-glanz": { name: "Kesselglanz", text: "Gewinne am Roulettetisch 10 % höher je Stufe", costs: [15_000, 40_000, 100_000], needs: "rl-nachbar" },
  "rl-koenig": { name: "Kesselkönig", text: "Meilenstein: alle Roulette-Gewinne ×1,5", costs: [60_000], needs: "rl-glanz", star: 1.5 },
  "rl-kaiser": { name: "Kesselkaiser", text: "Meilenstein: alle Roulette-Gewinne noch einmal ×2", costs: [700_000], needs: "rl-koenig", star: 2 },
  "rl-legende": { name: "Kessellegende", text: "Meilenstein: alle Roulette-Gewinne noch einmal ×3", costs: [6_000_000], needs: "rl-kaiser", star: 3 },
  "rl-zahl": { name: "Glückszahl", text: "Ein Treffer auf eine Zahl zahlt 2× mehr je Stufe", costs: [1500, 6000, 22_000] },
  "rl-heiss": { name: "Heiße Zahl", text: "Setzt du auf die Zahl der letzten Runde und sie fällt wieder, kommen 5× je Stufe dazu", costs: [4000, 14_000, 40_000], needs: "rl-zahl" },
  "rl-zwilling": { name: "Zahlen-Zwilling", text: "Fällt die Zahl davor oder danach (11 bei 12 oder 13), kommen 3×, dann 6× des Einsatzes zurück", costs: [12_000, 45_000], needs: "rl-zahl" },
  "rl-tempo": { name: "Schneller Kessel", text: "Der Kessel dreht 1 s kürzer je Stufe", costs: [20_000, 80_000] },
};

/** Zu welchem Raum ein Skill gehört; ohne den Raum lässt er sich nicht kaufen. */
export const roomOfSkill = (id: string): Room | undefined =>
  id.startsWith("bj-") ? "blackjack" : id.startsWith("rl-") ? "roulette" : id.startsWith("pk-") ? "poker" : undefined;

const level = (skills: Skills, id: BlackjackSkill | RouletteSkill) => skills[id] ?? 0;

export const blackjackNatural = (skills: Skills) => 2.5 + 0.25 * level(skills, "bj-bonus");
export const blackjackTrost = (skills: Skills) => 0.1 * level(skills, "bj-trost");
/** Auszahlung für fünf Karten ohne Überkaufen, 0 ohne den Skill. */
export const blackjackCharlie = (skills: Skills) => [0, 2, 2.5][level(skills, "bj-charlie")];
export const blackjackSix = (skills: Skills) => (level(skills, "bj-sechs") ? 3.5 : 0);
/** Der Geber zieht, solange er unter diesem Wert liegt. */
export const dealerLimit = (skills: Skills) => 17 - level(skills, "bj-geber");
export const blackjackFactor = (skills: Skills) =>
  (1 + 0.1 * level(skills, "bj-glanz")) *
  (level(skills, "bj-hai") ? 1.5 : 1) * (level(skills, "bj-koenig") ? 2 : 1) * (level(skills, "bj-legende") ? 3 : 1);
export const insurance = (skills: Skills) => [0, 0.25, 0.5][level(skills, "bj-versicherung")];
export const slipPush = (skills: Skills) => level(skills, "bj-ausrutscher") > 0;
export const seesDealerCard = (skills: Skills) => level(skills, "bj-roentgen") > 0;
export const aceBonus = (skills: Skills) => 0.15 * level(skills, "bj-ass");
export const twentyBonus = (skills: Skills) => 0.2 * level(skills, "bj-zwanzig");
export const twentyOneBonus = (skills: Skills) => 0.25 * level(skills, "bj-einundzwanzig");
export const sevensBonus = (skills: Skills) => [0, 1.5, 4][level(skills, "bj-siebener")];
export const spadeAceBonus = (skills: Skills) => (level(skills, "bj-pikass") ? 0.75 : 0);
export const doubledBonus = (skills: Skills) => 0.2 * level(skills, "bj-verdoppeln");
export const dealerBustBonus = (skills: Skills) => 0.15 * level(skills, "bj-geberpech");
/** Zuschlag auf den Gewinn nach `streak` Siegen in Folge (höchstens fünf zählen). */
export const streakBonus = (skills: Skills, streak: number) => 0.05 * level(skills, "bj-straehne") * Math.min(streak, 5);
export const pushBonus = (skills: Skills) => 0.1 * level(skills, "bj-remis");
export const startBonus = (skills: Skills) => 0.15 * level(skills, "bj-start");
export const threeCardBonus = (skills: Skills) => 0.2 * level(skills, "bj-dreier");
export const suitBonus = (skills: Skills) => 0.5 * level(skills, "bj-farbe");
export const queenOfHeartsBonus = (skills: Skills) => (level(skills, "bj-herzdame") ? 0.5 : 0);

export const zeroRefund = (skills: Skills) => [0, 0.25, 0.5][level(skills, "rl-null")];
export const simpleBonus = (skills: Skills) => 0.05 * level(skills, "rl-farbe");
export const dozenBonus = (skills: Skills) => 0.15 * level(skills, "rl-dutzend");
export const columnBonus = (skills: Skills) => 0.2 * level(skills, "rl-kolonne");
const CHANCE_SKILL = { red: "rl-rot", black: "rl-schwarz", even: "rl-gerade", odd: "rl-ungerade", high: "rl-hoch", low: "rl-tief" } as const;
export const chanceBonus = (type: keyof typeof CHANCE_SKILL, skills: Skills) => 0.1 * level(skills, CHANCE_SKILL[type]);
export const isChance = (type: string): type is keyof typeof CHANCE_SKILL => Object.hasOwn(CHANCE_SKILL, type);
export const zeroBonus = (skills: Skills) => 10 * level(skills, "rl-gruen");
export const neighbourRefund = (skills: Skills) => [0, 0.5, 1][level(skills, "rl-nachbar")];
export const numberBonus = (skills: Skills) => 2 * level(skills, "rl-zahl");
export const hotBonus = (skills: Skills) => 5 * level(skills, "rl-heiss");
export const twinRefund = (skills: Skills) => [0, 3, 6][level(skills, "rl-zwilling")];
export const lossRefund = (skills: Skills) => 0.05 * level(skills, "rl-bremse");
/** Je belegtes Feld (höchstens zehn) 1 % mehr Gewinn je Stufe. */
export const spreadFactor = (skills: Skills, fields = 0) => 1 + 0.01 * level(skills, "rl-streuer") * Math.min(fields, 10);
export const fifthFactor = (skills: Skills) => [1, 1.25, 1.5][level(skills, "rl-fuenfte")];
export const rouletteFactor = (skills: Skills) =>
  (1 + 0.1 * level(skills, "rl-glanz")) *
  (level(skills, "rl-koenig") ? 1.5 : 1) * (level(skills, "rl-kaiser") ? 2 : 1) * (level(skills, "rl-legende") ? 3 : 1);
export const ROULETTE_PAUSE_MS = 3000;
export const roulettePause = (skills: Skills) => ROULETTE_PAUSE_MS - 1000 * level(skills, "rl-tempo");
