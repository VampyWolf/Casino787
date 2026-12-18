import assert from "node:assert/strict";
import test from "node:test";
import { BAR, BLACKJACK, CABINETS, DECOR, DUEL_TABLE, footprint, LAMPS, PLANTS, ROOM_PLANTS, ROULETTE, SEATS, SHOP, SLOT_MACHINES, type Box } from "../shared/world.ts";

const overlap = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 0.02 && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 - 0.02;

test("kein Möbelstück steht im anderen", () => {
  const solid = DECOR.filter((item) => item.solid);
  const things: [string, Box][] = [
    ["Theke", BAR], ["Shop", SHOP], ["Blackjack", BLACKJACK], ["Roulette", ROULETTE], ["Duell", DUEL_TABLE],
    ...CABINETS.map((box, i): [string, Box] => [`Schrank ${i}`, box]),
    ...PLANTS.map((box, i): [string, Box] => [`Pflanze ${i}`, box]),
    ...ROOM_PLANTS.map((box, i): [string, Box] => [`Raumpflanze ${i}`, box]),
    ...LAMPS.map((box, i): [string, Box] => [`Lampe ${i}`, box]),
    ...SEATS.map((box, i): [string, Box] => [`Hocker ${i}`, box]),
    ...SLOT_MACHINES.map((box, i): [string, Box] => [`Automat ${i}`, box]),
    ...solid.map((item, i): [string, Box] => [`${item.model} ${i} (${item.x}, ${item.z})`, footprint(item)]),
  ];
  const clashes: string[] = [];
  for (let i = 0; i < things.length; i++) {
    for (let j = i + 1; j < things.length; j++) if (overlap(things[i][1], things[j][1])) clashes.push(`${things[i][0]} / ${things[j][0]}`);
  }
  assert.deepEqual(clashes, []);
});
