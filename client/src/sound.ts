import { is } from "./keys.ts";
import { settings } from "./settings.ts";

// Töne. Die Dateien unter sounds/mixkit/ liegen wegen ihrer Lizenz nicht im Repo;
// fehlen sie, spielt stattdessen der freie Ersatz von Kenney.

const SOUNDS = {
  card: ["card-place-1.ogg"],
  chip: ["chip-lay-1.ogg"],
  shuffle: ["card-shuffle.ogg"],
  stop: ["drop.ogg"],
  win: ["mixkit/win.wav", "confirmation.ogg"],
  bigWin: ["mixkit/big-win.wav", "maximize.ogg"],
  rare: ["bong.ogg"],
} satisfies Record<string, string[]>;
export type Sound = keyof typeof SOUNDS;
/** Lautstärke, wo sie vom Üblichen (0,5) abweicht. */
const VOLUME: Partial<Record<Sound, number>> = { stop: 0.3 };

const load = (file: string) => new Audio(`${import.meta.env.BASE_URL}sounds/${file}`);
const players = Object.fromEntries(
  Object.entries(SOUNDS).map(([name, files]) => [name, files.map(load)]),
) as Record<Sound, HTMLAudioElement[]>;

const read = () => {
  try {
    return localStorage.getItem("casino.muted") === "1";
  } catch {
    return false;
  }
};
let muted = read();
export const isMuted = () => muted;

export function play(name: Sound) {
  if (muted) return;
  const audio = players[name].find((candidate) => !candidate.error);
  if (!audio) return;
  audio.currentTime = 0;
  audio.volume = (VOLUME[name] ?? 0.5) * settings.volume;
  // Der Browser darf ablehnen, solange noch nicht geklickt wurde.
  void audio.play().catch(() => {});
}

let audioContext: AudioContext | undefined;
/** Knall aus abklingendem Rauschen, dafür braucht es keine Datei. */
export function bang() {
  if (muted) return;
  audioContext ??= new AudioContext();
  void audioContext.resume();
  const rate = audioContext.sampleRate;
  const buffer = audioContext.createBuffer(1, rate * 0.5, rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (rate * 0.07));
  const source = audioContext.createBufferSource();
  const gain = audioContext.createGain();
  gain.gain.value = 0.4 * settings.volume;
  source.buffer = buffer;
  source.connect(gain).connect(audioContext.destination);
  source.start();
}

export function setMuted(on: boolean) {
  muted = on;
  if (muted) for (const list of Object.values(players)) for (const audio of list) audio.pause();
  try {
    localStorage.setItem("casino.muted", muted ? "1" : "0");
  } catch {
    // Dann gilt die Einstellung nur bis zum Neuladen.
  }
  for (const listener of muteListeners) listener();
}
const muteListeners: (() => void)[] = [];
/** Ruft `listener`, wenn der Ton an- oder ausgeschaltet wird, auch über die Taste. */
export const onMute = (listener: () => void) => void muteListeners.push(listener);

addEventListener("keydown", (event) => {
  if (!is("mute", event) || event.repeat || event.target instanceof HTMLInputElement) return;
  setMuted(!muted);
});

/** Kurzes Klicken, wenn beim Truhenöffnen ein Feld unter dem Zeiger durchläuft. */
export function tick() {
  if (muted) return;
  audioContext ??= new AudioContext();
  void audioContext.resume();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;
  oscillator.type = "square";
  oscillator.frequency.setValueAtTime(900, now);
  oscillator.frequency.exponentialRampToValueAtTime(300, now + 0.04);
  gain.gain.setValueAtTime(0.06 * settings.volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.06);
}
