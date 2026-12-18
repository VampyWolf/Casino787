import assert from "node:assert/strict";
import test from "node:test";
import { blackjackPayout, dealerDraws, type Card } from "../shared/blackjack.ts";
import { roulettePayout } from "../shared/roulette.ts";
import { SKILLS, type SkillId } from "../shared/slots.ts";
import { TABLE_SKILLS } from "../shared/tableskills.ts";

const hand = (...ranks: Card["rank"][]): Card[] => ranks.map((rank) => ({ suit: "herz", rank }));

test("Tisch-Skills haben gültige Vorgänger", () => {
  for (const [id, skill] of Object.entries(TABLE_SKILLS)) {
    assert.ok(SKILLS[id as SkillId]);
    if (skill.needs) assert.ok(TABLE_SKILLS[skill.needs as keyof typeof TABLE_SKILLS], `${id} braucht ${skill.needs}`);
  }
});

test("Blackjack-Skills ändern nur, was sie sollen", () => {
  assert.equal(blackjackPayout(hand("A", "K"), hand("10", "9")), 2.5);
  assert.equal(blackjackPayout(hand("A", "K"), hand("10", "9"), { "bj-bonus": 3 }), 3.25);
  assert.equal(blackjackPayout(hand("10", "8"), hand("10", "9"), { "bj-trost": 2 }), 0.2);
  assert.equal(blackjackPayout(hand("2", "3", "4", "2", "3"), hand("10", "9"), { "bj-charlie": 1 }), 2);
  assert.equal(blackjackPayout(hand("2", "3", "4", "2", "3"), hand("10", "9")), 0);
  assert.equal(blackjackPayout(hand("10", "8"), hand("10", "6", "K"), { "bj-glanz": 2, "bj-hai": 1 }), 2 * 1.2 * 1.5);
  assert.equal(dealerDraws(hand("10", "6")), true);
  assert.equal(dealerDraws(hand("10", "6"), { "bj-geber": 1 }), false);
});

test("Roulette-Skills ändern nur, was sie sollen", () => {
  assert.equal(roulettePayout({ type: "red" }, 1), 2);
  assert.equal(roulettePayout({ type: "red" }, 1, { "rl-farbe": 2 }), 2.1);
  assert.equal(roulettePayout({ type: "red" }, 0, { "rl-null": 2 }), 0.5);
  assert.equal(roulettePayout({ type: "dozen", value: 1 }, 5, { "rl-dutzend": 1 }), 3.15);
  // 32 liegt auf dem Kessel neben der 0 und der 15
  assert.equal(roulettePayout({ type: "number", value: 0 }, 32, { "rl-nachbar": 2 }), 1);
  assert.equal(roulettePayout({ type: "number", value: 0 }, 5, { "rl-nachbar": 2 }), 0);
  assert.equal(roulettePayout({ type: "number", value: 7 }, 7, { "rl-koenig": 1 }), 54);
});
