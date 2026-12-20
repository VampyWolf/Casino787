import assert from "node:assert/strict";
import { test } from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import { blackjackPayout } from "../shared/blackjack.ts";
import { BLACKJACK, ROULETTE } from "../shared/world.ts";

const atTable = { x: BLACKJACK.x - 1.4, z: BLACKJACK.z };

test("Blackjack zahlt 3:2, nur am Tisch und mit freigeschaltetem Einsatz", () => {
  // Ohne Mischen: man selbst bekommt Ass und Dame, der Geber König und Bube.
  const lobby = createLobby(Date.now, () => 0.999999, undefined, 0, false);
  lobby.join("a", "Anna");
  lobby.players.a.unlocked = { blackjack: true, roulette: true };
  const anna = lobby.players.a;
  lobby.table("a", "deal", 10);
  assert.equal(anna.table, undefined, "zu weit weg");
  Object.assign(anna, atTable);
  lobby.table("a", "deal", 100);
  assert.equal(anna.table, undefined, "Einsatz gesperrt");
  lobby.table("a", "deal", 10);
  assert.equal(anna.table!.win, 25);
  assert.equal(anna.money, 115);
});

test("Geld stimmt über viele Runden, die verdeckte Karte bleibt geheim", () => {
  let seed = 3;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const lobby = createLobby(Date.now, random, undefined, 0, false);
  lobby.join("a", "Anna");
  lobby.players.a.unlocked = { blackjack: true, roulette: true };
  const anna = lobby.players.a;
  Object.assign(anna, atTable);
  for (let round = 0; round < 3000; round++) {
    anna.money = 100;
    lobby.table("a", "deal", 10);
    if (anna.table!.win === undefined) {
      assert.equal(anna.table!.dealer.length, 1);
      lobby.table("a", "deal", 10);
      assert.equal(anna.money, 90, "kein zweites Geben");
      const move = random();
      if (move < 0.3) lobby.table("a", "double");
      else if (move < 0.6) lobby.table("a", "hit");
      lobby.table("a", "stand");
    }
    const hand = anna.table!;
    assert.equal(hand.win, Math.round(hand.bet * blackjackPayout(hand.cards, hand.dealer)));
    assert.equal(anna.money, 100 - hand.bet + hand.win!);
    lobby.table("a", "hit");
    assert.equal(anna.table!.cards.length, hand.cards.length, "nach Schluss keine Karte mehr");
  }
});

test("wer mitten in der Runde geht, bekommt sie abgerechnet", () => {
  const lobby = createLobby(Date.now, Math.random, undefined, 0, false);
  lobby.join("a", "Anna");
  lobby.players.a.unlocked = { blackjack: true, roulette: true };
  const anna = lobby.players.a;
  Object.assign(anna, atTable);
  // Sofortige Blackjacks überspringen, bis eine Runde offen bleibt.
  do lobby.table("a", "deal", 10);
  while (anna.table!.win !== undefined);
  lobby.remove("a");
  assert.notEqual(anna.table!.win, undefined);
});

test("Roulette zahlt alle Felder ab und lehnt Unsinn ab", () => {
  let time = 10_000;
  const lobby = createLobby(() => time, () => 0.999999, undefined, 0, false); // immer die 36 (rot, gerade, hoch)
  lobby.join("a", "Anna");
  lobby.players.a.unlocked = { blackjack: true, roulette: true };
  const anna = lobby.players.a;
  const bet = [{ bet: { type: "number", value: 36 } as const, amount: 10 }, { bet: { type: "black" } as const, amount: 10 }];
  lobby.roulette("a", bet);
  assert.equal(anna.roulette, undefined, "zu weit weg");
  Object.assign(anna, { x: ROULETTE.x - 1.4, z: ROULETTE.z });
  for (const bad of [
    [], [{ bet: { type: "red" }, amount: 25 }], [{ bet: { type: "red" }, amount: -10 }],
    [{ bet: { type: "red" }, amount: 10 }, { bet: { type: "red" }, amount: 10 }],
    [{ bet: { type: "number", value: 99 }, amount: 10 }], [null], "alles",
  ]) lobby.roulette("a", bad as never);
  assert.equal(anna.roulette, undefined);
  assert.equal(anna.money, 100);
  lobby.roulette("a", bet);
  assert.deepEqual(anna.roulette, { round: 1, result: 36, stake: 20, win: 360 });
  assert.equal(anna.money, 440);
  lobby.roulette("a", bet);
  assert.equal(anna.money, 440, "Kessel dreht noch");
  time += 3000;
  anna.money = 5;
  lobby.roulette("a", bet);
  assert.equal(anna.money, 5);
});
