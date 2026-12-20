import assert from "node:assert/strict";
import test from "node:test";
import { ACHIEVEMENTS, ACHIEVEMENT_IDS, NO_STATS, isSecret, reached, type Standing } from "../shared/achievements.ts";
import { CHAT_PAUSE_MS, CHAT_SHOWN_MS, MAX_CHAT, cleanChat } from "../shared/chat.ts";
import { SEGMENTS, dailyBase, dayBefore, dayKey, isReady, pickSegment, spinDaily, streakFactor } from "../shared/daily.ts";
import { createLobby } from "../client/src/net/lobby.ts";
import { clean, progressOf } from "../client/src/net/save.ts";
import { rank } from "../client/src/ranking.ts";
import { DEFAULTS, LIMITS, sanitize } from "../client/src/settings.ts";
import { SKILLS } from "../shared/slots.ts";
import { SLOT_MACHINES } from "../shared/world.ts";

const clock = (start = Date.parse("2026-12-20T10:00:00Z")) => {
  let time = start;
  return { now: () => time, advance: (ms: number) => void (time += ms) };
};
const standing = (extra: Partial<Standing> = {}): Standing => ({ money: 100, skills: {}, unlocked: {}, artifacts: { owned: {}, equipped: [] }, stats: { ...NO_STATS }, dailyStreak: 0, ...extra });

test("Chat: Steuerzeichen raus, Länge begrenzt, Leeres gibt es nicht", () => {
  assert.equal(cleanChat("  Hallo \n\t  Welt\u0007 "), "Hallo Welt");
  assert.equal(cleanChat("x".repeat(500))!.length, MAX_CHAT);
  assert.equal(cleanChat("   \n "), undefined);
  assert.equal(cleanChat(42), undefined);
  assert.equal(cleanChat("a\u202eb"), "a b", "Umkehr der Schreibrichtung wird entfernt");
});

test("Chat beim Gastgeber: Pause, Anzeige verschwindet, Zähler läuft", () => {
  const time = clock();
  const lobby = createLobby(time.now);
  lobby.join("a", "Anna");
  assert.ok(lobby.chat("a", "Hallo!"));
  assert.equal(lobby.players.a.say?.text, "Hallo!");
  assert.ok(!lobby.chat("a", "gleich nochmal"), "zu schnell");
  assert.equal(lobby.players.a.say?.text, "Hallo!");
  time.advance(CHAT_PAUSE_MS);
  assert.ok(lobby.chat("a", "Jetzt geht es"));
  assert.equal(lobby.players.a.say?.seq, 2);
  assert.ok(!lobby.chat("nobody", "x"));
  time.advance(CHAT_SHOWN_MS);
  assert.ok(lobby.tick());
  assert.equal(lobby.players.a.say, undefined);
  assert.equal(lobby.players.a.stats.chats, 2);
});

test("Tagesrad: Berliner Tag, Folge, einmal pro Tag", () => {
  assert.equal(dayKey(Date.parse("2026-12-20T22:59:00Z")), "2026-12-20");
  assert.equal(dayKey(Date.parse("2026-12-20T23:01:00Z")), "2026-12-21", "nach Mitternacht in Berlin");
  assert.equal(dayBefore("2027-01-01"), "2026-12-31");
  assert.equal(dayBefore("2026-03-29"), "2026-03-28");
  const noon = Date.parse("2026-12-20T11:00:00Z");
  const first = spinDaily(undefined, 5_000, noon, () => 0)!;
  assert.deepEqual(first.daily, { day: "2026-12-20", streak: 1 });
  assert.equal(spinDaily(first.daily, 5_000, noon + 3_600_000, () => 0), undefined, "heute schon gedreht");
  const next = spinDaily(first.daily, 5_000, noon + 86_400_000, () => 0)!;
  assert.equal(next.daily.streak, 2);
  const missed = spinDaily(first.daily, 5_000, noon + 3 * 86_400_000, () => 0)!;
  assert.equal(missed.daily.streak, 1, "ein Tag ausgelassen, Folge beginnt neu");
  assert.ok(isReady(first.daily, noon + 86_400_000) && !isReady(first.daily, noon));
});

