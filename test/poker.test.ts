import assert from "node:assert/strict";
import test from "node:test";
import { createLobby, type PokerAction } from "../client/src/net/lobby.ts";
import type { Card } from "../shared/blackjack.ts";
import { BASE_PAY, evaluate, isJoker, mayGamble, pokerDeck, pokerPay, suggestHold, type PokerCard } from "../shared/poker.ts";
import { POKER_SKILLS } from "../shared/pokerskills.ts";
import { SKILLS, type SkillId } from "../shared/slots.ts";
import { roomOfSkill } from "../shared/tableskills.ts";
import { POKER, ROOMS, ROOM_LIST } from "../shared/world.ts";

const c = (rank: Card["rank"], suit: Card["suit"] = "herz"): Card => ({ suit, rank });
const joker: PokerCard = { suit: "joker", rank: "joker" };
const spot = { x: POKER.x - 1.4, z: POKER.z };

test("Poker: Hände werden richtig gewertet", () => {
  assert.equal(evaluate([c("10"), c("J"), c("Q"), c("K"), c("A")]), "royal");
  assert.equal(evaluate([c("5"), c("6"), c("7"), c("8"), c("9")]), "strassenflush");
  assert.equal(evaluate([c("A"), c("2"), c("3"), c("4"), c("5")]), "strassenflush", "Ass zählt unten");
  assert.equal(evaluate([c("9"), c("9", "pik"), c("9", "karo"), c("9", "kreuz"), c("2")]), "vierling");
  assert.equal(evaluate([c("9"), c("9", "pik"), c("9", "karo"), c("2", "kreuz"), c("2")]), "haus");
  assert.equal(evaluate([c("2"), c("5"), c("7"), c("9"), c("K")]), "flush");
  assert.equal(evaluate([c("5"), c("6", "pik"), c("7"), c("8"), c("9")]), "strasse");
  assert.equal(evaluate([c("Q"), c("K", "pik"), c("A"), c("2"), c("3")]), "keine", "kein Überlauf über das Ass");
  assert.equal(evaluate([c("4"), c("4", "pik"), c("4", "karo"), c("9", "kreuz"), c("K")]), "drilling");
  assert.equal(evaluate([c("4"), c("4", "pik"), c("9", "karo"), c("9", "kreuz"), c("K")]), "zweipaar");
  assert.equal(evaluate([c("J"), c("J", "pik"), c("9", "karo"), c("3", "kreuz"), c("K")]), "paar");
  assert.equal(evaluate([c("10"), c("10", "pik"), c("9", "karo"), c("3", "kreuz"), c("K")]), "keine", "Zehner zählen erst mit Skill");
  assert.equal(evaluate([c("10"), c("10", "pik"), c("9", "karo"), c("3", "kreuz"), c("K")], { "pk-paar": 1 }), "paar");
  assert.equal(evaluate([c("8"), c("8", "pik"), c("9", "karo"), c("3", "kreuz"), c("K")], { "pk-paar": 2 }), "keine");
  assert.equal(evaluate([c("8"), c("8", "pik"), c("9", "karo"), c("3", "kreuz"), c("K")], { "pk-paar": 3 }), "paar");
});

test("Poker: der Joker ergänzt, was am meisten bringt", () => {
  assert.equal(evaluate([c("10"), c("J"), c("Q"), c("K"), joker]), "royal");
  assert.equal(evaluate([c("5"), c("5", "pik"), c("5", "karo"), c("5", "kreuz"), joker]), "fuenfling");
  assert.equal(evaluate([c("5"), c("5", "pik"), c("9", "karo"), c("2", "kreuz"), joker]), "drilling");
  assert.equal(evaluate([c("2"), c("5"), c("9"), c("K", "pik"), joker]), "paar", "der Joker wird zum Buben-oder-besser-Paar");
  assert.equal(evaluate([c("2"), c("5"), c("9"), c("K"), joker]), "flush");
  assert.equal(BASE_PAY.fuenfling > BASE_PAY.vierling, true);
  const deck = pokerDeck(() => 0.3, { "pk-joker": 1 });
  assert.equal(deck.length, 53);
  assert.equal(deck.filter(isJoker).length, 1);
  assert.equal(pokerDeck(() => 0.3).length, 52);
});

