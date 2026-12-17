// Russisch Roulette um Spielgeld: was alle von der Runde sehen dürfen. Die Kugel kennt nur der Gastgeber.

export const CHAMBERS = 6;
export const MAX_SEATS = 6;
/** Wer so lange nicht abdrückt, für den wird abgedrückt. */
export const TURN_MS = 20_000;
/** Kurze Pause, damit man das Ergebnis sieht, bevor der Nächste darf. */
export const PULL_PAUSE_MS = 1500;

export type DuelAction = "join" | "leave" | "start" | "pull";

export interface Duel {
  phase: "open" | "running" | "over";
  seats: { id: string; name: string; alive: boolean; stake: number }[];
  /** Wer abdrücken muss. */
  turn?: string;
  /** Wie viele Kammern seit dem letzten Drehen der Trommel leer waren. */
  used: number;
  /** Letzter Abzug; `seq` zählt hoch, damit er nur einmal gezeigt wird. */
  last?: { seq: number; name: string; bang: boolean };
  winner?: { name: string; amount: number };
}
