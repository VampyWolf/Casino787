import assert from "node:assert/strict";
import test from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import { clean } from "../client/src/net/save.ts";
import { BLACKJACK, GATES, isFree, ROOMS, ROULETTE, step } from "../shared/world.ts";

const before = (room: "blackjack" | "roulette") => ({ x: GATES[room].x - 1.2, z: 0 });
const after = (room: "blackjack" | "roulette") => ({ x: GATES[room].x + 1.2, z: 0 });

test("gesperrte Räume sind nicht zu betreten, offene schon", () => {
  assert.ok(isFree(before("blackjack"), {}));
  assert.ok(!isFree({ x: GATES.blackjack.x, z: 0 }, {}));
  assert.ok(isFree({ x: GATES.blackjack.x, z: 0 }, { blackjack: true }));
  // Beim Durchlaufen bleibt man vor der Tür stehen.
  let walker = before("blackjack");
  for (let i = 0; i < 80; i++) walker = step(walker, 0.1, 0);
  assert.ok(walker.x < GATES.blackjack.x);
  walker = before("blackjack");
  for (let i = 0; i < 80; i++) walker = step(walker, 0.1, 0, { blackjack: true });
  assert.ok(walker.x > GATES.blackjack.x + 1);
  // Der Weg zu Roulette führt durch den Blackjack-Raum und eine zweite Tür.
  assert.ok(!isFree({ x: GATES.roulette.x, z: 0 }, { blackjack: true }));
  assert.ok(isFree({ x: GATES.roulette.x, z: 0 }, { blackjack: true, roulette: true }));
  assert.ok(isFree({ x: BLACKJACK.x - 1.4, z: 0 }, { blackjack: true }));
  assert.ok(isFree({ x: ROULETTE.x - 1.4, z: 0 }, { blackjack: true, roulette: true }));
  // Auf dem Weg von Blackjack zu Roulette stoppt die zweite Tür.
  let onward = { x: 17, z: 3 };
  for (let i = 0; i < 100; i++) onward = step(onward, 0.1, i < 25 ? -0.12 : 0, { blackjack: true });
  assert.ok(onward.x < GATES.roulette.x);
});

test("Raum freikaufen: Preis und Reihenfolge, auch ohne an der Tür zu stehen", () => {
  const lobby = createLobby(undefined, undefined, undefined, 0, false);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  anna.money = 1_000_000;
  lobby.unlock("a", "roulette");
  assert.deepEqual(anna.unlocked, {}, "Roulette erst nach Blackjack");
  anna.money = ROOMS.blackjack.price - 1;
  lobby.unlock("a", "blackjack");
  assert.deepEqual(anna.unlocked, {}, "zu wenig Geld");
  anna.money = ROOMS.blackjack.price + 5;
  lobby.unlock("a", "blackjack");
  assert.deepEqual(anna.unlocked, { blackjack: true });
  assert.equal(anna.money, 5);
  lobby.unlock("a", "blackjack");
  assert.equal(anna.money, 5, "nicht doppelt zahlen");
});

test("ohne offenen Raum kein Spiel, keine Tisch-Skills, keine Schritte hinein", () => {
  const lobby = createLobby(undefined, undefined, undefined, 0, false);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  anna.money = 1_000_000;
  Object.assign(anna, { x: BLACKJACK.x - 1.4, z: BLACKJACK.z });
  lobby.table("a", "deal", 10);
  assert.equal(anna.table, undefined);
  lobby.buy("a", "bj-bonus");
  assert.equal(anna.skills["bj-bonus"], undefined);
  anna.unlocked.blackjack = true;
  lobby.buy("a", "bj-bonus");
  assert.equal(anna.skills["bj-bonus"], 1);
});

test("Spielstand: Räume bleiben, Roulette nie ohne Blackjack", () => {
  assert.deepEqual(clean({ money: 1, unlocked: { blackjack: true, roulette: true } })?.unlocked, { blackjack: true, roulette: true });
  assert.deepEqual(clean({ money: 1, unlocked: { roulette: true, x: true } })?.unlocked, {});
});

test("alle Tische, die Bar und die Räume bleiben trotz Möbeln erreichbar", () => {
  const open = { blackjack: true, roulette: true };
  const cell = 0.25;
  const key = (x: number, z: number) => `${Math.round(x / cell)},${Math.round(z / cell)}`;
  const seen = new Set([key(0, 4)]);
  const queue: [number, number][] = [[0, 4]];
  while (queue.length) {
    const [x, z] = queue.pop()!;
    for (const [dx, dz] of [[cell, 0], [-cell, 0], [0, cell], [0, -cell]]) {
      const next: [number, number] = [x + dx, z + dz];
      if (seen.has(key(...next)) || !isFree({ x: next[0], z: next[1] }, open)) continue;
      seen.add(key(...next));
      queue.push(next);
    }
  }
  for (const [name, spot] of Object.entries({
    blackjack: { x: BLACKJACK.x - 1.4, z: BLACKJACK.z },
    roulette: { x: ROULETTE.x - 1.4, z: ROULETTE.z },
    zweiteTuer: { x: GATES.roulette.x + 1.2, z: 0 },
    hinten: { x: ROOMS.roulette.x + 3, z: 3 },
  })) assert.ok(seen.has(key(spot.x, spot.z)), name);
});
