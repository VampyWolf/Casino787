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

test("Autospin: nur mit Skill, nur alle 10 s, kann verlieren und hält ohne Geld an", () => {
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
  time += 10_000;
  anna.money = 10;
  lobby.tick();
  assert.equal(anna.auto, undefined);
  assert.equal(anna.money, 10);
});

test("Kombos: zwei Symbole zahlen extra, auch neben einem Paar, nie ohne Skill", async () => {
  const { multiplier, comboBonus, comboWin, weightsAfter, weightsFor, payoutRate, SKILLS } = await import("../shared/slots.ts");
  assert.equal(multiplier(["kirsche", "diamant", "glocke"], {}), 0);
  assert.equal(multiplier(["kirsche", "diamant", "glocke"], { "komb-kd": 1 }), 0, "Kombo ist kein Treffer");
  assert.equal(comboBonus(["kirsche", "diamant", "glocke"], { "komb-kd": 1 }), 0.25);
  assert.equal(comboBonus(["diamant", "glocke", "kirsche"], { "komb-kd": 2 }), 0.5, "Reihenfolge egal");
  assert.equal(comboWin(["kirsche", "diamant", "glocke"], { "komb-kd": 2, goldrausch: 1 }, 100), 100, "Meilensteine wirken");
  assert.equal(comboBonus(["zitrone", "diamant", "glocke"], { "komb-kd": 2 }), 0, "andere Kombo");
  assert.equal(comboBonus(["stern", "sieben", "kirsche"], { "komb-ss": 2, "komb-kd": 2 }), 1.6);
  // Kirsche-Kirsche-Diamant: Paar zahlt wie immer, die Kombo kommt dazu
  assert.equal(multiplier(["kirsche", "kirsche", "diamant"], { "komb-kd": 1 }), 2);
  assert.equal(comboBonus(["kirsche", "kirsche", "diamant"], { "komb-kd": 1 }), 0.25);
  assert.equal(multiplier(["diamant", "diamant", "diamant"], { "komb-kd": 2 }), 40, "Drilling bekommt keinen Zuschlag");
  const base = weightsFor({});
  assert.equal(weightsAfter(base, "kirsche", {}).diamant, base.diamant);
  assert.equal(weightsAfter(base, "kirsche", { "zug-kd": 2 }).diamant, base.diamant * 1.5);
  assert.equal(weightsAfter(base, "zitrone", { "zug-kd": 2 }).diamant, base.diamant, "nur nach Kirschen");
  assert.equal(weightsAfter(base, "zitrone", { "zug-zd": 1 }).diamant, base.diamant * 1.25);
  const rate = (skills: object) => payoutRate(skills as never);
  assert.ok(rate({ "komb-kd": 2 }) > rate({}));
  assert.ok(rate({ "komb-kd": 2, "zug-kd": 2 }) > rate({ "komb-kd": 2 }), "Zug lohnt sich mit der Kombo");
  assert.equal(comboBonus(["kirsche", "diamant", "glocke"], { "komb-kd": 2, "zug-kd": 2 }), 0.8);
  assert.equal(comboBonus(["kirsche", "diamant", "glocke"], { "zug-kd": 2 }), 0, "ohne Kombo nichts");
  assert.ok(rate({ "komb-kd": 2, "komb-zd": 2, "komb-gs": 2, "komb-ss": 2, "zug-kd": 2, "zug-zd": 2 }) < rate({}) + 0.4, "bleibt in vernünftigem Rahmen");
  for (const id of ["kombo", "komb-kd", "komb-zd", "komb-gs", "komb-ss", "zug-kd", "zug-zd"] as const) assert.ok(SKILLS[id].needs === undefined || SKILLS[SKILLS[id].needs!]);
});

const autoGame = (skills: object, equipped: string[] = []) => {
  let time = 0;
  const lobby = createLobby(() => time, () => 0.6, undefined, 0, false); // dreimal Glocke: 15×
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  anna.skills = { auto: 1, ...skills };
  anna.artifacts = { owned: Object.fromEntries(equipped.map((id) => [id, 1])), equipped: equipped as never };
  lobby.setAuto("a", true);
  return { lobby, anna, advance: (ms: number) => ((time += ms), lobby.tick()) };
};

test("Autotempo: erst alle 10 s, dann 5 s, dann 3 s", () => {
  for (const [level, pause] of [[0, 10_000], [1, 5_000], [2, 3_000]] as const) {
    const { anna, advance } = autoGame(level ? { "auto-tempo": level } : {});
    advance(0);
    const first = anna.money;
    assert.notEqual(first, 100, "dreht sofort");
    advance(pause - 1);
    assert.equal(anna.money, first, `Stufe ${level}: noch zu früh`);
    advance(1);
    assert.notEqual(anna.money, first, `Stufe ${level}: dreht nach ${pause} ms`);
  }
});

test("Autolohn, Auto-Artefakte und Auto-Skills wirken zur Hälfte, dann voll", () => {
  const win = (skills: object, equipped: string[] = [], spins = 1) => {
    const { anna, advance } = autoGame({ "auto-lohn": 2, ...skills }, equipped);
    for (let i = 0; i < spins; i++) advance(10_000);
    return anna.money - 100 + 25 * spins; // Ausgezahlt, ohne den Einsatz
  };
  assert.equal(win({}), 375, "Glockendrilling × 25, voller Lohn");
  assert.equal(win({ "auto-lohn": 0 }), 188, "ohne Autolohn die Hälfte");
  assert.equal(win({ "auto-lohn": 1 }), 281, "75 %");
  // Heißes Eisen: +25 % Gewinn
  assert.equal(win({}, ["heisseseisen"]), 375, "ohne Skill zählt das Artefakt nicht");
  assert.equal(win({ "auto-artefakt": 1 }, ["heisseseisen"]), 422, "halbe Wirkung: +12,5 %");
  assert.equal(win({ "auto-artefakt": 2 }, ["heisseseisen"]), 469, "volle Wirkung");
  // Streak: zweiter Treffer in Folge ×1,5, nur mit Auto-Skills
  assert.equal(win({}, [], 2), 750);
  assert.equal(win({ "auto-skills": 2 }, [], 2), 375 + 562.5 + 0.5, "voller Streak ab dem zweiten Treffer");
  assert.equal(win({ "auto-skills": 1 }, [], 2), 375 + Math.round(375 * 1.25) + 0, "halber Streak");
});
