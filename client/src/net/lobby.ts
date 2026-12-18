// Spielregeln, die nur beim Gastgeber laufen. Kennt weder Netzwerk noch Grafik.
import { num } from "../../../shared/format.ts";
import {
  CHESTS, equip, mixFactor, openChest, resolveStats, riskBets, unequip, type ArtifactId, type ChestId, type Collection,
} from "../../../shared/artifacts.ts";
import { blackjackPayout, dealerDraws, handValue, isBlackjack, shuffledDeck, type Card } from "../../../shared/blackjack.ts";
import { FIELDS, fieldKey, roulettePayout, spinRoulette, type Placed } from "../../../shared/roulette.ts";
import { CHAMBERS, MAX_SEATS, PULL_PAUSE_MS, TURN_MS, type Duel, type DuelAction } from "../../../shared/duel.ts";
import { clean, progressOf, type Store } from "./save.ts";
import { CHARACTERS, type Character } from "../../../shared/characters.ts";
import {
  BETS, betsFor, cashback, inEffect, isTunable, streakTimes, LUCKY_CHANCE, LUCKY_SPINS, multiplier, pick, pullChance, rerollChance, secureRandom, SKILLS, START_MONEY, weightsFor, milestoneFactor, streakMax, winFactor, AUTO_MS, autoBet, autoWin,
  type Reels, type SkillId, type Skills,
} from "../../../shared/slots.ts";
import {
  DRINKS, NEXT_GUEST_MS, PAY_PER_DRINK, SHAKE_BONUS, TIP, TIP_WITHIN_MS,
  type Drink, type Guests, type Mix, type Shift,
} from "../../../shared/bar.ts";
import { roomOfSkill } from "../../../shared/tableskills.ts";
import { BAR, distanceTo, GATES, isFree, MAX_NAME_LENGTH, ROOMS, ROOM_LIST, type Room, type Unlocked, nearSlotMachine, BLACKJACK, ROULETTE, DUEL_TABLE, REACH, RUN_SPEED, SEATS, SERVE_REACH, SHOP, type MoveMessage } from "../../../shared/world.ts";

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
  table?: TableHand;
  roulette?: RouletteRound;
  /** Läuft, solange der Autospin an ist; `net` ist Plus oder Minus seit dem Einschalten. */
  auto?: { net: number };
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
}
/** Die letzte eigene Roulette-Runde. */
export interface RouletteRound {
  round: number;
  result: number;
  stake: number;
  win: number;
}
const ROULETTE_PAUSE_MS = 3000;
export type TableAction = "deal" | "hit" | "stand" | "double";

/** `first`: die Niete, die durch „Zweite Chance“ neu gedreht wurde. */
export type SpinResult = { reels: Reels; first?: Reels; lucky?: boolean; times: number; bet: number; win: number; money: number; penalty?: number } | { error: string };
const SPIN_PAUSE_MS = 1500;
export type Players = Record<string, Player>;

export const MAX_PLAYERS = 8;
export const COLORS = [0xe5484d, 0x3e63dd, 0x30a46c, 0xf5a524, 0x8e4ec6, 0x12a594, 0xe93d82, 0xf76b15];
// Etwas Reserve für ungleichmäßig ankommende Pakete.
const SPEED_TOLERANCE = 1.25;
const MAX_STORED_DISTANCE = RUN_SPEED * 0.5;

