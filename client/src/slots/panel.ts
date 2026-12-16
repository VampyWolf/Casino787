// Fenster über der 3D-Welt: Walzen, Einsatz, Kontostand.
import { BETS, betsFor, SYMBOLS, triple, twoCherries, twoLemons, type Skills } from "../../../shared/slots.ts";
import type { SpinResult } from "../net/lobby.ts";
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

  let skills: Skills = {};
  const renderPaytable = () => {
    const factor = (value: number) => `${value.toLocaleString("de-DE")}×`;
    const rows: [string, string][] = [
      ...[...SYMBOLS].reverse().map((symbol): [string, string] => [`3 ${NAMES[symbol]}`, factor(triple(symbol, skills))]),
      ["2 Kirschen", factor(twoCherries(skills))],
      ["2 Zitronen", twoLemons(skills) ? factor(twoLemons(skills)) : "Skill fehlt"],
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
    if (!busy) balance.textContent = String(money);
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
    button.value = button.textContent = String(value);
    button.addEventListener("click", () => {
      bet = value;
      render();
    });
    bets.append(button);
  }

  const spin = () => {
    if (spinButton.disabled || root.hidden) return;
    busy = true;
    message.textContent = "";
    balance.textContent = String(money - bet);
    render();
    actions.spin(bet);
  };
  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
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
    set(nextMoney: number, nextSkills: Skills, luck: number) {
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
      if (result.first) {
        await view.spin(result.first);
        message.textContent = result.lucky ? "Anfängerglück!" : "Zweite Chance!";
      }
      await view.spin(result.reels);
      busy = false;
      message.textContent =
        result.win > result.bet ? `Gewonnen: ${result.win}`
        : result.win > 0 ? `Zurück: ${result.win}`
        : "Leider nichts.";
      if (result.win > result.bet) view.celebrate();
      render();
    },
  };
}
