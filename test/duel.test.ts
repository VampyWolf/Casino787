import assert from "node:assert/strict";
import { test } from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import { DUEL_TABLE, isFree, step, DOOR } from "../shared/world.ts";

const atTable = { x: DUEL_TABLE.x, z: DUEL_TABLE.z + 1.4 };

function setup(names = ["Anna", "Ben", "Cem"]) {
  let time = 10_000;
  const saved = new Map<string, { money: number }>();
  const store = { load: () => undefined, save: (key: string, value: { money: number }) => void saved.set(key, value) };
  let seed = 11;
  const lobby = createLobby(() => time, () => (seed = (seed * 48271) % 2147483647) / 2147483647, store as never, 0, false);
  for (const name of names) {
    lobby.join(name, name, undefined, name);
    Object.assign(lobby.players[name], atTable);
    lobby.playDuel(name, "join");
  }
  return { lobby, saved, wait: (ms: number) => void (time += ms) };
}

test("Man kommt nur durch den Durchgang ins Hinterzimmer", () => {
  let inside = { x: DOOR.x, z: -7 };
  let wall = { x: 0, z: -7 };
  for (let i = 0; i < 60; i++) {
    inside = step(inside, 0, -0.1);
    wall = step(wall, 0, -0.1);
  }
  assert.ok(inside.z < -9.5, `drin: ${inside.z}`);
  assert.ok(wall.z > -8);
  assert.ok(!isFree({ x: DOOR.x, z: -14 }));
  assert.ok(isFree(atTable));
});

test("Der Letzte bekommt alles, die anderen fangen mit 100 an", () => {
  const { lobby, wait, saved } = setup();
  lobby.players.Anna.money = 5000;
  lobby.playDuel("Anna", "start");
  assert.equal(lobby.duel.phase, "running");
  assert.deepEqual(Object.values(lobby.players).map((p) => p.money), [0, 0, 0]);
  lobby.persist();
  assert.equal(saved.get("Anna")!.money, 5000, "Einsatz bleibt gespeichert, bis die Runde endet");
  for (let i = 0; i < 40 && lobby.duel.phase === "running"; i++) {
    wait(1500);
    lobby.playDuel(lobby.duel.turn!, "pull");
  }
  assert.equal(lobby.duel.phase, "over");
  const money = Object.values(lobby.players).map((p) => p.money).sort((a, b) => a - b);
  assert.deepEqual(money, [100, 100, 5200]);
});

test("Allein startet nichts, nur wer dran ist drückt, Trödler und Flüchtige scheiden aus", () => {
  const solo = setup(["Anna"]);
  solo.lobby.playDuel("Anna", "start");
  assert.equal(solo.lobby.duel.phase, "open");

  const { lobby, wait, saved } = setup(["Anna", "Ben"]);
  lobby.playDuel("Anna", "start");
  const other = lobby.duel.turn === "Anna" ? "Ben" : "Anna";
  wait(1500);
  lobby.playDuel(other, "pull");
  assert.equal(lobby.duel.last, undefined);
  wait(20_000);
  lobby.tick();
  assert.ok(lobby.duel.last);
  if (lobby.duel.phase === "running") {
    lobby.remove("Ben");
    assert.equal(lobby.duel.phase, "over");
    assert.equal(lobby.players.Anna.money, 200);
    assert.equal(saved.get("Ben")!.money, 100, "Wer geht, verliert");
  }
});

test("Wer ausgeschieden ist und dann geht, behält seinen Einsatz nicht", () => {
  const { lobby, wait, saved } = setup();
  for (const player of Object.values(lobby.players)) player.money = 5000;
  lobby.playDuel("Anna", "start");
  while (lobby.duel.seats.every((seat) => seat.alive)) {
    wait(1500);
    lobby.playDuel(lobby.duel.turn!, "pull");
  }
  const dead = lobby.duel.seats.find((seat) => !seat.alive)!.name;
  lobby.persist();
  assert.equal(saved.get(dead)!.money, 100);
  lobby.remove(dead);
  assert.equal(saved.get(dead)!.money, 100);
});
