// Arbeiten an der Bar: Getränke, Gäste und Lohn.

export const INGREDIENTS = ["Rum", "Gin", "Limette", "Minze", "Cola", "Soda", "Saft", "Sirup"] as const;
export type Ingredient = (typeof INGREDIENTS)[number];

export const DRINKS = {
  Mojito: ["Rum", "Limette", "Minze"],
  "Cuba Libre": ["Rum", "Cola", "Limette"],
  "Gin Fizz": ["Gin", "Limette", "Soda"],
  Punsch: ["Saft", "Sirup", "Soda"],
} satisfies Record<string, Ingredient[]>;
export type Drink = keyof typeof DRINKS;

export const PAY_PER_DRINK = 10;
export const SHAKE_BONUS = 2;
export const TIP = 3;
/** Trinkgeld gibt, wer so schnell bedient wird. */
export const TIP_WITHIN_MS = 20_000;
/** So lange bleibt ein Hocker leer, bevor der nächste Gast kommt. */
export const NEXT_GUEST_MS = 6_000;

export interface Guest {
  drink: Drink;
  /** Uhrzeit des Gastgebers, zu der der Gast kam. */
  since: number;
}
/** Figur je Hocker, im Raum und im Barfenster dieselbe. */
export const GUEST_CHARACTERS = ["male-e", "female-e", "male-f", "female-f"];
/** Ein Eintrag je Hocker, `null` ist frei. */
export type Guests = (Guest | null)[];

export interface Shift {
  /** Was man gerade trägt. */
  tray?: { drink: Drink; shaken: boolean };
  earned: number;
}
export interface Mix {
  drink: Drink;
  ingredients: Ingredient[];
  shaken: boolean;
}
