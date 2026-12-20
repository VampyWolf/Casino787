// Europäisches Roulette (eine Null). Gedreht wird nur beim Gastgeber.
import type { Skills } from "./slots.ts";
import {
  chanceBonus, columnBonus, dozenBonus, fifthFactor, hotBonus, isChance, neighbourRefund, numberBonus, rouletteFactor, simpleBonus, spreadFactor, twinRefund,
  zeroBonus, zeroRefund,
} from "./tableskills.ts";

export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
/** Reihenfolge der Zahlen auf dem Kessel, für die Dreh-Animation. */
export const WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

export type RouletteBet =
  | { type: "number"; value: number }
  | { type: "dozen" | "column"; value: 1 | 2 | 3 }
  | { type: "red" | "black" | "even" | "odd" | "low" | "high" };

/** Ein Feld auf dem Tisch mit dem Geld, das darauf liegt. */
export interface Placed {
  bet: RouletteBet;
  amount: number;
}
export const fieldKey = (bet: RouletteBet) => ("value" in bet ? `${bet.type}:${bet.value}` : bet.type);
/** Alle Felder, die es gibt. */
export const FIELDS: RouletteBet[] = [
  ...Array.from({ length: 37 }, (_, value): RouletteBet => ({ type: "number", value })),
  ...([1, 2, 3] as const).flatMap((value): RouletteBet[] => [{ type: "dozen", value }, { type: "column", value }]),
  ...(["red", "black", "even", "odd", "low", "high"] as const).map((type): RouletteBet => ({ type })),
];

export const spinRoulette = (random: () => number) => Math.floor(random() * 37);
export const colorOf = (result: number) => (result === 0 ? "green" : RED.has(result) ? "red" : "black");

/** Was zur Runde gehört: die Zahl davor, wie viele Felder belegt sind und ob es die fünfte Drehung ist. */
export interface Context {
  last?: number;
  fields?: number;
  fifth?: boolean;
}

/** Auszahlung als Vielfaches des Einsatzes (Einsatz inbegriffen), 0 = verloren. Ungültige Wetten zählen nie. */
export function roulettePayout(bet: RouletteBet, result: number, skills: Skills = {}, context: Context = {}) {
  const base = plainPayout(bet, result);
  const simple = ["red", "black", "even", "odd", "low", "high"].includes(bet.type);
  if (base > 0) {
    let extra = 0;
    if (bet.type === "number") {
      extra = numberBonus(skills) + (bet.value === context.last ? hotBonus(skills) : 0) + (bet.value === 0 ? zeroBonus(skills) : 0);
    } else if (simple) extra = simpleBonus(skills) + (isChance(bet.type) ? chanceBonus(bet.type, skills) : 0);
    else extra = dozenBonus(skills) + (bet.type === "column" ? columnBonus(skills) : 0);
    return (base + extra) * rouletteFactor(skills) * spreadFactor(skills, context.fields) * (context.fifth ? fifthFactor(skills) : 1);
  }
  if (bet.type === "number") {
    // Nachbarn auf dem Kessel zahlen einen Teil des Einsatzes zurück, Zwillinge (Zahl davor und danach) ein Vielfaches.
    const at = WHEEL.indexOf(bet.value);
    const next = [WHEEL[(at + 1) % WHEEL.length], WHEEL[(at + WHEEL.length - 1) % WHEEL.length]];
    const twin = bet.value > 0 && result > 0 && Math.abs(result - bet.value) === 1 ? twinRefund(skills) : 0;
    return Math.max(at >= 0 && next.includes(result) ? neighbourRefund(skills) : 0, twin);
  }
  return result === 0 && simple ? zeroRefund(skills) : 0;
}

function plainPayout(bet: RouletteBet, result: number) {
  if (bet.type === "number") return bet.value === result ? 36 : 0;
  if (result === 0) return 0;
  switch (bet.type) {
    case "dozen": return Math.ceil(result / 12) === bet.value ? 3 : 0;
    case "column": return ((result - 1) % 3) + 1 === bet.value ? 3 : 0;
    case "red":
    case "black": return colorOf(result) === bet.type ? 2 : 0;
    case "even": return result % 2 === 0 ? 2 : 0;
    case "odd": return result % 2 === 1 ? 2 : 0;
    case "low": return result <= 18 ? 2 : 0;
    case "high": return result >= 19 ? 2 : 0;
    default: return 0;
  }
}
