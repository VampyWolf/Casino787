const KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas: HTMLCanvasElement) {
  const pressed = new Set<string>();
  const camera = { yaw: 0, pitch: 0.6 };

  addEventListener("keydown", (event) => {
    // Im Namensfeld muss man W, A, S und D tippen können.
    if (event.target instanceof HTMLInputElement || !(event.code in KEYS)) return;
    pressed.add(event.code);
    event.preventDefault();
  });
  addEventListener("keyup", (event) => pressed.delete(event.code));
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
    camera.yaw -= limit(event.movementX) * 0.003;
    camera.pitch = Math.min(1.3, Math.max(0.2, camera.pitch + limit(event.movementY) * 0.003));
  });

  /** Gewünschte Richtung: x nach rechts, y nach vorn, höchstens Länge 1. */
  const direction = () => {
    let x = 0;
    let y = 0;
    for (const code of pressed) {
      x += KEYS[code][0];
      y += KEYS[code][1];
    }
    const length = Math.hypot(x, y);
    return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
  };

  let shift = false;
  addEventListener("keydown", (event) => (shift = event.shiftKey));
  addEventListener("keyup", (event) => (shift = event.shiftKey));
  addEventListener("blur", () => (shift = false));

  return { camera, direction, running: () => shift, release: () => pressed.clear() };
}
