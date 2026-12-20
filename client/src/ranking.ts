// Rangliste der Gäste im Casino, nach Guthaben.
import { ACHIEVEMENT_IDS } from "../../shared/achievements.ts";
import { num } from "../../shared/format.ts";
import type { Players } from "./net/lobby.ts";

export interface Row {
  id: string;
  name: string;
  money: number;
  best: number;
  achievements: number;
  color: number;
}

/** Sortiert nach Guthaben, bei Gleichstand nach dem Namen. */
export const rank = (players: Players): Row[] =>
  Object.entries(players)
    .map(([id, player]) => ({
      id, name: player.name, money: player.money, best: player.stats.best, color: player.color,
      achievements: ACHIEVEMENT_IDS.filter((achievement) => player.achievements[achievement]).length,
    }))
    .sort((a, b) => b.money - a.money || a.name.localeCompare(b.name, "de"));

export function createRanking(actions: { closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#ranking")!;
  const body = root.querySelector<HTMLElement>("tbody")!;
  let players: Players = {};
  let self = "";

  const render = () => {
    body.replaceChildren(
      ...rank(players).map((row, index) => {
        const tr = document.createElement("tr");
        tr.dataset.self = String(row.id === self);
        const cells = [String(index + 1), row.name, num(row.money), num(row.best), `${row.achievements}/${ACHIEVEMENT_IDS.length}`];
        cells.forEach((text, column) => {
          const td = document.createElement("td");
          td.textContent = text;
          if (column >= 2) td.className = "num";
          tr.append(td);
        });
        return tr;
      }),
    );
  };
  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    actions.closed();
  };
  root.querySelector("#ranking-close")!.addEventListener("click", close);

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
      render();
    },
    close,
    set(next: Players, selfId: string) {
      players = next;
      self = selfId;
      if (!root.hidden) render();
    },
  };
}