export function createLobby(now: () => number = Date.now, random: () => number = secureRandom, store?: Store, minMoney = 0) {
  // Schlüssel zum Speichern, bewusst nicht in `players`: die gehen an alle.
  const keys = new Map<string, string>();
  const stored = new Map<string, string>();
  const lastSpin = new Map<string, number>();
  const shiftStart = new Map<string, number>();
  const created = now();
  const emptiedAt = SEATS.map(() => created);
  const newGuest = () => {
    const names = Object.keys(DRINKS) as Drink[];
    return { drink: names[Math.floor(random() * names.length)], since: now() };
  };
  // Zu Beginn sitzen schon zwei da.
  const guests: Guests = [{ drink: "Mojito", since: created }, null, { drink: "Cuba Libre", since: created }, null];
  const players: Players = {};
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
    };
    // Spielt derselbe Schlüssel schon mit (zweiter Tab), bleibt der neue Spieler ungespeichert.
    if (typeof key === "string" && key && key.length <= 64 && ![...keys.values()].includes(key)) {
      keys.set(id, key);
      // Der mitgebrachte Stand vom eigenen Gerät geht dem gemerkten vor.
      Object.assign(players[id], store?.load(key), clean(own));
    }
    // Nur zum Testen: niemand startet mit weniger.
    players[id].money = Math.max(players[id].money, minMoney);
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
    };
    const value = (reels: Reels) => multiplier(reels, skills) || mixFactor(equipped, reels);
    const roll = (): Reels => {
      const reels: Reels = [pick(random, weights), pick(random, weights), pick(random, weights)];
      const pull = pullChance(reels[0], skills);
      if (pull > 0 && reels[0] === reels[1] && random() < pull) reels[2] = reels[0];
      return reels;
    };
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
    // Ein Treffer durch Anfängerglück zahlt einfach und lässt die Streak, wie sie ist.
    const byLuck = Boolean(lucky && first);
    if (factor === 0) player.streak = 0;
    else if (!byLuck) player.streak++;
    const times = factor === 0 ? 0 : byLuck ? 1 : streakTimes(player.streak, streakMax(skills));
    const win = Math.round(bet * winFactor(skills) * (factor ? factor * times * (1 + stats.payout) : cashback(skills)));
    player.money += win - bet;
    // Risiken nehmen höchstens, was da ist.
    const penalty = Math.min(player.money, riskBets(equipped, reels) * bet);
    player.money -= penalty;
    return { ...(penalty ? { penalty } : {}), reels, first, ...(first && lucky ? { lucky } : {}), times, bet, win, money: player.money };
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
  };

  /** Schaltet einen Raum frei, wenn das Geld reicht und der Raum davor offen ist. Geht auch aus dem Skilltree. */
  const unlock = (id: string, room: Room) => {
    const player = players[id];
    if (!player || !ROOM_LIST.includes(room) || player.unlocked[room]) return;
    const { price, needs } = ROOMS[room];
    if ((needs && !player.unlocked[needs]) || player.money < price) return;
    player.money -= price;
    player.unlocked[room] = true;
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
    hand.win = Math.round(hand.bet * blackjackPayout(hand.cards, dealer, inEffect(player.skills, player.tuned)));
    player.money += hand.win;
    decks.delete(id);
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
    } else if (action !== "hit") return;
    hand.cards.push(decks.get(id)!.deck.pop()!);
    if (action === "double" || handValue(hand.cards).total >= 21) finish(id);
  };

  const roulette = (id: string, placed: Placed[]) => {
    const player = players[id];
    if (!player || !player.unlocked.roulette || distanceTo(player, ROULETTE) > REACH + 0.5) return;
    if (now() - (lastRoll.get(id) ?? -Infinity) < ROULETTE_PAUSE_MS) return;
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
    const win = Math.round(placed.reduce((sum, { bet, amount }) => sum + amount * roulettePayout(bet, result, inEffect(player.skills, player.tuned)), 0));
    player.money += win - stake;
    player.roulette = { round: ++rounds, result, stake, win };
  };

  const setAuto = (id: string, on: boolean) => {
    const player = players[id];
    if (!player) return;
    if (!on) delete player.auto;
    else if (!player.auto && autoBet(player.skills)) {
      player.auto = { net: 0 };
      // Schnelles Aus und An soll nicht schneller drehen.
      lastAuto.set(id, Math.max(lastAuto.get(id) ?? -Infinity, now() - AUTO_MS));
    }
  };

  const autoSpin = () => {
    let changed = false;
    for (const [id, player] of Object.entries(players)) {
      if (!player.auto || now() - lastAuto.get(id)! < AUTO_MS) continue;
      changed = true;
      const bet = autoBet(player.skills)!;
      if (player.money < bet) {
        delete player.auto;
        player.notice = "Autospin gestoppt: zu wenig Geld.";
        continue;
      }
      lastAuto.set(id, now());
      const active = inEffect(player.skills, player.tuned);
      const weights = weightsFor(active);
      const roll = () => pick(random, weights);
      const gain = autoWin([roll(), roll(), roll()], active, bet) - bet;
      player.money += gain;
      player.auto.net += gain;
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
    if (players[survivor.id]) players[survivor.id].money += pot;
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
    if (duel.phase === "running" && now() - turnSince >= TURN_MS) {
      pull();
      changed = true;
    }
    guests.forEach((guest, seat) => {
      if (guest || now() - emptiedAt[seat] < NEXT_GUEST_MS) return;
      guests[seat] = newGuest();
      changed = true;
    });
    return changed;
  };

  const startShift = (id: string) => {
    const player = players[id];
    if (!player || player.shift || distanceTo(player, BAR) > REACH + 0.5) return;
    player.shift = { earned: 0 };
    player.notice = "Schicht begonnen. Über den Gästen steht, was sie wollen.";
    shiftStart.set(id, now());
  };

  const endShift = (id: string) => {
    const player = players[id];
    if (!player?.shift) return;
    player.notice = `Feierabend. Verdient: ${num(player.shift.earned)}`;
    delete player.shift;
  };

  const mix = (id: string, { drink, ingredients, shaken }: Mix) => {
    const player = players[id];
    if (!player?.shift || distanceTo(player, BAR) > REACH + 0.5) return;
    if (!Object.hasOwn(DRINKS, drink) || String(ingredients) !== String(DRINKS[drink])) {
      player.notice = "Das schmeckt nicht. Falsches Rezept.";
      return;
    }
    player.shift.tray = { drink, shaken: shaken === true };
    player.notice = `${drink} steht auf deinem Tablett.`;
  };

  const serve = (id: string, seat: number) => {
    const player = players[id];
    const guest = guests[seat];
    if (!player?.shift?.tray || !guest || distanceTo(player, SEATS[seat]) > SERVE_REACH + 0.5) return;
    const { drink, shaken } = player.shift.tray;
    delete player.shift.tray;
    if (guest.drink !== drink) {
      player.notice = "Das habe ich nicht bestellt!";
      return;
    }
    // Trinkgeld zählt ab der Ankunft, frühestens aber ab Schichtbeginn.
    const waited = now() - Math.max(guest.since, shiftStart.get(id)!);
    const stats = resolveStats(player.artifacts.equipped, random);
    const tip = waited <= TIP_WITHIN_MS * (1 + stats.tipTime) ? TIP * (1 + stats.tip) : 0;
    const pay = Math.round((PAY_PER_DRINK + (shaken ? SHAKE_BONUS : 0) + tip) * (1 + stats.barPay) * milestoneFactor(player.skills));
    player.money += pay;
    player.shift.earned += pay;
    player.notice = `Danke! ${num(pay)} verdient.`;
    guests[seat] = null;
    emptiedAt[seat] = now();
  };

  /** Kauft eine Truhe und liefert, was drin war. */
  const buyChest = (id: string, chest: ChestId) => {
    const player = players[id];
    if (!player || !Object.hasOwn(CHESTS, chest) || player.money < CHESTS[chest].price) return undefined;
    if (distanceTo(player, SHOP) > REACH + 0.5) return undefined;
    player.money -= CHESTS[chest].price;
    const found = openChest(chest, random);
    player.artifacts.owned[found] = (player.artifacts.owned[found] ?? 0) + 1;
    return found;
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
    const seated = duel.seats.findIndex((seat) => seat.id === id);
    if (seated >= 0 && duel.phase === "open") duel.seats.splice(seated, 1);
    // Wer mitten in der Runde geht, scheidet aus.
    if (seated >= 0 && duel.phase === "running" && duel.seats[seated].alive) eliminate(seated);
    persist();
    keys.delete(id);
    stored.delete(id);
    lastSpin.delete(id);
    lastRoll.delete(id);
    lastAuto.delete(id);
    shiftStart.delete(id);
    delete players[id];
    budgets.delete(id);
  };

  return { players, join, move, spin, buy, tune, unlock, startShift, endShift, mix, serve, buyChest, wear, table, roulette, setAuto, playDuel, duel, persist, tick, guests, remove };
}
