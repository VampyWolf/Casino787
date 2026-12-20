// Skilltree-Fenster: eine Hauptlinie mit den vier Spielen, von jedem Spiel geht sein eigener Baum aus.
// Unten die Details zum gewählten Skill.
import { celebration } from "./celebrate.ts";
import { roomOfSkill } from "../../../shared/tableskills.ts";
import { ROOMS, type Room, type Unlocked } from "../../../shared/world.ts";
import { BRANCHES, inEffect, isTunable, payoutRate, SKILLS, type SkillId, type Skills } from "../../../shared/slots.ts";

type Game = "blackjack" | "slots" | "roulette" | "poker";
type Tabled = Exclude<Game, "slots">;
const IDS = Object.keys(SKILLS) as SkillId[];
const PREFIX: Record<Tabled, string> = { blackjack: "bj-", roulette: "rl-", poker: "pk-" };
const gameOf = (id: SkillId): Game => (id.startsWith("bj-") ? "blackjack" : id.startsWith("rl-") ? "roulette" : id.startsWith("pk-") ? "poker" : "slots");

/** Die Slots sind von Hand gesetzt: Spalte und Zeile im Raster (ab 0), Spalte relativ zum linken Rand des Blocks. */
const SLOT_PLACES: Record<string, [number, number]> = {
  // Erst der Hauptbaum, darunter die Äste der Symbole (unten gesetzt)
  presse: [2, 1], trost: [1, 2], einsatz: [2, 2], kirschbaum: [3, 2], chance: [1, 3], magnet: [3, 3], gold: [3, 4],
  goldrausch: [2, 4], glanz: [1, 5], gross: [2, 5], serie: [3, 5], fieber: [2, 6], auto: [1, 6], sternstunde: [3, 7],
  // Autospin ausbauen
  "auto-lohn": [0, 7], "auto-tempo": [2, 7], "auto-skills": [0, 8], "auto-artefakt": [2, 8],
  // Kombos
  kombo: [4, 5], "komb-kd": [4, 6], "komb-zd": [5, 6], "zug-kd": [4, 7], "zug-zd": [5, 7], "komb-gs": [4, 8], "komb-ss": [5, 8],
};
const SLOT_WIDTH = 6;
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 1.25;
const SYMBOL_ROW = 10;
const KINDS = ["oft", "sog", "zahlt"];

/**
 * Ordnet den Baum eines Tisches an: Jedes Blatt bekommt die nächste freie Spalte, Eltern stehen mittig über ihren Kindern.
 * Die Wurzeln stehen in Zeile 1 unter dem Spiel, jede Stufe darunter eine Zeile tiefer.
 */
