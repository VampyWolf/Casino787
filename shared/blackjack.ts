// Blackjack-Regeln ohne Teilen.
import type { Skills } from "./slots.ts";
import { blackjackCharlie, blackjackFactor, blackjackNatural, blackjackTrost, dealerLimit } from "./tableskills.ts";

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

/** Auszahlung als Vielfaches des Einsatzes (Einsatz inbegriffen): Blackjack 3:2, Gleichstand zurück. */
export function blackjackPayout(player: Card[], dealer: Card[], skills: Skills = {}) {
  const own = handValue(player).total;
  const other = handValue(dealer).total;
  let pay = 0;
  if (own > 21) pay = 0;
  else if (isBlackjack(player)) pay = isBlackjack(dealer) ? 1 : blackjackNatural(skills);
  else if (isBlackjack(dealer)) pay = 0;
  else {
    pay = other > 21 || own > other ? 2 : own === other ? 1 : 0;
    // Fünf Karten ohne Überkaufen gewinnen mit dem Skill immer.
    if (player.length >= 5) pay = Math.max(pay, blackjackCharlie(skills));
  }
  if (pay > 1) return pay * blackjackFactor(skills);
  return pay === 0 ? blackjackTrost(skills) : pay;
}
