// Fortschritt im Browser. Jeder behält seinen eigenen Stand und bringt ihn beim Beitreten mit; der
// Gastgeber merkt sich zusätzlich alle, erkannt an einem zufälligen Schlüssel.
import { ACHIEVEMENT_IDS, isAchievement, NO_STATS, STAT_KEYS, type Earned, type Stats } from "../../../shared/achievements.ts";
import { isArtifact, equip, type Collection } from "../../../shared/artifacts.ts";
import type { Daily } from "../../../shared/daily.ts";
import type { Duel } from "../../../shared/duel.ts";
import { ROOMS, ROOM_LIST, type Unlocked } from "../../../shared/world.ts";
import { isTunable, SKILLS, START_MONEY, type SkillId, type Skills } from "../../../shared/slots.ts";

export interface Progress {
  money: number;
  skills: Skills;
  luck: number;
  streak: number;
  artifacts: Collection;
  /** Eingestellte Stufe der Skills mit mehreren Stufen; fehlt ein Skill, wirkt er voll. */
  tuned?: Skills;
  /** Freigeschaltete Räume. */
  unlocked?: Unlocked;
  /** Zähler für die Erfolge. */
  stats?: Stats;
  /** Bereits gutgeschriebene Erfolge. */
  achievements?: Earned;
  /** Wann zuletzt am Glücksrad gedreht wurde. */
  daily?: Daily;
}

export interface Store {
  load: (key: string) => Progress | undefined;
  save: (key: string, progress: Progress) => void;
}

const whole = (value: unknown) => (typeof value === "number" && value >= 0 ? Math.floor(value) : 0);

/** Verwirft alles, was (etwa nach einem Update) nicht mehr passt. */
export function clean(raw: unknown): Progress | undefined {
  const data = raw as Partial<Progress> | undefined;
  if (!data || typeof data.money !== "number") return undefined;
  const skills: Skills = {};
  for (const [id, level] of Object.entries(data.skills ?? {})) {
    if (Object.hasOwn(SKILLS, id)) skills[id as SkillId] = Math.min(whole(level), SKILLS[id as SkillId].costs.length);
  }
  const tuned: Skills = {};
  for (const [id, level] of Object.entries(data.tuned ?? {})) {
    if (isTunable(id) && skills[id]) tuned[id] = Math.min(whole(level), skills[id]!);
  }
  const unlocked: Unlocked = {};
  for (const room of ROOM_LIST) if (data.unlocked?.[room] === true) unlocked[room] = true;
  // Jeder Raum geht nur nach dem davor.
  for (const room of ROOM_LIST) if (unlocked[room] && ROOMS[room].needs && !unlocked[ROOMS[room].needs!]) delete unlocked[room];
  const artifacts: Collection = { owned: {}, equipped: [] };
  for (const [id, count] of Object.entries(data.artifacts?.owned ?? {})) {
    if (isArtifact(id) && whole(count)) artifacts.owned[id] = whole(count);
  }
  for (const id of data.artifacts?.equipped ?? []) if (isArtifact(id)) equip(artifacts, id);
  const stats: Stats = { ...NO_STATS };
  for (const key of STAT_KEYS) stats[key] = whole(data.stats?.[key]);
  const achievements: Earned = {};
  for (const id of ACHIEVEMENT_IDS) if (isAchievement(id) && data.achievements?.[id] === true) achievements[id] = true;
  const day = data.daily?.day;
  const daily: Daily | undefined = typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? { day, streak: Math.max(1, whole(data.daily?.streak)) } : undefined;
  return { money: whole(data.money), skills, luck: whole(data.luck), streak: whole(data.streak), artifacts, tuned, unlocked, stats, achievements, daily };
}

export function browserStore(name = "casino.save"): Store {
  const all = (): Record<string, unknown> => {
    try {
      return JSON.parse(localStorage.getItem(name) ?? "{}") ?? {};
    } catch {
      return {};
    }
  };
  return {
    load: (key) => clean(all()[key]),
    save: (key, progress) => {
      try {
        localStorage.setItem(name, JSON.stringify({ ...all(), [key]: progress }));
      } catch (error) {
        // Voller oder gesperrter Speicher darf das Spiel nicht anhalten.
        console.warn(error);
      }
    },
  };
}

/** Der eigene Schlüssel, beim ersten Mal erzeugt. */
export function playerKey() {
  try {
    let key = localStorage.getItem("casino.player");
    if (!key) localStorage.setItem("casino.player", (key = crypto.randomUUID()));
    return key;
  } catch {
    return "";
  }
}

/**
 * Was von einem Spieler zu speichern ist. Während einer Runde Russisch Roulette liegt das Guthaben im
 * Topf: Für Lebende zählt es noch, für Ausgeschiedene (und wer selbst geht) schon der Neuanfang.
 */
export function progressOf(id: string, player: Progress, duel: Duel, leaving = false): Progress {
  const seat = duel.phase === "running" ? duel.seats.find((entry) => entry.id === id) : undefined;
  const extra = seat ? (seat.alive && !leaving ? seat.stake : START_MONEY) : 0;
  const { money, skills, luck, streak, artifacts, tuned, unlocked, stats, achievements, daily } = player;
  return { money: money + extra, skills, luck, streak, artifacts, tuned, unlocked, stats, achievements, daily };
}

const OWN = "casino.mine";

export function loadOwn() {
  try {
    return clean(JSON.parse(localStorage.getItem(OWN) ?? "null"));
  } catch {
    return undefined;
  }
}

export function storeOwn(progress: Progress) {
  try {
    localStorage.setItem(OWN, JSON.stringify(progress));
  } catch (error) {
    console.warn(error);
  }
}

let claim: Promise<boolean> | undefined;
/** true für genau einen Tab je Browser, damit nicht zwei denselben Stand überschreiben. */
export function claimOwn() {
  claim ??= new Promise<boolean>((resolve) => {
    if (!navigator.locks) return resolve(true);
    void navigator.locks.request(OWN, { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      // Die Sperre bleibt, bis der Tab zugeht.
      return lock ? new Promise<never>(() => {}) : undefined;
    });
  });
  return claim;
}
