// Tägliches Glücksrad. Das Ergebnis kommt vom Gastgeber, hier dreht nur das Bild dorthin.
import { gsap } from "gsap";
import { num } from "../../../shared/format.ts";
import { SEGMENTS, dayBefore, dayKey, streakFactor, type Daily, type DailyResult } from "../../../shared/daily.ts";
import { celebration } from "../slots/celebrate.ts";
import { calm } from "../feel.ts";
import { bang, play } from "../sound.ts";

const SVG = "http://www.w3.org/2000/svg";
const SLICE = 360 / SEGMENTS.length;

export function createDailyPanel(actions: { spin: () => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#daily")!;
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const wheel = find<SVGGElement>("#daily-wheel");
  const message = find<HTMLElement>("#daily-message");
  const info = find<HTMLElement>("#daily-info");
  const spinButton = find<HTMLButtonElement>("#daily-spin");

  const point = (angle: number, radius: number) => {
    const radians = (angle * Math.PI) / 180;
    return `${(Math.sin(radians) * radius).toFixed(2)} ${(-Math.cos(radians) * radius).toFixed(2)}`;
  };
  SEGMENTS.forEach((segment, index) => {
    const from = index * SLICE - SLICE / 2;
    const slice = document.createElementNS(SVG, "path");
    slice.setAttribute("d", `M0 0 L${point(from, 92)} A92 92 0 0 1 ${point(from + SLICE, 92)} Z`);
    slice.setAttribute("class", "slice");
    slice.dataset.rank = segment.factor >= 5 ? "top" : segment.factor >= 2 ? "high" : index % 2 ? "odd" : "even";
    const text = document.createElementNS(SVG, "text");
    text.textContent = segment.label;
    const [x, y] = point(index * SLICE, 66).split(" ");
    text.setAttribute("transform", `translate(${x} ${y}) rotate(${index * SLICE})`);
    text.setAttribute("class", "slice-label");
    wheel.append(slice, text);
  });

  gsap.set(wheel, { svgOrigin: "0 0" });
  let ready = false;
  let daily: Daily | undefined;
  let spinning = false;
  let turns = 0;
  let timeline: gsap.core.Timeline | undefined;
  /** Der Gewinn bleibt stehen, bis das Fenster neu geöffnet wird. */
  let outcome: { message: string; info: string } | undefined;

  const render = () => {
    spinButton.disabled = !ready || spinning;
    if (spinning) return;
    if (outcome) {
      message.textContent = outcome.message;
      info.textContent = outcome.info;
      return;
    }
    if (!ready) {
      message.textContent = "Heute hast du schon gedreht. Morgen wieder!";
      info.textContent = daily ? `${daily.streak} ${daily.streak === 1 ? "Tag" : "Tage"} in Folge` : "";
      return;
    }
    const next = daily?.day === dayBefore(dayKey(Date.now())) ? daily.streak + 1 : 1;
    message.textContent = "Einmal am Tag drehen.";
    info.textContent = `Heute: Tag ${next} in Folge, Bonus ×${streakFactor(next).toLocaleString("de-DE", { maximumFractionDigits: 1 })}`;
  };
  spinButton.addEventListener("click", () => {
    if (!ready || spinning) return;
    spinning = true;
    spinButton.disabled = true;
    message.textContent = "Das Rad dreht sich…";
    actions.spin();
  });

  const close = (force = false) => {
    if (root.hidden || (spinning && !force)) return;
    spinning = false;
    timeline?.kill();
    root.hidden = true;
    actions.closed();
  };
  find("#daily-close").addEventListener("click", () => close());

  return {
    get open() {
      return !root.hidden;
    },
    /** Während das Rad läuft, bleibt das Fenster offen, damit man den Gewinn sieht. */
    get busy() {
      return spinning;
    },
    show() {
      outcome = undefined;
      root.hidden = false;
      render();
    },
    close,
    set(nextReady: boolean, nextDaily: Daily | undefined) {
      ready = nextReady;
      daily = nextDaily;
      render();
    },
    /** `undefined`, wenn heute nicht mehr gedreht werden darf. */
    result(result: DailyResult | undefined) {
      if (!result) {
        spinning = false;
        return render();
      }
      // Mehrere volle Umdrehungen plus ein kleiner Versatz innerhalb des Feldes.
      const target = (turns + 5) * 360 - result.index * SLICE + (Math.random() - 0.5) * SLICE * 0.6;
      turns += 5;
      const finish = () => {
        spinning = false;
        outcome = {
          message: `${SEGMENTS[result.index].label}: du bekommst ${num(result.prize)}!`,
          info: `${result.streak} ${result.streak === 1 ? "Tag" : "Tage"} in Folge`,
        };
        render();
        const factor = SEGMENTS[result.index].factor;
        if (factor >= 3) {
          celebration().play(factor >= 10 ? 10_000 : 1_000, 1, document.body, [factor >= 10 ? "Jackpot am Glücksrad!" : "Glücksrad!", `+${num(result.prize)}`]);
          play("bigWin");
        } else play("win");
      };
      if (calm()) {
        gsap.set(wheel, { rotation: target });
        return finish();
      }
      let last = -1;
      timeline?.kill();
      timeline = gsap.timeline({ onComplete: finish }).to(wheel, {
        rotation: target, duration: 4.6, ease: "power4.out",
        onUpdate: () => {
          // Ein Tick, wenn ein neues Feld unter dem Zeiger durchläuft.
          const slice = Math.floor((((gsap.getProperty(wheel, "rotation") as number) % 360) + 360 + SLICE / 2) / SLICE);
          if (slice !== last) {
            last = slice;
            bang();
          }
        },
      });
    },
  };
}
