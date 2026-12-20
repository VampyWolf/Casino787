import assert from "node:assert/strict";
import { test } from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import {
  COMBO_MS, DAY_FACTOR, DRINKS, DRINK_INFO, DRINK_NAMES, HAPPY_CYCLE_MS, HAPPY_MS, NEXT_GUEST_MS, PATIENCE_MS, RANKS, VIP_FACTOR,
  comboFactor, drinkOfDay, happyHour, rankOf, untilHappy, type Drink,
} from "../shared/bar.ts";
import { BAR, isFree, SEATS } from "../shared/world.ts";

const behindBar = (seat: number) => ({ x: SEATS[seat].x, z: BAR.z - BAR.depth / 2 - 0.5 });

function setup(random: () => number = () => 0) {
  const clock = { time: 1000 };
  const lobby = createLobby(() => clock.time, random, undefined, 0, false);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  Object.assign(anna, behindBar(0));
  const mix = (drink: Drink, shaken = true, perfect = false) => lobby.mix("a", { drink, ingredients: [...DRINKS[drink]], shaken, perfect });
  const orderAt = (seat: number) => lobby.guests[seat]!.drink;
  /** Mixt, was am Platz bestellt wurde, und bringt es hin. */
  const serve = (seat = 0, shaken = true, perfect = false) => {
    Object.assign(anna, behindBar(seat));
    mix(orderAt(seat), shaken, perfect);
    lobby.serve("a", seat);
  };
  return { lobby, anna, clock, mix, orderAt, serve };
}

test("hinter der Bar und vor den Hockern kann man stehen", () => {
  SEATS.forEach((_, seat) => assert.ok(isFree(behindBar(seat))));
});

test("Rezepte: alle Zutaten gültig, keine zwei gleich, Rang und Lohn wachsen mit der Zutatenzahl", () => {
  const seen = new Set<string>();
  for (const name of DRINK_NAMES) {
    const recipe = DRINKS[name];
    assert.ok(recipe.length === 3 || recipe.length === 4, name);
    assert.equal(new Set(recipe).size, recipe.length, `${name}: keine Zutat doppelt`);
    assert.ok(!seen.has(String(recipe)), `${name} ist ein doppeltes Rezept`);
    seen.add(String(recipe));
    if (recipe.length === 4) assert.ok(DRINK_INFO[name].rank >= 2, `${name}: vier Zutaten erst ab Barkeeper`);
  }
  assert.deepEqual(RANKS.map((rank) => rank.name), ["Lehrling", "Mixer", "Barkeeper", "Meister", "Legende"]);
  assert.equal(rankOf(0), 0);
  assert.equal(rankOf(7), 0);
  assert.equal(rankOf(8), 1);
  assert.equal(rankOf(500), 4);
  assert.ok(DRINK_NAMES.some((name) => DRINK_INFO[name].rank === 4));
});

test("jeder richtige Drink wird sofort bezahlt, Schluss ist jederzeit", () => {
  const { lobby, anna, serve } = setup();
  lobby.startShift("a");
  const start = anna.money;
  serve();
  // 10 Grundlohn, 2 fürs Shaken, 8 Trinkgeld bei sofortiger Bedienung
  assert.equal(anna.money - start, 20);
  assert.equal(lobby.guests[0], null);
  lobby.endShift("a");
  assert.equal(anna.shift, undefined);
  assert.equal(anna.money - start, 20);
  assert.match(anna.notice!, /Feierabend\. 20 verdient, 1 Getränk, beste Serie 1/);
});

test("neue Gäste kommen nach, wer lange wartet, gibt kein Trinkgeld", () => {
  const { lobby, anna, clock, serve } = setup();
  lobby.startShift("a");
  serve(0, false);
  assert.equal(lobby.tick(), false);
  clock.time += NEXT_GUEST_MS;
  assert.equal(lobby.tick(), true);
  assert.ok(lobby.guests[0]);
  clock.time += PATIENCE_MS;
  const before = anna.money;
  // Das Trinkgeld ist aufgebraucht; die Serie ist weg, weil der Gast bei der Geduld ging
  anna.shift!.combo = 0;
  serve(2, false);
  assert.equal(anna.money - before, 10 + 0);
});

test("Gäste warten nur, solange jemand arbeitet, und gehen dann", () => {
  const { lobby, clock, anna } = setup();
  clock.time += PATIENCE_MS * 3;
  lobby.tick();
  assert.ok(lobby.guests[0] && lobby.guests[2], "ohne Schicht läuft keine Geduld");
  assert.equal(lobby.guests[0]!.left, PATIENCE_MS / 1000);
  lobby.startShift("a");
  clock.time += 10_000;
  assert.equal(lobby.tick(), true);
  assert.equal(lobby.guests[0]!.left, PATIENCE_MS / 1000 - 10);
  anna.shift!.combo = 4;
  clock.time += PATIENCE_MS;
  lobby.tick();
  assert.equal(lobby.guests[0], null, "der Gast ist gegangen");
  assert.equal(anna.shift!.combo, 0, "die Serie ist weg");
  assert.match(anna.notice!, /Gast ist gegangen/);
  clock.time += NEXT_GUEST_MS;
  lobby.tick();
  assert.ok(lobby.guests[0], "ein neuer sitzt dort");
});

