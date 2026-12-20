// Einstellungen dieses Geräts. Sie liegen im Browser und gehen nirgends hin.

export interface Settings {
  /** Gesamtlautstärke, 0 bis 1. */
  volume: number;
  /** Faktor für die Mausbewegung. */
  sensitivity: number;
  /** Abstand der Kamera zur Figur. */
  distance: number;
  /** Keine Wackler, Blitze und Sprint-Weitwinkel, auch wenn das System es nicht verlangt. */
  calm: boolean;
  /** Sprechblasen und Chatverlauf der anderen zeigen. */
  chat: boolean;
  quality: "hoch" | "normal" | "niedrig";
  fps: boolean;
}

export const DEFAULTS: Settings = { volume: 1, sensitivity: 1, distance: 7, calm: false, chat: true, quality: "hoch", fps: false };
export const LIMITS = { volume: [0, 1], sensitivity: [0.4, 2.5], distance: [4, 11] } as const;
export const QUALITIES = ["hoch", "normal", "niedrig"] as const;

const within = (value: unknown, [low, high]: readonly [number, number], fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;

/** Nimmt von gespeicherten Werten nur, was gültig ist; alles andere bleibt Standard. */
export function sanitize(raw: unknown): Settings {
  const data = (typeof raw === "object" && raw !== null ? raw : {}) as Partial<Record<keyof Settings, unknown>>;
  return {
    volume: within(data.volume, LIMITS.volume, DEFAULTS.volume),
    sensitivity: within(data.sensitivity, LIMITS.sensitivity, DEFAULTS.sensitivity),
    distance: within(data.distance, LIMITS.distance, DEFAULTS.distance),
    calm: data.calm === true,
    chat: data.chat !== false,
    quality: QUALITIES.find((known) => known === data.quality) ?? DEFAULTS.quality,
    fps: data.fps === true,
  };
}

const STORAGE = "casino.settings";
const read = () => {
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORAGE) ?? "{}"));
  } catch {
    return { ...DEFAULTS };
  }
};

/** Die gültigen Einstellungen. Lesen ist erlaubt, geändert wird nur über `change`. */
export const settings: Settings = read();
const listeners: (() => void)[] = [];

export function change(next: Partial<Settings>) {
  Object.assign(settings, sanitize({ ...settings, ...next }));
  try {
    localStorage.setItem(STORAGE, JSON.stringify(settings));
  } catch {
    // Dann gilt die Einstellung nur bis zum Neuladen.
  }
  for (const listener of listeners) listener();
}

export const reset = () => change({ ...DEFAULTS });

/** Ruft `listener` jetzt und nach jeder Änderung. */
export function onSettings(listener: () => void) {
  listeners.push(listener);
  listener();
}
