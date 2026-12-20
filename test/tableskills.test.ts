import assert from "node:assert/strict";
import test from "node:test";
import { blackjackPayout, dealerDraws, type Card } from "../shared/blackjack.ts";
import { roulettePayout } from "../shared/roulette.ts";
import { SKILLS, type SkillId } from "../shared/slots.ts";
import { TABLE_SKILLS, roulettePause } from "../shared/tableskills.ts";
import { createLobby } from "../client/src/net/lobby.ts";
import { BLACKJACK, ROULETTE } from "../shared/world.ts";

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

const card = (rank: Card["rank"], suit: Card["suit"] = "herz"): Card => ({ suit, rank });
const DEALER = hand("10", "8");
const BUST = hand("10", "6", "K");

test("Blackjack: Hände, die mehr zahlen", () => {
  const pay = (player: Card[], dealer: Card[], skills: Parameters<typeof blackjackPayout>[2], round?: Parameters<typeof blackjackPayout>[3]) =>
    Math.round(blackjackPayout(player, dealer, skills, round) * 1000) / 1000;
  assert.equal(pay([card("A"), card("9")], DEALER, { "bj-ass": 2 }), 2.3);
  assert.equal(pay(hand("10", "10"), DEALER, { "bj-zwanzig": 1 }), 2.2);
  assert.equal(pay(hand("5", "6", "10"), DEALER, { "bj-einundzwanzig": 2 }), 2.5);
  assert.equal(pay(hand("7", "7", "7"), DEALER, { "bj-siebener": 1 }), 3.5);
  assert.equal(pay([card("A", "pik"), card("9")], DEALER, { "bj-pikass": 1 }), 2.75);
  assert.equal(pay(hand("Q", "9"), DEALER, { "bj-herzdame": 1 }), 2.5);
  assert.equal(pay(hand("10", "8"), BUST, { "bj-verdoppeln": 2 }, { doubled: true }), 2.4);
  assert.equal(pay(hand("10", "8"), BUST, { "bj-verdoppeln": 2 }), 2, "ohne Verdoppeln kein Bonus");
  assert.equal(pay(hand("10", "8"), BUST, { "bj-geberpech": 1 }), 2.15);
  assert.equal(pay(hand("10", "8"), DEALER, { "bj-geberpech": 1 }), 1, "Gleichstand: nur Remis");
  assert.equal(pay(hand("10", "9"), DEALER, { "bj-straehne": 2 }, { streak: 3 }), 2.6);
  assert.equal(pay(hand("10", "9"), DEALER, { "bj-straehne": 2 }, { streak: 9 }), 3, "höchstens fünf Siege zählen");
  assert.equal(pay(hand("10", "8"), DEALER, { "bj-remis": 2 }), 1.2);
  assert.equal(pay(hand("10", "6", "6"), DEALER, { "bj-ausrutscher": 1 }), 1);
  assert.equal(pay(hand("10", "6", "7"), DEALER, { "bj-ausrutscher": 1 }), 0, "nur genau 22");
  assert.equal(pay(hand("10", "8"), hand("A", "K"), { "bj-versicherung": 2 }), 0.5);
  assert.equal(pay(hand("10", "8"), hand("A", "K"), { "bj-versicherung": 2, "bj-trost": 1 }), 0.6);
  assert.equal(pay(hand("2", "2", "2", "2", "2", "2"), hand("10", "9"), { "bj-sechs": 1 }), 3.5);
  assert.equal(pay(hand("6", "4", "7"), BUST, { "bj-start": 1 }), 2.15);
  assert.equal(pay(hand("A", "K", "5"), BUST, { "bj-start": 1 }), 2, "ein Ass zählt hier nicht");
  assert.equal(pay(hand("2", "3", "K"), BUST, { "bj-dreier": 2 }), 2.4);
  assert.equal(pay([card("2"), card("3"), card("K")], BUST, { "bj-farbe": 1 }), 2.5);
  assert.equal(pay([card("2"), card("3", "pik"), card("K")], BUST, { "bj-farbe": 1 }), 2);
  // Verlorene Hände zahlen davon nichts
  assert.equal(pay(hand("10", "7"), DEALER, { "bj-ass": 3, "bj-zwanzig": 3, "bj-verdoppeln": 3 }, { doubled: true }), 0);
  assert.equal(pay(hand("10", "9"), DEALER, { "bj-hai": 1, "bj-koenig": 1, "bj-legende": 1 }), 18);
});

