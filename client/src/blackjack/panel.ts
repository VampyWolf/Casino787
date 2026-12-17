// Blackjack-Fenster. Die Runde läuft beim Gastgeber, hier wird sie nur gezeigt.
import { gsap } from "gsap";
import { handValue, type Card } from "../../../shared/blackjack.ts";
import { num } from "../../../shared/format.ts";
import { betsFor, BETS, type Skills } from "../../../shared/slots.ts";
import type { TableAction, TableHand } from "../net/lobby.ts";
import { celebration } from "../slots/celebrate.ts";
import { play } from "../sound.ts";

const SUITS = { herz: "Hearts", karo: "Diamonds", pik: "Spades", kreuz: "Clubs" };
const NAMES = { herz: "Herz", karo: "Karo", pik: "Pik", kreuz: "Kreuz" };
const DEAL_STEP = 0.3;

export function createBlackjackPanel(actions: { table: (action: TableAction, bet?: number) => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#blackjack")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const dealButton = find<HTMLButtonElement>("#bj-deal");
  const hitButton = find<HTMLButtonElement>("#bj-hit");
  const standButton = find<HTMLButtonElement>("#bj-stand");
  const doubleButton = find<HTMLButtonElement>("#bj-double");
  const bets = find("#bj-bets");

  let money = 0;
  let skills: Skills = {};
  let hand: TableHand | undefined;
  let bet: number = BETS[0];
  /** Zuletzt gezeichneter Stand, damit nur neue Karten fliegen. */
  let drawn = "";
  let round = 0;
  let animating: gsap.core.Timeline | undefined;

  const image = (card?: Card) =>
    Object.assign(document.createElement("img"), {
      src: `${import.meta.env.BASE_URL}cards/${card ? `card${SUITS[card.suit]}${card.rank}` : "cardBack_red1"}.png`,
      alt: card ? `${NAMES[card.suit]} ${card.rank}` : "verdeckte Karte",
      width: 70,
      height: 95,
    });

  const running = () => hand !== undefined && hand.win === undefined;

  const controls = () => {
    const playing = running();
    // Bis die Karten liegen, bleibt alles gesperrt und das Ergebnis geheim.
    const busy = animating !== undefined;
    dealButton.disabled = busy || playing || money < bet;
    hitButton.disabled = standButton.disabled = busy || !playing;
    doubleButton.disabled = busy || !playing || hand!.cards.length !== 2 || money < hand!.bet;
    for (const button of bets.querySelectorAll("button")) {
      button.disabled = busy || playing;
      button.hidden = !(betsFor(skills) as readonly number[]).includes(Number(button.value));
      button.setAttribute("aria-pressed", String(Number(button.value) === bet));
    }
    if (!busy) find("#bj-money").textContent = num(money);
  };

  const result = (finished: TableHand) => {
    const win = finished.win!;
    if (win > finished.bet) return `Gewonnen: ${num(win)}`;
    if (win === finished.bet) return "Gleichstand, Einsatz zurück.";
    return handValue(finished.cards).total > 21 ? "Überkauft." : "Der Geber gewinnt.";
  };

  const total = (selector: string, cards: Card[]) => {
    find(selector).textContent = cards.length ? String(handValue(cards).total) : "";
  };

  /** Zeichnet die Runde; `animate` lässt die neuen Karten nacheinander erscheinen. */
  const render = (animate: boolean) => {
    const key = JSON.stringify(hand ?? null);
    if (key === drawn) return controls();
    drawn = key;
    animating?.kill();
    animating = undefined;
    const fresh = hand?.round !== round;
    round = hand?.round ?? 0;
    const message = find("#bj-message");
    const rows = [
      { row: find("#bj-dealer"), cards: hand?.dealer ?? [], hidden: running() },
      { row: find("#bj-player"), cards: hand?.cards ?? [], hidden: false },
    ];
    const added: HTMLElement[] = [];
    for (const { row, cards, hidden } of rows) {
      const shown: (Card | undefined)[] = hidden ? [...cards, undefined] : cards;
      if (fresh) row.replaceChildren();
      shown.forEach((card, index) => {
        const next = image(card);
        const old = row.children[index] as HTMLImageElement | undefined;
        if (old?.src === next.src) return;
        if (old) old.replaceWith(next);
        else row.append(next);
        added.push(next);
      });
      while (row.children.length > shown.length) row.lastChild!.remove();
    }
    const finish = () => {
      animating = undefined;
      total("#bj-dealer-total", hand?.dealer ?? []);
      total("#bj-player-total", hand?.cards ?? []);
      message.textContent = !hand ? "Setz etwas und lass geben." : running() ? "Karte oder halten?" : result(hand);
      controls();
      if (animate && hand && !running() && hand.win! > hand.bet && !root.hidden) {
        play(hand.win! >= 500 ? "bigWin" : "win");
        celebration().play(hand.win!, 1, find("#bj-player"));
      }
    };
    if (!animate || !added.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();

    message.textContent = "";
    if (fresh) play("shuffle");
    animating = gsap.timeline({ onComplete: finish });
    // Beim Geben abwechselnd: Spieler, Geber, Spieler, Geber.
    const order = fresh ? [2, 0, 3, 1].flatMap((index) => added[index] ?? []) : added;
    order.forEach((card, index) => {
      animating!.from(card, { x: 160, y: -60, rotation: 25, opacity: 0, duration: 0.3, ease: "power2.out", onStart: () => play("card") }, index * DEAL_STEP);
    });
    controls();
  };

  for (const value of BETS) {
    const button = document.createElement("button");
    button.type = "button";
    button.value = String(value);
    button.textContent = num(value);
    button.addEventListener("click", () => {
      bet = value;
      controls();
    });
    bets.append(button);
  }

  const act = (button: HTMLButtonElement, action: TableAction) => {
    if (button.disabled || root.hidden) return;
    celebration().stop();
    actions.table(action, action === "deal" ? bet : undefined);
  };
  dealButton.addEventListener("click", () => act(dealButton, "deal"));
  hitButton.addEventListener("click", () => act(hitButton, "hit"));
  standButton.addEventListener("click", () => act(standButton, "stand"));
  doubleButton.addEventListener("click", () => act(doubleButton, "double"));

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    celebration().stop();
    animating?.progress(1);
    actions.closed();
  };
  find("#bj-close").addEventListener("click", close);
  addEventListener("keydown", (event) => {
    if (root.hidden) return;
    if (event.code === "Escape") return close();
    if (event.code === "Space") event.preventDefault();
    if (event.repeat) return;
    if (event.code === "Space") return running() ? act(hitButton, "hit") : act(dealButton, "deal");
    if (event.code === "KeyH") act(standButton, "stand");
    if (event.code === "KeyV") act(doubleButton, "double");
  });

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
      drawn = "";
      round = 0;
      render(false);
    },
    close,
    set(nextMoney: number, nextSkills: Skills, next: TableHand | undefined) {
      money = nextMoney;
      skills = nextSkills;
      hand = next;
      if (!root.hidden) render(true);
    },
  };
}
