import assert from "node:assert/strict";
import test from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import { clean } from "../client/src/net/save.ts";
import { inEffect, payoutRate, weightsFor } from "../shared/slots.ts";

test("inEffect stellt Skills mit Stufen herunter, aber keine Meilensteine", () => {
  const skills = { "glocke-oft": 3, "glocke-sog": 2, presse: 2, goldrausch: 1 };
  assert.deepEqual(inEffect(skills, { "glocke-oft": 1, "glocke-sog": 0, presse: 0, goldrausch: 0 }), { "glocke-oft": 1, "glocke-sog": 0, presse: 0, goldrausch: 1 });
  assert.equal(weightsFor(inEffect(skills, { "glocke-oft": 0 })).glocke, weightsFor({}).glocke);
  assert.notEqual(payoutRate(inEffect(skills, { "glocke-sog": 0 })), payoutRate(skills));
});

test("Gastgeber: Stufe einstellen, ausschalten, wieder anschalten, Kauf wirkt voll", () => {
  const lobby = createLobby(undefined, undefined, undefined, 0, false);
  lobby.join("a", "Anna");
  const player = lobby.players.a;
  player.money = 1_000_000;
  lobby.buy("a", "kirsche-oft");
  lobby.buy("a", "kirsche-oft");
  lobby.tune("a", "kirsche-oft", 0);
  assert.deepEqual(player.tuned, { "kirsche-oft": 0 });
  lobby.tune("a", "kirsche-oft", 5);
  lobby.tune("a", "einsatz", 0);
  assert.deepEqual(player.tuned, { "kirsche-oft": 0 });
  lobby.tune("a", "kirsche-oft", 1);
  assert.deepEqual(player.tuned, { "kirsche-oft": 1 });
  lobby.tune("a", "kirsche-oft", 2);
  assert.deepEqual(player.tuned, {});
  lobby.tune("a", "kirsche-oft", 0);
  lobby.buy("a", "kirsche-oft");
  assert.deepEqual(player.tuned, {});
  assert.equal(player.skills["kirsche-oft"], 3);
});

test("Spielstand: Einstellung bleibt, Unsinn fliegt raus", () => {
  const saved = clean({ money: 5, skills: { "stern-sog": 2, presse: 1, einsatz: 1 }, tuned: { "stern-sog": 1, einsatz: 0, "gibts-nicht": 1, "kirsche-oft": 2 }, artifacts: {} });
  assert.deepEqual(saved?.tuned, { "stern-sog": 1 });
});

test("Auch Magnet und Tisch-Skills lassen sich herunterstellen, Meilensteine nicht", async () => {
  const { isTunable } = await import("../shared/slots.ts");
  for (const id of ["magnet", "chance", "presse", "bj-bonus", "rl-farbe"]) assert.equal(isTunable(id), true, id);
  for (const id of ["goldrausch", "bj-hai", "einsatz", "gross", "auto", "nix"]) assert.equal(isTunable(id), false, id);
});