test("Serie: je Getränk in Folge mehr, Fehler und Warten brechen sie", () => {
  const { lobby, anna, clock, mix, orderAt, serve } = setup();
  assert.equal(comboFactor(0), 1);
  assert.equal(comboFactor(5), 1.5);
  assert.equal(comboFactor(99), 2, "höchstens das Doppelte");
  lobby.startShift("a");
  serve(0);
  assert.equal(anna.shift!.combo, 1);
  const first = anna.money - 100;
  const before = anna.money;
  serve(2);
  assert.equal(anna.shift!.combo, 2);
  assert.equal(anna.money - before, Math.round(20 * 1.1), "zweites Getränk 10 % mehr");
  assert.ok(first === 20);
  assert.equal(anna.shift!.best, 2);
  assert.equal(anna.stats.combo, 2);
  // Falsches Rezept bricht die Serie
  lobby.mix("a", { drink: "Mojito", ingredients: ["Minze", "Rum", "Limette"], shaken: true });
  assert.equal(anna.shift!.combo, 0);
  assert.equal(anna.shift!.best, 2, "die beste Serie bleibt");
  // Falsches Getränk auch
  clock.time += NEXT_GUEST_MS;
  lobby.tick();
  serve(0);
  assert.equal(anna.shift!.combo, 1);
  const wrong = DRINK_NAMES.find((name) => name !== orderAt(2) && DRINK_INFO[name].rank === 0)!;
  Object.assign(anna, behindBar(2));
  mix(wrong);
  lobby.serve("a", 2);
  assert.equal(anna.shift!.combo, 0);
  // Zu lange nichts serviert
  clock.time += NEXT_GUEST_MS;
  lobby.tick();
  serve(0);
  assert.equal(anna.shift!.combo, 1);
  clock.time += COMBO_MS + 1;
  assert.equal(lobby.tick(), true);
  assert.equal(anna.shift!.combo, 0);
});

test("Rang: nach genug Getränken mehr Lohn und mehr Cocktails, der Rangaufstieg wird gemeldet", () => {
  const { lobby, anna, serve, clock } = setup();
  lobby.startShift("a");
  anna.stats.drinks = 7;
  serve();
  assert.match(anna.notice!, /Neuer Rang: Mixer/);
  assert.equal(rankOf(anna.stats.drinks), 1);
  clock.time += NEXT_GUEST_MS;
  lobby.tick();
  const before = anna.money;
  anna.shift!.combo = 0;
  serve(2);
  // Der zweite Gast wartete 6 Sekunden: 10 + 2 + 7 Trinkgeld, 15 % Rang-Bonus
  assert.equal(anna.money - before, Math.round(19 * 1.15), "Mixer: 15 % mehr");
  // Cocktails mit vier Zutaten gibt es nur, wenn ein Barkeeper arbeitet
  const orders = new Set<Drink>();
  let seed = 3;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const rookie = setup(random);
  rookie.lobby.startShift("a");
  for (let round = 0; round < 80; round++) {
    rookie.clock.time += NEXT_GUEST_MS + 1;
    rookie.lobby.guests[0] = null;
    rookie.lobby.tick();
    const guest = rookie.lobby.guests[0] as { drink: Drink } | null;
    if (guest) orders.add(guest.drink);
  }
  assert.ok([...orders].every((name) => DRINK_INFO[name].rank === 0), "Lehrlinge bekommen nur die einfachen Getränke");
  rookie.anna.stats.drinks = 30;
  const rich = new Set<Drink>();
  for (let round = 0; round < 200; round++) {
    rookie.clock.time += NEXT_GUEST_MS + 1;
    rookie.lobby.guests[0] = null;
    rookie.lobby.tick();
    const guest = rookie.lobby.guests[0] as { drink: Drink } | null;
    if (guest) rich.add(guest.drink);
  }
  assert.ok([...rich].some((name) => DRINKS[name].length === 4), "Barkeeper bekommen Cocktails");
  assert.ok([...rich].every((name) => DRINK_INFO[name].rank <= 2));
});

