// Skilltree-Fenster: Knoten mit Leitungen zum Vorgänger, unten die Details zum gewählten Skill.
import { celebration } from "./celebrate.ts";
import { BRANCHES, payoutRate, SKILLS, type SkillId, type Skills, type SymbolSkill } from "../../../shared/slots.ts";

/** Spalte und Zeile im Raster (ab 0). */
const PLACES: Record<Exclude<SkillId, SymbolSkill>, [number, number]> = {
  presse: [1, 0], trost: [0, 1], einsatz: [1, 1], kirschbaum: [2, 1], chance: [0, 2], magnet: [2, 2], gold: [2, 3],
  goldrausch: [1, 3], glanz: [0, 4], gross: [1, 4], serie: [2, 4], fieber: [1, 5], auto: [0, 5], sternstunde: [1, 6],
};
const IDS = Object.keys(SKILLS) as SkillId[];
const KINDS = ["oft", "sog", "zahlt"];
/** Wo ein Knoten sitzt: im Hauptbaum oder in den Symbol-Ästen. */
const placeOf = (id: SkillId): { symbols: boolean; column: number; row: number } => {
  const [symbol, kind] = id.split("-");
  if (kind) return { symbols: true, column: BRANCHES.findIndex(([name]) => name === symbol), row: KINDS.indexOf(kind) };
  const [column, row] = PLACES[id as keyof typeof PLACES];
  return { symbols: false, column, row };
};
const HEADS = { kirsche: "Kirsche", zitrone: "Zitrone", glocke: "Glocke", stern: "Stern", diamant: "Diamant", sieben: "Sieben" };
const SHORT: Record<string, string> = { oft: "Häufiger", sog: "Sog", zahlt: "Auszahlung" };

export function createSkillPanel(actions: { buy: (skill: SkillId) => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#skills")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const tree = find("#skill-tree");
  const buyButton = find<HTMLButtonElement>("#skill-buy");
  let money = 0;
  let skills: Skills = {};
  let selected: SkillId = "presse";

  const symbolTree = find("#symbol-tree");
  const heads = find("#symbol-heads");
  let tab = "general";

  // Leitungen in Rastereinheiten von 100 × 100; vom Vorgänger runter, rüber, runter.
  const createSvg = (host: HTMLElement, viewBox: string) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    host.append(svg);
    return svg;
  };
  const svgs = [createSvg(tree, "0 0 300 700"), createSvg(symbolTree, "0 0 600 300")];
  // Nur innerhalb eines Baums; den Meilenstein vor einem Ast nennt die Überschrift.
  const wires = IDS.filter((id) => SKILLS[id].needs && placeOf(SKILLS[id].needs!).symbols === placeOf(id).symbols).map((id) => {
    const parent = SKILLS[id].needs!;
    const centre = (skill: SkillId) => [placeOf(skill).column * 100 + 50, placeOf(skill).row * 100 + 50];
    const [fromX, fromY] = centre(parent);
    const [toX, toY] = centre(id);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M${fromX} ${fromY} V${toY - 50} H${toX} V${toY}`);
    svgs[placeOf(id).symbols ? 1 : 0].append(path);
    return { parent, path };
  });

  const nodes = IDS.map((id) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = SKILLS[id].milestone ? "node milestone" : "node";
    const { symbols, column, row } = placeOf(id);
    button.style.gridArea = `${row + 1} / ${column + 1}`;
    button.addEventListener("click", () => {
      selected = id;
      render();
    });
    (symbols ? symbolTree : tree).append(button);
    return { id, button };
  });

  const tabs = [...root.querySelectorAll<HTMLButtonElement>("#skill-tabs button")];
  for (const button of tabs) {
    button.addEventListener("click", () => {
      tab = button.dataset.tab!;
      selected = tab === "symbols" ? "kirsche-oft" : "presse";
      render();
    });
  }

  const render = () => {
    tree.hidden = tab !== "general";
    symbolTree.hidden = heads.hidden = tab !== "symbols";
    for (const button of tabs) button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
    heads.replaceChildren(
      ...BRANCHES.map(([symbol]) => {
        const head = document.createElement("span");
        const needs = SKILLS[`${symbol}-oft`].needs;
        const note = needs && !skills[needs] ? `ab ${SKILLS[needs].name}` : "offen";
        head.append(HEADS[symbol], Object.assign(document.createElement("small"), { textContent: note }));
        return head;
      }),
    );
    find("#skill-money").textContent = money.toLocaleString("de-DE");
    find("#skill-rate").textContent = `Im Schnitt kommen ${Math.round(payoutRate(skills) * 100)} % zurück (ohne Artefakte)`;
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
      const kind = id.split("-")[1];
      button.replaceChildren(kind ? SHORT[kind] : name, pips);
    }

    const { name, text, costs, needs } = SKILLS[selected];
    const price = costs[skills[selected] ?? 0];
    const locked = needs !== undefined && !skills[needs];
    find("#skill-name").textContent = name;
    find("#skill-text").textContent = locked ? `${text}. Braucht zuerst ${SKILLS[needs!].name}.` : text;
    buyButton.textContent = price === undefined ? "Voll ausgebaut" : `Kaufen für ${price.toLocaleString("de-DE")}`;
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
      const reached = (Object.keys(nextSkills) as SkillId[]).find((id) => SKILLS[id].milestone && !skills[id]);
      money = nextMoney;
      skills = { ...nextSkills };
      render();
      // Nur beim Kaufen feiern, nicht beim Laden eines Spielstands.
      if (reached && !root.hidden) {
        celebration().play(10_000, 1, root, ["Meilenstein!", `Alles ×${SKILLS[reached].milestone}`]);
      }
    },
  };
}
