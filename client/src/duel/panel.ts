// Fenster am Tisch im Hinterzimmer. Die Runde läuft beim Gastgeber, hier wird sie nur gezeigt.
import { CHAMBERS, PULL_PAUSE_MS, type Duel, type DuelAction } from "../../../shared/duel.ts";
import { num } from "../../../shared/format.ts";
import { bang, play } from "../sound.ts";

const SVG = "http://www.w3.org/2000/svg";

export function createDuelPanel(actions: { duel: (action: DuelAction) => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#duel")!;
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const joinButton = find<HTMLButtonElement>("#duel-join");
  const startButton = find<HTMLButtonElement>("#duel-start");
  const pullButton = find<HTMLButtonElement>("#duel-pull");
  const message = find<HTMLElement>("#duel-message");

  const circle = (cx: number, cy: number, r: number, name: string) => {
    const node = document.createElementNS(SVG, "circle");
    for (const [key, value] of Object.entries({ cx, cy, r, class: name })) node.setAttribute(key, String(value));
    find("#duel-drum").append(node);
    return node;
  };
  circle(0, 0, 46, "drum");
  const chambers = Array.from({ length: CHAMBERS }, (_, index) => {
    const angle = (index / CHAMBERS) * Math.PI * 2;
    return circle(Math.sin(angle) * 27, -Math.cos(angle) * 27, 11, "chamber");
  });

  let self = "";
  let duel: Duel = { phase: "open", seats: [], used: 0 };
  let seen = 0;
  /** Nach einem Abzug ist der Knopf kurz gesperrt, wie beim Gastgeber. */
  let pausedUntil = 0;

  const seat = () => duel.seats.find((entry) => entry.id === self);

  const render = () => {
    const { phase, seats, turn, used, last, winner } = duel;
    chambers.forEach((chamber, index) => chamber.setAttribute("data-used", String(phase === "running" && index < used)));
    find("#duel-seats").replaceChildren(
      ...seats.map((entry) => {
        const row = document.createElement("li");
        row.dataset.turn = String(entry.id === turn);
        row.dataset.alive = String(entry.alive);
        row.append(entry.name, Object.assign(document.createElement("b"), { textContent: entry.stake ? num(entry.stake) : "" }));
        return row;
      }),
    );

    const lines: string[] = [];
    if (last) lines.push(last.bang ? `PENG! ${last.name} ist raus.` : `Klick. ${last.name} hat Glück.`);
    if (phase === "over" && winner) lines.push(`${winner.name} gewinnt ${num(winner.amount)}.`);
    else if (phase === "running") {
      lines.push(turn === self ? "Du bist dran." : `${seats.find((entry) => entry.id === turn)?.name} ist dran.`);
    } else lines.push(seats.length < 2 ? "Es braucht mindestens zwei Spieler." : "Bereit, wenn ihr es seid.");
    message.textContent = lines.join(" ");
    message.dataset.bang = String(Boolean(last?.bang));

    joinButton.hidden = phase === "running";
    joinButton.textContent = phase === "open" && seat() ? "Aussteigen" : "Mitspielen";
    startButton.hidden = phase !== "open" || !seat();
    startButton.disabled = seats.length < 2;
    pullButton.hidden = phase !== "running" || turn !== self;
    pullButton.disabled = performance.now() < pausedUntil;
  };

  joinButton.addEventListener("click", () => actions.duel(duel.phase === "open" && seat() ? "leave" : "join"));
  startButton.addEventListener("click", () => actions.duel("start"));
  const pull = () => {
    if (!root.hidden && !pullButton.hidden && !pullButton.disabled) actions.duel("pull");
  };
  pullButton.addEventListener("click", pull);

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    actions.closed();
  };
  find("#duel-close").addEventListener("click", close);
  addEventListener("keydown", (event) => {
    if (root.hidden) return;
    if (event.code === "Escape") return close();
    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) pull();
    }
  });

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
      render();
    },
    close,
    set(selfId: string, next: Duel) {
      // Der Gastgeber reicht sein eigenes Objekt durch, deshalb vergleichen wir Kopien.
      if (selfId === self && JSON.stringify(next) === JSON.stringify(duel)) return;
      self = selfId;
      duel = structuredClone(next);
      if (duel.last && duel.last.seq !== seen) {
        seen = duel.last.seq;
        pausedUntil = performance.now() + PULL_PAUSE_MS;
        setTimeout(render, PULL_PAUSE_MS + 50);
        if (!root.hidden) duel.last.bang ? bang() : play("chip");
      }
      if (!root.hidden) render();
    },
  };
}
