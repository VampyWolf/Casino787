// Selbst gezeichnete Symbole, jeweils um den Nullpunkt, etwa 80 × 80 groß.
import { Graphics } from "pixi.js";
import type { SlotSymbol } from "../../../shared/slots.ts";

const DARK = 0x2a1a14;
const outline = { width: 3, color: DARK };

const draw: Record<SlotSymbol, (g: Graphics) => void> = {
  kirsche: (g) => {
    g.moveTo(-16, 8).quadraticCurveTo(-6, -26, 14, -34).moveTo(18, 12).quadraticCurveTo(16, -12, 14, -34)
      .stroke({ width: 5, color: 0x3f8f46 });
    g.ellipse(26, -31, 13, 7).fill(0x54ad5a).stroke(outline);
    for (const [x, y] of [[-17, 18], [18, 22]]) {
      g.circle(x, y, 17).fill(0xd7263d).stroke(outline);
      g.circle(x - 6, y - 6, 4).fill(0xff9aa8);
    }
  },
  zitrone: (g) => {
    g.ellipse(0, 2, 34, 25).fill(0xf7d038).stroke(outline);
    g.circle(34, 2, 5).fill(0xf7d038).stroke(outline);
    g.ellipse(-12, -8, 11, 6).fill(0xfff0a3);
    g.ellipse(8, -28, 14, 7).fill(0x54ad5a).stroke(outline);
  },
  glocke: (g) => {
    g.moveTo(-32, 22).bezierCurveTo(-18, 14, -26, -32, 0, -32).bezierCurveTo(26, -32, 18, 14, 32, 22).closePath()
      .fill(0xe8a924).stroke(outline);
    g.circle(0, 30, 8).fill(0xb97a12).stroke(outline);
    g.circle(0, -35, 5).fill(0xe8a924).stroke(outline);
    g.ellipse(-10, -14, 4, 11).fill(0xffd873);
  },
  stern: (g) => {
    g.star(0, 2, 5, 38, 17).fill(0xff8a3d).stroke(outline);
    g.star(0, 2, 5, 18, 8).fill(0xffd873);
  },
  diamant: (g) => {
    g.poly([-20, -28, 20, -28, 36, -8, 0, 34, -36, -8]).fill(0x4cc9f0).stroke(outline);
    g.poly([-20, -28, -8, -8, -36, -8]).fill(0x9be3f8);
    g.poly([-8, -8, 8, -8, 0, 34]).fill(0x2a9fd0);
    g.moveTo(-36, -8).lineTo(36, -8).stroke({ width: 2, color: DARK });
  },
  sieben: (g) => {
    g.poly([-28, -32, 30, -32, 30, -18, 4, 34, -18, 34, 8, -16, -28, -16]).fill(0xd7263d)
      .stroke({ width: 4, color: 0xffd873 });
  },
};

export function createSymbol(symbol: SlotSymbol) {
  const graphics = new Graphics();
  draw[symbol](graphics);
  return graphics;
}