function layoutTree(game: Tabled, start: number) {
  const mine = IDS.filter((id) => id.startsWith(PREFIX[game]));
  const places = new Map<SkillId, [number, number]>();
  let next = start;
  const place = (id: SkillId, row: number): number => {
    const kids = mine.filter((kid) => SKILLS[kid].needs === id);
    const columns = kids.map((kid) => place(kid, row + 1));
    const column = kids.length ? Math.floor((columns[0] + columns[columns.length - 1]) / 2) : next++;
    places.set(id, [column, row]);
    return column;
  };
  const roots = mine.filter((id) => !SKILLS[id].needs);
  for (const root of roots) place(root, 1);
  return { places, roots, start, end: next };
}
const TREES = {} as Record<Tabled, ReturnType<typeof layoutTree>>;
let cursor = 0;
/** Reihenfolge von links: Blackjack, Slots, Roulette, Poker, mit einer freien Spalte dazwischen. */
TREES.blackjack = layoutTree("blackjack", cursor);
cursor = TREES.blackjack.end + 1;
const SLOT_SHIFT = cursor;
cursor += SLOT_WIDTH + 1;
TREES.roulette = layoutTree("roulette", cursor);
cursor = TREES.roulette.end + 1;
TREES.poker = layoutTree("poker", cursor);
const COLUMNS = TREES.poker.end;
const ROWS = 13;
const middle = (tree: { start: number; end: number }) => Math.floor((tree.start + tree.end - 1) / 2);
/** Mittelpunkte der Spiele auf der Hauptlinie (Spalte, Zeile 0). */
const HUBS: Record<Game, { column: number; label: string }> = {
  blackjack: { column: middle(TREES.blackjack), label: "Blackjack" },
  slots: { column: SLOT_SHIFT + 2, label: "Slots" },
  roulette: { column: middle(TREES.roulette), label: "Roulette" },
  poker: { column: middle(TREES.poker), label: "Poker" },
};
const placeOf = (id: SkillId): [number, number] => {
  const [symbol, kind] = id.split("-");
  const branch = BRANCHES.findIndex(([name]) => name === symbol);
  if (branch >= 0 && KINDS.includes(kind)) return [SLOT_SHIFT + branch, SYMBOL_ROW + KINDS.indexOf(kind)];
  const slot = SLOT_PLACES[id];
  if (slot) return [SLOT_SHIFT + slot[0], slot[1]];
  return TREES[gameOf(id) as Tabled].places.get(id)!;
};
const SHORT: Record<string, string> = { oft: "Häufiger", sog: "Sog", zahlt: "Auszahlung" };
const SYMBOL_NAMES: Record<string, string> = { kirsche: "Kirsche", zitrone: "Zitrone", glocke: "Glocke", stern: "Stern", diamant: "Diamant", sieben: "Sieben" };

