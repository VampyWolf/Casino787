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
/** Die Räume hinter der rechten Wand: erst Blackjack, dann Roulette, am Ende der Poker-Raum. */
export type Room = "blackjack" | "roulette" | "poker";
export const ROOM_LIST: Room[] = ["blackjack", "roulette", "poker"];
export type Unlocked = Partial<Record<Room, boolean>>;
export const ROOMS: Record<Room, { x: number; z: number; width: number; depth: number; price: number; name: string; needs?: Room }> = {
  blackjack: { x: 15, z: 0, width: 9.4, depth: 10, price: 15_000, name: "Blackjack-Raum" },
  roulette: { x: 25, z: 0, width: 9.4, depth: 10, price: 250_000, name: "Roulette-Raum", needs: "blackjack" },
  poker: { x: 35, z: 0, width: 9.4, depth: 10, price: 2_500_000, name: "Poker-Raum", needs: "roulette" },
};
/** Türen in den Wänden. Solange ein Raum gesperrt ist, steht die Tür als Hindernis im Durchgang. */
export const DOOR_WIDTH = 2.4;
export const GATES: Record<Room, Box> = {
  blackjack: { x: HALF_WIDTH + 0.15, z: 0, width: 0.3, depth: DOOR_WIDTH, height: 2.6 },
  roulette: { x: 20, z: 0, width: 0.6, depth: DOOR_WIDTH, height: 2.6 },
  poker: { x: 30, z: 0, width: 0.6, depth: DOOR_WIDTH, height: 2.6 },
};
/** Blackjack-Tisch im ersten Raum, der Geber steht dahinter. */
export const BLACKJACK: Box = { x: 16.5, z: 0, width: 1.2, depth: 2.6, height: 0.9 };
/** Roulette-Tisch im zweiten Raum. */
export const ROULETTE: Box = { x: 26.5, z: 0, width: 1.2, depth: 2.6, height: 0.9 };
/** Pokertisch im dritten Raum. */
export const POKER: Box = { x: 36.5, z: 0, width: 1.2, depth: 2.6, height: 0.9 };
/** Pflanzen in den Ecken der neuen Räume. */
export const ROOM_PLANTS: Box[] = ROOM_LIST.flatMap((room) =>
  [-1, 1].flatMap((side) => [-1, 1].map((end) => ({
    x: ROOMS[room].x + side * (ROOMS[room].width / 2 - 0.4), z: end * (ROOMS[room].depth / 2 - 0.4), width: 0.6, depth: 0.6, height: 1.3,
  }))));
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
/**
 * Dekoration aus dem Kenney Furniture Kit. `solid` heißt: Man läuft nicht hindurch. `turn` dreht das Modell um die
 * Hochachse; ohne Drehung schaut die Vorderseite nach +z (Richtung Zuschauer). Breite und Tiefe gelten vor dem Drehen.
 */
