import assert from "node:assert/strict";
import { test } from "node:test";
import { BAR, HALF_WIDTH, isFree, PLAYER_RADIUS, step, SLOT_MACHINES } from "../shared/world.ts";

test("Wände und Theke blockieren", () => {
  assert.equal(isFree({ x: 0, z: 3 }), true);
  assert.equal(isFree(SLOT_MACHINES[0]), false);
  assert.equal(isFree({ x: HALF_WIDTH, z: 0 }), false);
  assert.equal(isFree({ x: BAR.x, z: BAR.z }), false);
});

test("an der Wand gleitet man entlang", () => {
  const start = { x: HALF_WIDTH - PLAYER_RADIUS, z: 0 };
  assert.deepEqual(step(start, 0.5, 0.5), { x: start.x, z: 0.5 });
});
