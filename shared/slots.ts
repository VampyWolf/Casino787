// Regeln der Slotmaschine und Skills. Gewürfelt wird nur beim Gastgeber, die Anzeige nutzt dieselben Werte.
import { POKER_SKILLS, type PokerSkill } from "./pokerskills.ts";
import { TABLE_SKILLS, type TableSkill } from "./tableskills.ts";

export const SYMBOLS = ["kirsche", "zitrone", "glocke", "stern", "diamant", "sieben"] as const;
export type SlotSymbol = (typeof SYMBOLS)[number];
export type Reels = [SlotSymbol, SlotSymbol, SlotSymbol];

/** Wie oft jedes Symbol auf einer Walze liegt. */
export const WEIGHTS: Record<SlotSymbol, number> = {
  kirsche: 7, zitrone: 7, glocke: 5, stern: 4, diamant: 3, sieben: 2,
};

/** Auszahlung als Vielfaches des Einsatzes bei drei gleichen (Einsatz inbegriffen). */
export const TRIPLE: Record<SlotSymbol, number> = {
  kirsche: 10, zitrone: 8, glocke: 15, stern: 25, diamant: 40, sieben: 150,
};

export const BETS = [10, 25, 50, 100, 250, 500, 1000] as const;
export const START_MONEY = 100;
/** Anfängerglück: In den ersten Drehs wird eine Niete mit dieser Chance neu gedreht. */
export const LUCKY_SPINS = 10;
export const LUCKY_CHANCE = 0.5;

/** Streak: Jeder weitere Treffer in Folge zählt um so viel mehr (1×, 1,5×, 2×, …), höchstens so weit. */
export const STREAK_STEP = 0.5;
export const STREAK_MAX = 3;
/** Vervielfacher für den `streak`-ten Treffer in Folge. */
export const streakTimes = (streak: number, max = STREAK_MAX) => Math.min(1 + STREAK_STEP * (streak - 1), max);

export type SkillId = "presse" | "trost" | "kirschbaum" | "chance" | "magnet" | "gold" | "einsatz" | "goldrausch" | "glanz" | "gross" | "serie" | "fieber" | "auto" | "sternstunde" | SymbolSkill | ComboSkill | AutoSkill | TableSkill | PokerSkill;
/** Kombos: zwei verschiedene Symbole auf den Walzen zahlen extra; der Zug lässt auf das zweite hoffen. */
export type ComboId = "kd" | "zd" | "gs" | "ss";
/** Autospin ausbauen: Tempo, Lohn, Artefakte und der Rest des Skilltrees wirken mit. */
export type AutoSkill = "auto-tempo" | "auto-lohn" | "auto-artefakt" | "auto-skills";
export type ComboSkill = "kombo" | `komb-${ComboId}` | "zug-kd" | "zug-zd";
/** Jeder Ast: häufiger auf den Walzen, Sog zum Drilling, höhere Auszahlung. */
export type SymbolSkill = `${SlotSymbol}-${"oft" | "sog" | "zahlt"}`;
export type Skills = Partial<Record<SkillId, number>>;

export interface Skill {
  name: string;
  text: string;
  /** Preis je Stufe; die Länge ist die höchste Stufe. */
  costs: number[];
  /** Skill, von dem man mindestens Stufe 1 braucht. */
  needs?: SkillId;
  /** Meilenstein: vervielfacht alle Gewinne und den Barlohn. */
  milestone?: number;
  /** Meilenstein eines Tisches: wirkt nur dort und steht nur zur Anzeige hier. */
  star?: number;
}

const SYMBOL_NAME: Record<SlotSymbol, string> = { kirsche: "Kirsche", zitrone: "Zitrone", glocke: "Glocke", stern: "Stern", diamant: "Diamant", sieben: "Sieben" };
const PLURAL: Record<SlotSymbol, string> = {
  kirsche: "Kirschen", zitrone: "Zitronen", glocke: "Glocken", stern: "Sterne", diamant: "Diamanten", sieben: "Siebenen",
};
export const OFT_STEP = 0.05;
export const SOG_STEP = 0.04;
/** Was zwei Gleiche mit dem Skill je Stufe zahlen. Kirschen und Zitronen haben ihre Paare im Hauptbaum. */
const PAIRS: Partial<Record<SlotSymbol, number[]>> = { glocke: [1, 2], stern: [1.5, 3], diamant: [2, 4], sieben: [4, 8] };

