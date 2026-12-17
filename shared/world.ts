// Raummaße und Bewegungsregeln. Alle Spieler und der Gastgeber benutzen dieselben Werte.

export const HALF_WIDTH = 10;
export const HALF_DEPTH = 8;
export const PLAYER_RADIUS = 0.4;
export const WALK_SPEED = 4; // Meter pro Sekunde
export const RUN_SPEED = 6; // mit Umschalttaste; mit vollem Glas verschüttet man
export const SEND_INTERVAL_MS = 50;
export const MAX_NAME_LENGTH = 16;

export interface Box {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}

/** Die Automaten stehen als Insel mitten im Raum, je zwei nach vorn und nach hinten. `turn` dreht das Modell. */
export const SLOT_ISLAND = { x: 0, z: 0, radius: 2.8 };
export const SLOT_MACHINES: (Box & { turn: number })[] = [1, -1].flatMap((side) =>
  [-0.7, 0.7].map((x) => ({ x, z: side * 0.55, width: 1.2, depth: 1.1, height: 2.4, turn: side > 0 ? 0 : Math.PI })));
const SLOT_REACH = 1.7;

export const nearSlotMachine = ({ x, z }: Position, tolerance = 0) =>
  SLOT_MACHINES.some((machine) => Math.hypot(x - machine.x, z - machine.z) <= SLOT_REACH + tolerance);

/** Die Theke. Dahinter arbeitet man, davor sitzen die Gäste. */
export const BAR: Box = { x: 0, z: -5.6, width: 6, depth: 1, height: 1.1 };
export const SEATS: Box[] = [-2.25, -0.75, 0.75, 2.25].map((x) => ({ x, z: -4.6, width: 0.5, depth: 0.5, height: 0.6 }));
/** Verkaufsstand für Truhen, an der vorderen Wand aus dem Weg. */
export const SHOP: Box = { x: 5.5, z: 7.3, width: 2.4, depth: 0.8, height: 1 };
/** Blackjack-Tisch an der rechten Wand, der Geber steht dahinter. */
export const BLACKJACK: Box = { x: 8.7, z: -2.5, width: 1.2, depth: 2.6, height: 0.9 };
/** Roulette-Tisch, neben Blackjack an der rechten Wand. */
export const ROULETTE: Box = { x: 8.7, z: 2.5, width: 1.2, depth: 2.6, height: 0.9 };
/** Das geheime Hinterzimmer hinter der Rückwand, samt Durchgang (Lücke in der Wand, die wie Wand aussieht). */
export const BACK_ROOM = { x: -7.25, z: -10.8, width: 5, depth: 5 };
export const DOOR = { x: -7.4, width: 1.4 };
export const DUEL_TABLE: Box = { x: -7.25, z: -11, width: 1.4, depth: 1.4, height: 0.9 };
export const inBackRoom = ({ z }: Position) => z < -HALF_DEPTH - 0.15;
/** Schränke hinter der Theke, Pflanzen und Lampen: Auch da läuft man nicht durch. */
export const CABINETS: Box[] = [-2.4, -1.2, 0, 1.2, 2.4].map((x) => ({ x, z: -HALF_DEPTH + 0.22, width: 1.2, depth: 0.44, height: 0.9 }));
export const PLANTS: Box[] = [-1, 1].flatMap((side) =>
  [-1, 1].map((end) => ({ x: side * (HALF_WIDTH - 0.4), z: end * (HALF_DEPTH - 0.4), width: 0.6, depth: 0.6, height: 1.3 })));
export const LAMPS: Box[] = [-4.5, 4.5].map((x) => ({ x, z: -HALF_DEPTH + 0.35, width: 0.5, depth: 0.5, height: 2 }));
/** So nah muss man an einem Gast sein, auch quer über die Theke. */
export const SERVE_REACH = 2.3;

export interface Position {
  x: number;
  z: number;
}

export interface MoveMessage extends Position {
  rotation: number;
  y?: number;
  run?: boolean;
}

/** Abstand zur Kante eines Kastens, 0 darin. */
export const distanceTo = ({ x, z }: Position, box: Box) =>
  Math.hypot(Math.max(Math.abs(x - box.x) - box.width / 2, 0), Math.max(Math.abs(z - box.z) - box.depth / 2, 0));
export const REACH = 1.2;

/** Innerhalb von Halle, Durchgang oder Hinterzimmer. */
function inside({ x, z }: Position) {
  const r = PLAYER_RADIUS;
  if (Math.abs(x) <= HALF_WIDTH - r && Math.abs(z) <= HALF_DEPTH - r) return true;
  const { x: roomX, z: roomZ, width, depth } = BACK_ROOM;
  if (Math.abs(x - roomX) <= width / 2 - r && Math.abs(z - roomZ) <= depth / 2 - r) return true;
  return Math.abs(x - DOOR.x) <= DOOR.width / 2 - r && z >= roomZ + depth / 2 - r && z <= -HALF_DEPTH + r;
}

export function isFree({ x, z }: Position): boolean {
  if (!inside({ x, z })) return false;
  return [BAR, SHOP, BLACKJACK, ROULETTE, DUEL_TABLE, ...CABINETS, ...PLANTS, ...LAMPS, ...SEATS, ...SLOT_MACHINES].every((box) => distanceTo({ x, z }, box) >= PLAYER_RADIUS);
}

/** Bewegt je Achse einzeln, damit man an Wänden entlanggleitet. */
export function step(from: Position, dx: number, dz: number): Position {
  let { x, z } = from;
  if (isFree({ x: x + dx, z })) x += dx;
  if (isFree({ x, z: z + dz })) z += dz;
  return { x, z };
}
