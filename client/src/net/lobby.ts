// Spielregeln, die nur beim Gastgeber laufen. Kennt weder Netzwerk noch Grafik.
import { CHARACTERS, type Character } from "../../../shared/characters.ts";
import {
  BETS, betsFor, cashback, streakTimes, LUCKY_CHANCE, LUCKY_SPINS, magnetChance, multiplier, pick, rerollChance, secureRandom, SKILLS, START_MONEY,
  type Reels, type SkillId, type Skills,
} from "../../../shared/slots.ts";
import {
  DRINKS, NEXT_GUEST_MS, PAY_PER_DRINK, SHAKE_BONUS, TIP, TIP_WITHIN_MS,
  type Drink, type Guests, type Mix, type Shift,
} from "../../../shared/bar.ts";
import { BAR, distanceTo, isFree, MAX_NAME_LENGTH, nearSlotMachine, REACH, RUN_SPEED, SEATS, SERVE_REACH, type MoveMessage } from "../../../shared/world.ts";

export interface Player {
  name: string;
  character: Character;
  x: number;
  z: number;
  rotation: number;
  color: number;
  money: number;
  skills: Skills;
  /** Verbleibende Drehs mit Anfängerglück. */
  luck: number;
  /** Treffer in Folge an der Slotmaschine. */
  streak: number;
  shift?: Shift;
  /** Letzte Meldung von der Bar. */
  notice?: string;
}
/** `first`: die Niete, die durch „Zweite Chance“ neu gedreht wurde. */
export type SpinResult = { reels: Reels; first?: Reels; lucky?: boolean; times: number; bet: number; win: number; money: number } | { error: string };
const SPIN_PAUSE_MS = 1500;
export type Players = Record<string, Player>;

export const MAX_PLAYERS = 8;
export const COLORS = [0xe5484d, 0x3e63dd, 0x30a46c, 0xf5a524, 0x8e4ec6, 0x12a594, 0xe93d82, 0xf76b15];
// Etwas Reserve für ungleichmäßig ankommende Pakete.
const SPEED_TOLERANCE = 1.25;
const MAX_STORED_DISTANCE = RUN_SPEED * 0.5;

export function createLobby(now: () => number = Date.now, random: () => number = secureRandom) {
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

  /** false, wenn das Casino voll ist. */
  const join = (id: string, name: unknown, character?: unknown) => {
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
      luck: LUCKY_SPINS,
      streak: 0,
    };
    budgets.set(id, { distance: MAX_STORED_DISTANCE, time: now() });
    return true;
  };

  /** false, wenn die Bewegung nicht erlaubt ist. */
  const move = (id: string, { x, z, rotation, run }: MoveMessage) => {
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
    if (distance > budget.distance || !isFree({ x, z })) return false;
    budget.distance -= distance;
    Object.assign(player, { x, z, rotation });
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
    const { skills } = player;
    const roll = (): Reels => {
      const reels: Reels = [pick(random), pick(random), pick(random)];
      const magnet = magnetChance(skills);
      if (magnet > 0 && reels[0] === reels[1] && random() < magnet) reels[2] = reels[0];
      return reels;
    };
    let reels = roll();
    let first: Reels | undefined;
    let lucky: boolean | undefined;
    if (multiplier(reels, skills) === 0) {
      lucky = player.luck > 0 && random() < LUCKY_CHANCE;
      const reroll = rerollChance(skills);
      if (lucky || (reroll > 0 && random() < reroll)) {
        first = reels;
        reels = roll();
      }
    }
    if (player.luck > 0) player.luck--;
    const factor = multiplier(reels, skills);
    // Ein Treffer durch Anfängerglück zahlt einfach und lässt die Streak, wie sie ist.
    const byLuck = Boolean(lucky && first);
    if (factor === 0) player.streak = 0;
    else if (!byLuck) player.streak++;
    const times = factor === 0 ? 0 : byLuck ? 1 : streakTimes(player.streak);
    const win = Math.round(bet * (factor ? factor * times : cashback(skills)));
    player.money += win - bet;
    return { reels, first, ...(first && lucky ? { lucky } : {}), times, bet, win, money: player.money };
  };

  const buy = (id: string, skill: SkillId) => {
    const player = players[id];
    if (!player || !Object.hasOwn(SKILLS, skill)) return;
    const { costs, needs } = SKILLS[skill];
    const owned = player.skills[skill] ?? 0;
    const cost = costs[owned];
    if (cost === undefined || player.money < cost || (needs && !player.skills[needs])) return;
    player.money -= cost;
    player.skills[skill] = owned + 1;
  };

  /** Setzt neue Gäste auf freie Hocker; true, wenn sich etwas geändert hat. */
  const tick = () => {
    let changed = false;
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
    player.notice = `Feierabend. Verdient: ${player.shift.earned}`;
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
    const pay = PAY_PER_DRINK + (shaken ? SHAKE_BONUS : 0) + (waited <= TIP_WITHIN_MS ? TIP : 0);
    player.money += pay;
    player.shift.earned += pay;
    player.notice = `Danke! ${pay} verdient.`;
    guests[seat] = null;
    emptiedAt[seat] = now();
  };

  const remove = (id: string) => {
    lastSpin.delete(id);
    shiftStart.delete(id);
    delete players[id];
    budgets.delete(id);
  };

  return { players, join, move, spin, buy, startShift, endShift, mix, serve, tick, guests, remove };
}
