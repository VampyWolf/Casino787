import assert from "node:assert/strict";
import { test } from "node:test";
import { mixFactor } from "../shared/artifacts.ts";
import { BRANCHES, multiplier, payoutRate, pullChance, SKILLS, weightsFor, WEIGHTS, type Skills } from "../shared/slots.ts";
import { CABINETS, isFree, LAMPS, PLANTS } from "../shared/world.ts";

test("Symbol-Äste: öffnen stufenweise, machen häufiger, ziehen nach und zahlen Paare", () => {
  assert.equal(SKILLS["kirsche-oft"].needs, undefined);
  assert.equal(SKILLS["stern-oft"].needs, "fieber");
  assert.equal(SKILLS["sieben-oft"].needs, "sternstunde");
  assert.equal(BRANCHES.length, 6);
  assert.equal(weightsFor({ "kirsche-oft": 2 }).kirsche, WEIGHTS.kirsche * 1.1);
  assert.equal(pullChance("glocke", { "glocke-sog": 2 }), 0.08);
  assert.equal(multiplier(["stern", "diamant", "stern"]), 0);
  assert.equal(multiplier(["stern", "diamant", "stern"], { "stern-zahlt": 2 }), 3);
  assert.equal(multiplier(["kirsche", "kirsche", "kirsche"], { "kirsche-zahlt": 1 }), 12.5);
  // Jeder Ast lohnt sich: Voll ausgebaut kommt mehr zurück als ohne.
  for (const [symbol] of BRANCHES) {
    const full: Skills = { [`${symbol}-oft`]: 3, [`${symbol}-sog`]: 2, [`${symbol}-zahlt`]: 2 };
    assert.ok(payoutRate(full) > payoutRate({}), symbol);
  }
});

test("Gemischte Paare zahlen nur mit dem passenden Artefakt", () => {
  assert.equal(mixFactor([], ["kirsche", "zitrone", "stern"]), 0);
  assert.equal(mixFactor(["obstsalat", "obstsalat"], ["kirsche", "zitrone", "stern"]), 2);
  assert.equal(mixFactor(["zuckerdiamant"], ["diamant", "stern", "zitrone"]), 5);
  assert.equal(mixFactor(["sternenlaeuten"], ["glocke", "glocke", "kirsche"]), 0);
});

test("Durch Schränke, Pflanzen und Lampen läuft man nicht", () => {
  for (const box of [...CABINETS, ...PLANTS, ...LAMPS]) assert.ok(!isFree(box), `${box.x}/${box.z}`);
});