test("Poker: Auszahlung mit Skills", () => {
  assert.equal(pokerPay("keine"), 0);
  assert.equal(pokerPay("paar"), 1);
  assert.equal(pokerPay("royal"), 250);
  assert.equal(pokerPay("paar", { "pk-paarbonus": 2 }), 1.5);
  assert.equal(pokerPay("haus", { "pk-haus": 2 }), 14);
  assert.equal(pokerPay("strassenflush", { "pk-royal": 1 }), 70);
  assert.equal(pokerPay("royal", { "pk-royal": 2 }), 450);
  assert.equal(pokerPay("drilling", { "pk-glanz": 2, "pk-hai": 1 }), 3 * 1.2 * 1.5);
  assert.equal(Math.round(pokerPay("zweipaar", { "pk-serie": 3 }, 2) * 1000) / 1000, 2.48);
  assert.equal(Math.round(pokerPay("zweipaar", { "pk-serie": 3 }, 9) * 1000) / 1000, 3.2, "höchstens fünf Siege zählen");
  assert.equal(pokerPay("paar", { "pk-hai": 1, "pk-koenig": 1, "pk-legende": 1 }), 9);
});

test("Poker-Skills: gültige Vorgänger, der Raum gehört dazu", () => {
  for (const [id, skill] of Object.entries(POKER_SKILLS)) {
    assert.ok(SKILLS[id as SkillId], id);
    assert.equal(roomOfSkill(id), "poker");
    if (skill.needs) assert.ok(skill.needs.startsWith("pk-"), `${id} braucht ${skill.needs}`);
    assert.ok(skill.costs.length > 0 && skill.costs.every((cost, index) => cost > 0 && (index === 0 || cost > skill.costs[index - 1])));
  }
  assert.deepEqual(ROOM_LIST, ["blackjack", "roulette", "poker"]);
  assert.equal(ROOMS.poker.needs, "roulette");
  assert.ok(ROOMS.poker.x - ROOMS.poker.width / 2 > ROOMS.roulette.x + ROOMS.roulette.width / 2, "der Raum überlappt keinen anderen");
});

test("Poker beim Gastgeber: Einsatz, Tausch, Abrechnung", () => {
  let seed = 5;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const lobby = createLobby(() => 1000, random, undefined, 0, false);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  lobby.poker("a", { action: "deal", bet: 10 });
  assert.equal(anna.poker, undefined, "Raum zu");
  anna.unlocked = { blackjack: true, roulette: true, poker: true };
  lobby.poker("a", { action: "deal", bet: 10 });
  assert.equal(anna.poker, undefined, "zu weit weg");
  Object.assign(anna, spot);
  for (const bad of [{ action: "deal", bet: 7 }, { action: "deal", bet: 1000 }, { action: "draw", held: [] }, { action: "gamble", color: "rot" }, null, "x", { action: "deal" }]) {
    lobby.poker("a", bad as unknown as PokerAction);
  }
  assert.equal(anna.poker, undefined);
  assert.equal(anna.money, 100);

  lobby.poker("a", { action: "deal", bet: 10 });
  const first = anna.poker!;
  assert.equal(first.phase, "hold");
  assert.equal(first.cards.length, 5);
  assert.equal(anna.money, 90);
  lobby.poker("a", { action: "deal", bet: 10 });
  assert.equal(anna.money, 90, "kein zweites Geben");
  lobby.poker("a", { action: "draw", held: [true, true, true] } as never);
  lobby.poker("a", { action: "draw", held: [1, 0, 0, 0, 0] } as never);
  assert.equal(anna.poker!.phase, "hold", "ungültige Haltemarken zählen nicht");
  const before = anna.poker!.cards.map((card) => JSON.stringify(card));
  lobby.poker("a", { action: "draw", held: [true, false, true, false, true] });
  const after = anna.poker!;
  assert.equal(after.phase, "result");
  for (const index of [0, 2, 4]) assert.equal(JSON.stringify(after.cards[index]), before[index], "gehaltene Karten bleiben");
  assert.equal(after.win, Math.round(10 * pokerPay(evaluate(after.cards))));
  assert.equal(anna.money, 90 + after.win!);
  lobby.poker("a", { action: "draw", held: [false, false, false, false, false] });
  assert.equal(anna.money, 90 + after.win!, "nach der Abrechnung kein Tausch mehr");
});

