import assert from "node:assert/strict";
import { test } from "node:test";
import { blackjackPayout, dealerDraws, handValue, shuffledDeck, type Card } from "../shared/blackjack.ts";
import { colorOf, roulettePayout, spinRoulette, WHEEL, type RouletteBet } from "../shared/roulette.ts";

const hand = (...ranks: Card["rank"][]): Card[] => ranks.map((rank) => ({ suit: "pik", rank }));

test("jede Roulette-Wette zahlt im Schnitt 36/37 zurück", () => {
  const bets: RouletteBet[] = [
    { type: "number", value: 0 }, { type: "dozen", value: 2 }, { type: "column", value: 3 },
    { type: "red" }, { type: "black" }, { type: "even" }, { type: "odd" }, { type: "low" }, { type: "high" },
  ];
  for (const bet of bets) {
    const paid = Array.from({ length: 37 }, (_, result) => roulettePayout(bet, result)).reduce<number>((a, b) => a + b, 0);
    assert.equal(paid, 36, bet.type);
  }
  assert.equal(new Set(WHEEL).size, 37);
  assert.deepEqual([spinRoulette(() => 0), spinRoulette(() => 0.999999)], [0, 36]);
  assert.deepEqual([colorOf(0), colorOf(1), colorOf(2)], ["green", "red", "black"]);
});

test("Blackjack: Handwert, Geber und Auszahlung", () => {
  assert.deepEqual(handValue(hand("A", "A", "9")), { total: 21, soft: true });
  assert.deepEqual(handValue(hand("A", "K", "5")), { total: 16, soft: false });
  assert.equal(dealerDraws(hand("10", "6")), true);
  assert.equal(dealerDraws(hand("A", "6")), false);
  assert.equal(blackjackPayout(hand("A", "K"), hand("10", "9")), 2.5);
  assert.equal(blackjackPayout(hand("A", "K"), hand("A", "Q")), 1);
  assert.equal(blackjackPayout(hand("7", "7", "7"), hand("A", "K")), 0);
  assert.equal(blackjackPayout(hand("10", "8"), hand("10", "6", "K")), 2);
  assert.equal(blackjackPayout(hand("10", "8"), hand("10", "8")), 1);
  assert.equal(blackjackPayout(hand("10", "6", "K"), hand("10", "6", "K")), 0);
  assert.equal(new Set(shuffledDeck(Math.random).map((card) => card.suit + card.rank)).size, 52);
});