/** Meilenstein, der den Ast öffnet, und die Preise je Knoten. */
const STAGES: Record<"start" | "zwei" | "drei", { needs?: SkillId; oft: number[]; sog: number[]; zahlt: number[] }> = {
  start: { oft: [150, 450, 1200], sog: [600, 1800], zahlt: [2000, 5000] },
  zwei: { needs: "fieber", oft: [300_000, 600_000, 1_200_000], sog: [700_000, 1_500_000], zahlt: [1_000_000, 2_000_000] },
  drei: { needs: "sternstunde", oft: [6_000_000, 12_000_000, 24_000_000], sog: [10_000_000, 20_000_000], zahlt: [12_000_000, 24_000_000] },
};
/** Äste in der Reihenfolge, in der sie aufgehen. */
export const BRANCHES: [SlotSymbol, keyof typeof STAGES][] = [
  ["kirsche", "start"], ["zitrone", "start"], ["glocke", "zwei"], ["stern", "zwei"], ["diamant", "drei"], ["sieben", "drei"],
];

const branches = Object.fromEntries(
  BRANCHES.flatMap(([symbol, stage]) => {
    const { needs, oft, sog, zahlt } = STAGES[stage];
    const name = PLURAL[symbol];
    const pairs = PAIRS[symbol];
    return [
      [`${symbol}-oft`, { name: `${name} häufiger`, text: `${name} liegen je Stufe 5 % öfter auf den Walzen`, costs: oft, needs }],
      [`${symbol}-sog`, { name: `${name}-Sog`, text: `Zeigen zwei Walzen ${name}, zieht die dritte nach: 4 % je Stufe`, costs: sog, needs: `${symbol}-oft` }],
      [`${symbol}-zahlt`, {
        name: pairs ? `${name}-Paar` : `${name}-Drilling`,
        text: pairs ? `Zwei ${name} zahlen: ${pairs[0]}×, dann ${pairs[1]}×` : `Drei ${name} zahlen je Stufe 25 % mehr`,
        costs: zahlt, needs: `${symbol}-sog`,
      }],
    ];
  }),
) as Record<SymbolSkill, Skill>;

/** Kombos: Symbolpaar, Zuschlag je Stufe (als Vielfaches des Einsatzes), Preise und Vorgänger. */
export const COMBOS: Record<ComboId, { a: SlotSymbol; b: SlotSymbol; pay: number[]; costs: number[]; needs: SkillId }> = {
  kd: { a: "kirsche", b: "diamant", pay: [0.25, 0.5], costs: [2500, 9000], needs: "kombo" },
  zd: { a: "zitrone", b: "diamant", pay: [0.25, 0.5], costs: [2500, 9000], needs: "kombo" },
  gs: { a: "glocke", b: "stern", pay: [0.3, 0.6], costs: [8000, 25_000], needs: "zug-kd" },
  ss: { a: "stern", b: "sieben", pay: [0.8, 1.6], costs: [12_000, 40_000], needs: "zug-zd" },
};
/** Zug: Zeigt eine Walze `from`, wird `to` auf der nächsten um 25 % je Stufe wahrscheinlicher. */
export const PULLS = { "zug-kd": { from: "kirsche", to: "diamant" }, "zug-zd": { from: "zitrone", to: "diamant" } } as const;
export const PULL_STEP = 0.25;
/** Wer auf eine Kombo hinarbeitet, bekommt sie je Zug-Stufe höher bezahlt. */
export const PULL_BONUS = 0.15;
const combos = Object.fromEntries([
  ["kombo", { name: "Kombo-Lehre", text: "Schaltet Kombos frei: bestimmte Symbolpaare zahlen extra, on top und ohne die Streak anzutasten", costs: [3000], needs: "gold" }],
  ...(Object.entries(COMBOS) as [ComboId, (typeof COMBOS)[ComboId]][]).map(([id, { a, b, pay, costs, needs }]) => [
    `komb-${id}`,
    { name: `${SYMBOL_NAME[a]} + ${SYMBOL_NAME[b]}`, text: `${SYMBOL_NAME[a]} und ${SYMBOL_NAME[b]} zusammen auf den Walzen: +${String(pay[0]).replace(".", ",")}×, dann +${String(pay[1]).replace(".", ",")}×`, costs, needs },
  ]),
  ["zug-kd", { name: "Kirschen ziehen Diamanten", text: "Zeigt eine Walze eine Kirsche, liegt auf der nächsten 25 % je Stufe öfter ein Diamant. Die Kombo zahlt je Stufe +0,15× mehr", costs: [4000, 12_000], needs: "komb-kd" }],
  ["zug-zd", { name: "Zitronen ziehen Diamanten", text: "Zeigt eine Walze eine Zitrone, liegt auf der nächsten 25 % je Stufe öfter ein Diamant. Die Kombo zahlt je Stufe +0,15× mehr", costs: [4000, 12_000], needs: "komb-zd" }],
]) as Record<ComboSkill, Skill>;

