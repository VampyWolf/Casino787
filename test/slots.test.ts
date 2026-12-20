import assert from "node:assert/strict";
import { test } from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import { autoWin, betsFor, milestoneFactor, payoutRate, pick, START_MONEY, STREAK_MAX, type Reels } from "../shared/slots.ts";
import { SLOT_MACHINES } from "../shared/world.ts";

const atMachine = { x: SLOT_MACHINES[0].x + 1.2, z: SLOT_MACHINES[0].z };

test("Quote mit Streak: ohne Skills verliert man, mit den ersten beiden gewinnt man", () => {
  assert.ok(payoutRate({}) > 0.9 && payoutRate({}) < 0.93);
  assert.ok(payoutRate({ presse: 1, trost: 1 }) > 1.15 && payoutRate({ presse: 1, trost: 1 }) < 1.3);
});

test("die Streak steigt in halben Schritten, eine Niete beendet sie", () => {
  let time = 0;
  let value = 0.999999; // drei Siebenen
  const lobby = createLobby(() => (time += 2000), () => value, undefined, 0, false);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  Object.assign(anna, atMachine, { luck: 0 });
  const wins = () => {
    const result = lobby.spin("a", 10);
    assert.ok(!("error" in result));
    return result.win;
  };
  assert.deepEqual([wins(), wins(), wins()], [1500, 2250, 3000]);
  anna.streak = 20;
  assert.equal(wins(), 1500 * STREAK_MAX);
  let index = 0;
  const blank = createLobby(() => (time += 2000), () => [0.3, 0.55, 0.7][index++ % 3], undefined, 0, false);
  blank.join("a", "Anna");
  Object.assign(blank.players.a, atMachine, { luck: 0, streak: 3 });
  blank.spin("a", 10);
  assert.equal(blank.players.a.streak, 0);
});

test("die berechnete Quote passt zu dem, was der Gastgeber wirklich auszahlt", () => {
  const skills = { presse: 1, trost: 1, kirschbaum: 1, chance: 2, magnet: 2 };
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let time = 0;
  const lobby = createLobby(() => (time += 2000), random, undefined, 0, false);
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
  const lobby = createLobby(() => time, () => 0.999999, undefined, 0, false); // immer drei Siebenen
  lobby.join("a", "Anna");
  assert.ok("error" in lobby.spin("a", 10), "zu weit weg");

  Object.assign(lobby.players.a, atMachine);
  assert.ok("error" in lobby.spin("a", 25), "Einsatz noch nicht freigeschaltet");
  assert.deepEqual(lobby.spin("a", 10), {
    reels: ["sieben", "sieben", "sieben"], first: undefined, times: 1, bet: 10, win: 1500, money: START_MONEY + 1490,
  });
  assert.ok("error" in lobby.spin("a", 10), "zu schnell");

  time += 2000;
  lobby.players.a.money = 5;
  assert.ok("error" in lobby.spin("a", 10), "zu wenig Geld");
});

test("Skills kosten Geld und brauchen ihre Vorgänger", () => {
  const lobby = createLobby(undefined, undefined, undefined, 0, false);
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
  const lobby = createLobby(() => (time += 2000), () => values[index++ % values.length], undefined, 0, false);
  lobby.join("a", "Anna");
  Object.assign(lobby.players.a, atMachine);
  const first = lobby.spin("a", 10);
  assert.ok(!("error" in first) && first.lucky && first.win === 1500);
  assert.equal(lobby.players.a.streak, 0, "Anfängerglück zählt nicht zur Streak");

  lobby.players.a.luck = 0;
  index = 0;
  const later = lobby.spin("a", 10);
  assert.ok(!("error" in later) && !later.first && later.win === 0);
});

test("Meilensteine vervielfachen, Großspieler schaltet höhere Einsätze frei", () => {
  assert.equal(milestoneFactor({ goldrausch: 1, fieber: 1 }), 6);
  assert.ok(Math.abs(payoutRate({ goldrausch: 1 }) - 2 * payoutRate({})) < 1e-9);
  assert.deepEqual(betsFor({ einsatz: 1, gross: 2 }), [10, 25, 250, 500]);

  const lobby = createLobby(() => 10_000, () => 0.999999, undefined, 300_000, false);
  lobby.join("a", "Anna");
  assert.equal(lobby.players.a.money, 300_000);
  Object.assign(lobby.players.a, atMachine, { skills: { goldrausch: 1 } });
  const result = lobby.spin("a", 10);
  assert.ok(!("error" in result) && result.win === 3000);
});

test("Autospin: nur mit Skill, nur alle 4 s, kann verlieren und hält ohne Geld an", () => {
  let time = 0;
  const lobby = createLobby(() => time, () => 0.6, undefined, 0, false); // alle Walzen zeigen dasselbe
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  lobby.setAuto("a", true);
  assert.equal(anna.auto, undefined, "ohne Skill");
  anna.skills = { auto: 1 };
  lobby.setAuto("a", true);
  const reels: Reels = [pick(() => 0.6), pick(() => 0.6), pick(() => 0.6)];
  const gain = autoWin(reels, anna.skills, 25) - 25;
  lobby.tick();
  assert.equal(anna.money, 100 + gain);
  lobby.setAuto("a", false);
  lobby.setAuto("a", true);
  lobby.tick();
  assert.equal(anna.money, 100 + gain, "Aus und An dreht nicht schneller");
  time += 4000;
  anna.money = 10;
  lobby.tick();
  assert.equal(anna.auto, undefined);
  assert.equal(anna.money, 10);
});
