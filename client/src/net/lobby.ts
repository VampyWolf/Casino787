// Spielregeln, die nur beim Gastgeber laufen. Kennt weder Netzwerk noch Grafik.
import { num } from "../../../shared/format.ts";
import { ACHIEVEMENTS, NO_STATS, reached, type Earned, type Stats } from "../../../shared/achievements.ts";
import { CHAT_PAUSE_MS, CHAT_SHOWN_MS, cleanChat, type Say } from "../../../shared/chat.ts";
import { isReady, spinDaily, type Daily, type DailyResult } from "../../../shared/daily.ts";
import {
  CHESTS, equip, mixFactor, openChest, resolveStats, riskBets, unequip, type ArtifactId, type ChestId, type Collection,
} from "../../../shared/artifacts.ts";
import { blackjackPayout, dealerDraws, handValue, isBlackjack, shuffledDeck, type Card } from "../../../shared/blackjack.ts";
import { FIELDS, fieldKey, roulettePayout, spinRoulette, type Placed } from "../../../shared/roulette.ts";
import { dealHand, drawCards, evaluate, gambleCard, mayGamble, pokerDeck, pokerPay, startDraws, trostFor, type PokerCard, type PokerHand } from "../../../shared/poker.ts";
import { GAMBLE_STEPS } from "../../../shared/pokerskills.ts";
import { CHAMBERS, MAX_SEATS, PULL_PAUSE_MS, TURN_MS, type Duel, type DuelAction } from "../../../shared/duel.ts";
import { clean, progressOf, type Store } from "./save.ts";
import { CHARACTERS, type Character } from "../../../shared/characters.ts";
import {
  BETS, betsFor, cashback, inEffect, isTunable, streakTimes, LUCKY_CHANCE, LUCKY_SPINS, multiplier, comboWin, pullChance, rollReels, rerollChance, secureRandom, SKILLS, START_MONEY, weightsFor, milestoneFactor, streakMax, winFactor, autoMs, autoBet, autoShare, autoArtifacts, autoSkills,
  type Reels, type SkillId, type Skills,
} from "../../../shared/slots.ts";
import {
  COMBO_MS, DAY_FACTOR, DRINKS, DRINK_INFO, DRINK_NAMES, HAPPY_PAY, NEXT_GUEST_MS, PATIENCE_MS, PERFECT_BONUS, RANKS, SHAKE_BONUS, TIP_MAX, VIP_CHANCE, VIP_FACTOR, VIP_PATIENCE_MS,
  comboFactor, drinkOfDay, happyHour, rankOf,
  type Guest, type Guests, type Mix, type Shift,
} from "../../../shared/bar.ts";
import { lossRefund, roomOfSkill, roulettePause, seesDealerCard } from "../../../shared/tableskills.ts";
import { BAR, distanceTo, GATES, isFree, MAX_NAME_LENGTH, ROOMS, ROOM_LIST, type Room, type Unlocked, nearSlotMachine, BLACKJACK, ROULETTE, POKER, DUEL_TABLE, REACH, RUN_SPEED, SEATS, SERVE_REACH, SHOP, type MoveMessage } from "../../../shared/world.ts";

export interface Player {
  name: string;
  character: Character;
  x: number;
  z: number;
  /** Sprunghöhe. */
  y?: number;
  rotation: number;
  color: number;
  money: number;
  skills: Skills;
  /** Eingestellte Stufe der Skills mit mehreren Stufen, fehlt ein Skill, wirkt er voll. */
  tuned: Skills;
  /** Freigeschaltete Räume. */
  unlocked: Unlocked;
  /** Verbleibende Drehs mit Anfängerglück. */
  luck: number;
  /** Treffer in Folge an der Slotmaschine. */
  streak: number;
  artifacts: Collection;
  /** Zähler für die Erfolge. */
  stats: Stats;
  /** Erreichte Erfolge. */
  achievements: Earned;
  /** Wann zuletzt am Glücksrad gedreht wurde. */
  daily?: Daily;
  /** true, wenn heute noch am Glücksrad gedreht werden kann. */
  dailyReady?: boolean;
  /** Die letzte Chatnachricht, verschwindet nach einigen Sekunden. */
  say?: Say;
  table?: TableHand;
  roulette?: RouletteRound;
  poker?: PokerHand;
  /** Läuft, solange der Autospin an ist; `net` ist Plus oder Minus seit dem Einschalten. */
  auto?: { net: number; streak?: number };
  shift?: Shift;
  /** Letzte Meldung von der Bar. */
  notice?: string;
}
/** Die eigene Blackjack-Runde, so wie alle sie sehen dürfen. */
export interface TableHand {
  round: number;
  bet: number;
  cards: Card[];
  /** Bis zum Ende nur die offene Karte, die verdeckte bleibt beim Gastgeber. */
  dealer: Card[];
  /** Auszahlung, gesetzt wenn die Runde vorbei ist. */
  win?: number;
  doubled?: true;
  /** Mit dem Skill „Röntgenblick“: die verdeckte Karte des Gebers. */
  peek?: Card;
}
/** Die letzte eigene Roulette-Runde. */
export interface RouletteRound {
  round: number;
  result: number;
  stake: number;
  win: number;
}
export type TableAction = "deal" | "hit" | "stand" | "double";
export type PokerAction = { action: "deal"; bet: number } | { action: "draw"; held: boolean[] } | { action: "gamble"; color: "rot" | "schwarz" };