export const SKILLS: Record<SkillId, Skill> = {
  ...branches,
  ...combos,
  ...TABLE_SKILLS,
  ...POKER_SKILLS,
  sternstunde: { name: "Sternstunde", text: "Meilenstein: alle Automaten-Gewinne und der Barlohn noch einmal ×3", costs: [5_000_000], needs: "fieber", milestone: 3 },
  presse: { name: "Zitronenpresse", text: "Zwei Zitronen zahlen: 1×, dann 1,5×", costs: [120, 500] },
  trost: { name: "Trostpflaster", text: "Bei Nieten 10 % Einsatz zurück je Stufe", costs: [200, 600], needs: "presse" },
  kirschbaum: { name: "Kirschbaum", text: "Zwei Kirschen: +0,5× je Stufe", costs: [200, 600], needs: "presse" },
  chance: { name: "Zweite Chance", text: "Nieten werden mit 6 % je Stufe neu gedreht", costs: [350, 700, 1400], needs: "trost" },
  magnet: { name: "Magnet", text: "Passen zwei Walzen, zieht die dritte nach: 3 % je Stufe", costs: [500, 1200, 2500], needs: "kirschbaum" },
  gold: { name: "Goldene Walzen", text: "Drei Gleiche zahlen 10 % mehr je Stufe", costs: [1500, 3000, 6000], needs: "magnet" },
  einsatz: { name: "Höherer Einsatz", text: "Schaltet 25, 50 und 100 frei", costs: [300, 900, 2500], needs: "presse" },
  goldrausch: { name: "Goldrausch", text: "Meilenstein: alle Automaten-Gewinne und der Barlohn ×2", costs: [15_000], needs: "einsatz", milestone: 2 },
  glanz: { name: "Glanzpolitur", text: "Gewinne 25 % höher je Stufe", costs: [40_000, 90_000, 200_000], needs: "goldrausch" },
  gross: { name: "Großspieler", text: "Schaltet die Einsätze 250, 500 und 1.000 frei", costs: [30_000, 80_000, 200_000], needs: "goldrausch" },
  auto: { name: "Autospin", text: "Dreht nebenbei alle 10 s mit 25, 100 oder 250. Zahlt nur die Hälfte, ohne Artefakte und Streak", costs: [20_000, 60_000, 150_000], needs: "glanz" },
  serie: { name: "Siegesserie", text: "Die Streak steigt je Stufe 0,5× höher", costs: [50_000, 150_000], needs: "goldrausch" },
  "auto-tempo": { name: "Autotempo", text: "Autospin dreht alle 5 s, dann alle 3 s statt alle 10 s", costs: [80_000, 220_000], needs: "auto" },
  "auto-lohn": { name: "Autolohn", text: "Autospin zahlt 75 % eines Gewinns, dann 100 % statt 50 %", costs: [100_000, 300_000], needs: "auto" },
  "auto-artefakt": { name: "Auto-Artefakte", text: "Ausgerüstete Artefakte wirken beim Autospin zur Hälfte, dann voll", costs: [150_000, 400_000], needs: "auto-tempo" },
  "auto-skills": { name: "Auto-Skills", text: "Streak, Zweite Chance, Magnet, Sog, Zug und Kombos wirken beim Autospin zur Hälfte, dann voll", costs: [200_000, 500_000], needs: "auto-lohn" },
  fieber: { name: "Jackpotfieber", text: "Meilenstein: alle Automaten-Gewinne und der Barlohn noch einmal ×3", costs: [750_000], needs: "gross", milestone: 3 },
};

const level = (skills: Skills, id: SkillId) => skills[id] ?? 0;

