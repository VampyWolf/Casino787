import assert from "node:assert/strict";
import { test } from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import { progressOf } from "../client/src/net/save.ts";
import { START_MONEY } from "../shared/slots.ts";

test("Der mitgebrachte Stand zählt, Unsinn wird verworfen", () => {
  const stored = { money: 50, skills: {}, luck: 0, streak: 0, artifacts: { owned: {}, equipped: [] } };
  const lobby = createLobby(Date.now, Math.random, { load: () => stored, save: () => {} }, 0, false);
  lobby.join("a", "Anna", undefined, "k1", { money: 900, skills: { presse: 99, quatsch: 1 } });
  assert.equal(lobby.players.a.money, 900);
  assert.deepEqual(lobby.players.a.skills, { presse: 2 });
  lobby.join("b", "Ben", undefined, "k2", { money: "viel" });
  assert.equal(lobby.players.b.money, 50);
});

test("In der Runde: lebend zählt der Einsatz, selbst gegangen oder raus der Neuanfang", () => {
  const player = { money: 0, skills: {}, luck: 0, streak: 0, artifacts: { owned: {}, equipped: [] } };
  const duel = { phase: "running" as const, used: 0, seats: [{ id: "a", name: "Anna", alive: true, stake: 700 }] };
  assert.equal(progressOf("a", player, duel).money, 700);
  assert.equal(progressOf("a", player, duel, true).money, START_MONEY);
  duel.seats[0].alive = false;
  assert.equal(progressOf("a", player, duel).money, START_MONEY);
});
