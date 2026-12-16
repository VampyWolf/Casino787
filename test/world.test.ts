import assert from "node:assert/strict";
import { test } from "node:test";
import { HALF_WIDTH, isFree, OBSTACLES, PLAYER_RADIUS, step } from "../shared/world.ts";

test("Wände und Tische blockieren", () => {
  assert.equal(isFree({ x: 0, z: 0 }), true);
  assert.equal(isFree({ x: HALF_WIDTH, z: 0 }), false);
  assert.equal(isFree({ x: OBSTACLES[0].x, z: OBSTACLES[0].z }), false);
});

test("an der Wand gleitet man entlang", () => {
  const start = { x: HALF_WIDTH - PLAYER_RADIUS, z: 0 };
  assert.deepEqual(step(start, 0.5, 0.5), { x: start.x, z: 0.5 });
});