/** Einsätze und Autospin schalten etwas frei und lassen sich nicht herunterstellen, Meilensteine auch nicht. */
const FIXED = new Set<string>(["einsatz", "gross", "auto"]);
/** Alle Skills mit mehreren Stufen lassen sich jederzeit herunterstellen oder ausschalten. */
export const isTunable = (id: string): id is SkillId => Object.hasOwn(SKILLS, id) && !FIXED.has(id) && SKILLS[id as SkillId].costs.length > 1;
/** Die Stufen, die gerade wirken: gekaufte Stufen, höchstens so hoch wie eingestellt. */
export function inEffect(skills: Skills, tuned: Skills = {}): Skills {
  const result = { ...skills };
  for (const [id, set] of Object.entries(tuned)) {
    if (isTunable(id) && result[id] !== undefined) result[id] = Math.min(result[id]!, set ?? 0);
  }
  return result;
}

export const betsFor = (skills: Skills) =>
  [...BETS.slice(0, 1 + level(skills, "einsatz")), ...BETS.slice(4, 4 + level(skills, "gross"))];
export const streakMax = (skills: Skills) => STREAK_MAX + STREAK_STEP * level(skills, "serie");
/** Produkt aller erreichten Meilensteine. */
export const milestoneFactor = (skills: Skills) =>
  (Object.keys(SKILLS) as SkillId[]).reduce((factor, id) => factor * (level(skills, id) ? SKILLS[id].milestone ?? 1 : 1), 1);
/** Zuschlag auf alles, was die Slotmaschine zurückzahlt. */
export const winFactor = (skills: Skills) => milestoneFactor(skills) * (1 + 0.25 * level(skills, "glanz"));
export const magnetChance = (skills: Skills) => 0.03 * level(skills, "magnet");
export const rerollChance = (skills: Skills) => 0.06 * level(skills, "chance");
export const cashback = (skills: Skills) => 0.1 * level(skills, "trost");

export const twoCherries = (skills: Skills) => 2 + 0.5 * level(skills, "kirschbaum");
export const twoLemons = (skills: Skills) => [0, 1, 1.5][level(skills, "presse")];
export const triple = (symbol: SlotSymbol, skills: Skills) =>
  TRIPLE[symbol] * (1 + 0.1 * level(skills, "gold")) * (PAIRS[symbol] ? 1 : 1 + 0.25 * level(skills, `${symbol}-zahlt`));
/** Was genau zwei dieses Symbols zahlen, 0 ohne passenden Skill. */
export function pair(symbol: SlotSymbol, skills: Skills): number {
  if (symbol === "kirsche") return twoCherries(skills);
  if (symbol === "zitrone") return twoLemons(skills);
  return PAIRS[symbol]?.[level(skills, `${symbol}-zahlt`) - 1] ?? 0;
}
export const weightsFor = (skills: Skills) =>
  Object.fromEntries(SYMBOLS.map((symbol) => [symbol, WEIGHTS[symbol] * (1 + OFT_STEP * level(skills, `${symbol}-oft`))])) as Record<SlotSymbol, number>;
/** Chance, dass die dritte Walze zu zwei gleichen passt. */
export const pullChance = (symbol: SlotSymbol, skills: Skills) => magnetChance(skills) + SOG_STEP * level(skills, `${symbol}-sog`);

/** Zuschlag für die Kombos, deren beide Symbole auf den Walzen liegen. */
export function comboBonus(reels: Reels, skills: Skills = {}) {
  let bonus = 0;
  for (const [id, { a, b, pay }] of Object.entries(COMBOS)) {
    const owned = level(skills, `komb-${id}` as SkillId);
    if (owned > 0 && reels.includes(a) && reels.includes(b)) bonus += pay[owned - 1] + PULL_BONUS * level(skills, `zug-${id}` as SkillId);
  }
  return bonus;
}

export function multiplier(reels: Reels, skills: Skills = {}) {
  const [a, b, c] = reels;
  if (a === b && b === c) return triple(a, skills);
  const double = a === b || a === c ? a : b === c ? b : undefined;
  return double ? pair(double, skills) : 0;
}

/** Kombo-Zuschlag in Münzen. Er kommt on top, zählt nicht als Treffer und lässt die Streak in Ruhe. */
export const comboWin = (reels: Reels, skills: Skills, bet: number, boost = 0) =>
  Math.round(bet * winFactor(skills) * comboBonus(reels, skills) * (1 + boost));