test("Poker: das Geld stimmt über viele Hände, mit allen Tricks", () => {
  let seed = 9;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const lobby = createLobby(() => 1000, random, undefined, 0, false);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  anna.unlocked = { blackjack: true, roulette: true, poker: true };
  anna.skills = { "pk-paar": 3, "pk-trost": 2, "pk-glueck": 3, "pk-tausch": 1, "pk-risiko": 3, "pk-joker": 1, "pk-serie": 2 };
  Object.assign(anna, spot);
  let returned = 0;
  let staked = 0;
  for (let round = 0; round < 800; round++) {
    anna.money = 100;
    lobby.poker("a", { action: "deal", bet: 10 });
    let hand = anna.poker!;
    assert.equal(hand.draws, 2);
    const holds = () => hand.cards.map(() => random() < 0.5);
    lobby.poker("a", { action: "draw", held: holds() });
    hand = anna.poker!;
    if (hand.phase === "hold") {
      assert.equal(hand.draws, 1);
      lobby.poker("a", { action: "draw", held: holds() });
      hand = anna.poker!;
    }
    assert.equal(hand.phase, "result");
    assert.equal(hand.cards.length, 5);
    assert.ok(hand.cards.filter(isJoker).length <= 1);
    const keys = hand.cards.filter((card) => !isJoker(card)).map((card) => JSON.stringify(card));
    assert.equal(new Set(keys).size, keys.length, "keine Karte doppelt");
    let win = hand.win!;
    assert.equal(anna.money, 90 + win);
    // Risikoleiter: Gewinn wird verdoppelt oder ist weg, höchstens dreimal
    let steps = 0;
    while (mayGamble(anna.poker, anna.skills)) {
      const stake = anna.poker!.win!;
      lobby.poker("a", { action: "gamble", color: random() < 0.5 ? "rot" : "schwarz" });
      steps++;
      const gamble = anna.poker!.gamble!;
      assert.equal(gamble.step, steps);
      assert.equal(anna.poker!.win, gamble.won ? stake * 2 : 0);
      assert.equal(anna.money, 90 + anna.poker!.win!);
      win = anna.poker!.win!;
    }
    assert.ok(steps <= 3);
    lobby.poker("a", { action: "gamble", color: "rot" });
    assert.equal(anna.money, 90 + win, "nach dem Ende kein Raten mehr");
    returned += win;
    staked += 10;
  }
  assert.ok(returned / staked > 0.3 && returned / staked < 3, `Rückzahlung ${returned / staked}`);
});

test("Poker: ohne Skill kein Raten, ein Tausch, wer geht bekommt abgerechnet", () => {
  const lobby = createLobby(() => 1000, () => 0.42, undefined, 0, false);
  lobby.join("a", "Anna");
  const anna = lobby.players.a;
  anna.unlocked = { blackjack: true, roulette: true, poker: true };
  Object.assign(anna, spot);
  lobby.poker("a", { action: "deal", bet: 10 });
  assert.equal(anna.poker!.draws, 1);
  lobby.poker("a", { action: "draw", held: [false, false, false, false, false] });
  assert.equal(anna.poker!.phase, "result", "ohne Tauschskill ist nach dem ersten Tausch Schluss");
  const win = anna.poker!.win!;
  lobby.poker("a", { action: "gamble", color: "rot" });
  assert.equal(anna.poker!.gamble, undefined);
  assert.equal(anna.money, 90 + win);
  anna.money = 100;
  lobby.poker("a", { action: "deal", bet: 10 });
  assert.equal(anna.money, 90);
  const hand = anna.poker!;
  lobby.remove("a");
  assert.equal(hand.phase, "result", "die offene Hand wurde gewertet");
});

test("Poker: der Haltetipp behält Paare, Vierlinge und fast fertige Royals", () => {
  const keep = (cards: PokerCard[]) => suggestHold(cards, {}).map((held, index) => (held ? index : -1)).filter((index) => index >= 0);
  assert.deepEqual(keep([c("9"), c("9", "pik"), c("2", "karo"), c("5", "kreuz"), c("K")]).sort(), [0, 1]);
  assert.deepEqual(keep([c("K"), c("K", "pik"), c("K", "karo"), c("K", "kreuz"), c("3")]).slice(0, 4), [0, 1, 2, 3]);
  assert.deepEqual(keep([c("10"), c("J"), c("Q"), c("K"), c("3", "pik")]).sort(), [0, 1, 2, 3]);
  assert.deepEqual(keep([c("A"), c("A", "pik"), c("A", "karo"), c("5", "kreuz"), c("7")]).sort(), [0, 1, 2]);
  const hand = [c("9"), c("9", "pik"), c("2", "karo"), c("5", "kreuz"), c("K")];
  assert.deepEqual(suggestHold(hand, {}), suggestHold(hand, {}), "gleiche Hand, gleicher Tipp");
});

test("Poker: Spielstand behält den Raum nur mit dem davor", async () => {
  const { clean } = await import("../client/src/net/save.ts");
  assert.deepEqual(clean({ money: 5, unlocked: { poker: true } })?.unlocked, {});
  assert.deepEqual(clean({ money: 5, unlocked: { blackjack: true, roulette: true, poker: true } })?.unlocked, { blackjack: true, roulette: true, poker: true });
  assert.deepEqual(clean({ money: 5, unlocked: { blackjack: true, poker: true } })?.unlocked, { blackjack: true });
});
