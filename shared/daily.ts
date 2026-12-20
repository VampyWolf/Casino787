// Tägliches Glücksrad: einmal pro Tag drehen, je mehr Tage in Folge, desto mehr gibt es.

export interface Daily {
  /** Der Tag der letzten Drehung als JJJJ-MM-TT (Berliner Zeit). */
  day: string;
  /** Tage in Folge. */
  streak: number;
}

export const SEGMENTS = [
  { label: "×1", factor: 1, weight: 25 },
  { label: "×3", factor: 3, weight: 9 },
  { label: "×1,5", factor: 1.5, weight: 18 },
  { label: "×2", factor: 2, weight: 14 },
  { label: "×1", factor: 1, weight: 25 },
  { label: "×5", factor: 5, weight: 4 },
  { label: "×2", factor: 2, weight: 14 },
  { label: "×10", factor: 10, weight: 1 },
] as const;

const zone = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });
/** Der Kalendertag in Berlin als JJJJ-MM-TT. */
export const dayKey = (time: number) => {
  const part = (type: string) => zone.formatToParts(time).find((entry) => entry.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
};

/** Der Tag davor, rein über das Datum gerechnet, damit Zeitumstellungen nicht stören. */
export const dayBefore = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

export const isReady = (daily: Daily | undefined, time: number) => daily?.day !== dayKey(time);

/** Grundbetrag: 2 % des Guthabens, mindestens 1.000, höchstens 100.000, auf Hunderter gerundet. */
export const dailyBase = (money: number) => Math.round(Math.min(100_000, Math.max(1_000, money * 0.02)) / 100) * 100;

/** Bis zu 60 % mehr bei sieben Tagen in Folge. */
export const streakFactor = (streak: number) => 1 + 0.1 * (Math.min(Math.max(streak, 1), 7) - 1);

export function pickSegment(random: () => number) {
  const total = SEGMENTS.reduce((sum, { weight }) => sum + weight, 0);
  let roll = random() * total;
  for (let index = 0; index < SEGMENTS.length; index++) {
    roll -= SEGMENTS[index].weight;
    if (roll < 0) return index;
  }
  return SEGMENTS.length - 1;
}

export interface DailyResult {
  index: number;
  prize: number;
  streak: number;
}

/** Dreht das Rad, wenn heute noch nicht gedreht wurde. `undefined`, wenn nicht möglich. */
export function spinDaily(daily: Daily | undefined, money: number, time: number, random: () => number) {
  const today = dayKey(time);
  if (daily?.day === today) return undefined;
  const streak = daily?.day === dayBefore(today) ? daily.streak + 1 : 1;
  const index = pickSegment(random);
  const prize = Math.round((dailyBase(money) * SEGMENTS[index].factor * streakFactor(streak)) / 100) * 100;
  return { result: { index, prize, streak } satisfies DailyResult, daily: { day: today, streak } satisfies Daily };
}