/** Gewichte der nächsten Walze, nachdem `previous` gefallen ist: Züge ziehen ein bestimmtes Symbol nach. */
export function weightsAfter(weights: Record<SlotSymbol, number>, previous: SlotSymbol, skills: Skills, scale = 1): Record<SlotSymbol, number> {
  let next = weights;
  for (const [id, { from, to }] of Object.entries(PULLS)) {
    const owned = level(skills, id as SkillId);
    if (owned > 0 && from === previous) next = { ...next, [to]: next[to] * (1 + PULL_STEP * owned * scale) };
  }
  return next;
}

/** `random` liefert eine Zahl von 0 bis unter 1. */
export function pick(random: () => number, weights = WEIGHTS): SlotSymbol {
  let rest = random() * SYMBOLS.reduce((sum, symbol) => sum + weights[symbol], 0);
  return SYMBOLS.find((symbol) => (rest -= weights[symbol]) < 0) ?? SYMBOLS[0];
}

/** Dreht drei Walzen nacheinander: Züge wirken von Walze zu Walze, der Sog ganz am Ende. `scale` schwächt beides ab (Autospin). */
export function rollReels(random: () => number, weights: Record<SlotSymbol, number>, skills: Skills, scale = 1): Reels {
  const first = pick(random, weights);
  const second = pick(random, weightsAfter(weights, first, skills, scale));
  const third = pick(random, weightsAfter(weights, second, skills, scale));
  const pull = pullChance(first, skills) * scale;
  return [first, second, pull > 0 && first === second && random() < pull ? first : third];
}

/** Welcher Anteil des Einsatzes im Schnitt zurückkommt (1 = weder Plus noch Minus). */
export function payoutRate(skills: Skills) {
  const weights = weightsFor(skills);
  let paid = 0;
  let blank = 0;
  let combo = 0;
  const share = (table: Record<SlotSymbol, number>, symbol: SlotSymbol) => table[symbol] / SYMBOLS.reduce((sum, s) => sum + table[s], 0);
  for (const a of SYMBOLS) for (const b of SYMBOLS) for (const c of SYMBOLS) {
    const weight = share(weights, a) * share(weightsAfter(weights, a, skills), b) * share(weightsAfter(weights, b, skills), c);
    const pull = a === b && b !== c ? pullChance(a, skills) : 0;
    for (const [reels, share] of [[[a, b, c], 1 - pull], [[a, a, a], pull]] as [Reels, number][]) {
      combo += weight * share * comboBonus(reels, skills);
      const factor = multiplier(reels, skills);
      paid += weight * share * factor;
      if (factor === 0) blank += weight * share;
    }
  }
  const reroll = rerollChance(skills);
  const finalBlank = blank * (1 - reroll + reroll * blank);
  // Im Schnitt hebt die Streak jeden Treffer um diesen Faktor (ohne Anfängerglück).
  const hit = 1 - finalBlank;
  let boost = 0;
  let chance = 1;
  const max = streakMax(skills);
  for (let streak = 1; streakTimes(streak, max) < max; streak++, chance *= hit) {
    boost += chance * finalBlank * streakTimes(streak, max);
  }
  boost += chance * max;
  return winFactor(skills) * (paid * (1 + reroll * blank) * boost + cashback(skills) * finalBlank + combo);
}

/** Pause zwischen zwei Autospins je Tempo-Stufe (ohne Skill 10 s). */
const AUTO_PAUSES = [10_000, 5_000, 3_000];
/** Anteil eines Gewinns, den der Autospin je Lohn-Stufe auszahlt. */
const AUTO_SHARES = [0.5, 0.75, 1];
/** Wie stark Artefakte und der übrige Skilltree beim Autospin wirken, je Stufe. */
const AUTO_EFFECT = [0, 0.5, 1];
const AUTO_BETS = [25, 100, 250];
export const autoMs = (skills: Skills) => AUTO_PAUSES[level(skills, "auto-tempo")] ?? AUTO_PAUSES[0];
export const autoShare = (skills: Skills) => AUTO_SHARES[level(skills, "auto-lohn")] ?? AUTO_SHARES[0];
export const autoArtifacts = (skills: Skills) => AUTO_EFFECT[level(skills, "auto-artefakt")] ?? 0;
export const autoSkills = (skills: Skills) => AUTO_EFFECT[level(skills, "auto-skills")] ?? 0;
export const autoBet = (skills: Skills): number | undefined => AUTO_BETS[level(skills, "auto") - 1];
export const autoWin = (reels: Reels, skills: Skills, bet: number) =>
  Math.round(bet * autoShare(skills) * winFactor(skills) * (multiplier(reels, skills) || cashback(skills)));

export const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
