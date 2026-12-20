// Erfolge: Ziele mit einer kleinen Belohnung. Gezählt wird beim Gastgeber und mit dem Spielstand gemerkt.
import type { Collection } from "./artifacts.ts";
import type { Skills } from "./slots.ts";
import type { Unlocked } from "./world.ts";

export interface Stats {
  spins: number;
  wins: number;
  /** Die höchste Auszahlung auf einmal, in jedem Spiel. */
  best: number;
  streakBest: number;
  blackjack: number;
  roulette: number;
  drinks: number;
  chests: number;
  chats: number;
  duels: number;
  days: number;
  poker: number;
  royals: number;
  /** Die längste Serie an der Bar. */
  combo: number;
}
export const NO_STATS: Stats = { spins: 0, wins: 0, best: 0, streakBest: 0, blackjack: 0, roulette: 0, drinks: 0, chests: 0, chats: 0, duels: 0, days: 0, poker: 0, royals: 0, combo: 0 };
export const STAT_KEYS = Object.keys(NO_STATS) as (keyof Stats)[];

/** Alles, woran sich Erfolge messen. */
export interface Standing {
  money: number;
  skills: Skills;
  unlocked: Unlocked;
  artifacts: Collection;
  stats: Stats;
  dailyStreak: number;
}

export const skillLevels = (skills: Skills) => Object.values(skills).reduce((sum, level) => sum + (level ?? 0), 0);

interface Achievement {
  name: string;
  text: string;
  reward: number;
  /** Geheime Erfolge zeigen Name und Text erst, wenn sie erreicht sind. */
  secret?: true;
  goal: number;
  of: (standing: Standing) => number;
}

const stat = (key: keyof Stats) => (standing: Standing) => standing.stats[key];

