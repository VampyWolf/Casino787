import assert from "node:assert/strict";
import test from "node:test";
import { messageOf, totalOf, windowOf } from "../scripts/bericht.ts";

test("Zeitraum: auf volle Stunden gerundet", () => {
  const window = windowOf(new Date("2026-12-18T14:42:10.500Z"), 3);
  assert.deepEqual(window, { start: "2026-12-18T11:00:00Z", end: "2026-12-18T14:00:00Z" });
});

test("Antwort von GoatCounter lesen, fremde Antworten abweisen", () => {
  assert.deepEqual(totalOf({ total: 5, total_events: 2 }), { pages: 5, events: 2 });
  assert.deepEqual(totalOf({ total_events: 3 }), { pages: 0, events: 3 });
  assert.equal(totalOf({ fehler: "x" }), null);
  assert.equal(totalOf(null), null);
});

test("Ohne Spielstarts gibt es keinen Bericht", () => {
  const window = windowOf(new Date("2026-12-18T14:00:00Z"), 3);
  assert.equal(messageOf({ visits: 40, started: 0 }, window, 3, "VampyWolf"), null);
  assert.ok(messageOf({ visits: 40, started: 0 }, window, 3, "VampyWolf", true), "Probelauf sendet immer");
  const text = messageOf({ visits: 40, started: 6 }, window, 3, "VampyWolf")!;
  assert.match(text, /^@VampyWolf /);
  assert.match(text, /\*\*6\*\*/);
  assert.match(text, /40 Besuche/);
});
