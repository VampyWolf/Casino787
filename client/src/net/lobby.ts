// Spielregeln, die nur beim Gastgeber laufen. Kennt weder Netzwerk noch Grafik.
import { isFree, MAX_NAME_LENGTH, WALK_SPEED, type MoveMessage } from "../../../shared/world.ts";

export interface Player {
  name: string;
  x: number;
  z: number;
  rotation: number;
  color: number;
}
export type Players = Record<string, Player>;

export const MAX_PLAYERS = 8;
const COLORS = [0xe5484d, 0x3e63dd, 0x30a46c, 0xf5a524, 0x8e4ec6, 0x12a594, 0xe93d82, 0xf76b15];
// Etwas Reserve für ungleichmäßig ankommende Pakete.
const SPEED_TOLERANCE = 1.25;
const MAX_STORED_DISTANCE = WALK_SPEED * 0.5;

export function createLobby(now: () => number = Date.now) {
  const players: Players = {};
  const budgets = new Map<string, { distance: number; time: number }>();
  let joined = 0;

  /** false, wenn das Casino voll ist. */
  const join = (id: string, name: unknown) => {
    if (players[id]) return true;
    if (Object.keys(players).length >= MAX_PLAYERS) return false;
    const index = joined++;
    const trimmed = typeof name === "string" ? name.trim().slice(0, MAX_NAME_LENGTH) : "";
    players[id] = {
      name: trimmed || "Gast",
      color: COLORS[index % COLORS.length],
      x: ((index % 5) - 2) * 1.2,
      z: 4,
      rotation: Math.PI,
    };
    budgets.set(id, { distance: MAX_STORED_DISTANCE, time: now() });
    return true;
  };

  /** false, wenn die Bewegung nicht erlaubt ist. */
  const move = (id: string, { x, z, rotation }: MoveMessage) => {
    const player = players[id];
    const budget = budgets.get(id);
    if (!player || !budget || ![x, z, rotation].every(Number.isFinite)) return false;

    const time = now();
    budget.distance = Math.min(
      MAX_STORED_DISTANCE,
      budget.distance + ((time - budget.time) / 1000) * WALK_SPEED * SPEED_TOLERANCE,
    );
    budget.time = time;

    const distance = Math.hypot(x - player.x, z - player.z);
    if (distance > budget.distance || !isFree({ x, z })) return false;
    budget.distance -= distance;
    Object.assign(player, { x, z, rotation });
    return true;
  };

  const remove = (id: string) => {
    delete players[id];
    budgets.delete(id);
  };

  return { players, join, move, remove };
}
