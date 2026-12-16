import assert from "node:assert/strict";
import { test } from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import { payoutRate, pick, START_MONEY } from "../shared/slots.ts";
import { SLOT_MACHINES } from "../shared/world.ts";

const atMachine = { x: SLOT_MACHINES[0].x + 1.2, z: SLOT_MACHINES[0].z };

test("ohne Skills verliert man, mit den ersten beiden gewinnt man leicht", () => {
  assert.ok(Math.abs(payoutRate({}) - 0.825) < 0.001);
  assert.ok(payoutRate({ presse: 1, trost: 1 }) > 1.02 && payoutRate({ presse: 1, trost: 1 }) < 1.05);
  assert.ok(payoutRate({ presse: 2, trost: 2, kirschbaum: 2, chance: 3, magnet: 3, gold: 3 }) > 1.9);
});

test("die berechnete Quote passt zu dem, was der Gastgeber wirklich auszahlt", () => {
  const skills = { presse: 1, trost: 1, kirschbaum: 1, chance: 2, magnet: 2 };
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let time = 0;
  const lobby = createLobby(() => (time += 2000), random);
  lobby.join("a", "Anna");
  Object.assign(lobby.players.a, atMachine, { skills });
  const spins = 400_000;
  let paid = 0;
  for (let i = 0; i < spins; i++) {
    lobby.players.a.money = 1000;
    const result = lobby.spin("a", 10);
    assert.ok(!("error" in result));
    paid += result.win;
  }
  assert.ok(Math.abs(paid / (spins * 10) - payoutRate(skills)) < 0.03);
});

test("Würfeln deckt die Ränder ab", () => {
  assert.equal(pick(() => 0), "kirsche");
  assert.equal(pick(() => 0.999999), "sieben");
});

test("Drehen geht nur am Automaten, mit freigeschaltetem Einsatz und genug Geld", () => {
  let time = 10_000;
  const lobby = createLobby(() => time, () => 0.999999); // immer drei Siebenen
  lobby.join("a", "Anna");
  assert.ok("error" in lobby.spin("a", 10), "zu weit weg");

  Object.assign(lobby.players.a, atMachine);
  assert.ok("error" in lobby.spin("a", 25), "Einsatz noch nicht freigeschaltet");
  assert.deepEqual(lobby.spin("a", 10), {
    reels: ["sieben", "sieben", "sieben"], first: undefined, bet: 10, win: 1500, money: START_MONEY + 1490,
  });
  assert.ok("error" in lobby.spin("a", 10), "zu schnell");

  time += 2000;
  lobby.players.a.money = 5;
  assert.ok("error" in lobby.spin("a", 10), "zu wenig Geld");
});

test("Skills kosten Geld und brauchen ihre Vorgänger", () => {
  const lobby = createLobby();
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  lobby.buy("a", "presse");
  assert.equal(anna.money, START_MONEY, "zu teuer");
  anna.money = 1000;
  lobby.buy("a", "trost");
  assert.equal(anna.money, 1000, "Vorgänger fehlt");
  lobby.buy("a", "presse");
  lobby.buy("a", "trost");
  assert.deepEqual(anna.skills, { presse: 1, trost: 1 });
  assert.equal(anna.money, 680);
  lobby.buy("a", "constructor" as never);
  assert.equal(anna.money, 680);
});

test("Anfängerglück dreht Nieten nur in den ersten Drehs neu", () => {
  let time = 0;
  // Zitrone, Glocke, Stern ist eine Niete; 0,1 gewinnt den Münzwurf; danach drei Siebenen.
  const values = [0.3, 0.55, 0.7, 0.1, 0.999, 0.999, 0.999];
  let index = 0;
  const lobby = createLobby(() => (time += 2000), () => values[index++ % values.length]);
  lobby.join("a", "Anna");
  Object.assign(lobby.players.a, atMachine);
  const first = lobby.spin("a", 10);
  assert.ok(!("error" in first) && first.lucky && first.win === 1500);

  lobby.players.a.luck = 0;
  index = 0;
  const later = lobby.spin("a", 10);
  assert.ok(!("error" in later) && !later.first && later.win === 0);
});