export const ACHIEVEMENTS = {
  "erster-dreh": { name: "Erster Dreh", text: "Dreh einmal an der Slotmaschine.", reward: 100, goal: 1, of: stat("spins") },
  treffer: { name: "Treffer!", text: "Gewinne an der Slotmaschine.", reward: 200, goal: 1, of: stat("wins") },
  serie: { name: "In Fahrt", text: "Drei Treffer in Folge an der Slotmaschine.", reward: 500, goal: 3, of: stat("streakBest") },
  "grosser-gewinn": { name: "Großer Fisch", text: "Eine Auszahlung von mindestens 5.000.", reward: 1_000, goal: 5_000, of: stat("best") },
  jackpot: { name: "Jackpot-Jäger", text: "Eine Auszahlung von mindestens 100.000.", reward: 10_000, goal: 100_000, of: stat("best") },
  stammgast: { name: "Stammgast", text: "100 Mal an der Slotmaschine gedreht.", reward: 1_000, goal: 100, of: stat("spins") },
  dauerdreher: { name: "Dauerdreher", text: "1.000 Mal an der Slotmaschine gedreht.", reward: 5_000, goal: 1_000, of: stat("spins") },
  aufruesten: { name: "Aufrüster", text: "Kaufe deinen ersten Skill.", reward: 300, goal: 1, of: (s) => skillLevels(s.skills) },
  baumeister: { name: "Baumeister", text: "Insgesamt 15 Skillstufen gekauft.", reward: 3_000, goal: 15, of: (s) => skillLevels(s.skills) },
  kartenhai: { name: "Kartenhai", text: "Schalte den Blackjack-Raum frei.", reward: 2_000, goal: 1, of: (s) => (s.unlocked.blackjack ? 1 : 0) },
  "high-roller": { name: "High Roller", text: "Schalte den Roulette-Raum frei.", reward: 20_000, goal: 1, of: (s) => (s.unlocked.roulette ? 1 : 0) },
  einundzwanzig: { name: "Einundzwanzig", text: "Gewinne eine Runde Blackjack.", reward: 500, goal: 1, of: stat("blackjack") },
  kartenzaehler: { name: "Kartenzähler", text: "Gewinne 10 Runden Blackjack.", reward: 3_000, goal: 10, of: stat("blackjack") },
  "rien-ne-va-plus": { name: "Nichts geht mehr", text: "Gewinne eine Runde Roulette.", reward: 500, goal: 1, of: stat("roulette") },
  barkeeper: { name: "Barkeeper", text: "Serviere dein erstes Getränk.", reward: 200, goal: 1, of: stat("drinks") },
  mixer: { name: "Mixer", text: "Erreiche den Rang Mixer an der Bar.", reward: 500, goal: 8, of: stat("drinks") },
  stammbarkeeper: { name: "Meister der Bar", text: "25 Getränke serviert.", reward: 2_000, goal: 25, of: stat("drinks") },
  schatzsucher: { name: "Schatzsucher", text: "Öffne deine erste Truhe.", reward: 500, goal: 1, of: stat("chests") },
  sammler: { name: "Sammler", text: "Öffne 10 Truhen.", reward: 3_000, goal: 10, of: stat("chests") },
  millionaer: { name: "Millionär", text: "Besitze 1.000.000 auf einmal.", reward: 25_000, goal: 1_000_000, of: (s) => s.money },
  tagesglueck: { name: "Glück des Tages", text: "Dreh zum ersten Mal am Glücksrad.", reward: 500, goal: 1, of: stat("days") },
  "treuer-gast": { name: "Treuer Gast", text: "Sieben Tage in Folge am Glücksrad gedreht.", reward: 10_000, goal: 7, of: (s) => s.dailyStreak },
  plaudertasche: { name: "Plaudertasche", text: "Schreibe 10 Nachrichten im Chat.", reward: 300, goal: 10, of: stat("chats") },
  pokerface: { name: "Pokerface", text: "Schalte den Poker-Raum frei.", reward: 50_000, goal: 1, of: (s) => (s.unlocked.poker ? 1 : 0) },
  "full-house": { name: "Volles Blatt", text: "Gewinne eine Pokerhand.", reward: 1_000, goal: 1, of: stat("poker") },
  pokerprofi: { name: "Pokerprofi", text: "Gewinne 25 Pokerhände.", reward: 15_000, goal: 25, of: stat("poker") },
  "royal-flush": { name: "Königlich", text: "Ein Royal Flush im Poker.", reward: 250_000, goal: 1, of: stat("royals") },
  schaumschlaeger: { name: "Schaumschläger", text: "Zehn Getränke in Folge ohne Fehler an der Bar.", reward: 2_000, goal: 10, of: stat("combo") },
  ueberlebender: { name: "Überlebender", text: "Gewinne eine Runde Russisch Roulette.", reward: 5_000, secret: true, goal: 1, of: stat("duels") },
} satisfies Record<string, Achievement>;

export type AchievementId = keyof typeof ACHIEVEMENTS;
export type Earned = Partial<Record<AchievementId, true>>;
export const ACHIEVEMENT_IDS = Object.keys(ACHIEVEMENTS) as AchievementId[];
/** Ob ein Erfolg erst nach dem Erreichen verraten wird. */
export const isSecret = (id: AchievementId): boolean => "secret" in ACHIEVEMENTS[id];
export const isAchievement = (id: string): id is AchievementId => Object.hasOwn(ACHIEVEMENTS, id);

export const achievementProgress = (id: AchievementId, standing: Standing) => Math.min(ACHIEVEMENTS[id].goal, Math.max(0, ACHIEVEMENTS[id].of(standing)));

/** Erfolge, die jetzt erreicht sind und noch nicht gutgeschrieben wurden. */
export const reached = (standing: Standing, earned: Earned) =>
  ACHIEVEMENT_IDS.filter((id) => !earned[id] && ACHIEVEMENTS[id].of(standing) >= ACHIEVEMENTS[id].goal);
