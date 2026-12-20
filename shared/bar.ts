// Arbeiten an der Bar: Getränke, Gäste, Rang, Serien und Lohn.

export const INGREDIENTS = ["Rum", "Gin", "Limette", "Minze", "Cola", "Soda", "Saft", "Sirup"] as const;
export type Ingredient = (typeof INGREDIENTS)[number];

/** Rezepte: Die Reihenfolge der Zutaten zählt. Vier Zutaten gibt es erst bei den Cocktails. */
export const DRINKS = {
  Mojito: ["Rum", "Limette", "Minze"],
  "Cuba Libre": ["Rum", "Cola", "Limette"],
  "Gin Fizz": ["Gin", "Limette", "Soda"],
  Punsch: ["Saft", "Sirup", "Soda"],
  Caipirinha: ["Rum", "Limette", "Sirup"],
  Minzlimo: ["Minze", "Limette", "Soda"],
  Sunrise: ["Saft", "Sirup", "Rum"],
  "Long Island": ["Rum", "Gin", "Cola", "Limette"],
  Tropical: ["Rum", "Saft", "Sirup", "Minze"],
  Mule: ["Gin", "Limette", "Minze", "Soda"],
  Hurricane: ["Rum", "Saft", "Sirup", "Limette"],
  "Casino Royale": ["Gin", "Rum", "Saft", "Soda"],
  Jackpot: ["Gin", "Cola", "Sirup", "Minze"],
} satisfies Record<string, Ingredient[]>;
export type Drink = keyof typeof DRINKS;
export const DRINK_NAMES = Object.keys(DRINKS) as Drink[];
export const MAX_POURS = 4;

/** Ab welchem Rang ein Getränk bestellt wird, und was es grundsätzlich bringt. */
export const DRINK_INFO: Record<Drink, { rank: number; pay: number }> = {
  Mojito: { rank: 0, pay: 10 }, "Cuba Libre": { rank: 0, pay: 10 }, "Gin Fizz": { rank: 0, pay: 10 }, Punsch: { rank: 0, pay: 10 },
  Caipirinha: { rank: 1, pay: 13 }, Minzlimo: { rank: 1, pay: 13 }, Sunrise: { rank: 1, pay: 13 },
  "Long Island": { rank: 2, pay: 17 }, Tropical: { rank: 2, pay: 17 },
  Mule: { rank: 3, pay: 21 }, Hurricane: { rank: 3, pay: 21 },
  "Casino Royale": { rank: 4, pay: 26 }, Jackpot: { rank: 4, pay: 26 },
};

/** Der Rang folgt den serviertem Getränken und erhöht den Lohn. */
export const RANKS = [
  { name: "Lehrling", from: 0, bonus: 0 },
  { name: "Mixer", from: 8, bonus: 0.15 },
  { name: "Barkeeper", from: 25, bonus: 0.35 },
  { name: "Meister", from: 60, bonus: 0.6 },
  { name: "Legende", from: 120, bonus: 1 },
] as const;
export const rankOf = (drinks: number) => RANKS.reduce((rank, entry, index) => (drinks >= entry.from ? index : rank), 0);

export const SHAKE_BONUS = 2;
/** Mitten in die Zone: doppelt so viel. */
export const PERFECT_BONUS = 4;
/** Das volle Trinkgeld, wenn der Gast sofort bedient wird. Es schmilzt mit seiner Geduld. */
export const TIP_MAX = 8;
/** So lange bleibt ein Hocker leer, bevor der nächste Gast kommt. */
export const NEXT_GUEST_MS = 6_000;
/** So lange wartet ein Gast, dann geht er. Stammgäste mit Stern sind ungeduldiger, zahlen aber das Dreifache. */
export const PATIENCE_MS = 50_000;
export const VIP_PATIENCE_MS = 32_000;
export const VIP_CHANCE = 1 / 6;
export const VIP_FACTOR = 3;
/** Je Getränk in Folge 10 % mehr, bis zum Doppelten. */
export const COMBO_STEP = 0.1;
export const COMBO_MAX = 10;
/** Wer so lange nichts serviert, verliert die Serie. */
export const COMBO_MS = 45_000;
/** Der Cocktail des Tages bringt die Hälfte mehr. */
export const DAY_FACTOR = 1.5;
/** Jede zehnte Minute ist die letzte eine Happy Hour: doppeltes Trinkgeld, ein Viertel mehr Lohn, Gäste kommen doppelt so schnell. */
export const HAPPY_CYCLE_MS = 600_000;
export const HAPPY_MS = 60_000;
export const HAPPY_PAY = 1.25;
const DAY_MS = 86_400_000;

export const happyHour = (time: number) => time % HAPPY_CYCLE_MS >= HAPPY_CYCLE_MS - HAPPY_MS;
/** Millisekunden bis zum Beginn der nächsten Happy Hour (0 mitten drin). */
export const untilHappy = (time: number) => (happyHour(time) ? 0 : HAPPY_CYCLE_MS - HAPPY_MS - (time % HAPPY_CYCLE_MS));
export const drinkOfDay = (time: number): Drink => DRINK_NAMES[(Math.floor(time / DAY_MS) + 3) % DRINK_NAMES.length];

export interface Guest {
  drink: Drink;
  /** Uhrzeit des Gastgebers, zu der der Gast kam. */
  since: number;
  /** So lange hält seine Geduld, in Millisekunden. */
  patience: number;
  /** Wie viele Sekunden noch, damit alle dieselbe Anzeige haben, auch bei falscher Uhr. */
  left: number;
  vip?: true;
}
/** Figur je Hocker, im Raum und im Barfenster dieselbe. */
export const GUEST_CHARACTERS = ["male-e", "female-e", "male-f", "female-f"];
/** Ein Eintrag je Hocker, `null` ist frei. */
export type Guests = (Guest | null)[];

export interface Shift {
  /** Was man gerade trägt. */
  tray?: { drink: Drink; shaken: boolean; perfect?: boolean };
  earned: number;
  /** Getränke dieser Schicht, Serie in Folge und die beste Serie. */
  served: number;
  combo: number;
  best: number;
}
export interface Mix {
  drink: Drink;
  ingredients: Ingredient[];
  shaken: boolean;
  /** Mitten in der Zone gestoppt. */
  perfect?: boolean;
}

/** Faktor auf den Lohn für `combo` Getränke in Folge. */
export const comboFactor = (combo: number) => 1 + COMBO_STEP * Math.min(combo, COMBO_MAX);