test("Cocktails mit vier Zutaten in der richtigen Reihenfolge", () => {
  const { lobby, anna, mix } = setup();
  lobby.startShift("a");
  anna.shift!.combo = 3;
  lobby.mix("a", { drink: "Long Island", ingredients: ["Gin", "Rum", "Cola", "Limette"], shaken: true });
  assert.equal(anna.shift!.tray, undefined, "falsche Reihenfolge");
  assert.equal(anna.shift!.combo, 0, "ein Fehler kostet die Serie");
  lobby.mix("a", { drink: "Long Island", ingredients: ["Rum", "Gin", "Cola"], shaken: true });
  assert.equal(anna.shift!.tray, undefined, "Zutat fehlt");
  mix("Long Island");
  assert.equal((anna.shift!.tray as { drink: string } | undefined)?.drink, "Long Island");
});

test("Stammgast zahlt das Dreifache, Cocktail des Tages die Hälfte mehr", () => {
  const { lobby, anna, serve } = setup();
  lobby.startShift("a");
  lobby.guests[0]!.vip = true;
  lobby.guests[0]!.patience = 32_000;
  const before = anna.money;
  serve(0);
  assert.equal(anna.money - before, 20 * VIP_FACTOR);
  const day = drinkOfDay(1000);
  const { lobby: second, anna: bea } = setup();
  second.startShift("a");
  second.guests[0]!.drink = day;
  const start = bea.money;
  Object.assign(bea, behindBar(0));
  second.mix("a", { drink: day, ingredients: [...DRINKS[day]], shaken: true });
  second.serve("a", 0);
  assert.equal(bea.money - start, Math.round((DRINK_INFO[day].pay + 2 + 8) * DAY_FACTOR));
});

test("perfekt geshakt bringt mehr als nur geshakt, ungeshakt am wenigsten", () => {
  const pays = [false, true, "perfekt"].map((how) => {
    const { lobby, anna, serve } = setup();
    lobby.startShift("a");
    const before = anna.money;
    serve(0, how !== false, how === "perfekt");
    return anna.money - before;
  });
  assert.deepEqual(pays, [18, 20, 22]);
  // Perfekt ohne Shaken gibt es nicht
  const { lobby, anna, mix } = setup();
  lobby.startShift("a");
  lobby.mix("a", { drink: lobby.guests[0]!.drink, ingredients: [...DRINKS[lobby.guests[0]!.drink]], shaken: false, perfect: true });
  assert.equal(anna.shift!.tray!.perfect, undefined);
  void mix;
});

test("Happy Hour: jede zehnte Minute, doppeltes Trinkgeld, mehr Lohn, schnellere Gäste", () => {
  assert.equal(happyHour(0), false);
  assert.equal(happyHour(HAPPY_CYCLE_MS - HAPPY_MS), true);
  assert.equal(happyHour(HAPPY_CYCLE_MS - 1), true);
  assert.equal(happyHour(HAPPY_CYCLE_MS), false);
  assert.equal(untilHappy(HAPPY_CYCLE_MS - HAPPY_MS - 5000), 5000);
  assert.equal(untilHappy(HAPPY_CYCLE_MS - 1), 0);
  assert.ok(DRINK_NAMES.includes(drinkOfDay(Date.now())));
  const { lobby, anna, clock, serve } = setup();
  clock.time = HAPPY_CYCLE_MS - HAPPY_MS + 1000;
  lobby.startShift("a");
  const before = anna.money;
  serve(0);
  // (10 + 2 + 8 Trinkgeld × 2) × 1,25
  assert.equal(anna.money - before, Math.round((10 + 2 + 16) * 1.25));
  clock.time += NEXT_GUEST_MS / 2;
  assert.equal(lobby.tick(), true);
  assert.ok(lobby.guests[0], "in der Happy Hour kommt der nächste Gast nach der halben Zeit");
});

test("Rang und Serie lassen sich nur an der Bar verdienen: Serien-Erfolg zählt die beste Serie", () => {
  const { lobby, anna, clock, serve } = setup();
  lobby.startShift("a");
  for (let round = 0; round < 4; round++) {
    clock.time += NEXT_GUEST_MS;
    lobby.tick();
    serve(round % 2 ? 2 : 0);
  }
  assert.equal(anna.stats.combo, 4);
  assert.equal(anna.stats.drinks, 4);
});

test("ohne Schicht, falsches Rezept, falsches Getränk und Rennen zählen nicht", () => {
  const { lobby, anna, mix, orderAt } = setup();
  mix(orderAt(0));
  assert.equal(anna.shift, undefined);
  lobby.startShift("a");
  lobby.mix("a", { drink: "Mojito", ingredients: ["Minze", "Rum", "Limette"], shaken: true });
  assert.equal(anna.shift!.tray, undefined, "falsche Reihenfolge");

  const wrong = DRINK_NAMES.find((drink) => drink !== orderAt(0))!;
  mix(wrong);
  lobby.serve("a", 0);
  assert.equal(anna.shift!.earned, 0);
  assert.ok(lobby.guests[0], "der Gast wartet weiter");

  mix(orderAt(0));
  lobby.move("a", { x: anna.x, z: anna.z, rotation: 0, run: true });
  assert.equal(anna.shift!.tray, undefined, "verschüttet");
});
