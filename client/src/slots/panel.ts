// Fenster über der 3D-Welt: Walzen, Einsatz, Kontostand.
import { num } from "../../../shared/format.ts";
import { BETS, betsFor, streakMax, streakTimes, SYMBOLS, triple, pair, type Skills } from "../../../shared/slots.ts";
import type { SpinResult } from "../net/lobby.ts";
import { celebration } from "./celebrate.ts";
import { play } from "../sound.ts";
import { createReels } from "./reels.ts";

const NAMES = { kirsche: "Kirschen", zitrone: "Zitronen", glocke: "Glocken", stern: "Sterne", diamant: "Diamanten", sieben: "Siebenen" };

export function createSlotPanel(actions: {
  spin: (bet: number) => void;
  skills: () => void;
  closed: () => void;
}) {
  const root = document.querySelector<HTMLElement>("#slots")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const spinButton = find<HTMLButtonElement>("#spin");
  const balance = find("#balance");
  const message = find("#message");
  const bets = find("#bets");

  let streak = 0;
  let skills: Skills = {};
  const renderPaytable = () => {
    const factor = (value: number) => `${value.toLocaleString("de-DE")}×`;
    const rows: [string, string][] = [
      ...[...SYMBOLS].reverse().map((symbol): [string, string] => [`3 ${NAMES[symbol]}`, factor(triple(symbol, skills))]),
      ...(["kirsche", "zitrone", "sieben", "diamant", "stern", "glocke"] as const)
        .filter((symbol) => symbol === "zitrone" || pair(symbol, skills))
        .map((symbol): [string, string] => [`2 ${NAMES[symbol]}`, pair(symbol, skills) ? factor(pair(symbol, skills)) : "Skill fehlt"]),
    ];
    find("#paytable").replaceChildren(
      ...rows.map(([label, value]) => {
        const row = document.createElement("li");
        row.append(label, Object.assign(document.createElement("b"), { textContent: value }));
        return row;
      }),
    );
  };

  let bet: number = BETS[0];
  let money = 0;
  let busy = false;
  let reels: ReturnType<typeof createReels> | undefined;

  const render = () => {
    // Während die Walzen drehen, bleibt der alte Stand stehen.
    if (!busy) {
      balance.textContent = num(money);
      find("#streak").textContent = streak > 0 ? `Streak ${streak}: nächster Treffer zählt ${streakTimes(streak + 1, streakMax(skills)).toLocaleString("de-DE")}×` : "";
    }
    spinButton.disabled = busy || money < bet;
    if (!busy && money < BETS[0]) message.textContent = "Pleite? An der Bar kannst du dir Geld verdienen.";
    for (const button of bets.querySelectorAll("button")) {
      button.disabled = busy;
      button.hidden = !(betsFor(skills) as readonly number[]).includes(Number(button.value));
      button.setAttribute("aria-pressed", String(Number(button.value) === bet));
    }
  };

  for (const value of BETS) {
    const button = document.createElement("button");
    button.type = "button";
    button.value = String(value);
    button.textContent = num(value);
    button.addEventListener("click", () => {
      bet = value;
      render();
    });
    bets.append(button);
  }

  const spin = () => {
    if (spinButton.disabled || root.hidden) return;
    busy = true;
    celebration().stop();
    message.textContent = "";
    balance.textContent = num(money - bet);
    render();
    actions.spin(bet);
  };
  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    celebration().stop();
    actions.closed();
  };

  spinButton.addEventListener("click", spin);
  find("#open-skills").addEventListener("click", actions.skills);
  find("#close").addEventListener("click", close);
  addEventListener("keydown", (event) => {
    // Liegt der Skilltree darüber, gehören die Tasten ihm.
    if (root.hidden || !document.querySelector<HTMLElement>("#skills")!.hidden) return;
    if (event.code === "Escape") close();
    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) spin();
    }
  });

  return {
    get open() {
      return !root.hidden;
    },
    async show() {
      root.hidden = false;
      message.textContent = "";
      renderPaytable();
      render();
      reels ??= createReels(find("#reels"));
      await reels;
    },
    close,
    set(nextMoney: number, nextSkills: Skills, luck: number, nextStreak: number) {
      streak = nextStreak;
      find("#luck").textContent = luck > 0 ? `Anfängerglück: noch ${luck} ${luck === 1 ? "Dreh" : "Drehs"}` : "";
      money = nextMoney;
      skills = nextSkills;
      renderPaytable();
      render();
    },
    async result(result: SpinResult) {
      if ("error" in result) {
        busy = false;
        message.textContent = result.error;
        return render();
      }
      const view = await (reels ??= createReels(find("#reels")));
      const turn = (shown: typeof result.reels) => view.spin(shown, () => play("stop"));
      if (result.first) {
        await turn(result.first);
        message.textContent = result.lucky ? "Anfängerglück!" : "Zweite Chance!";
      }
      await turn(result.reels);
      busy = false;
      message.textContent =
        result.times > 1 ? `Gewonnen: ${num(result.win)} (${result.times.toLocaleString("de-DE")}× durch Streak)`
        : result.times ? `Gewonnen: ${num(result.win)}`
        : result.win > (result.combo ?? 0) ? `Zurück: ${num(result.win - (result.combo ?? 0))}`
        : result.combo ? ""
        : "Leider nichts.";
      if (result.combo) message.textContent += `${message.textContent ? " " : ""}Kombo: +${num(result.combo)}!`;
      if (result.penalty) message.textContent += ` Risiko: ${num(result.penalty)} verloren.`;
      // Zurückerstattetes Geld bei Nieten ist kein Gewinn.
      if ((result.times || result.combo) && !root.hidden) {
        view.celebrate();
        play(result.win >= 500 ? "bigWin" : "win");
        celebration().play(result.win, result.times || 1, find("#reels"));
      }
      render();
    },
  };
}