export function createSkillPanel(actions: { buy: (skill: SkillId) => void; unlock: (room: Room) => void; tune: (skill: SkillId, level: number) => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#skills")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const map = find("#skill-map");
  const canvas = find("#skill-canvas");
  const buyButton = find<HTMLButtonElement>("#skill-buy");
  let money = 0;
  let skills: Skills = {};
  let tuned: Skills = {};
  let unlocked: Unlocked = {};
  let selected: SkillId = "presse";
  /** Ist ein Spiel auf der Hauptlinie gewählt, zeigen die Details dessen Raum statt eines Skills. */
  let selectedRoom: Room | undefined;
  let centred = false;

  // Leitungen in Zelleneinheiten (eine Zelle ist 1 × 1): vom Vorgänger runter, rüber, runter.
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  canvas.style.setProperty("--columns", String(COLUMNS));
  canvas.style.setProperty("--rows", String(ROWS));
  svg.setAttribute("viewBox", `0 0 ${COLUMNS} ${ROWS}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  canvas.append(svg);
  const line = (d: string, game: Game, parent?: SkillId) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    path.dataset.game = game;
    svg.append(path);
    return { parent, path };
  };
  const wires = [
    // Die Hauptlinie und der Strich von jedem Spiel zu seinen ersten Skills
    line(`M${HUBS.blackjack.column + 0.5} 0.5 H${HUBS.poker.column + 0.5}`, "slots"),
    ...[...TREES.blackjack.roots, "presse" as const, ...TREES.roulette.roots, ...TREES.poker.roots].map((id) => {
      const [column, row] = placeOf(id);
      return line(`M${HUBS[gameOf(id)].column + 0.5} 0.5 H${column + 0.5} V${row + 0.5}`, gameOf(id));
    }),
    // Kirsche und Zitrone sind von Anfang an offen: ein Stamm links neben dem Hauptbaum
    line(`M${HUBS.slots.column + 0.5} 0.5 H${SLOT_SHIFT + 0.5} V${SYMBOL_ROW}`, "slots"),
    line(`M${SLOT_SHIFT + 0.5} ${SYMBOL_ROW - 0.5} H${SLOT_SHIFT + 1.5} V${SYMBOL_ROW}`, "slots"),
    ...IDS.filter((id) => SKILLS[id].needs).map((id) => {
      const parent = SKILLS[id].needs!;
      const [fromX, fromY] = placeOf(parent);
      const [toX, toY] = placeOf(id);
      // Bei großem Abstand läuft die Querleitung in der Lücke über dem Ziel.
      const across = toY - fromY > 1 ? toY - 0.5 : toY;
      return line(`M${fromX + 0.5} ${fromY + 0.5} V${across} H${toX + 0.5} V${toY + 0.5}`, gameOf(id), parent);
    }),
  ];

  const nodes = IDS.map((id) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = SKILLS[id].milestone || SKILLS[id].star ? "node milestone" : "node";
    button.dataset.game = gameOf(id);
    const [column, row] = placeOf(id);
    button.style.gridArea = `${row + 1} / ${column + 1}`;
    button.addEventListener("click", () => {
      selected = id;
      selectedRoom = undefined;
      render();
    });
    canvas.append(button);
    return { id, button };
  });

  // Die Spiele auf der Hauptlinie
  for (const [game, { column, label }] of Object.entries(HUBS)) {
    const hub = Object.assign(document.createElement(game === "slots" ? "div" : "button"), { className: "hub", textContent: label });
    hub.dataset.game = game;
    if (game !== "slots") {
      hub.setAttribute("type", "button");
      hub.addEventListener("click", () => {
        selectedRoom = game as Room;
        render();
      });
    }
    // Die Beschriftung braucht mehr als eine Zelle.
    hub.style.gridArea = `1 / ${column} / 2 / span 3`;
    canvas.append(hub);
  }

  // Zu einem Spiel springen
  const goTo = (game: Game, smooth = true) => {
    const x = (HUBS[game].column + 0.5) * (canvas.offsetWidth / COLUMNS) * zoom;
    map.scrollTo({ left: x - map.clientWidth / 2, top: 0, behavior: smooth ? "smooth" : "instant" });
  };
  for (const button of root.querySelectorAll<HTMLButtonElement>("#skill-jump button")) {
    button.addEventListener("click", () => goTo(button.dataset.game as Game));
  }

  // Zoomen mit dem Mausrad: Die Karte steckt in einem Rahmen, der so groß ist wie die verkleinerte Karte.
  const sizer = Object.assign(document.createElement("div"), { id: "skill-sizer" });
  map.insertBefore(sizer, canvas);
  sizer.append(canvas);
  let zoom = 1;
  /** Die Größe der Karte kennt man erst, wenn das Fenster sichtbar ist. */
  const fit = () => {
    canvas.style.transform = `scale(${zoom})`;
    sizer.style.width = `${canvas.offsetWidth * zoom}px`;
    sizer.style.height = `${canvas.offsetHeight * zoom}px`;
  };
  const setZoom = (next: number, anchorX = map.clientWidth / 2, anchorY = map.clientHeight / 2) => {
    const clamped = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next));
    if (clamped === zoom) return;
    // Der Punkt unter der Maus bleibt, wo er ist.
    const x = (map.scrollLeft + anchorX) / zoom;
    const y = (map.scrollTop + anchorY) / zoom;
    zoom = clamped;
    fit();
    map.scrollLeft = x * zoom - anchorX;
    map.scrollTop = y * zoom - anchorY;
    map.dataset.zoom = zoom.toFixed(2);
  };
  map.addEventListener("wheel", (event) => {
    event.preventDefault();
    const box = map.getBoundingClientRect();
    // Pro Rastersprung des Mausrads etwa 12 %, bei Touchpads fließend.
    const step = event.deltaMode === 1 ? event.deltaY * 33 : event.deltaY;
    setZoom(zoom * Math.exp(-step * 0.0012), event.clientX - box.left, event.clientY - box.top);
  }, { passive: false });
  map.addEventListener("keydown", (event) => {
    if (event.key === "+" || event.key === "=") setZoom(zoom * 1.2);
    else if (event.key === "-") setZoom(zoom / 1.2);
    else if (event.key === "0") setZoom(1);
  });

  // Mit der Maus verschieben: nur wenn nicht auf einen Knoten gezogen wird.
  let drag: { x: number; y: number; left: number; top: number } | undefined;
  map.addEventListener("pointerdown", (event) => {
    if ((event.target as Element).closest("button")) return;
    drag = { x: event.clientX, y: event.clientY, left: map.scrollLeft, top: map.scrollTop };
    map.setPointerCapture(event.pointerId);
  });
  map.addEventListener("pointermove", (event) => {
    if (!drag) return;
    map.scrollLeft = drag.left - (event.clientX - drag.x);
    map.scrollTop = drag.top - (event.clientY - drag.y);
  });
  map.addEventListener("pointerup", () => (drag = undefined));
  map.addEventListener("pointercancel", () => (drag = undefined));

  const render = () => {
    find("#skill-money").textContent = money.toLocaleString("de-DE");
    find("#skill-rate").textContent = `Slots: im Schnitt kommen ${Math.round(payoutRate(inEffect(skills, tuned)) * 100)} % zurück (ohne Artefakte)`;
    for (const { parent, path } of wires) {
      if (parent) path.dataset.lit = String(Boolean(skills[parent]));
      else path.dataset.lit = "true";
    }

    // Die Skills eines Tisches gibt es erst, wenn dessen Raum offen ist.
    const roomShut = (id: SkillId) => {
      const room = roomOfSkill(id);
      return room !== undefined && !unlocked[room];
    };
    for (const hub of canvas.querySelectorAll<HTMLElement>(".hub")) {
      const game = hub.dataset.game as Game;
      const shut = game !== "slots" && !unlocked[game];
      hub.dataset.shut = String(shut);
      hub.textContent = shut ? `${HUBS[game].label} (gesperrt)` : HUBS[game].label;
    }
    for (const { id, button } of nodes) {
      const { name, costs, needs } = SKILLS[id];
      const owned = skills[id] ?? 0;
      const locked = roomShut(id) || (needs !== undefined && !skills[needs]);
      button.dataset.state = locked ? "locked" : owned === costs.length ? "maxed" : owned ? "owned" : "open";
      button.dataset.affordable = String(!locked && costs[owned] !== undefined && money >= costs[owned]);
      button.setAttribute("aria-pressed", String(id === selected));
      button.setAttribute("aria-label", `${name}, ${gameOf(id)}, Stufe ${owned} von ${costs.length}${locked ? ", gesperrt" : ""}`);
      const pips = document.createElement("span");
      pips.className = "pips";
      pips.append(...costs.map(() => Object.assign(document.createElement("i"), { ariaHidden: "true" })));
      // Gekaufte, aber ausgeschaltete Stufen bleiben als leere gestrichelte Kästchen sichtbar.
      const active = isTunable(id) ? Math.min(owned, tuned[id] ?? owned) : owned;
      [...pips.children].forEach((pip, index) => ((pip as HTMLElement).dataset.on = index < active ? "true" : index < owned ? "off" : "false"));
      const [symbol, kind] = id.split("-");
      // In den Symbol-Ästen steht nur, was der Knoten tut, das Symbol zeigt die Spalte.
      const label = SYMBOL_NAMES[symbol] && SHORT[kind] ? `${SHORT[kind]} ${SYMBOL_NAMES[symbol]}` : name;
      button.replaceChildren(label, pips);
    }

    if (selectedRoom) {
      const { name, price, needs } = ROOMS[selectedRoom];
      const open = unlocked[selectedRoom] === true;
      const blocked = needs !== undefined && !unlocked[needs];
      find("#skill-name").textContent = name;
      find("#skill-text").textContent = open
        ? "Offen. Hier stehen der Tisch und die zugehörigen Skills."
        : blocked ? `Öffne zuerst den ${ROOMS[needs!].name}.` : "Schaltet den Raum mit seinem Tisch und allen zugehörigen Skills frei. Du kannst ihn auch an seiner Tür öffnen.";
      buyButton.textContent = open ? "Freigeschaltet" : `Freischalten für ${price.toLocaleString("de-DE")}`;
      buyButton.disabled = open || blocked || money < price;
      find("#skill-tune").hidden = true;
      for (const hub of canvas.querySelectorAll<HTMLElement>(".hub")) hub.setAttribute("aria-pressed", String(hub.dataset.game === selectedRoom));
      return;
    }
    for (const hub of canvas.querySelectorAll<HTMLElement>(".hub")) hub.removeAttribute("aria-pressed");
    const { name, text, costs, needs } = SKILLS[selected];
    const price = costs[skills[selected] ?? 0];
    const shutRoom = roomOfSkill(selected);
    const roomLocked = shutRoom !== undefined && !unlocked[shutRoom];
    const locked = roomLocked || (needs !== undefined && !skills[needs]);
    find("#skill-name").textContent = name;
    find("#skill-text").textContent = roomLocked
      ? `${text}. Öffne zuerst den ${ROOMS[shutRoom!].name} (${ROOMS[shutRoom!].price.toLocaleString("de-DE")}).`
      : locked ? `${text}. Braucht zuerst ${SKILLS[needs!].name}.` : text;
    buyButton.textContent = price === undefined ? "Voll ausgebaut" : `Kaufen für ${price.toLocaleString("de-DE")}`;
    buyButton.disabled = locked || price === undefined || money < price;

    // Gekaufte Häufiger- und Sog-Stufen lassen sich zurück- und wieder hochstellen.
    const owned = skills[selected] ?? 0;
    const tunable = isTunable(selected) && owned > 0;
    find("#skill-tune").hidden = !tunable;
    if (tunable) {
      const active = Math.min(owned, tuned[selected] ?? owned);
      find("#tune-level").textContent = active === 0 ? "Aus" : `Stufe ${active} von ${owned}`;
      find<HTMLButtonElement>("#tune-down").disabled = active === 0;
      find<HTMLButtonElement>("#tune-up").disabled = active === owned;
    }
  };
  const tuneBy = (step: number) => {
    const owned = skills[selected] ?? 0;
    const active = Math.min(owned, tuned[selected] ?? owned);
    actions.tune(selected, Math.max(0, Math.min(owned, active + step)));
  };
  find("#tune-down").addEventListener("click", () => tuneBy(-1));
  find("#tune-up").addEventListener("click", () => tuneBy(1));

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    actions.closed();
  };
  find("#skills-close").addEventListener("click", close);
  buyButton.addEventListener("click", () => (selectedRoom ? actions.unlock(selectedRoom) : actions.buy(selected)));

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
      fit();
      render();
      // Beim ersten Öffnen in der Mitte beginnen, bei den Slots.
      if (!centred) {
        centred = true;
        goTo("slots", false);
      }
    },
    close,
    set(nextMoney: number, nextSkills: Skills, nextTuned: Skills = {}, nextUnlocked: Unlocked = {}) {
      // Nur bei Änderungen neu zeichnen, sonst gehen Klicks verloren, während andere laufen.
      if (nextMoney === money && JSON.stringify(nextSkills) === JSON.stringify(skills) && JSON.stringify(nextTuned) === JSON.stringify(tuned) && JSON.stringify(nextUnlocked) === JSON.stringify(unlocked)) return;
      const reached = (Object.keys(nextSkills) as SkillId[]).find((id) => (SKILLS[id].milestone || SKILLS[id].star) && !skills[id]);
      money = nextMoney;
      skills = { ...nextSkills };
      tuned = { ...nextTuned };
      unlocked = { ...nextUnlocked };
      render();
      // Nur beim Kaufen feiern, nicht beim Laden eines Spielstands.
      if (reached && !root.hidden) {
        const times = SKILLS[reached].milestone ?? SKILLS[reached].star;
        celebration().play(10_000, 1, root, ["Meilenstein!", `Alles ×${times}`]);
      }
    },
  };
}
