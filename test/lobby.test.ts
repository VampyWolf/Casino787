import assert from "node:assert/strict";
import { test } from "node:test";
import { createLobby, MAX_PLAYERS } from "../client/src/net/lobby.ts";

test("Gastgeber nimmt Spieler auf und entfernt sie", () => {
  const lobby = createLobby(undefined, undefined, undefined, 0, false);
  for (let i = 0; i < MAX_PLAYERS; i++) assert.equal(lobby.join(`p${i}`, "  Anna  "), true);
  assert.equal(lobby.join("zu-viel", "Ben"), false);
  assert.equal(lobby.players.p0.name, "Anna");
  lobby.remove("p0");
  assert.equal(lobby.join("zu-viel", 42), true);
  assert.equal(lobby.players["zu-viel"].name, "Gast");
});

test("Gastgeber lehnt Teleportieren und zu schnelles Laufen ab", () => {
  let time = 0;
  const lobby = createLobby(() => time, undefined, undefined, 0, false);
  lobby.join("a", "Anna");
  const { x, z } = lobby.players.a;
  assert.equal(lobby.move("a", { x: x + 0.3, z, rotation: 0 }), true);
  assert.equal(lobby.move("a", { x: x + 8, z, rotation: 0 }), false);
  time = 100;
  assert.equal(lobby.move("a", { x: x + 0.7, z, rotation: 0 }), true);
  assert.equal(lobby.move("a", { x: Number.NaN, z, rotation: 0 }), false);
});

test("die gewählte Figur wird übernommen, Unbekanntes wird ersetzt", () => {
  const lobby = createLobby(undefined, undefined, undefined, 0, false);
  lobby.join("a", "Anna", "male-c");
  lobby.join("b", "Ben", "../geheim");
  assert.equal(lobby.players.a.character, "male-c");
  assert.equal(lobby.players.b.character, "female-a");
});
