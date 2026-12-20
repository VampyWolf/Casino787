import assert from "node:assert/strict";
import { test } from "node:test";
import { createLobby } from "../client/src/net/lobby.ts";
import { clean, type Progress, type Store } from "../client/src/net/save.ts";
import {
  ARTIFACTS, ARTIFACT_IDS, CHESTS, equip, openChest, resolveStats, riskBets, unequip, type ArtifactId, type ChestId, type Collection,
} from "../shared/artifacts.ts";
import { SHOP, SLOT_MACHINES } from "../shared/world.ts";

const atMachine = { x: SLOT_MACHINES[0].x + 1.2, z: SLOT_MACHINES[0].z };
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} statt ${b}`);
const memory = () => {
  const data = new Map<string, string>();
  const store: Store = {
    load: (key) => (data.has(key) ? clean(JSON.parse(data.get(key)!)) : undefined),
    save: (key, progress: Progress) => void data.set(key, JSON.stringify(progress)),
  };
  return store;
};

test("fünf Plätze, nur vorhandene Kopien, nur ein geheimes", () => {
  const collection: Collection = { owned: { kleeblatt: 6, auge: 1, spiegel: 1 }, equipped: [] };
  assert.ok(equip(collection, "auge"));
  assert.ok(!equip(collection, "spiegel"), "zweites geheimes");
  assert.ok(!equip(collection, "lupe"), "nicht im Besitz");
  for (let i = 0; i < 4; i++) assert.ok(equip(collection, "kleeblatt"));
  assert.ok(!equip(collection, "kleeblatt"), "kein Platz");
  unequip(collection, "auge");
  assert.ok(equip(collection, "spiegel"));
});

test("Verstärker wirken auf andere, nicht auf sich selbst", () => {
  near(resolveStats(["kleeblatt", "lupe"], () => 0).luck, 0.02 * 1.2);
  near(resolveStats(["kleeblatt", "echo"], () => 0).luck, 0.02 * 2 + 0.02);
  near(resolveStats(["kleeblatt", "echo"], () => 0.9).luck, 0.02 + 0.02);
  near(resolveStats(["saurewette", "wuerfel"], () => 0).zitrone, 0.6);
  near(resolveStats(["kleeblatt", "wuerfel"], () => 0).luck, 0.02);
  near(resolveStats(["auge", "hufeisen"], () => 0).payout, 0.3 + 0.03 * 1.5);
  assert.equal(riskBets(["saurewette", "wuerfel"], ["sieben", "sieben", "stern"]), 10);
  assert.equal(riskBets(["saurewette"], ["sieben", "sieben", "sieben"]), 0);
});

test("jede Truhe liefert nur ihre Arten, jedes Artefakt ist erreichbar", () => {
  const found = new Set<string>();
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const chest of Object.keys(CHESTS) as ChestId[]) {
    for (let i = 0; i < 3000; i++) {
      const id = openChest(chest, random);
      assert.ok(CHESTS[chest].odds[ARTIFACTS[id].kind], `${id} aus ${chest}`);
      found.add(id);
    }
  }
  assert.equal(found.size, ARTIFACT_IDS.length);
});

test("Truhe kaufen, ausrüsten und die Wirkung an der Maschine", () => {
  let time = 0;
  let value = 0;
  const lobby = createLobby(() => (time += 2000), () => value, undefined, 0, false);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  assert.equal(lobby.buyChest("a", "holz"), undefined, "zu teuer");
  anna.money = 1000;
  assert.equal(lobby.buyChest("a", "holz"), undefined, "nicht am Stand");
  Object.assign(anna, { x: SHOP.x, z: SHOP.z - 1 });
  assert.equal(lobby.buyChest("a", "holz"), "kleeblatt");
  assert.equal(anna.money, 750);
  lobby.wear("a", "hufeisen", true);
  assert.deepEqual(anna.artifacts.equipped, []);
  anna.artifacts.owned.heisseseisen = 1;
  lobby.wear("a", "heisseseisen", true);
  Object.assign(anna, atMachine, { luck: 0 });
  value = 0.999999; // drei Siebenen
  const win = lobby.spin("a", 10);
  assert.ok(!("error" in win) && win.win === 1875);

  // Zwei Sterne: Niete, und das Heiße Eisen kostet 4 Einsätze.
  const rolls = [0.7, 0.7, 0];
  let index = 0;
  const risky = createLobby(() => (time += 2000), () => rolls[index++ % 3], undefined, 0, false);
  risky.join("b", "Ben");
  Object.assign(risky.players.b, atMachine, { luck: 0, money: 30 });
  risky.players.b.artifacts = { owned: { heisseseisen: 1 }, equipped: ["heisseseisen"] };
  const loss = risky.spin("b", 10);
  assert.ok(!("error" in loss) && loss.penalty === 20 && loss.money === 0, JSON.stringify(loss));
});

test("Fortschritt bleibt, pro Schlüssel und nie doppelt", () => {
  const store = memory();
  const first = createLobby(Date.now, Math.random, store, 0, false);
  first.join("a", "Anna", "male-a", "schluessel");
  first.players.a.money = 999;
  first.players.a.skills = { presse: 1 };
  first.players.a.artifacts = { owned: { lupe: 2 }, equipped: ["lupe"] };
  first.remove("a");

  const later = createLobby(Date.now, Math.random, store, 0, false);
  later.join("b", "Anna", "male-a", "schluessel");
  later.join("c", "Zweiter Tab", "male-a", "schluessel");
  assert.equal(later.players.b.money, 999);
  assert.deepEqual(later.players.b.artifacts, { owned: { lupe: 2 }, equipped: ["lupe"] });
  assert.equal(later.players.c.money, 100);
});

test("kaputte Spielstände werden bereinigt", () => {
  assert.equal(clean("quatsch"), undefined);
  const data = clean({ money: -5, skills: { presse: 99, weg: 1 }, artifacts: { owned: { alt: 1 }, equipped: ["auge"] } })!;
  assert.deepEqual([data.money, data.skills, data.artifacts], [0, { presse: 2 }, { owned: {}, equipped: [] }]);
});

test("von jeder Art gibt es zehn, jedes hat ein Icon, jede Wirkung ist gültig", async () => {
  const { existsSync } = await import("node:fs");
  const count: Record<string, number> = {};
  for (const id of ARTIFACT_IDS) {
    const artifact = ARTIFACTS[id];
    count[artifact.kind] = (count[artifact.kind] ?? 0) + 1;
    assert.ok(existsSync(new URL(`../client/public/icons/${id}.svg`, import.meta.url)), `Icon für ${id}`);
    assert.ok(artifact.stats || artifact.boost || artifact.mix || artifact.risk, `${id} hat eine Wirkung`);
    for (const value of Object.values(artifact.stats ?? {})) assert.ok(value > 0 && value <= 1);
  }
  assert.deepEqual(count, { gewoehnlich: 10, episch: 10, riskant: 10, legendaer: 10, geheim: 10, bar: 10 });
  // Wer riskiert, bekommt dafür etwas: jedes riskante Artefakt hat Vorteile.
  for (const id of ARTIFACT_IDS.filter((other) => ARTIFACTS[other].kind === "riskant")) assert.ok(ARTIFACTS[id].risk && ARTIFACTS[id].stats, id);
});

test("neue Werte: Symbole, Nieten-Rückgabe, Kombo-Zuschlag, Shaken und Serie", () => {
  const stats = resolveStats(["glockenklang", "sparschwein", "kombokompass", "ruehrloeffel", "metronom"], () => 1);
  near(stats.glocke, 0.1);
  near(stats.back, 0.02);
  near(stats.comboBoost, 0.25);
  near(stats.shake, 0.5);
  near(stats.comboTime, 0.5);
  // Spinnennetz verdoppelt gewöhnliche Artefakte, Sanduhr stärkt epische
  near(resolveStats(["spinnennetz", "glitzerstein"], () => 1).diamant, 0.16);
  near(resolveStats(["sanduhr", "kristallkugel"], () => 1).luck, 0.02 + 0.05 * 1.3);
  assert.equal(riskBets(["feuerkirsche"], ["kirsche", "kirsche", "stern"]), 3);
});

test("Nieten-Rückgabe und Kombo-Zuschlag der Artefakte wirken an der Maschine", () => {
  const spinWith = (equipped: ArtifactId[], skills: object, numbers: number[]) => {
    let time = 0;
    const queue = [...numbers];
    const lobby = createLobby(() => (time += 2000), () => queue.shift() ?? 0.5, undefined, 0, false);
    lobby.join("a", "Anna");
    const anna = lobby.players.a;
    Object.assign(anna, atMachine, { money: 1000, luck: 0, skills: { einsatz: 3, ...skills } });
    anna.artifacts = { owned: Object.fromEntries(equipped.map((id) => [id, 1])), equipped };
    return lobby.spin("a", 100);
  };
  // Kirsche, Zitrone, Glocke: eine Niete
  const blank = [0.1, 0.3, 0.6];
  const plain = spinWith([], {}, blank);
  assert.ok(!("error" in plain) && plain.win === 0);
  const back = spinWith(["zinsschein"], {}, blank);
  assert.ok(!("error" in back) && back.win === 8, "8 % zurück");
  // Kirsche, Diamant, Glocke: Kombo Kirsche + Diamant, sonst nichts
  const combo = [0.1, 0.85, 0.6];
  const without = spinWith([], { "komb-kd": 1 }, combo);
  assert.ok(!("error" in without) && without.win === 25 && without.combo === 25);
  const boosted = spinWith(["schatzkarte"], { "komb-kd": 1 }, combo);
  assert.ok(!("error" in boosted) && boosted.combo === 50, "Schatzkarte verdoppelt den Zuschlag");
});
