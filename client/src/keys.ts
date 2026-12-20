// Tastenbelegung der Welt, vom Spieler änderbar. Die Tasten in den Spielfenstern sind fest.

const DEFAULTS = {
  forward: ["Vorwärts", "KeyW", "W"],
  back: ["Rückwärts", "KeyS", "S"],
  left: ["Links", "KeyA", "A"],
  right: ["Rechts", "KeyD", "D"],
  sprint: ["Sprinten", "ShiftLeft", "Umschalt"],
  jump: ["Springen", "Space", "Leertaste"],
  use: ["Benutzen und Skilltree", "KeyE", "E"],
  inventory: ["Artefakte", "KeyI", "I"],
  endShift: ["Schicht beenden", "KeyQ", "Q"],
  auto: ["Autospin", "KeyP", "P"],
  mute: ["Ton an und aus", "KeyM", "M"],
  chat: ["Chat öffnen", "Enter", "Enter"],
  daily: ["Glücksrad", "KeyG", "G"],
  ranking: ["Rangliste", "KeyL", "L"],
} as const;

export type Action = keyof typeof DEFAULTS;
export const ACTIONS = Object.keys(DEFAULTS) as Action[];
export const actionLabel = (action: Action) => DEFAULTS[action][0];

type Binding = { code: string; name: string };
const defaults = () =>
  Object.fromEntries(ACTIONS.map((action) => [action, { code: DEFAULTS[action][1], name: DEFAULTS[action][2] }])) as Record<Action, Binding>;

const STORAGE = "casino.keys";
const bindings = defaults();
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "{}") as Partial<Record<Action, Binding>>;
  for (const action of ACTIONS) {
    const entry = saved[action];
    if (typeof entry?.code === "string" && typeof entry.name === "string") bindings[action] = entry;
  }
} catch {
  // Kein Speicher oder kaputt: dann gilt die Standardbelegung.
}

/** Rechte und linke Umschalttaste gelten als dieselbe. */
export const codeOf = (event: KeyboardEvent) => (event.code === "ShiftRight" ? "ShiftLeft" : event.code);
export const is = (action: Action, event: KeyboardEvent) => codeOf(event) === bindings[action].code;
export const codeFor = (action: Action) => bindings[action].code;
export const keyName = (action: Action) => bindings[action].name;

const listeners: (() => void)[] = [];
/** Ruft `listener` jetzt und nach jeder Änderung der Belegung. */
export function onKeys(listener: () => void) {
  listeners.push(listener);
  listener();
}
const changed = () => {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(bindings));
  } catch {
    // Dann gilt die Belegung nur bis zum Neuladen.
  }
  for (const listener of listeners) listener();
};

export function resetKeys() {
  Object.assign(bindings, defaults());
  changed();
}

/** Tasten, die der Browser oder das Menü selbst brauchen. */
const RESERVED = /^(Escape|Tab|Control|Meta|Alt|F\d)/;
let waiting: { action: Action; done: (problem?: string) => void } | undefined;

/** Die nächste gedrückte Taste wird `action` zugewiesen; Esc bricht ab. */
export function capture(action: Action, done: (problem?: string) => void) {
  waiting = { action, done };
}
export const cancelCapture = () => void (waiting = undefined);

// Als Erstes registriert (capture), damit die neue Taste nichts anderes auslöst.
addEventListener("keydown", (event) => {
  if (!waiting) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const { action, done } = waiting;
  if (event.code === "Escape") {
    waiting = undefined;
    return done();
  }
  const code = codeOf(event);
  if (RESERVED.test(code)) return done("Diese Taste braucht der Browser, nimm eine andere.");
  waiting = undefined;
  const name =
    code === "Space" ? "Leertaste"
    : code === "ShiftLeft" ? "Umschalt"
    : code.startsWith("Arrow") ? `Pfeil ${{ ArrowUp: "hoch", ArrowDown: "runter", ArrowLeft: "links", ArrowRight: "rechts" }[code]}`
    : event.key.length === 1 ? event.key.toUpperCase()
    : event.key;
  // War die Taste schon vergeben, tauschen beide.
  const other = ACTIONS.find((known) => known !== action && bindings[known].code === code);
  if (other) bindings[other] = bindings[action];
  bindings[action] = { code, name };
  changed();
  done();
}, { capture: true });