test("Roulette: Zahlen, Chancen, Kolonnen und die Runde", () => {
  assert.equal(roulettePayout({ type: "number", value: 7 }, 7, { "rl-zahl": 2 }), 40);
  assert.equal(roulettePayout({ type: "number", value: 7 }, 7, { "rl-heiss": 1 }, { last: 7 }), 41);
  assert.equal(roulettePayout({ type: "number", value: 7 }, 7, { "rl-heiss": 1 }, { last: 8 }), 36);
  assert.equal(roulettePayout({ type: "number", value: 0 }, 0, { "rl-gruen": 1 }), 46);
  assert.equal(roulettePayout({ type: "number", value: 12 }, 13, { "rl-zwilling": 2 }), 6);
  assert.equal(roulettePayout({ type: "number", value: 12 }, 11, { "rl-zwilling": 1 }), 3);
  assert.equal(roulettePayout({ type: "number", value: 12 }, 20, { "rl-zwilling": 2 }), 0);
  assert.equal(roulettePayout({ type: "red" }, 1, { "rl-rot": 2 }), 2.2);
  assert.equal(roulettePayout({ type: "red" }, 1, { "rl-schwarz": 3 }), 2, "andere Farbe zählt nicht");
  assert.equal(roulettePayout({ type: "even" }, 2, { "rl-gerade": 1 }), 2.1);
  assert.equal(roulettePayout({ type: "high" }, 20, { "rl-hoch": 1 }), 2.1);
  assert.equal(roulettePayout({ type: "column", value: 1 }, 1, { "rl-kolonne": 2 }), 3.4);
  assert.equal(roulettePayout({ type: "dozen", value: 1 }, 1, { "rl-kolonne": 2 }), 3, "Dutzende ohne Kolonnen-Bonus");
  assert.equal(roulettePayout({ type: "red" }, 1, { "rl-streuer": 2 }, { fields: 5 }), 2.2);
  assert.equal(roulettePayout({ type: "red" }, 1, { "rl-streuer": 2 }, { fields: 50 }), 2.4, "höchstens zehn Felder zählen");
  assert.equal(roulettePayout({ type: "red" }, 1, { "rl-fuenfte": 2 }, { fifth: true }), 3);
  assert.equal(roulettePayout({ type: "red" }, 1, { "rl-fuenfte": 2 }), 2);
  assert.equal(roulettePause({ "rl-tempo": 2 }), 1000);
  assert.equal(roulettePause({}), 3000);
});

test("Blackjack und Roulette: Skills am Tisch, Bremse, Serie, Röntgenblick, Tempo", () => {
  let time = 10_000;
  let seed = 11;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const lobby = createLobby(() => time, random, undefined, 0, false);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  anna.unlocked = { blackjack: true, roulette: true };
  Object.assign(anna, { x: BLACKJACK.x - 1.4, z: BLACKJACK.z });
  anna.skills = { "bj-roentgen": 1 };
  let seen = 0;
  for (let round = 0; round < 60 && seen < 3; round++) {
    anna.money = 1000;
    lobby.table("a", "deal", 10);
    const open = anna.table!;
    if (open.win !== undefined) {
      assert.equal(open.peek, undefined);
      continue;
    }
    seen++;
    assert.ok(open.peek, "mit Röntgenblick sichtbar");
    const hole = open.peek;
    lobby.table("a", "stand");
    assert.deepEqual(anna.table!.dealer[1], hole, "es war wirklich die verdeckte Karte");
    assert.equal(anna.table!.peek, undefined, "nach der Runde weg");
  }
  assert.equal(seen, 3);
  anna.skills = {};
  do lobby.table("a", "deal", 10); while (anna.table!.win !== undefined);
  assert.equal(anna.table!.peek, undefined, "ohne Skill bleibt sie geheim");

  // Roulette: Verlustbremse und Tempo
  Object.assign(anna, { x: ROULETTE.x - 1.4, z: ROULETTE.z, money: 100, skills: { "rl-bremse": 2, "rl-tempo": 2 } });
  const losing = [{ bet: { type: "number", value: 5 } as const, amount: 10 }];
  const rolling = createLobby(() => time, () => 0, undefined, 0, false); // immer die 0
  rolling.join("b", "Bernd");
  const bernd = rolling.players.b;
  bernd.unlocked = { blackjack: true, roulette: true };
  Object.assign(bernd, { x: ROULETTE.x - 1.4, z: ROULETTE.z, skills: { "rl-bremse": 2, "rl-tempo": 2 } });
  rolling.roulette("b", losing);
  assert.equal(bernd.money, 100 - 10 + 1, "10 % der 10 kommen zurück");
  time += 900;
  rolling.roulette("b", losing);
  assert.equal(bernd.money, 91, "nach 0,9 s dreht der Kessel noch");
  time += 200;
  rolling.roulette("b", losing);
  assert.equal(bernd.money, 82, "mit Tempo reicht eine Sekunde");
});
