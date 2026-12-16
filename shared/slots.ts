// Regeln der Slotmaschine und Skills. Gewürfelt wird nur beim Gastgeber, die Anzeige nutzt dieselben Werte.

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

export const BETS = [10, 25, 50, 100] as const;
export const START_MONEY = 100;
/** Anfängerglück: In den ersten Drehs wird eine Niete mit dieser Chance neu gedreht. */
export const LUCKY_SPINS = 10;
export const LUCKY_CHANCE = 0.5;

/** Streak: Jeder weitere Treffer in Folge zählt um so viel mehr (1×, 1,5×, 2×, …), höchstens so weit. */
export const STREAK_STEP = 0.5;
export const STREAK_MAX = 3;
/** Vervielfacher für den `streak`-ten Treffer in Folge. */
export const streakTimes = (streak: number) => Math.min(1 + STREAK_STEP * (streak - 1), STREAK_MAX);

export type SkillId = "presse" | "trost" | "kirschbaum" | "chance" | "magnet" | "gold" | "einsatz";
export type Skills = Partial<Record<SkillId, number>>;

export interface Skill {
  name: string;
  text: string;
  /** Preis je Stufe; die Länge ist die höchste Stufe. */
  costs: number[];
  /** Skill, von dem man mindestens Stufe 1 braucht. */
  needs?: SkillId;
}

export const SKILLS: Record<SkillId, Skill> = {
  presse: { name: "Zitronenpresse", text: "Zwei Zitronen zahlen: 1×, dann 1,5×", costs: [120, 500] },
  trost: { name: "Trostpflaster", text: "Bei Nieten 10 % Einsatz zurück je Stufe", costs: [200, 600], needs: "presse" },
  kirschbaum: { name: "Kirschbaum", text: "Zwei Kirschen: +0,5× je Stufe", costs: [200, 600], needs: "presse" },
  chance: { name: "Zweite Chance", text: "Nieten werden mit 6 % je Stufe neu gedreht", costs: [350, 700, 1400], needs: "trost" },
  magnet: { name: "Magnet", text: "Passen zwei Walzen, zieht die dritte nach: 3 % je Stufe", costs: [500, 1200, 2500], needs: "kirschbaum" },
  gold: { name: "Goldene Walzen", text: "Drei Gleiche zahlen 10 % mehr je Stufe", costs: [1500, 3000, 6000], needs: "magnet" },
  einsatz: { name: "Höherer Einsatz", text: "Schaltet 25, 50 und 100 frei", costs: [300, 900, 2500], needs: "presse" },
};

const level = (skills: Skills, id: SkillId) => skills[id] ?? 0;

export const betsFor = (skills: Skills) => BETS.slice(0, 1 + level(skills, "einsatz"));
export const magnetChance = (skills: Skills) => 0.03 * level(skills, "magnet");
export const rerollChance = (skills: Skills) => 0.06 * level(skills, "chance");
export const cashback = (skills: Skills) => 0.1 * level(skills, "trost");

export const twoCherries = (skills: Skills) => 2 + 0.5 * level(skills, "kirschbaum");
export const twoLemons = (skills: Skills) => [0, 1, 1.5][level(skills, "presse")];
export const triple = (symbol: SlotSymbol, skills: Skills) => TRIPLE[symbol] * (1 + 0.1 * level(skills, "gold"));

export function multiplier([a, b, c]: Reels, skills: Skills = {}) {
  if (a === b && b === c) return triple(a, skills);
  const count = (wanted: SlotSymbol) => [a, b, c].filter((symbol) => symbol === wanted).length;
  if (count("kirsche") === 2) return twoCherries(skills);
  return count("zitrone") === 2 ? twoLemons(skills) : 0;
}

/** `random` liefert eine Zahl von 0 bis unter 1. */
export function pick(random: () => number): SlotSymbol {
  let rest = random() * SYMBOLS.reduce((sum, symbol) => sum + WEIGHTS[symbol], 0);
  return SYMBOLS.find((symbol) => (rest -= WEIGHTS[symbol]) < 0) ?? SYMBOLS[0];
}

/** Welcher Anteil des Einsatzes im Schnitt zurückkommt (1 = weder Plus noch Minus). */
export function payoutRate(skills: Skills) {
  const size = SYMBOLS.reduce((sum, symbol) => sum + WEIGHTS[symbol], 0);
  const magnet = magnetChance(skills);
  let paid = 0;
  let blank = 0;
  for (const a of SYMBOLS) for (const b of SYMBOLS) for (const c of SYMBOLS) {
    const weight = (WEIGHTS[a] * WEIGHTS[b] * WEIGHTS[c]) / size ** 3;
    const pull = a === b && b !== c ? magnet : 0;
    for (const [reels, share] of [[[a, b, c], 1 - pull], [[a, a, a], pull]] as [Reels, number][]) {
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
  for (let streak = 1; streakTimes(streak) < STREAK_MAX; streak++, chance *= hit) {
    boost += chance * finalBlank * streakTimes(streak);
  }
  boost += chance * STREAK_MAX;
  return paid * (1 + reroll * blank) * boost + cashback(skills) * finalBlank;
}

export const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