test("Tagesrad: Beträge und Gewichte", () => {
  assert.equal(dailyBase(0), 1_000);
  assert.equal(dailyBase(100_000), 2_000);
  assert.equal(dailyBase(1e9), 100_000);
  assert.equal(streakFactor(1), 1);
  assert.ok(Math.abs(streakFactor(7) - 1.6) < 1e-9);
  assert.ok(Math.abs(streakFactor(20) - 1.6) < 1e-9);
  assert.equal(pickSegment(() => 0), 0);
  assert.equal(pickSegment(() => 0.999999), SEGMENTS.length - 1);
  const noon = Date.parse("2026-12-20T11:00:00Z");
  const jackpot = spinDaily(undefined, 0, noon, () => 0.999999)!;
  assert.equal(jackpot.result.prize, 10_000, "×10 auf 1.000");
  // Über viele Würfe zahlt das Rad im Mittel weniger als das Doppelte des Grundbetrags.
  let sum = 0;
  for (let i = 0; i < 10_000; i++) sum += spinDaily(undefined, 0, noon, () => (i + 0.5) / 10_000)!.result.prize;
  assert.ok(sum / 10_000 > 1_000 && sum / 10_000 < 2_000, String(sum / 10_000));
});

test("Tagesrad beim Gastgeber: einmal, mit Geld, bereit am nächsten Tag", () => {
  const time = clock();
  const lobby = createLobby(time.now, () => 0);
  lobby.join("a", "Anna");
  assert.ok(lobby.players.a.dailyReady);
  const money = lobby.players.a.money;
  const result = lobby.claimDaily("a")!;
  assert.equal(result.index, 0);
  assert.equal(lobby.players.a.money, money + result.prize + ACHIEVEMENTS.tagesglueck.reward);
  assert.ok(!lobby.players.a.dailyReady);
  assert.equal(lobby.claimDaily("a"), undefined);
  time.advance(24 * 3_600_000);
  assert.ok(lobby.tick());
  assert.ok(lobby.players.a.dailyReady);
  assert.equal(lobby.claimDaily("a")!.streak, 2);
  assert.equal(lobby.players.a.stats.days, 2);
});

test("Erfolge: einmal gutgeschrieben, mit Belohnung", () => {
  assert.deepEqual(reached(standing(), {}), []);
  assert.deepEqual(reached(standing({ stats: { ...NO_STATS, spins: 1 } }), {}), ["erster-dreh"]);
  assert.deepEqual(reached(standing({ stats: { ...NO_STATS, spins: 1 } }), { "erster-dreh": true }), []);
  const rich = reached(standing({ money: 2_000_000 }), {});
  assert.ok(rich.includes("millionaer"));
  for (const id of ACHIEVEMENT_IDS) assert.ok(ACHIEVEMENTS[id].reward > 0 && ACHIEVEMENTS[id].goal > 0, id);
});

test("Erfolge beim Gastgeber: Skill, Chat und Dreh lösen aus, jeder nur einmal", () => {
  const time = clock();
  const lobby = createLobby(time.now, () => 0.9999, undefined, 1_000);
  lobby.join("a", "Anna");
  const player = lobby.players.a;
  // Wer weniger als 1.000 hat, bekommt im Test 1.000; „Aufrüster“ gibt es beim ersten Skill.
  const before = player.money;
  const cost = SKILLS.presse.costs[0];
  lobby.buy("a", "presse");
  assert.ok(player.achievements.aufruesten);
  assert.equal(player.money, before - cost + ACHIEVEMENTS.aufruesten.reward);
  const after = player.money;
  lobby.buy("a", "presse");
  assert.equal(player.money, after - SKILLS.presse.costs[1], "kein zweites Mal Belohnung");
  for (let i = 0; i < 10; i++) {
    time.advance(CHAT_PAUSE_MS);
    lobby.chat("a", `Nachricht ${i}`);
  }
  assert.ok(player.achievements.plaudertasche);
  // Ein Dreh an der Maschine zählt für „Erster Dreh“.
  Object.assign(player, { x: SLOT_MACHINES[0].x, z: SLOT_MACHINES[0].z + 1.1 });
  time.advance(5_000);
  const result = lobby.spin("a", 10);
  assert.ok(!("error" in result), JSON.stringify(result));
  assert.ok(player.achievements["erster-dreh"]);
  assert.equal(player.stats.spins, 1);
});

