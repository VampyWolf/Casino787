// Roulette-Fenster: Chips aufs Feld legen, drehen. Die Zahl würfelt der Gastgeber, der Kessel zeigt sie nur.
import { gsap } from "gsap";
import { shake } from "../feel.ts";
import { num } from "../../../shared/format.ts";
import { colorOf, fieldKey, FIELDS, WHEEL, type Placed, type RouletteBet } from "../../../shared/roulette.ts";
import { BETS, betsFor, type Skills } from "../../../shared/slots.ts";
import type { RouletteRound } from "../net/lobby.ts";
import { celebration } from "../slots/celebrate.ts";
import { play } from "../sound.ts";

const SVG = "http://www.w3.org/2000/svg";
const LABELS = { red: "Rot", black: "Schwarz", even: "Gerade", odd: "Ungerade", low: "1–18", high: "19–36" };
const COLORS = { red: "Rot", black: "Schwarz", green: "Grün" };
const STEP = 360 / WHEEL.length;

/** Platz im Raster: 0 links, drei Zahlenreihen, darunter Dutzende und einfache Chancen. */
function place(bet: RouletteBet): [row: string, column: string] {
  if (bet.type === "number") {
    if (bet.value === 0) return ["1 / 4", "1"];
    return [String(3 - ((bet.value - 1) % 3)), String(Math.ceil(bet.value / 3) + 1)];
  }
  if (bet.type === "column") return [String(4 - bet.value), "14"];
  if (bet.type === "dozen") return ["4", `${bet.value * 4 - 2} / span 4`];
  const index = ["low", "even", "red", "black", "odd", "high"].indexOf(bet.type);
  return ["5", `${index * 2 + 2} / span 2`];
}

const label = (bet: RouletteBet) => {
  if (bet.type === "number") return String(bet.value);
  if (bet.type === "dozen") return `${bet.value}. Dutzend`;
  if (bet.type === "column") return "2:1";
  return LABELS[bet.type];
};

