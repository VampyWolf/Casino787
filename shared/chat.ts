// Chat im Casino: kurze Nachrichten, die über dem Kopf stehen und im Verlauf links unten.

export const MAX_CHAT = 100;
/** So lange bleibt die Sprechblase über dem Kopf. */
export const CHAT_SHOWN_MS = 8000;
/** Mindestabstand zwischen zwei Nachrichten desselben Spielers. */
export const CHAT_PAUSE_MS = 1200;
/** Schnellsätze auf den Ziffern 1 bis 4. */
export const QUICK = ["Hallo zusammen!", "Viel Glück!", "Glückwunsch!", "Nochmal, bitte!"] as const;

/** Entfernt Steuerzeichen und überflüssige Leerzeichen. Leere Nachrichten gibt es nicht. */
export function cleanChat(text: unknown): string | undefined {
  if (typeof text !== "string") return undefined;
  const clean = text
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CHAT)
    .trim();
  return clean || undefined;
}

export interface Say {
  text: string;
  /** Zählt hoch, damit jeder Client eine Nachricht nur einmal zeigt. */
  seq: number;
}