test("Spielstand: neue Felder werden gespeichert und streng geprüft", () => {
  const time = clock();
  const lobby = createLobby(time.now, () => 0);
  lobby.join("a", "Anna");
  lobby.claimDaily("a");
  const saved = JSON.parse(JSON.stringify(progressOf("a", lobby.players.a, lobby.duel)));
  const back = clean(saved)!;
  assert.deepEqual(back.daily, lobby.players.a.daily);
  assert.equal(back.stats!.days, 1);
  assert.ok(back.achievements!.tagesglueck);
  const dirty = clean({ money: 5, stats: { spins: -4, best: "x", unbekannt: 9 }, achievements: { tagesglueck: true, erfunden: true, treffer: "ja" }, daily: { day: "gestern", streak: 3 } })!;
  assert.equal(dirty.stats!.spins, 0);
  assert.equal(dirty.stats!.best, 0);
  assert.deepEqual(dirty.achievements, { tagesglueck: true });
  assert.equal(dirty.daily, undefined);
  assert.deepEqual(clean({ money: 5 })!.stats, NO_STATS, "alte Spielstände starten mit leeren Zählern");
});

test("Einstellungen: ungültige Werte fallen auf den Standard zurück, Grenzen gelten", () => {
  assert.deepEqual(sanitize(undefined), DEFAULTS);
  assert.deepEqual(sanitize("quatsch"), DEFAULTS);
  assert.equal(sanitize({ volume: 7 }).volume, 1);
  assert.equal(sanitize({ volume: -1 }).volume, 0);
  assert.equal(sanitize({ volume: Number.NaN }).volume, DEFAULTS.volume);
  assert.equal(sanitize({ sensitivity: "hoch" }).sensitivity, DEFAULTS.sensitivity);
  assert.equal(sanitize({ sensitivity: 99 }).sensitivity, LIMITS.sensitivity[1]);
  assert.equal(sanitize({ distance: 1 }).distance, LIMITS.distance[0]);
  assert.equal(sanitize({ quality: "ultra" }).quality, DEFAULTS.quality);
  assert.equal(sanitize({ quality: "niedrig" }).quality, "niedrig");
  assert.equal(sanitize({ chat: false }).chat, false);
  assert.equal(sanitize({ chat: "nein" }).chat, true, "nur ein echtes false schaltet den Chat ab");
  assert.equal(sanitize({ calm: 1 }).calm, false);
  assert.equal(sanitize({ fps: true }).fps, true);
});

test("Rangliste: nach Guthaben, bei Gleichstand nach Name, mit Erfolgen", () => {
  const time = clock();
  const lobby = createLobby(time.now, () => 0, undefined, 0, false);
  lobby.join("a", "Zora");
  lobby.join("b", "Anton");
  lobby.join("c", "Mia");
  lobby.players.a.money = 500;
  lobby.players.b.money = 500;
  lobby.players.c.money = 900;
  lobby.players.c.achievements = { treffer: true, jackpot: true };
  lobby.players.c.stats.best = 12_000;
  const rows = rank(lobby.players);
  assert.deepEqual(rows.map((row) => row.name), ["Mia", "Anton", "Zora"]);
  assert.equal(rows[0].achievements, 2);
  assert.equal(rows[0].best, 12_000);
});

test("Geheime Erfolge sind als solche markiert", () => {
  assert.ok(isSecret("ueberlebender"));
  assert.ok(!isSecret("erster-dreh"));
  const secrets = ACHIEVEMENT_IDS.filter(isSecret);
  assert.deepEqual(secrets, ["ueberlebender"]);
});
