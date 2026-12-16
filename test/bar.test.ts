import assert from "node:assert/strict";
import { test } from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import { DRINKS, NEXT_GUEST_MS, TIP_WITHIN_MS, type Drink } from "../shared/bar.ts";
import { BAR, isFree, SEATS } from "../shared/world.ts";

const behindBar = (seat: number) => ({ x: SEATS[seat].x, z: BAR.z - BAR.depth / 2 - 0.5 });

function setup() {
  const clock = { time: 1000 };
  const lobby = createLobby(() => clock.time, () => 0);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  Object.assign(anna, behindBar(0));
  const mix = (drink: Drink, shaken = true) => lobby.mix("a", { drink, ingredients: [...DRINKS[drink]], shaken });
  const orderAt = (seat: number) => lobby.guests[seat]!.drink;
  return { lobby, anna, clock, mix, orderAt };
}

test("hinter der Bar und vor den Hockern kann man stehen", () => {
  SEATS.forEach((_, seat) => assert.ok(isFree(behindBar(seat))));
});

test("jeder richtige Drink wird sofort bezahlt, Schluss ist jederzeit", () => {
  const { lobby, anna, mix, orderAt } = setup();
  lobby.startShift("a");
  const start = anna.money;
  mix(orderAt(0));
  lobby.serve("a", 0);
  assert.equal(anna.money - start, 15);
  assert.equal(lobby.guests[0], null);
  lobby.endShift("a");
  assert.equal(anna.shift, undefined);
  assert.equal(anna.money - start, 15);
});

test("neue Gäste kommen nach, wer lange wartet, gibt kein Trinkgeld", () => {
  const { lobby, anna, clock, mix, orderAt } = setup();
  lobby.startShift("a");
  mix(orderAt(0), false);
  lobby.serve("a", 0);
  assert.equal(lobby.tick(), false);
  clock.time += NEXT_GUEST_MS;
  assert.equal(lobby.tick(), true);
  assert.ok(lobby.guests[0]);
  clock.time += TIP_WITHIN_MS + 1;
  const before = anna.money;
  mix(orderAt(0), false);
  lobby.serve("a", 0);
  assert.equal(anna.money - before, 10);
});

test("ohne Schicht, falsches Rezept, falsches Getränk und Rennen zählen nicht", () => {
  const { lobby, anna, mix, orderAt } = setup();
  mix(orderAt(0));
  assert.equal(anna.shift, undefined);
  lobby.startShift("a");
  lobby.mix("a", { drink: "Mojito", ingredients: ["Minze", "Rum", "Limette"], shaken: true });
  assert.equal(anna.shift!.tray, undefined, "falsche Reihenfolge");

  const wrong = (Object.keys(DRINKS) as Drink[]).find((drink) => drink !== orderAt(0))!;
  mix(wrong);
  lobby.serve("a", 0);
  assert.equal(anna.shift!.earned, 0);
  assert.ok(lobby.guests[0], "der Gast wartet weiter");

  mix(orderAt(0));
  lobby.move("a", { x: anna.x, z: anna.z, rotation: 0, run: true });
  assert.equal(anna.shift!.tray, undefined, "verschüttet");
});
