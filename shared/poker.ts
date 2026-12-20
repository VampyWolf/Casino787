// Videopoker: fünf Karten, Karten halten, einmal ziehen. Gemischt und gezogen wird nur beim Gastgeber.
import { RANKS, SUITS, shuffledDeck, type Card } from "./blackjack.ts";
import { GAMBLE_STEPS, canGamble, draws, gambleChance, handBonus, jokers, luckChance, minPair, pokerFactor, pokerStreak, pokerTrost } from "./pokerskills.ts";
import type { Skills } from "./slots.ts";

export interface JokerCard {
  suit: "joker";
  rank: "joker";
}
export type PokerCard = Card | JokerCard;
export const isJoker = (card: PokerCard): card is JokerCard => card.suit === "joker";

const VALUE: Record<Card["rank"], number> = { "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10, J: 11, Q: 12, K: 13, A: 14 };

export type HandRank = "keine" | "paar" | "zweipaar" | "drilling" | "strasse" | "flush" | "haus" | "vierling" | "strassenflush" | "royal" | "fuenfling";
export const HAND_NAMES: Record<HandRank, string> = {
  keine: "Nichts", paar: "Paar", zweipaar: "Zwei Paare", drilling: "Drilling", strasse: "Straße", flush: "Flush", haus: "Full House",
  vierling: "Vierling", strassenflush: "Straight Flush", royal: "Royal Flush", fuenfling: "Fünfling",
};
/** Grundauszahlung als Vielfaches des Einsatzes (Einsatz inbegriffen). */
export const BASE_PAY: Record<HandRank, number> = {
  keine: 0, paar: 1, zweipaar: 2, drilling: 3, strasse: 4, flush: 5, haus: 8, vierling: 25, strassenflush: 50, royal: 250, fuenfling: 100,
};
/** Die Zahltafel, von unten nach oben. */
export const PAY_ORDER: HandRank[] = ["paar", "zweipaar", "drilling", "strasse", "flush", "haus", "vierling", "strassenflush", "royal"];

/** Die Runde, so wie alle sie sehen dürfen. Der Stapel bleibt beim Gastgeber. */
export interface PokerHand {
  round: number;
  bet: number;
  cards: PokerCard[];
  /** `hold`: Karten halten und tauschen. `result`: fertig, evtl. mit Risikoleiter. */
  phase: "hold" | "result";
  /** Wie oft noch getauscht werden darf. */
  draws: number;
  rank?: HandRank;
  /** Auszahlung, gesetzt wenn die Hand fertig ist. */
  win?: number;
  /** Die Risikoleiter: wie oft schon geraten, die letzte Karte und ob sie gewann. */
  gamble?: { step: number; last?: PokerCard; won?: boolean };
}

function evaluateConcrete(cards: Card[], skills: Skills): HandRank {
  const counts = new Map<number, number>();
  for (const { rank } of cards) counts.set(VALUE[rank], (counts.get(VALUE[rank]) ?? 0) + 1);
  const groups = [...counts.values()].sort((a, b) => b - a);
  const flush = cards.every((card) => card.suit === cards[0].suit);
  const values = [...counts.keys()].sort((a, b) => a - b);
  const straight = values.length === 5 && (values[4] - values[0] === 4 || values.join() === "2,3,4,5,14");
  if (groups[0] === 5) return "fuenfling";
  if (flush && straight) return values[0] === 10 ? "royal" : "strassenflush";
  if (groups[0] === 4) return "vierling";
  if (groups[0] === 3 && groups[1] === 2) return "haus";
  if (flush) return "flush";
  if (straight) return "strasse";
  if (groups[0] === 3) return "drilling";
  if (groups[0] === 2 && groups[1] === 2) return "zweipaar";
  if (groups[0] === 2) {
    const [rank] = [...counts].find(([, count]) => count === 2)!;
    return rank >= minPair(skills) ? "paar" : "keine";
  }
  return "keine";
}

/** Die beste Hand; ein Joker zählt als jede Karte. */
export function evaluate(cards: PokerCard[], skills: Skills = {}): HandRank {
  const index = cards.findIndex(isJoker);
  if (index < 0) return evaluateConcrete(cards as Card[], skills);
  let best: HandRank = "keine";
  const rest = cards.filter((_, at) => at !== index);
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      const found = evaluate([...rest, { suit, rank }], skills);
      if (BASE_PAY[found] > BASE_PAY[best]) best = found;
    }
  }
  return best;
}

/** Auszahlung als Vielfaches des Einsatzes. `streak`: Gewinnhände davor in Folge. */
export function pokerPay(rank: HandRank, skills: Skills = {}, streak = 0) {
  if (rank === "keine") return 0;
  return (BASE_PAY[rank] + handBonus(rank, skills)) * pokerFactor(skills) * pokerStreak(skills, streak);
}

