// Drei Walzen in 2D. Das Ergebnis steht vorher fest, die Animation zeigt es nur.
import { gsap } from "gsap";
import { calm } from "../feel.ts";
import { Application, Container, Graphics } from "pixi.js";
import { pick, type Reels, type SlotSymbol } from "../../../shared/slots.ts";
import { createSymbol } from "./symbols.ts";

const CELL = 110;
const GAP = 10;
const WIDTH = CELL * 3 + GAP * 4;
const HEIGHT = 190;
const MIDDLE = HEIGHT / 2;

export async function createReels(host: HTMLElement) {
  const app = new Application();
  await app.init({
    width: WIDTH, height: HEIGHT, antialias: true, backgroundAlpha: 0,
    resolution: Math.min(devicePixelRatio, 2), autoDensity: true,
  });
  host.append(app.canvas);

  const strips = [0, 1, 2].map((index) => {
    const x = GAP + index * (CELL + GAP);
    const reel = new Container({ x });
    reel.addChild(new Graphics().roundRect(0, 0, CELL, HEIGHT, 12).fill(0xf1ecf5));
    const mask = new Graphics().roundRect(0, 0, CELL, HEIGHT, 12).fill(0xffffff);
    const strip = new Container({ x: CELL / 2 });
    strip.mask = mask;
    reel.addChild(mask, strip);
    app.stage.addChild(reel);
    return strip;
  });
  const line = new Graphics().roundRect(4, MIDDLE - 52, WIDTH - 8, 104, 14).stroke({ width: 4, color: 0xf75a12 });
  app.stage.addChild(line);

  const random = () => pick(Math.random); // nur Füllsymbole, ohne Einfluss aufs Ergebnis
  /** Füllt eine Walze von unten (`symbols[0]`, Mitte bei Index 1) nach oben. */
  const fill = (strip: Container, symbols: SlotSymbol[]) => {
    strip.removeChildren().forEach((child) => child.destroy());
    strip.y = 0;
    symbols.forEach((symbol, index) => {
      const graphics = createSymbol(symbol);
      graphics.y = MIDDLE - (index - 1) * CELL;
      strip.addChild(graphics);
    });
  };

  let shown: Reels = ["sieben", "sieben", "sieben"];
  strips.forEach((strip, index) => fill(strip, [random(), shown[index], random()]));

  const spin = (result: Reels, onStop?: () => void) =>
    new Promise<void>((resolve) => {
      const timeline = gsap.timeline({
        onComplete: () => {
          shown = result;
          resolve();
        },
      });
      // Passen die ersten beiden, lässt sich die dritte Walze Zeit.
      const suspense = result[0] === result[1];
      strips.forEach((strip, index) => {
        const slow = suspense && index === 2;
        const steps = slow ? 40 : 12 + index * 5;
        const symbols = Array.from({ length: steps + 3 }, random);
        symbols[1] = shown[index];
        symbols[steps + 1] = result[index];
        fill(strip, symbols);
        const wind = calm() ? 0 : 0.14;
        if (wind) timeline.to(strip, { y: -CELL * 0.16, duration: wind, ease: "power2.out" }, 0);
        timeline.to(strip, { y: steps * CELL, duration: slow ? 4 : 1.1 + index * 0.35, ease: slow ? "power3.out" : "back.out(0.6)", onComplete: onStop }, wind);
      });
    });

  /** Lässt die Gewinnlinie aufblinken. */
  const celebrate = () => gsap.fromTo(line, { alpha: 0.15 }, { alpha: 1, duration: 0.18, repeat: 7, yoyo: true });

  return { spin, celebrate };
}
