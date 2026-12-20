import { codeFor, codeOf, type Action } from "./keys.ts";
import { settings } from "./settings.ts";

const MOVES: [Action, number, number][] = [["forward", 0, 1], ["back", 0, -1], ["left", -1, 0], ["right", 1, 0]];
/** Die Pfeiltasten gehen immer mit. */
const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

export function createInput(canvas: HTMLCanvasElement) {
  const pressed = new Set<string>();
  const camera = { yaw: 0, pitch: 0.6 };

  addEventListener("keydown", (event) => {
    // Im Namensfeld muss man W, A, S und D tippen können.
    if (event.target instanceof HTMLInputElement) return;
    const code = codeOf(event);
    pressed.add(code);
    if (MOVES.some(([action]) => codeFor(action) === code) || ARROWS.includes(code)) event.preventDefault();
  });
  addEventListener("keyup", (event) => pressed.delete(codeOf(event)));
  // Sonst läuft die Figur weiter, wenn man bei gedrückter Taste das Fenster wechselt.
  addEventListener("blur", () => pressed.clear());

  // Ein Klick fängt die Maus ein, Esc gibt sie wieder frei (das macht der Browser selbst).
  canvas.addEventListener("click", async () => {
    try {
      await canvas.requestPointerLock();
    } catch {
      // Direkt nach Esc lehnt der Browser kurz ab; der nächste Klick klappt wieder.
    }
  });
  document.addEventListener("mousemove", (event) => {
    if (document.pointerLockElement !== canvas) return;
    // Manche Browser melden vereinzelt riesige Sprünge.
    const limit = (value: number) => Math.max(-200, Math.min(200, value));
    camera.yaw -= limit(event.movementX) * 0.003 * settings.sensitivity;
    camera.pitch = Math.min(1.3, Math.max(0.2, camera.pitch + limit(event.movementY) * 0.003 * settings.sensitivity));
  });

  /** Gewünschte Richtung: x nach rechts, y nach vorn, höchstens Länge 1. */
  const direction = () => {
    let x = 0;
    let y = 0;
    MOVES.forEach(([action, dx, dy], index) => {
      if (!pressed.has(codeFor(action)) && !pressed.has(ARROWS[index])) return;
      x += dx;
      y += dy;
    });
    const length = Math.hypot(x, y);
    return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
  };

  return { camera, direction, running: () => pressed.has(codeFor("sprint")), release: () => pressed.clear() };
}
