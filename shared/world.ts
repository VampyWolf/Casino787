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

export const SLOT_MACHINES: Box[] = [
  { x: -9.3, z: 1.5, width: 1, depth: 1.2, height: 2 },
  { x: -9.3, z: 4.5, width: 1, depth: 1.2, height: 2 },
];
const SLOT_REACH = 2;

export const nearSlotMachine = ({ x, z }: Position, tolerance = 0) =>
  SLOT_MACHINES.some((machine) => Math.hypot(x - machine.x, z - machine.z) <= SLOT_REACH + tolerance);

/** Die Theke. Dahinter arbeitet man, davor sitzen die Gäste. */
export const BAR: Box = { x: 0, z: -5.6, width: 6, depth: 1, height: 1.1 };
export const SEATS: Box[] = [-2.25, -0.75, 0.75, 2.25].map((x) => ({ x, z: -4.6, width: 0.5, depth: 0.5, height: 0.6 }));
/** So nah muss man an einem Gast sein, auch quer über die Theke. */
export const SERVE_REACH = 2.3;

export interface Position {
  x: number;
  z: number;
}

export interface MoveMessage extends Position {
  rotation: number;
  run?: boolean;
}

/** Abstand zur Kante eines Kastens, 0 darin. */
export const distanceTo = ({ x, z }: Position, box: Box) =>
  Math.hypot(Math.max(Math.abs(x - box.x) - box.width / 2, 0), Math.max(Math.abs(z - box.z) - box.depth / 2, 0));
export const REACH = 1.2;

export function isFree({ x, z }: Position): boolean {
  if (Math.abs(x) > HALF_WIDTH - PLAYER_RADIUS) return false;
  if (Math.abs(z) > HALF_DEPTH - PLAYER_RADIUS) return false;
  return [BAR, ...SEATS, ...SLOT_MACHINES].every((box) => distanceTo({ x, z }, box) >= PLAYER_RADIUS);
}

/** Bewegt je Achse einzeln, damit man an Wänden entlanggleitet. */
export function step(from: Position, dx: number, dz: number): Position {
  let { x, z } = from;
  if (isFree({ x: x + dx, z })) x += dx;
  if (isFree({ x, z: z + dz })) z += dz;
  return { x, z };
}