/** `first`: die Niete, die durch „Zweite Chance“ neu gedreht wurde. */
export type SpinResult = { reels: Reels; first?: Reels; lucky?: boolean; times: number; bet: number; win: number; money: number; penalty?: number; combo?: number } | { error: string };
const SPIN_PAUSE_MS = 1500;
export type Players = Record<string, Player>;

export const MAX_PLAYERS = 8;
export const COLORS = [0xe5484d, 0x3e63dd, 0x30a46c, 0xf5a524, 0x8e4ec6, 0x12a594, 0xe93d82, 0xf76b15];
// Etwas Reserve für ungleichmäßig ankommende Pakete.
const SPEED_TOLERANCE = 1.25;
const MAX_STORED_DISTANCE = RUN_SPEED * 0.5;

export function createLobby(now: () => number = Date.now, random: () => number = secureRandom, store?: Store, minMoney = 0, rewards = true) {
  // Schlüssel zum Speichern, bewusst nicht in `players`: die gehen an alle.
  const keys = new Map<string, string>();
  const stored = new Map<string, string>();
  const lastSpin = new Map<string, number>();
  const shiftStart = new Map<string, number>();
  const created = now();
  const emptiedAt = SEATS.map(() => created);
  const comboAt = new Map<string, number>();
  const players: Players = {};
  /** Höchster Rang unter denen, die gerade arbeiten: Wer viel kann, bekommt auch Cocktails bestellt. */
  const topRank = () => Math.max(0, ...Object.values(players).filter((player) => player.shift).map((player) => rankOf(player.stats.drinks)));
  const newGuest = (): Guest => {
    const names = DRINK_NAMES.filter((name) => DRINK_INFO[name].rank <= topRank());
    const vip = random() >= 1 - VIP_CHANCE;
    const patience = vip ? VIP_PATIENCE_MS : PATIENCE_MS;
    return { drink: names[Math.floor(random() * names.length)], since: now(), patience, left: Math.ceil(patience / 1000), ...(vip ? { vip: true as const } : {}) };
  };
  // Zu Beginn sitzen schon zwei da.
  const guests: Guests = [
    { drink: "Mojito", since: created, patience: PATIENCE_MS, left: PATIENCE_MS / 1000 }, null,
    { drink: "Cuba Libre", since: created, patience: PATIENCE_MS, left: PATIENCE_MS / 1000 }, null,
  ];
  const lastChat = new Map<string, number>();
  const sayAt = new Map<string, number>();
  let said = 0;

  /** Schreibt erreichte Erfolge gut. Eine Belohnung kann den nächsten Erfolg auslösen, deshalb mehrfach. */
  const check = (id: string) => {
    const player = players[id];
    if (!player) return;
    for (let round = 0; round < 4; round++) {
      const earned = reached(
        { money: player.money, skills: player.skills, unlocked: player.unlocked, artifacts: player.artifacts, stats: player.stats, dailyStreak: player.daily?.streak ?? 0 },
        player.achievements,
      );
      if (earned.length === 0) return;
      for (const achievement of earned) {
        player.achievements[achievement] = true;
        if (rewards) player.money += ACHIEVEMENTS[achievement].reward;
      }
    }
  };
  /** Verbucht eine Auszahlung für die Erfolge. */
  const paid = (player: Player, win: number) => {
    player.stats.best = Math.max(player.stats.best, win);
  };
  const budgets = new Map<string, { distance: number; time: number }>();
  let joined = 0;
  let rounds = 0;
  const lastRoll = new Map<string, number>();
  const lastAuto = new Map<string, number>();
  const duel: Duel = { phase: "open", seats: [], used: 0 };
  /** In welcher Kammer die Kugel liegt. Bleibt beim Gastgeber. */
  let bullet = 0;
  let turnSince = 0;
  let pulls = 0;
  const fields = new Set(FIELDS.map(fieldKey));
  const decks = new Map<string, { deck: Card[]; dealer: Card[] }>();
  const pokerDecks = new Map<string, PokerCard[]>();
  const pokerStreaks = new Map<string, number>();
  const tableStreaks = new Map<string, number>();
  const rouletteSpins = new Map<string, number>();

  /** false, wenn das Casino voll ist. */
  const join = (id: string, name: unknown, character?: unknown, key?: unknown, own?: unknown) => {
    if (players[id]) return true;
    if (Object.keys(players).length >= MAX_PLAYERS) return false;
    const index = joined++;
    const trimmed = typeof name === "string" ? name.trim().slice(0, MAX_NAME_LENGTH) : "";
    players[id] = {
      name: trimmed || "Gast",
      character: CHARACTERS.find((known) => known === character) ?? CHARACTERS[0],
      color: COLORS[index % COLORS.length],
      x: ((index % 5) - 2) * 1.2,
      z: 4,
      rotation: Math.PI,
      money: START_MONEY,
      skills: {},
      tuned: {},
      unlocked: {},
      luck: LUCKY_SPINS,
      streak: 0,
      artifacts: { owned: {}, equipped: [] },
      stats: { ...NO_STATS },
      achievements: {},
    };
    // Spielt derselbe Schlüssel schon mit (zweiter Tab), bleibt der neue Spieler ungespeichert.
    if (typeof key === "string" && key && key.length <= 64 && ![...keys.values()].includes(key)) {
      keys.set(id, key);
      // Der mitgebrachte Stand vom eigenen Gerät geht dem gemerkten vor.
      Object.assign(players[id], store?.load(key), clean(own));
    }
    // Nur zum Testen: niemand startet mit weniger.
    players[id].money = Math.max(players[id].money, minMoney);
    players[id].dailyReady = isReady(players[id].daily, now());
    // Erfolge, die nach einem Update schon erfüllt sind, gibt es nachträglich.
    check(id);
    budgets.set(id, { distance: MAX_STORED_DISTANCE, time: now() });
    return true;
  };

  /** false, wenn die Bewegung nicht erlaubt ist. */
  const move = (id: string, { x, z, y, rotation, run }: MoveMessage) => {
    const player = players[id];
    const budget = budgets.get(id);
    if (!player || !budget || ![x, z, rotation].every(Number.isFinite)) return false;

    const time = now();
    budget.distance = Math.min(
      MAX_STORED_DISTANCE,
      budget.distance + ((time - budget.time) / 1000) * RUN_SPEED * SPEED_TOLERANCE,
    );
    budget.time = time;

    const distance = Math.hypot(x - player.x, z - player.z);
    if (distance > budget.distance || !isFree({ x, z }, player.unlocked)) return false;
    budget.distance -= distance;
    // Die Sprunghöhe ist nur zum Ansehen, trotzdem begrenzt.
    Object.assign(player, { x, z, rotation, y: Math.min(1.5, Math.max(0, Number(y) || 0)) });
    if (run && player.shift?.tray) {
      delete player.shift.tray;
      player.notice = "Verschüttet! Mit vollem Glas wird nicht gerannt.";
    }
    return true;
  };

  const spin = (id: string, bet: number): SpinResult => {
    const player = players[id];
    if (!player || !(betsFor(player.skills) as readonly number[]).includes(bet)) return { error: "Ungültiger Einsatz." };
    // Etwas Spielraum, weil die gemeldete Position leicht hinterherhinkt.
    if (!nearSlotMachine(player, 0.5)) return { error: "Du stehst an keinem Automaten." };
    if (now() - (lastSpin.get(id) ?? -Infinity) < SPIN_PAUSE_MS) return { error: "Die Walzen drehen noch." };
    if (player.money < bet) return { error: "Dafür reicht dein Geld nicht." };
    lastSpin.set(id, now());
    const skills = inEffect(player.skills, player.tuned);
    const { equipped } = player.artifacts;
    const stats = resolveStats(equipped, random);
    const base = weightsFor(skills);
    const weights = {
      ...base,
      zitrone: base.zitrone * (1 + stats.zitrone),
      kirsche: base.kirsche * (1 + stats.kirsche),
      sieben: base.sieben * (1 + stats.sieben),
      glocke: base.glocke * (1 + stats.glocke),
      stern: base.stern * (1 + stats.stern),
      diamant: base.diamant * (1 + stats.diamant),
    };
    const value = (reels: Reels) => multiplier(reels, skills) || mixFactor(equipped, reels);
    const roll = (): Reels => rollReels(random, weights, skills);
    let reels = roll();
    let first: Reels | undefined;
    let lucky: boolean | undefined;
    if (value(reels) === 0) {
      lucky = player.luck > 0 && random() < LUCKY_CHANCE;
      const reroll = rerollChance(skills) + stats.luck;
      if (lucky || (reroll > 0 && random() < reroll)) {
        first = reels;
        reels = roll();
      }
    }
    if (player.luck > 0) player.luck--;
    const factor = value(reels);
    player.stats.spins++;
    if (factor > 0) player.stats.wins++;
    // Ein Treffer durch Anfängerglück zahlt einfach und lässt die Streak, wie sie ist.
    const byLuck = Boolean(lucky && first);
    if (factor === 0) player.streak = 0;
    else if (!byLuck) player.streak++;
    const times = factor === 0 ? 0 : byLuck ? 1 : streakTimes(player.streak, streakMax(skills));
    const bonus = comboWin(reels, skills, bet, stats.comboBoost);
    const win = Math.round(bet * winFactor(skills) * (factor ? factor * times * (1 + stats.payout) : cashback(skills) + stats.back)) + bonus;
    player.money += win - bet;
    // Risiken nehmen höchstens, was da ist.
    const penalty = Math.min(player.money, riskBets(equipped, reels) * bet);
    player.money -= penalty;
    paid(player, win);
    player.stats.streakBest = Math.max(player.stats.streakBest, player.streak);
    const result = { ...(penalty ? { penalty } : {}), ...(bonus ? { combo: bonus } : {}), reels, first, ...(first && lucky ? { lucky } : {}), times, bet, win, money: player.money };
    check(id);
    return result;
  };

  const buy = (id: string, skill: SkillId) => {
    const player = players[id];
    if (!player || !Object.hasOwn(SKILLS, skill)) return;
    const { costs, needs } = SKILLS[skill];
    const room = roomOfSkill(skill);
    if (room && !player.unlocked[room]) return;
    const owned = player.skills[skill] ?? 0;
    const cost = costs[owned];
    if (cost === undefined || player.money < cost || (needs && !player.skills[needs])) return;
    player.money -= cost;
    player.skills[skill] = owned + 1;
    // Ein frisch gekaufter Skill wirkt gleich voll.
    delete player.tuned[skill];
    check(id);
  };

  /** Schaltet einen Raum frei, wenn das Geld reicht und der Raum davor offen ist. Geht auch aus dem Skilltree. */
  const unlock = (id: string, room: Room) => {
    const player = players[id];
    if (!player || !ROOM_LIST.includes(room) || player.unlocked[room]) return;
    const { price, needs } = ROOMS[room];
    if ((needs && !player.unlocked[needs]) || player.money < price) return;
    player.money -= price;
    player.unlocked[room] = true;
    check(id);
  };

  /** Stellt ein, wie viele gekaufte Stufen wirken, von 0 (aus) bis zur gekauften Stufe. */
  const tune = (id: string, skill: SkillId, level: number) => {
    const player = players[id];
    if (!player || !isTunable(skill) || !Number.isInteger(level)) return;
    const owned = player.skills[skill] ?? 0;
    if (owned === 0 || level < 0 || level > owned) return;
    if (level === owned) delete player.tuned[skill];
    else player.tuned[skill] = level;
  };

  /** Der Geber spielt aus, dann wird abgerechnet. */
  const finish = (id: string) => {
    const player = players[id];
    const hand = player.table!;
    const { deck, dealer } = decks.get(id)!;
    const bust = handValue(hand.cards).total > 21;
    if (!bust && !isBlackjack(hand.cards) && !isBlackjack(dealer)) {
      while (dealerDraws(dealer, inEffect(player.skills, player.tuned))) dealer.push(deck.pop()!);
    }
    hand.dealer = dealer;
    delete hand.peek;
    const streak = tableStreaks.get(id) ?? 0;
    hand.win = Math.round(hand.bet * blackjackPayout(hand.cards, dealer, inEffect(player.skills, player.tuned), { doubled: hand.doubled === true, streak }));
    player.money += hand.win;
    if (hand.win > hand.bet) tableStreaks.set(id, streak + 1);
    else if (hand.win < hand.bet) tableStreaks.set(id, 0);
    if (hand.win > hand.bet) player.stats.blackjack++;
    paid(player, hand.win);
    decks.delete(id);
    check(id);
  };

  const table = (id: string, action: TableAction, bet = 0) => {
    const player = players[id];
    if (!player || !player.unlocked.blackjack || distanceTo(player, BLACKJACK) > REACH + 0.5) return;
    const hand = player.table;
    const running = hand !== undefined && hand.win === undefined;
    if (action === "deal") {
      if (running || !(betsFor(player.skills) as readonly number[]).includes(bet) || player.money < bet) return;
      const deck = shuffledDeck(random);
      const cards = [deck.pop()!];
      const dealer = [deck.pop()!];
      cards.push(deck.pop()!);
      dealer.push(deck.pop()!);
      player.money -= bet;
      player.table = { round: ++rounds, bet, cards, dealer: [dealer[0]] };
      if (seesDealerCard(inEffect(player.skills, player.tuned))) player.table.peek = dealer[1];
      decks.set(id, { deck, dealer });
      if (isBlackjack(cards) || isBlackjack(dealer)) finish(id);
      return;
    }
    if (!running) return;
    if (action === "stand") return finish(id);
    if (action === "double") {
      if (hand.cards.length !== 2 || player.money < hand.bet) return;
      player.money -= hand.bet;
      hand.bet *= 2;
      hand.doubled = true;
    } else if (action !== "hit") return;
    hand.cards.push(decks.get(id)!.deck.pop()!);
    if (action === "double" || handValue(hand.cards).total >= 21) finish(id);
  };

  const roulette = (id: string, placed: Placed[]) => {
    const player = players[id];
    if (!player || !player.unlocked.roulette || distanceTo(player, ROULETTE) > REACH + 0.5) return;
    const skills = inEffect(player.skills, player.tuned);
    if (now() - (lastRoll.get(id) ?? -Infinity) < roulettePause(skills)) return;
    if (!Array.isArray(placed) || placed.length === 0 || placed.length > FIELDS.length) return;
    // Je Feld höchstens der größte freigeschaltete Einsatz, jedes Feld nur einmal.
    const limit = Math.max(...betsFor(player.skills));
    const seen = new Set<string>();
    let stake = 0;
    for (const entry of placed) {
      const key = entry?.bet ? fieldKey(entry.bet) : "";
      if (!fields.has(key) || seen.has(key) || !Number.isInteger(entry.amount) || entry.amount <= 0 || entry.amount > limit) return;
      seen.add(key);
      stake += entry.amount;
    }
    if (stake > player.money) return;
    lastRoll.set(id, now());
    const result = spinRoulette(random);
    const count = (rouletteSpins.get(id) ?? 0) + 1;
    rouletteSpins.set(id, count);
    const context = { last: player.roulette?.result, fields: placed.length, fifth: count % 5 === 0 };
    let win = Math.round(placed.reduce((sum, { bet, amount }) => sum + amount * roulettePayout(bet, result, skills, context), 0));
    // Die Verlustbremse fängt eine Verlustrunde ein Stück ab.
    if (win < stake) win += Math.round(stake * lossRefund(skills));
    player.money += win - stake;
    player.roulette = { round: ++rounds, result, stake, win };
    if (win > stake) player.stats.roulette++;
    paid(player, win);
    check(id);
  };

  /** Wertet die Pokerhand aus und zahlt. */
  const settlePoker = (id: string) => {
    const player = players[id];
    const hand = player.poker!;
    const skills = inEffect(player.skills, player.tuned);
    const rank = evaluate(hand.cards, skills);
    const streak = pokerStreaks.get(id) ?? 0;
    let win = Math.round(hand.bet * pokerPay(rank, skills, streak));
    if (win === 0) win = trostFor(hand.bet, skills);
    hand.phase = "result";
    hand.rank = rank;
    hand.win = win;
    hand.draws = 0;
    player.money += win;
    pokerStreaks.set(id, rank === "keine" ? 0 : streak + 1);
    if (win > hand.bet) player.stats.poker++;
    if (rank === "royal") player.stats.royals++;
    paid(player, win);
    pokerDecks.delete(id);
    check(id);
  };

  const poker = (id: string, message: PokerAction) => {
    const player = players[id];
    if (!player || !player.unlocked.poker || distanceTo(player, POKER) > REACH + 0.5 || typeof message !== "object" || message === null) return;
    const skills = inEffect(player.skills, player.tuned);
    const hand = player.poker;
    const running = hand?.phase === "hold";
    if (message.action === "deal") {
      const bet = message.bet;
      if (running || !(betsFor(player.skills) as readonly number[]).includes(bet) || player.money < bet) return;
      const deck = pokerDeck(random, skills);
      player.money -= bet;
      player.poker = { round: ++rounds, bet, cards: dealHand(deck), phase: "hold", draws: startDraws(skills) };
      pokerDecks.set(id, deck);
      return;
    }
    if (message.action === "draw") {
      const { held } = message;
      if (!running || !Array.isArray(held) || held.length !== 5 || held.some((entry) => typeof entry !== "boolean")) return;
      if (held.every(Boolean)) return settlePoker(id);
      hand.cards = drawCards(hand.cards, held, pokerDecks.get(id)!, random, skills);
      if (--hand.draws <= 0) settlePoker(id);
      return;
    }
    if (message.action !== "gamble" || (message.color !== "rot" && message.color !== "schwarz") || !mayGamble(hand, skills)) return;
    // Der Gewinn liegt im Einsatz: Verdoppelt oder weg.
    const stake = hand!.win!;
    const { won, card } = gambleCard(message.color, random, skills);
    player.money -= stake;
    hand!.gamble = { step: Math.min(GAMBLE_STEPS, (hand!.gamble?.step ?? 0) + 1), last: card, won };
    hand!.win = won ? stake * 2 : 0;
    player.money += hand!.win;
    paid(player, hand!.win);
    check(id);
  };

  const setAuto = (id: string, on: boolean) => {
    const player = players[id];
    if (!player) return;
    if (!on) delete player.auto;
    else if (!player.auto && autoBet(player.skills)) {
      player.auto = { net: 0 };
      // Schnelles Aus und An soll nicht schneller drehen.
      lastAuto.set(id, Math.max(lastAuto.get(id) ?? -Infinity, now() - autoMs(player.skills)));
    }
  };

  /**
   * Eine Runde Autospin: Er zahlt nur einen Teil, und Artefakte, Streak und der übrige Skilltree
   * wirken nur, soweit die Auto-Skills das freischalten (zur Hälfte, dann voll).
   */
  const autoRound = (player: Player, bet: number) => {
    const active = inEffect(player.skills, player.tuned);
    const { equipped } = player.artifacts;
    const byArtifacts = autoArtifacts(active);
    const bySkills = autoSkills(active);
    const stats = byArtifacts ? resolveStats(equipped, random) : undefined;
    const part = (value: number | undefined) => (value ?? 0) * byArtifacts;
    const base = weightsFor(active);
    const weights = {
      ...base,
      zitrone: base.zitrone * (1 + part(stats?.zitrone)), kirsche: base.kirsche * (1 + part(stats?.kirsche)),
      glocke: base.glocke * (1 + part(stats?.glocke)), stern: base.stern * (1 + part(stats?.stern)),
      diamant: base.diamant * (1 + part(stats?.diamant)), sieben: base.sieben * (1 + part(stats?.sieben)),
    };
    const value = (reels: Reels) => multiplier(reels, active) || mixFactor(equipped, reels) * byArtifacts;
    let reels = rollReels(random, weights, active, bySkills);
    if (value(reels) === 0) {
      const reroll = rerollChance(active) * bySkills + part(stats?.luck);
      if (reroll > 0 && random() < reroll) reels = rollReels(random, weights, active, bySkills);
    }
    const factor = value(reels);
    const auto = player.auto!;
    auto.streak = factor ? (auto.streak ?? 0) + 1 : 0;
    const times = factor ? 1 + (streakTimes(auto.streak, streakMax(active)) - 1) * bySkills : 0;
    const share = autoShare(active);
    const line = factor ? factor * times * (1 + part(stats?.payout)) : cashback(active) + part(stats?.back);
    const combo = comboWin(reels, active, bet, part(stats?.comboBoost)) * bySkills;
    const win = Math.round(bet * share * winFactor(active) * line + share * combo);
    const penalty = Math.min(player.money + win - bet, Math.round(riskBets(equipped, reels) * bet * byArtifacts));
    return { win, penalty: Math.max(0, penalty), hit: factor > 0 || combo > 0 };
  };

  const autoSpin = () => {
    let changed = false;
    for (const [id, player] of Object.entries(players)) {
      if (!player.auto || now() - lastAuto.get(id)! < autoMs(player.skills)) continue;
      changed = true;
      const bet = autoBet(player.skills)!;
      if (player.money < bet) {
        delete player.auto;
        player.notice = "Autospin gestoppt: zu wenig Geld.";
        continue;
      }
      lastAuto.set(id, now());
      const { win, penalty, hit } = autoRound(player, bet);
      const gain = win - penalty - bet;
      player.money += gain;
      player.auto.net += gain;
      player.stats.spins++;
      if (hit) player.stats.wins++;
      paid(player, win);
      check(id);
    }
    return changed;
  };

  const atDuel = (id: string) => players[id] !== undefined && distanceTo(players[id], DUEL_TABLE) <= REACH + 0.8;
  const reload = () => {
    bullet = Math.floor(random() * CHAMBERS);
    duel.used = 0;
  };

  /** Der Letzte bekommt alle Einsätze, die anderen fangen mit dem Startgeld neu an. */
  const settle = () => {
    const survivor = duel.seats.find((seat) => seat.alive)!;
    const pot = duel.seats.reduce((sum, seat) => sum + seat.stake, 0);
    for (const seat of duel.seats) {
      const player = players[seat.id];
      if (player && seat !== survivor) player.money += START_MONEY;
      seat.stake = seat === survivor ? seat.stake : 0;
    }
    if (players[survivor.id]) {
      players[survivor.id].money += pot;
      players[survivor.id].stats.duels++;
      check(survivor.id);
    }
    duel.winner = { name: survivor.name, amount: pot - survivor.stake };
    survivor.stake = 0;
    duel.phase = "over";
    delete duel.turn;
  };

  /** Weiter zum nächsten Lebenden nach `from`. */
  const pass = (from: number) => {
    const { seats } = duel;
    for (let step = 1; step <= seats.length; step++) {
      const next = seats[(from + step) % seats.length];
      if (next.alive) {
        duel.turn = next.id;
        break;
      }
    }
    turnSince = now();
  };

  const eliminate = (index: number) => {
    duel.seats[index].alive = false;
    if (duel.seats.filter((seat) => seat.alive).length === 1) return settle();
    reload();
    if (duel.seats[index].id === duel.turn) pass(index);
  };

  const pull = () => {
    const index = duel.seats.findIndex((seat) => seat.id === duel.turn);
    const bang = duel.used === bullet;
    duel.last = { seq: ++pulls, name: duel.seats[index].name, bang };
    if (bang) return eliminate(index);
    duel.used++;
    pass(index);
  };

  const playDuel = (id: string, action: DuelAction) => {
    const player = players[id];
    if (!player) return;
    const seated = duel.seats.findIndex((seat) => seat.id === id);
    if (action === "pull") {
      if (duel.phase === "running" && duel.turn === id && now() - turnSince >= PULL_PAUSE_MS) pull();
      return;
    }
    if (duel.phase === "running") return;
    if (action === "leave") {
      if (duel.phase === "open" && seated >= 0) duel.seats.splice(seated, 1);
      return;
    }
    if (action === "join") {
      if (!atDuel(id) || player.money <= 0) return;
      if (duel.phase === "over") {
        Object.assign(duel, { phase: "open", seats: [], used: 0, last: undefined, winner: undefined });
      }
      if (duel.seats.length < MAX_SEATS && !duel.seats.some((seat) => seat.id === id)) {
        duel.seats.push({ id, name: player.name, alive: true, stake: 0 });
      }
      return;
    }
    if (action !== "start" || duel.phase !== "open" || seated < 0) return;
    // Wer weggegangen oder pleite ist, spielt nicht mit.
    duel.seats = duel.seats.filter((seat) => atDuel(seat.id) && players[seat.id].money > 0);
    if (duel.seats.length < 2 || !duel.seats.some((seat) => seat.id === id)) return;
    for (const seat of duel.seats) {
      if (decks.has(seat.id)) finish(seat.id);
      if (players[seat.id].poker?.phase === "hold") settlePoker(seat.id);
      // Das ganze Guthaben liegt bis zum Ende im Topf, so kann man es nicht vorher ausgeben.
      seat.stake = players[seat.id].money;
      players[seat.id].money = 0;
      delete players[seat.id].auto;
    }
    duel.phase = "running";
    duel.turn = duel.seats[Math.floor(random() * duel.seats.length)].id;
    turnSince = now();
    reload();
  };

  /** Neue Gäste und Autospin; true, wenn sich etwas geändert hat. */
  const tick = () => {
    let changed = autoSpin();
    for (const [id, player] of Object.entries(players)) {
      if (player.say && now() - (sayAt.get(id) ?? 0) >= CHAT_SHOWN_MS) {
        delete player.say;
        changed = true;
      }
      const ready = isReady(player.daily, now());
      if (player.dailyReady !== ready) {
        player.dailyReady = ready;
        changed = true;
      }
    }
    if (duel.phase === "running" && now() - turnSince >= TURN_MS) {
      pull();
      changed = true;
    }
    // Die Geduld läuft nur, solange jemand arbeitet; wer geht, kostet die Serie.
    const working = Object.entries(players).filter(([, player]) => player.shift);
    guests.forEach((guest, seat) => {
      if (guest) {
        if (working.length === 0) guest.since = now();
        const left = Math.max(0, Math.ceil((guest.patience - (now() - guest.since)) / 1000));
        if (left !== guest.left) {
          guest.left = left;
          changed = true;
        }
        if (left > 0) return;
        guests[seat] = null;
        emptiedAt[seat] = now();
        for (const [, player] of working) {
          if (player.shift!.combo > 0) player.notice = "Ein Gast ist gegangen. Die Serie ist weg.";
          player.shift!.combo = 0;
        }
        return;
      }
      if (now() - emptiedAt[seat] < (happyHour(now()) ? NEXT_GUEST_MS / 2 : NEXT_GUEST_MS)) return;
      guests[seat] = newGuest();
      changed = true;
    });
    // Wer lange nichts serviert, verliert die Serie.
    for (const [id, player] of working) {
      // Mit festen Würfen gerechnet, damit die Serie nicht je nach Zufall früher endet.
      const comboMs = COMBO_MS * (1 + resolveStats(player.artifacts.equipped, () => 1).comboTime);
      if (player.shift!.combo > 0 && now() - (comboAt.get(id) ?? now()) > comboMs) {
        player.shift!.combo = 0;
        player.notice = "Zu langsam. Die Serie ist weg.";
        changed = true;
      }
    }
    return changed;
  };

  const startShift = (id: string) => {
    const player = players[id];
    if (!player || player.shift || distanceTo(player, BAR) > REACH + 0.5) return;
    player.shift = { earned: 0, served: 0, combo: 0, best: 0 };
    player.notice = `Schicht begonnen als ${RANKS[rankOf(player.stats.drinks)].name}. Über den Gästen steht, was sie wollen.`;
    shiftStart.set(id, now());
    comboAt.set(id, now());
  };

  const endShift = (id: string) => {
    const player = players[id];
    if (!player?.shift) return;
    const { earned, served, best } = player.shift;
    player.notice = served ? `Feierabend. ${num(earned)} verdient, ${served} ${served === 1 ? "Getränk" : "Getränke"}, beste Serie ${best}.` : "Feierabend.";
    delete player.shift;
  };

  const mix = (id: string, { drink, ingredients, shaken, perfect }: Mix) => {
    const player = players[id];
    if (!player?.shift || distanceTo(player, BAR) > REACH + 0.5) return;
    if (!Object.hasOwn(DRINKS, drink) || String(ingredients) !== String(DRINKS[drink])) {
      player.notice = player.shift.combo > 0 ? "Das schmeckt nicht. Die Serie ist weg." : "Das schmeckt nicht. Falsches Rezept.";
      player.shift.combo = 0;
      return;
    }
    player.shift.tray = { drink, shaken: shaken === true, ...(shaken === true && perfect === true ? { perfect: true } : {}) };
    player.notice = `${drink} steht auf deinem Tablett.`;
  };

  const serve = (id: string, seat: number) => {
    const player = players[id];
    const guest = guests[seat];
    if (!player?.shift?.tray || !guest || distanceTo(player, SEATS[seat]) > SERVE_REACH + 0.5) return;
    const { drink, shaken, perfect } = player.shift.tray;
    delete player.shift.tray;
    if (guest.drink !== drink) {
      player.notice = player.shift.combo > 0 ? "Das habe ich nicht bestellt! Die Serie ist weg." : "Das habe ich nicht bestellt!";
      player.shift.combo = 0;
      return;
    }
    // Das Trinkgeld schmilzt mit der Geduld: Es zählt ab der Ankunft, frühestens aber ab Schichtbeginn.
    const stats = resolveStats(player.artifacts.equipped, random);
    const waited = (now() - Math.max(guest.since, shiftStart.get(id)!)) / (1 + stats.tipTime);
    const left = Math.max(0, 1 - waited / guest.patience);
    const happy = happyHour(now());
    const tip = Math.round(TIP_MAX * (1 + stats.tip) * left * (happy ? 2 : 1));
    const extra = (perfect ? PERFECT_BONUS : shaken ? SHAKE_BONUS : 0) * (1 + stats.shake);
    const ofDay = drink === drinkOfDay(now());
    const factor =
      (1 + stats.barPay) * milestoneFactor(player.skills) * (1 + RANKS[rankOf(player.stats.drinks)].bonus) * comboFactor(player.shift.combo) *
      (guest.vip ? VIP_FACTOR : 1) * (ofDay ? DAY_FACTOR : 1) * (happy ? HAPPY_PAY : 1);
    const pay = Math.round((DRINK_INFO[drink].pay + extra + tip) * factor);
    player.money += pay;
    const shift = player.shift;
    shift.earned += pay;
    shift.served++;
    shift.best = Math.max(shift.best, ++shift.combo);
    comboAt.set(id, now());
    player.stats.combo = Math.max(player.stats.combo, shift.combo);
    const before = rankOf(player.stats.drinks);
    player.stats.drinks++;
    const tags = [guest.vip ? "Stammgast ×3" : "", ofDay ? "Cocktail des Tages" : "", happy ? "Happy Hour" : "", perfect ? "perfekt geshakt" : ""].filter(Boolean);
    player.notice = `Danke! ${num(pay)} verdient${tags.length ? ` (${tags.join(", ")})` : ""}.${shift.combo > 1 ? ` Serie ${shift.combo}.` : ""}`;
    if (rankOf(player.stats.drinks) > before) player.notice += ` Neuer Rang: ${RANKS[rankOf(player.stats.drinks)].name}!`;
    guests[seat] = null;
    emptiedAt[seat] = now();
    check(id);
  };

  /** Kauft eine Truhe und liefert, was drin war. */
  const buyChest = (id: string, chest: ChestId) => {
    const player = players[id];
    if (!player || !Object.hasOwn(CHESTS, chest) || player.money < CHESTS[chest].price) return undefined;
    if (distanceTo(player, SHOP) > REACH + 0.5) return undefined;
    player.money -= CHESTS[chest].price;
    const found = openChest(chest, random);
    player.artifacts.owned[found] = (player.artifacts.owned[found] ?? 0) + 1;
    player.stats.chests++;
    check(id);
    return found;
  };

  /** Schreibt etwas in den Chat. false, wenn die Nachricht leer ist oder zu schnell kommt. */
  const chat = (id: string, text: unknown) => {
    const player = players[id];
    const clean = cleanChat(text);
    if (!player || !clean || now() - (lastChat.get(id) ?? -Infinity) < CHAT_PAUSE_MS) return false;
    lastChat.set(id, now());
    sayAt.set(id, now());
    player.say = { text: clean, seq: ++said };
    player.stats.chats++;
    check(id);
    return true;
  };

  /** Das tägliche Glücksrad. Liefert, wo es stehen bleibt und was es gibt. */
  const claimDaily = (id: string): DailyResult | undefined => {
    const player = players[id];
    if (!player) return undefined;
    const spun = spinDaily(player.daily, player.money, now(), random);
    if (!spun) return undefined;
    player.daily = spun.daily;
    player.dailyReady = false;
    player.money += spun.result.prize;
    player.stats.days++;
    check(id);
    return spun.result;
  };

  const wear = (id: string, artifact: ArtifactId, on: boolean) => {
    const player = players[id];
    if (!player) return;
    if (on) {
      if (Object.hasOwn(player.artifacts.owned, artifact)) equip(player.artifacts, artifact);
    } else unequip(player.artifacts, artifact);
  };

  /** Schreibt, was sich seit dem letzten Mal geändert hat. */
  const persist = () => {
    for (const [id, key] of keys) {
      const progress = progressOf(id, players[id], duel);
      const text = JSON.stringify(progress);
      if (stored.get(id) === text) continue;
      stored.set(id, text);
      store?.save(key, progress);
    }
  };

  const remove = (id: string) => {
    // Eine offene Runde wird gehalten, damit der Einsatz nicht einfach verfällt.
    if (decks.has(id)) finish(id);
    if (players[id]?.poker?.phase === "hold") settlePoker(id);
    const seated = duel.seats.findIndex((seat) => seat.id === id);
    if (seated >= 0 && duel.phase === "open") duel.seats.splice(seated, 1);
    // Wer mitten in der Runde geht, scheidet aus.
    if (seated >= 0 && duel.phase === "running" && duel.seats[seated].alive) eliminate(seated);
    persist();
    keys.delete(id);
    stored.delete(id);
    lastSpin.delete(id);
    lastRoll.delete(id);
    pokerDecks.delete(id);
    pokerStreaks.delete(id);
    tableStreaks.delete(id);
    rouletteSpins.delete(id);
    lastAuto.delete(id);
    shiftStart.delete(id);
    comboAt.delete(id);
    lastChat.delete(id);
    sayAt.delete(id);
    delete players[id];
    budgets.delete(id);
  };

  return { players, join, move, chat, claimDaily, spin, buy, tune, unlock, startShift, endShift, mix, serve, buyChest, wear, table, roulette, poker, setAuto, playDuel, duel, persist, tick, guests, remove };
}
