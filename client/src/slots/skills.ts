// Skilltree-Fenster: Knoten mit Leitungen zum Vorgänger, unten die Details zum gewählten Skill.
import { payoutRate, SKILLS, type SkillId, type Skills } from "../../../shared/slots.ts";

/** Spalte und Zeile im Raster (ab 0). */
const PLACES: Record<SkillId, [number, number]> = {
  presse: [1, 0], trost: [0, 1], einsatz: [1, 1], kirschbaum: [2, 1], chance: [0, 2], magnet: [2, 2], gold: [2, 3],
};
const IDS = Object.keys(SKILLS) as SkillId[];

export function createSkillPanel(actions: { buy: (skill: SkillId) => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#skills")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const tree = find("#skill-tree");
  const buyButton = find<HTMLButtonElement>("#skill-buy");
  let money = 0;
  let skills: Skills = {};
  let selected: SkillId = "presse";

  // Leitungen in Rastereinheiten von 100 × 100; vom Vorgänger runter, rüber, runter.
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 300 400");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  tree.append(svg);
  const wires = IDS.filter((id) => SKILLS[id].needs).map((id) => {
    const parent = SKILLS[id].needs!;
    const [fromX, fromY] = PLACES[parent].map((value) => value * 100 + 50);
    const [toX, toY] = PLACES[id].map((value) => value * 100 + 50);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M${fromX} ${fromY} V${toY - 50} H${toX} V${toY}`);
    svg.append(path);
    return { parent, path };
  });

  const nodes = IDS.map((id) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "node";
    const [column, row] = PLACES[id];
    button.style.gridArea = `${row + 1} / ${column + 1}`;
    button.addEventListener("click", () => {
      selected = id;
      render();
    });
    tree.append(button);
    return { id, button };
  });

  const render = () => {
    find("#skill-money").textContent = String(money);
    find("#skill-rate").textContent = `Im Schnitt kommen ${Math.round(payoutRate(skills) * 100)} % zurück`;
    for (const { parent, path } of wires) path.dataset.lit = String(Boolean(skills[parent]));

    for (const { id, button } of nodes) {
      const { name, costs, needs } = SKILLS[id];
      const owned = skills[id] ?? 0;
      const locked = needs !== undefined && !skills[needs];
      button.dataset.state = locked ? "locked" : owned === costs.length ? "maxed" : owned ? "owned" : "open";
      button.dataset.affordable = String(!locked && costs[owned] !== undefined && money >= costs[owned]);
      button.setAttribute("aria-pressed", String(id === selected));
      button.setAttribute("aria-label", `${name}, Stufe ${owned} von ${costs.length}${locked ? ", gesperrt" : ""}`);
      const pips = document.createElement("span");
      pips.className = "pips";
      pips.append(...costs.map((_, index) => Object.assign(document.createElement("i"), { ariaHidden: "true" })));
      [...pips.children].forEach((pip, index) => ((pip as HTMLElement).dataset.on = String(index < owned)));
      button.replaceChildren(name, pips);
    }

    const { name, text, costs, needs } = SKILLS[selected];
    const price = costs[skills[selected] ?? 0];
    const locked = needs !== undefined && !skills[needs];
    find("#skill-name").textContent = name;
    find("#skill-text").textContent = locked ? `${text}. Braucht zuerst ${SKILLS[needs!].name}.` : text;
    buyButton.textContent = price === undefined ? "Voll ausgebaut" : `Kaufen für ${price}`;
    buyButton.disabled = locked || price === undefined || money < price;
  };

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    actions.closed();
  };
  find("#skills-close").addEventListener("click", close);
  buyButton.addEventListener("click", () => actions.buy(selected));

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
      render();
    },
    close,
    set(nextMoney: number, nextSkills: Skills) {
      // Nur bei Änderungen neu zeichnen, sonst gehen Klicks verloren, während andere laufen.
      if (nextMoney === money && JSON.stringify(nextSkills) === JSON.stringify(skills)) return;
      money = nextMoney;
      skills = { ...nextSkills };
      render();
    },
  };
}
