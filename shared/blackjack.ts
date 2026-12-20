// Blackjack-Regeln ohne Teilen.
import type { Skills } from "./slots.ts";
import {
  aceBonus, blackjackCharlie, blackjackFactor, blackjackNatural, blackjackSix, blackjackTrost, dealerBustBonus, dealerLimit, doubledBonus,
  insurance, pushBonus, queenOfHeartsBonus, sevensBonus, slipPush, spadeAceBonus, startBonus, streakBonus, suitBonus, threeCardBonus,
  twentyBonus, twentyOneBonus,
} from "./tableskills.ts";

export const SUITS = ["herz", "karo", "pik", "kreuz"] as const;
export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;
export interface Card {
  suit: (typeof SUITS)[number];
  rank: (typeof RANKS)[number];
}

/** Ein frisch gemischtes Deck (Fisher-Yates). */
export function shuffledDeck(random: () => number): Card[] {
  const deck = SUITS.flatMap((suit) => RANKS.map((rank): Card => ({ suit, rank })));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Wert der Hand; `soft`, wenn noch ein Ass als 11 zählt. */
export function handValue(cards: Card[]) {
  let total = 0;
  let aces = 0;
  for (const { rank } of cards) {
    if (rank === "A") aces++;
    total += rank === "A" ? 11 : Number(rank) || 10;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}

export const isBlackjack = (cards: Card[]) => cards.length === 2 && handValue(cards).total === 21;
/** Der Geber zieht bis 16 und bleibt ab 17 stehen, auch bei weicher 17. */
export const dealerDraws = (cards: Card[], skills: Skills = {}) => handValue(cards).total < dealerLimit(skills);

/** Was zur Runde gehört und die Auszahlung beeinflusst. */
export interface Round {
  /** Die Hand wurde verdoppelt. */
  doubled?: boolean;
  /** Siege in Folge davor. */
  streak?: number;
}

const value = (card: Card) => Number(card.rank) || (card.rank === "A" ? 11 : 10);

/** Auszahlung als Vielfaches des Einsatzes (Einsatz inbegriffen): Blackjack 3:2, Gleichstand zurück. */
export function blackjackPayout(player: Card[], dealer: Card[], skills: Skills = {}, round: Round = {}) {
  const own = handValue(player).total;
  const other = handValue(dealer).total;
  const natural = isBlackjack(player);
  let pay = 0;
  let won = false;
  if (own > 21) pay = own === 22 && slipPush(skills) ? 1 : 0;
  else if (natural) {
    pay = isBlackjack(dealer) ? 1 : blackjackNatural(skills);
    won = pay > 1;
  } else if (isBlackjack(dealer)) pay = 0;
  else {
    won = other > 21 || own > other;
    pay = won ? 2 : own === other ? 1 : 0;
    // Fünf Karten ohne Überkaufen gewinnen mit dem Skill immer, sechs noch besser.
    const charlie = player.length >= 6 ? Math.max(blackjackCharlie(skills), blackjackSix(skills)) : player.length >= 5 ? blackjackCharlie(skills) : 0;
    if (charlie > pay) {
      pay = charlie;
      won = true;
    }
  }
  if (won) {
    let extra = 0;
    if (player.some((card) => card.rank === "A")) extra += aceBonus(skills);
    if (own === 20) extra += twentyBonus(skills);
    if (own === 21 && !natural) extra += twentyOneBonus(skills);
    if (player.length === 3 && player.every((card) => card.rank === "7")) extra += sevensBonus(skills);
    if (player.some((card) => card.suit === "pik" && card.rank === "A")) extra += spadeAceBonus(skills);
    if (player.some((card) => card.suit === "herz" && card.rank === "Q")) extra += queenOfHeartsBonus(skills);
    if (round.doubled) extra += doubledBonus(skills);
    if (other > 21) extra += dealerBustBonus(skills);
    if (player.length >= 2 && player[0].rank !== "A" && player[1].rank !== "A" && [10, 11].includes(value(player[0]) + value(player[1]))) extra += startBonus(skills);
    if (player.length === 3) extra += threeCardBonus(skills);
    if (player.length >= 3 && player.every((card) => card.suit === player[0].suit)) extra += suitBonus(skills);
    return (pay + extra) * (1 + streakBonus(skills, round.streak ?? 0)) * blackjackFactor(skills);
  }
  if (pay === 1) return 1 + (own === other && own <= 21 ? pushBonus(skills) : 0);
  // Verloren: Trost, bei Blackjack des Gebers dazu die Versicherung.
  return blackjackTrost(skills) + (isBlackjack(dealer) && !natural ? insurance(skills) : 0);
}
