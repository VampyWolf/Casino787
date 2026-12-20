// Videopoker-Fenster. Karten, Wertung und Gewinne kommen vom Gastgeber; hier wird nur gehalten, getauscht und gezeigt.
import { gsap } from "gsap";
import type { Card } from "../../../shared/blackjack.ts";
import { num } from "../../../shared/format.ts";
import { BASE_PAY, HAND_NAMES, PAY_ORDER, isJoker, mayGamble, suggestHold, type PokerCard, type PokerHand } from "../../../shared/poker.ts";
import { GAMBLE_STEPS, canGamble, gambleChance, handBonus, hasHint, jokers, minPair } from "../../../shared/pokerskills.ts";
import { betsFor, BETS, type Skills } from "../../../shared/slots.ts";
import type { PokerAction } from "../net/lobby.ts";
import { calm } from "../feel.ts";
import { celebration } from "../slots/celebrate.ts";
import { play } from "../sound.ts";

const SUITS = { herz: "Hearts", karo: "Diamonds", pik: "Spades", kreuz: "Clubs" };
const NAMES = { herz: "Herz", karo: "Karo", pik: "Pik", kreuz: "Kreuz" };

export function createPokerPanel(actions: { poker: (action: PokerAction) => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#poker")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const dealButton = find<HTMLButtonElement>("#pk-deal");
  const drawButton = find<HTMLButtonElement>("#pk-draw");
  const redButton = find<HTMLButtonElement>("#pk-red");
  const blackButton = find<HTMLButtonElement>("#pk-black");
  const bets = find("#pk-bets");
  const row = find("#pk-cards");

  let money = 0;
  let skills: Skills = {};
  let hand: PokerHand | undefined;
  let bet: number = BETS[0];
  let held: boolean[] = [false, false, false, false, false];
  let hint: boolean[] = [];
  /** Zuletzt gezeichneter Stand der Hand, damit nur neue Karten umgedreht werden. */
  let drawn = "";
  let round = 0;
  let animating: gsap.core.Timeline | undefined;

  const running = () => hand?.phase === "hold";
  const imageOf = (card?: PokerCard) => {
    if (!card) return `${import.meta.env.BASE_URL}cards/cardBack_red1.png`;
    // Den Joker gibt es nicht im Kartenspiel: Er wird als Karte aus Text gezeichnet.
    return isJoker(card) ? "" : `${import.meta.env.BASE_URL}cards/card${SUITS[card.suit]}${card.rank}.png`;
  };
  const label = (card: PokerCard) => (isJoker(card) ? "Joker" : `${NAMES[card.suit]} ${card.rank}`);

  const faces = (card: PokerCard, index: number) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pk-card";
    button.dataset.index = String(index);
    button.setAttribute("aria-label", `${label(card)}${running() ? ", Taste " + (index + 1) : ""}`);
    if (isJoker(card)) {
      button.classList.add("joker");
      button.textContent = "Joker";
    } else {
      button.append(Object.assign(document.createElement("img"), { src: imageOf(card), alt: "", width: 70, height: 95 }));
    }
    button.addEventListener("click", () => toggle(index));
    return button;
  };

  const toggle = (index: number) => {
    if (!running() || animating) return;
    held[index] = !held[index];
    mark();
    play("chip");
  };

  /** Haken und Hinweise an den Karten, ohne sie neu zu zeichnen. */
  const mark = () => {
    [...row.children].forEach((child, index) => {
      const button = child as HTMLButtonElement;
      button.setAttribute("aria-pressed", String(running() && held[index] === true));
      button.disabled = !running() || animating !== undefined;
      button.classList.toggle("hint", running() && hint[index] === true && !held[index]);
    });
    controls();
  };

  const payTable = () => {
    const table = find("#pk-pays");
    table.replaceChildren();
    const order = jokers(skills) ? [...PAY_ORDER, "fuenfling" as const] : PAY_ORDER;
    for (const rank of [...order].sort((a, b) => BASE_PAY[b] - BASE_PAY[a])) {
      const line = document.createElement("li");
      const pay = BASE_PAY[rank] + handBonus(rank, skills);
      line.dataset.rank = rank;
      const name = document.createElement("span");
      name.textContent = rank === "paar" ? `Paar ab ${minPair(skills) === 11 ? "Bube" : minPair(skills)}` : HAND_NAMES[rank];
      const value = document.createElement("strong");
      value.textContent = `${Number.isInteger(pay) ? pay : pay.toLocaleString("de-DE")}×`;
      line.append(name, value);
      table.append(line);
    }
  };

  const controls = () => {
    const playing = running();
    const busy = animating !== undefined;
    const gamble = !busy && mayGamble(hand, skills);
    dealButton.disabled = busy || playing || money < bet;
    drawButton.disabled = busy || !playing;
    drawButton.textContent = playing ? `${held.every(Boolean) ? "Alle halten" : "Tauschen"} (Leertaste)` : "Tauschen (Leertaste)";
    find("#pk-gamble").hidden = !canGamble(skills) || !hand || hand.phase !== "result" || !(hand.win || hand.gamble);
    redButton.disabled = blackButton.disabled = !gamble;
    for (const button of bets.querySelectorAll("button")) {
      button.disabled = busy || playing;
      button.hidden = !(betsFor(skills) as readonly number[]).includes(Number(button.value));
      button.setAttribute("aria-pressed", String(Number(button.value) === bet));
    }
    if (!busy) find("#pk-money").textContent = num(money);
  };

  /** Die erreichte Hand in der Gewinntabelle hervorheben. */
  const highlight = () => {
    for (const line of find("#pk-pays").children) (line as HTMLElement).dataset.win = String(hand?.phase === "result" && line instanceof HTMLElement && line.dataset.rank === hand.rank);
  };
  const message = (text: string) => {
    find("#pk-message").textContent = text;
  };

  const result = (finished: PokerHand) => {
    const win = finished.win ?? 0;
    const name = finished.rank && finished.rank !== "keine" ? HAND_NAMES[finished.rank] : "";
    if (finished.gamble?.won === false) return "Falsche Farbe, der Gewinn ist weg.";
    if (finished.gamble && win > 0) {
      return mayGamble(finished, skills) ? `Richtig! ${num(win)}. Noch einmal wagen oder kassieren.` : `Richtig! Du kassierst ${num(win)}.`;
    }
    if (win > finished.bet) return `${name}: ${num(win)}`;
    if (win > 0) return name ? `${name}: Einsatz zurück.` : `Trostpreis: ${num(win)}`;
    return "Nichts. Nächste Hand?";
  };

  /** Zeichnet die Runde. `animate` dreht die Karten nacheinander um. */
  const render = (animate: boolean) => {
    const key = JSON.stringify(hand ?? null);
    if (key === drawn) return mark();
    drawn = key;
    animating?.kill();
    animating = undefined;
    const fresh = hand?.round !== round;
    round = hand?.round ?? 0;
    if (fresh) held = [false, false, false, false, false];
    const cards = hand?.cards ?? [];
    const changed: HTMLElement[] = [];
    const old = [...row.children] as HTMLElement[];
    const shown: PokerCard[] = cards.length ? cards : [];
    shown.forEach((card, index) => {
      const next = faces(card, index);
      const same = old[index]?.getAttribute("aria-label")?.startsWith(label(card));
      if (!fresh && same) return;
      if (old[index]) old[index].replaceWith(next);
      else row.append(next);
      changed.push(next);
    });
    while (row.children.length > shown.length) row.lastChild!.remove();
    // Nach dem Tausch bleiben gehaltene Karten stehen, die neuen sind als einzige verändert.
    if (hand?.phase === "hold") {
      hint = hasHint(skills) ? suggestHold(hand.cards, skills) : [];
      if (!fresh && hand.draws < 2) held = held.map(() => false);
    } else {
      hint = [];
    }
    const finish = () => {
      animating = undefined;
      message(!hand ? "Setz etwas und lass geben." : running() ? `Welche Karten behältst du? ${hand.draws > 1 ? "Du darfst zweimal tauschen." : ""}` : result(hand));
      highlight();
      mark();
      if (animate && hand?.phase === "result" && (hand.win ?? 0) > hand.bet && !root.hidden) {
        play((hand.win ?? 0) >= 500 ? "bigWin" : "win");
        celebration().play(hand.win!, 1, row);
      }
    };
    if (!animate || !changed.length || calm()) return finish();

    message("");
    play("shuffle");
    animating = gsap.timeline({ onComplete: finish });
    changed.forEach((card, index) => {
      animating!.from(card, { y: -40, rotationY: 90, opacity: 0, duration: 0.25, ease: "power2.out", onStart: () => play("card") }, index * 0.18);
    });
    mark();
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

  const act = (button: HTMLButtonElement, action: PokerAction) => {
    if (button.disabled || root.hidden) return;
    celebration().stop();
    actions.poker(action);
  };
  dealButton.addEventListener("click", () => act(dealButton, { action: "deal", bet }));
  drawButton.addEventListener("click", () => act(drawButton, { action: "draw", held: [...held] }));
  redButton.addEventListener("click", () => act(redButton, { action: "gamble", color: "rot" }));
  blackButton.addEventListener("click", () => act(blackButton, { action: "gamble", color: "schwarz" }));

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    celebration().stop();
    animating?.progress(1);
    actions.closed();
  };
  find("#pk-close").addEventListener("click", close);
  addEventListener("keydown", (event) => {
    if (root.hidden) return;
    if (event.code === "Escape") return close();
    if (event.code === "Space") event.preventDefault();
    if (event.repeat) return;
    if (event.code === "Space") return running() ? act(drawButton, { action: "draw", held: [...held] }) : act(dealButton, { action: "deal", bet });
    const digit = /^Digit([1-5])$/.exec(event.code);
    if (digit) return toggle(Number(digit[1]) - 1);
    if (event.code === "KeyR") act(redButton, { action: "gamble", color: "rot" });
    if (event.code === "KeyS") act(blackButton, { action: "gamble", color: "schwarz" });
  });

  const gambleNote = () => {
    const chance = Math.round(gambleChance(skills) * 100);
    find("#pk-gamble-note").textContent = canGamble(skills) ? `Risikoleiter: Rot (R) oder Schwarz (S), ${chance} % Chance, bis zu ${GAMBLE_STEPS}×` : "";
  };
  const lastCard = () => {
    const last = hand?.gamble?.last as Card | undefined;
    const slot = find<HTMLImageElement>("#pk-last");
    slot.hidden = !last;
    if (last) {
      slot.src = imageOf(last);
      slot.alt = label(last);
    }
  };

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
      drawn = "";
      round = 0;
      payTable();
      gambleNote();
      render(false);
    },
    close,
    set(nextMoney: number, nextSkills: Skills, next: PokerHand | undefined) {
      // Kopieren: Beim Gastgeber ändert der Spielstand seine Skills an Ort und Stelle.
      const changed = JSON.stringify(nextSkills) !== JSON.stringify(skills);
      money = nextMoney;
      skills = { ...nextSkills };
      hand = next;
      if (!root.hidden) {
        if (changed) {
          payTable();
          gambleNote();
        }
        lastCard();
        render(true);
      }
    },
  };
}