export interface Decor extends Box {
  model: string;
  turn?: number;
  solid?: boolean;
  /** Höhe über dem Boden, etwa für Wandlampen. */
  y?: number;
  /** Farbton, der mit den Farben des Modells multipliziert wird. */
  tint?: number;
}
const WEST = Math.PI / 2;
const EAST = -Math.PI / 2;
export const DECOR: Decor[] = [
  // Lounge an der linken Wand der Halle: zwei Sofas, ein Tisch, ein Teppich, Stehlampen.
  { model: "rugRectangle", x: -7.6, z: 0, width: 4.6, depth: 3, height: 0.02, turn: WEST, y: 0.025, tint: 0x806a4a },
  { model: "loungeSofa", x: -9.2, z: -1.7, width: 2.2, depth: 0.95, height: 1, turn: WEST, solid: true, tint: 0x8060a0 },
  { model: "loungeSofa", x: -9.2, z: 1.7, width: 2.2, depth: 0.95, height: 1, turn: WEST, solid: true, tint: 0x8060a0 },
  { model: "tableCoffee", x: -7.7, z: 0, width: 1.3, depth: 0.7, height: 0.45, turn: WEST, solid: true, tint: 0x9a7a5a },
  { model: "lampSquareFloor", x: -9.5, z: -3.5, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  { model: "lampSquareFloor", x: -9.5, z: 3.5, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  // Rechte Wand der Halle: Bücherregale und Lampen links und rechts der Tür.
  { model: "bookcaseClosedWide", x: 9.4, z: -4.6, width: 2.4, depth: 0.5, height: 1.4, turn: EAST, solid: true, tint: 0x9a7a5a },
  { model: "bookcaseClosedWide", x: 9.4, z: 4.6, width: 2.4, depth: 0.5, height: 1.4, turn: EAST, solid: true, tint: 0x9a7a5a },
  { model: "lampSquareFloor", x: 9.5, z: -2.3, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  { model: "lampSquareFloor", x: 9.5, z: 2.3, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  { model: "rugDoormat", x: 8.7, z: 0, width: 1.4, depth: 0.9, height: 0.02, turn: WEST, y: 0.025, tint: 0x806a4a },
  // Blackjack-Raum
  { model: "rugRounded", x: 16, z: 0, width: 4.6, depth: 3.2, height: 0.02, turn: WEST, y: 0.025, tint: 0x806a4a },
  { model: "loungeSofa", x: 13.2, z: -4.4, width: 2.2, depth: 0.95, height: 1, solid: true, tint: 0x8060a0 },
  { model: "loungeSofa", x: 17.8, z: -4.4, width: 2.2, depth: 0.95, height: 1, solid: true, tint: 0x8060a0 },
  { model: "sideTable", x: 15.5, z: -4.6, width: 0.9, depth: 0.5, height: 0.6, solid: true, tint: 0x9a7a5a },
  { model: "lampRoundTable", x: 15.5, z: -4.6, width: 0.3, depth: 0.3, height: 0.45, y: 0.6 },
  { model: "bookcaseClosedWide", x: 14.5, z: 4.7, width: 2.4, depth: 0.5, height: 1.4, turn: Math.PI, solid: true, tint: 0x9a7a5a },
  { model: "lampSquareFloor", x: 11.6, z: -4.5, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  { model: "lampSquareFloor", x: 11.6, z: 4.5, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  { model: "lampWall", x: 12.5, z: 4.82, width: 0.6, depth: 0.3, height: 0.3, turn: Math.PI, y: 1.7 },
  { model: "lampWall", x: 17, z: 4.82, width: 0.6, depth: 0.3, height: 0.3, turn: Math.PI, y: 1.7 },
  { model: "lampWall", x: 12.5, z: -4.82, width: 0.6, depth: 0.3, height: 0.3, y: 1.7 },
  { model: "lampWall", x: 17, z: -4.82, width: 0.6, depth: 0.3, height: 0.3, y: 1.7 },
  // Roulette-Raum
  { model: "rugRounded", x: 26, z: 0, width: 4.6, depth: 3.2, height: 0.02, turn: WEST, y: 0.025, tint: 0x806a4a },
  { model: "loungeChair", x: 22.6, z: -4.3, width: 1.1, depth: 0.95, height: 1, solid: true, tint: 0x8060a0 },
  { model: "loungeChair", x: 24, z: -4.3, width: 1.1, depth: 0.95, height: 1, solid: true, tint: 0x8060a0 },
  { model: "tableRound", x: 24.2, z: 4.3, width: 1.6, depth: 1.6, height: 0.7, solid: true, tint: 0x9a7a5a },
  { model: "loungeChair", x: 22.4, z: 4.3, width: 1.1, depth: 0.95, height: 1, turn: WEST, solid: true, tint: 0x8060a0 },
  { model: "bookcaseClosedWide", x: 27, z: -4.7, width: 2.4, depth: 0.5, height: 1.4, solid: true, tint: 0x9a7a5a },
  { model: "speaker", x: 28.9, z: -2, width: 0.4, depth: 0.4, height: 1.4, solid: true },
  { model: "speaker", x: 28.9, z: 2, width: 0.4, depth: 0.4, height: 1.4, solid: true },
  { model: "lampSquareFloor", x: 21.6, z: -4.5, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  { model: "lampSquareFloor", x: 21.6, z: 4.5, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  { model: "lampWall", x: 24, z: 4.82, width: 0.6, depth: 0.3, height: 0.3, turn: Math.PI, y: 1.7 },
  { model: "lampWall", x: 27.5, z: 4.82, width: 0.6, depth: 0.3, height: 0.3, turn: Math.PI, y: 1.7 },
  // Poker-Raum
  { model: "rugRounded", x: 36, z: 0, width: 4.6, depth: 3.2, height: 0.02, turn: WEST, y: 0.025, tint: 0x806a4a },
  { model: "loungeSofa", x: 33, z: 4.3, width: 2.2, depth: 0.95, height: 1, turn: Math.PI, solid: true, tint: 0x8060a0 },
  { model: "loungeSofa", x: 37.6, z: 4.3, width: 2.2, depth: 0.95, height: 1, turn: Math.PI, solid: true, tint: 0x8060a0 },
  { model: "sideTable", x: 35.3, z: 4.5, width: 0.9, depth: 0.5, height: 0.6, solid: true, tint: 0x9a7a5a },
  { model: "lampRoundTable", x: 35.3, z: 4.5, width: 0.3, depth: 0.3, height: 0.45, y: 0.6 },
  { model: "bookcaseClosedWide", x: 34.5, z: -4.7, width: 2.4, depth: 0.5, height: 1.4, solid: true, tint: 0x9a7a5a },
  { model: "tableRound", x: 32.4, z: -3.9, width: 1.4, depth: 1.4, height: 0.7, solid: true, tint: 0x9a7a5a },
  { model: "speaker", x: 38.9, z: -2, width: 0.4, depth: 0.4, height: 1.4, solid: true },
  { model: "speaker", x: 38.9, z: 2, width: 0.4, depth: 0.4, height: 1.4, solid: true },
  { model: "lampSquareFloor", x: 31.6, z: -4.5, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  { model: "lampSquareFloor", x: 31.6, z: 4.5, width: 0.22, depth: 0.22, height: 1.6, solid: true },
  { model: "lampWall", x: 33, z: -4.82, width: 0.6, depth: 0.3, height: 0.3, y: 1.7 },
  { model: "lampWall", x: 37.5, z: -4.82, width: 0.6, depth: 0.3, height: 0.3, y: 1.7 },
  { model: "lampWall", x: 33, z: 4.82, width: 0.6, depth: 0.3, height: 0.3, turn: Math.PI, y: 1.7 },
  { model: "lampWall", x: 37.5, z: 4.82, width: 0.6, depth: 0.3, height: 0.3, turn: Math.PI, y: 1.7 },
];
/** Der Platz, den ein Möbelstück am Boden einnimmt, mit Drehung (bei Vierteldrehung tauschen Breite und Tiefe). */
export const footprint = ({ turn = 0, width, depth, ...rest }: Decor): Box => {
  const sideways = Math.abs(Math.sin(turn)) > 0.5;
  return { ...rest, width: sideways ? depth : width, depth: sideways ? width : depth };
};
export const SOLID_DECOR: Box[] = DECOR.filter((item) => item.solid).map(footprint);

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

/** Innerhalb von Halle, Räumen, Durchgängen oder Hinterzimmer. */
function inside({ x, z }: Position) {
  const r = PLAYER_RADIUS;
  if (Math.abs(x) <= HALF_WIDTH - r && Math.abs(z) <= HALF_DEPTH - r) return true;
  for (const room of ROOM_LIST) {
    const { x: roomX, z: roomZ, width, depth } = ROOMS[room];
    if (Math.abs(x - roomX) <= width / 2 - r && Math.abs(z - roomZ) <= depth / 2 - r) return true;
    // Die Tür in der Wand davor.
    if (Math.abs(x - GATES[room].x) <= 1.2 && Math.abs(z - GATES[room].z) <= DOOR_WIDTH / 2 - r) return true;
  }
  const { x: roomX, z: roomZ, width, depth } = BACK_ROOM;
  if (Math.abs(x - roomX) <= width / 2 - r && Math.abs(z - roomZ) <= depth / 2 - r) return true;
  return Math.abs(x - DOOR.x) <= DOOR.width / 2 - r && z >= roomZ + depth / 2 - r && z <= -HALF_DEPTH + r;
}

/** Ohne Angabe ist kein Raum offen. */
export function isFree({ x, z }: Position, unlocked: Unlocked = {}): boolean {
  if (!inside({ x, z })) return false;
  const doors = ROOM_LIST.filter((room) => !unlocked[room]).map((room) => GATES[room]);
  return [BAR, SHOP, BLACKJACK, ROULETTE, POKER, DUEL_TABLE, ...CABINETS, ...PLANTS, ...LAMPS, ...SEATS, ...SLOT_MACHINES, ...ROOM_PLANTS, ...SOLID_DECOR, ...doors].every((box) => distanceTo({ x, z }, box) >= PLAYER_RADIUS);
}

/** Bewegt je Achse einzeln, damit man an Wänden entlanggleitet. */
export function step(from: Position, dx: number, dz: number, unlocked: Unlocked = {}): Position {
  let { x, z } = from;
  if (isFree({ x: x + dx, z }, unlocked)) x += dx;
  if (isFree({ x, z: z + dz }, unlocked)) z += dz;
  return { x, z };
}