export function createRoulettePanel(actions: { roulette: (bets: Placed[]) => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#roulette")!;
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const spinButton = find<HTMLButtonElement>("#rl-spin");
  const clearButton = find<HTMLButtonElement>("#rl-clear");
  const chips = find<HTMLElement>("#rl-chips");
  const message = find<HTMLElement>("#rl-message");

  const element = (tag: string, attributes: Record<string, string>) => {
    const node = document.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  };
  const wheel = element("g", {});
  const point = (angle: number, radius: number) => {
    const radians = ((angle - 90) * Math.PI) / 180;
    return `${radius * Math.cos(radians)} ${radius * Math.sin(radians)}`;
  };
  WHEEL.forEach((value, index) => {
    const from = index * STEP - STEP / 2;
    const slice = element("path", { d: `M0 0 L${point(from, 100)} A100 100 0 0 1 ${point(from + STEP, 100)} Z` });
    slice.setAttribute("class", colorOf(value));
    const text = element("text", { transform: `rotate(${index * STEP}) translate(0 -87)` });
    text.textContent = String(value);
    wheel.append(slice, text);
  });
  wheel.append(element("circle", { r: "58", class: "hub" }));
  const orbit = element("g", {});
  orbit.append(element("circle", { cx: "0", cy: "-70", r: "6", class: "ball" }));
  const center = element("text", { class: "center" });
  find("#rl-wheel").append(wheel, orbit, center);

  let money = 0;
  let skills: Skills = {};
  let chip: number = BETS[0];
  let latest: RouletteRound | undefined;
  /** Die schon gezeigte Runde, damit ein alter Stand nicht neu dreht. */
  let seen = 0;
  let spinning: gsap.core.Timeline | undefined;
  let waiting = false;
  const placed = new Map<string, Placed>();
  const stake = () => [...placed.values()].reduce((sum, entry) => sum + entry.amount, 0);
  const limit = () => Math.max(...betsFor(skills));
  const busy = () => waiting || spinning !== undefined;

  const fields = FIELDS.map((bet) => {
    const button = document.createElement("button");
    button.type = "button";
    const [row, column] = place(bet);
    button.style.gridArea = `${row} / ${column.split(" / ")[0]} / auto / ${column.split(" / ")[1] ?? "auto"}`;
    if (bet.type === "number") button.dataset.color = colorOf(bet.value);
    if (bet.type === "red" || bet.type === "black") button.dataset.color = bet.type;
    const amount = document.createElement("small");
    button.append(label(bet), amount);
    button.addEventListener("click", () => {
      if (busy()) return;
      const key = fieldKey(bet);
      const current = placed.get(key)?.amount ?? 0;
      const next = Math.min(limit(), current + chip, current + money - stake());
      if (next <= current) {
        message.textContent = current >= limit() ? `Höchstens ${num(limit())} je Feld.` : "Dafür reicht dein Geld nicht.";
        shake(message);
        return;
      }
      placed.set(key, { bet, amount: next });
      play("chip");
      render();
    });
    find("#rl-board").append(button);
    return { button, bet, amount };
  });

  const render = () => {
    for (const { button, bet, amount } of fields) {
      const value = placed.get(fieldKey(bet))?.amount;
      amount.textContent = value ? num(value) : "";
      button.dataset.placed = String(Boolean(value));
      button.disabled = busy();
    }
    find("#rl-stake").textContent = num(stake());
    spinButton.disabled = busy() || placed.size === 0 || stake() > money;
    clearButton.disabled = busy() || placed.size === 0;
    for (const button of chips.querySelectorAll("button")) {
      button.hidden = !(betsFor(skills) as readonly number[]).includes(Number(button.value));
      button.setAttribute("aria-pressed", String(Number(button.value) === chip));
    }
    // Während der Kessel dreht, bleibt das Guthaben ohne Gewinn stehen.
    if (!busy()) find("#rl-money").textContent = num(money);
  };

  const angle = (result: number) => -WHEEL.indexOf(result) * STEP;

  const show = (round: RouletteRound) => {
    waiting = false;
    seen = round.round;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    message.textContent = "";
    center.textContent = "";
    find("#rl-money").textContent = num(money - round.win);
    const done = () => {
      spinning = undefined;
      center.textContent = String(round.result);
      const name = `${round.result} ${COLORS[colorOf(round.result)]}`;
      const profit = round.win - round.stake;
      message.textContent =
        profit > 0 ? `${name}: ${num(profit)} Gewinn`
        : round.win > 0 ? `${name}: ${num(round.win)} zurück`
        : `${name}: verloren`;
      render();
      if (profit > 0 && !root.hidden) {
        play(profit >= 500 ? "bigWin" : "win");
        celebration().play(profit, 1, find<HTMLElement>("#rl-wheel"));
      }
    };
    const end = angle(round.result);
    if (still) {
      gsap.set(wheel, { rotation: end, svgOrigin: "0 0" });
      gsap.set(orbit, { rotation: 0, svgOrigin: "0 0" });
      return done();
    }
    // Kessel und Kugel laufen gegeneinander; am Ende liegt die Zahl oben unter der Kugel.
    spinning = gsap.timeline({ onComplete: done });
    spinning
      .fromTo(wheel, { rotation: end - 1440, svgOrigin: "0 0" }, { rotation: end, svgOrigin: "0 0", duration: 3.6, ease: "power3.out" }, 0)
      .fromTo(orbit, { rotation: 2160, svgOrigin: "0 0" }, { rotation: 0, svgOrigin: "0 0", duration: 3.6, ease: "power2.out" }, 0);
    render();
  };

  for (const value of BETS) {
    const button = document.createElement("button");
    button.type = "button";
    button.value = String(value);
    button.textContent = num(value);
    button.addEventListener("click", () => {
      chip = value;
      render();
    });
    chips.append(button);
  }

  const spin = () => {
    if (spinButton.disabled || root.hidden) return;
    celebration().stop();
    waiting = true;
    render();
    actions.roulette([...placed.values()]);
    // Lehnt der Gastgeber ab (etwa zu schnell), geht es nach kurzer Zeit weiter.
    setTimeout(() => {
      if (!waiting) return;
      waiting = false;
      render();
    }, 3500);
  };
  const clear = () => {
    if (busy()) return;
    placed.clear();
    render();
  };
  spinButton.addEventListener("click", spin);
  clearButton.addEventListener("click", clear);

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    celebration().stop();
    spinning?.progress(1);
    actions.closed();
  };
  find("#rl-close").addEventListener("click", close);
  addEventListener("keydown", (event) => {
    if (root.hidden) return;
    if (event.code === "Escape") return close();
    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) spin();
    }
    if (event.code === "Backspace") clear();
  });

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
      seen = latest?.round ?? 0;
      message.textContent = "Leg Chips aufs Feld und dreh.";
      render();
    },
    close,
    set(nextMoney: number, nextSkills: Skills, round: RouletteRound | undefined) {
      money = nextMoney;
      skills = nextSkills;
      latest = round;
      if (root.hidden) return;
      if (round && round.round !== seen) return show(round);
      render();
    },
  };
}
