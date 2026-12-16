// Raummaße und Bewegungsregeln. Alle Spieler und der Gastgeber benutzen dieselben Werte.

export const HALF_WIDTH = 10;
export const HALF_DEPTH = 8;
export const PLAYER_RADIUS = 0.4;
export const WALK_SPEED = 4; // Meter pro Sekunde
export const SEND_INTERVAL_MS = 50;
export const MAX_NAME_LENGTH = 16;

export interface Box {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}

/** Platzhalter für Tische und Automaten. */
export const OBSTACLES: Box[] = [
  { x: -4, z: -2, width: 3, depth: 1.6, height: 1 },
  { x: 4, z: -2, width: 3, depth: 1.6, height: 1 },
  { x: -8.8, z: 3, width: 1.2, depth: 4, height: 1.8 },
];

export interface Position {
  x: number;
  z: number;
}

export interface MoveMessage extends Position {
  rotation: number;
}

export function isFree({ x, z }: Position): boolean {
  if (Math.abs(x) > HALF_WIDTH - PLAYER_RADIUS) return false;
  if (Math.abs(z) > HALF_DEPTH - PLAYER_RADIUS) return false;
  return OBSTACLES.every((box) => {
    const dx = Math.max(Math.abs(x - box.x) - box.width / 2, 0);
    const dz = Math.max(Math.abs(z - box.z) - box.depth / 2, 0);
    return Math.hypot(dx, dz) >= PLAYER_RADIUS;
  });
}

/** Bewegt je Achse einzeln, damit man an Wänden entlanggleitet. */
export function step(from: Position, dx: number, dz: number): Position {
  let { x, z } = from;
  if (isFree({ x: x + dx, z })) x += dx;
  if (isFree({ x, z: z + dz })) z += dz;
  return { x, z };
}