/** Gemischter Stapel, mit Joker, wenn der Skill da ist. */
export function pokerDeck(random: () => number, skills: Skills = {}): PokerCard[] {
  const deck: PokerCard[] = shuffledDeck(random);
  for (let count = 0; count < jokers(skills); count++) deck.splice(Math.floor(random() * (deck.length + 1)), 0, { suit: "joker", rank: "joker" });
  return deck;
}

export const dealHand = (deck: PokerCard[]) => Array.from({ length: 5 }, () => deck.pop()!);
export const startDraws = (skills: Skills = {}) => draws(skills);

/** Ersetzt die nicht gehaltenen Karten. Die Glückskarte tauscht mit etwas Glück noch eine neue Karte gegen die beste im Stapel. */
export function drawCards(hand: PokerCard[], held: boolean[], deck: PokerCard[], random: () => number, skills: Skills = {}) {
  const next = hand.map((card, index) => (held[index] ? card : deck.pop()!));
  const chance = luckChance(skills);
  if (chance > 0 && held.includes(false) && random() < chance) {
    let best = BASE_PAY[evaluate(next, skills)] + handBonus(evaluate(next, skills), skills);
    let swap: { index: number; at: number } | undefined;
    next.forEach((_, index) => {
      if (held[index]) return;
      deck.forEach((candidate, at) => {
        const tried = [...next];
        tried[index] = candidate;
        const rank = evaluate(tried, skills);
        const value = BASE_PAY[rank] + handBonus(rank, skills);
        if (value > best) {
          best = value;
          swap = { index, at };
        }
      });
    });
    if (swap) [next[swap.index], deck[swap.at]] = [deck[swap.at], next[swap.index]];
  }
  return next;
}

/** Rot oder Schwarz raten: Die Karte ist mit der Chance des Skills die richtige Farbe. */
export function gambleCard(color: "rot" | "schwarz", random: () => number, skills: Skills = {}) {
  const won = random() < gambleChance(skills);
  const red = (color === "rot") === won;
  const suits = red ? (["herz", "karo"] as const) : (["pik", "kreuz"] as const);
  const card: Card = { suit: suits[Math.floor(random() * 2)], rank: RANKS[Math.floor(random() * RANKS.length)] };
  return { won, card };
}
export const mayGamble = (hand: PokerHand | undefined, skills: Skills) =>
  hand?.phase === "result" && (hand.win ?? 0) > 0 && canGamble(skills) && (hand.gamble?.step ?? 0) < GAMBLE_STEPS && hand.gamble?.won !== false;
export const trostFor = (bet: number, skills: Skills) => Math.round(bet * pokerTrost(skills));

/** Einfacher Zufall mit festem Startwert, damit der Tipp für dieselbe Hand immer gleich bleibt. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Welche Karten ein Profi halten würde: probiert alle 32 Möglichkeiten grob durch und rechnet die besten fünf genauer nach. */
export function suggestHold(hand: PokerCard[], skills: Skills = {}, trials = 160): boolean[] {
  const seed = hand.reduce((sum, card, index) => sum * 31 + (SUITS.indexOf(card.suit as never) + 1) * 17 + RANKS.indexOf(card.rank as never) + 7 * index, 7);
  const random = seeded(seed);
  const rest: PokerCard[] = shuffledDeck(() => 0).filter((card) => !hand.some((own) => own.suit === card.suit && own.rank === card.rank));
  if (jokers(skills) && !hand.some(isJoker)) rest.push({ suit: "joker", rank: "joker" });
  const estimate = (mask: number, trials: number) => {
    const need = hand.filter((_, index) => !(mask & (1 << index))).length;
    let sum = 0;
    for (let trial = 0; trial < trials; trial++) {
      // Die ersten `need` Karten eines teilweise gemischten Stapels.
      const pool = [...rest];
      for (let i = 0; i < need; i++) {
        const j = i + Math.floor(random() * (pool.length - i));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      let at = 0;
      const final = hand.map((card, index) => (mask & (1 << index) ? card : pool[at++]));
      sum += pokerPay(evaluate(final, skills), skills);
    }
    // Bei Gleichstand lieber mehr Karten behalten.
    return sum / trials + mask.toString(2).replace(/0/g, "").length * 1e-6;
  };
  const rough = Array.from({ length: 32 }, (_, mask) => ({ mask, value: estimate(mask, trials) })).sort((a, b) => b.value - a.value);
  const best = rough.slice(0, 5).map(({ mask }) => ({ mask, value: estimate(mask, trials * 12) })).sort((a, b) => b.value - a.value)[0];
  return hand.map((_, index) => Boolean(best.mask & (1 << index)));
}
