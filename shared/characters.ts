/** Wählbare Figuren, die Namen entsprechen den Modelldateien. */
export const CHARACTERS = [
  "female-a", "female-b", "female-c", "female-d", "female-e", "female-f",
  "male-a", "male-b", "male-c", "male-d", "male-e", "male-f",
] as const;
export type Character = (typeof CHARACTERS)[number];
