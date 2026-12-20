// Mix-Fenster: Bestellungen ansehen, Getränk mixen, shaken, Schicht beenden.
import { gsap } from "gsap";
import {
  COMBO_MAX, DAY_FACTOR, DRINKS, GUEST_CHARACTERS, INGREDIENTS, MAX_POURS, RANKS, VIP_FACTOR, comboFactor, drinkOfDay, happyHour, rankOf, untilHappy,
  type Drink, type Guests, type Ingredient, type Mix, type Shift,
} from "../../../shared/bar.ts";

/** Halbe Breite der Trefferzone, gemessen von der Mitte (Balken von -1 bis 1). */
const ZONE = 0.2;
/** Die Mitte der Zone: Wer hier stoppt, shakt perfekt. */
const PERFECT = 0.06;

export function createBarPanel(actions: { mix: (mix: Mix) => void; end: () => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#bar")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const glass = find("#glass");
  const marker = find("#marker");
  const shakeButton = find<HTMLButtonElement>("#shake");
  let drink: Drink | undefined;
  /** Der angetippte Gast. */
  let chosen: number | undefined;
  let guests: Guests = [];
  let drinks = 0;
  let shift: Shift | undefined;
  let poured: Ingredient[] = [];
  let sweep: gsap.core.Tween | undefined;
  let clock: ReturnType<typeof setInterval> | undefined;
  const position = { value: -1 };

  const button = (label: string, parent: string, onClick: () => void) => {
    const element = Object.assign(document.createElement("button"), { type: "button", textContent: label });
    element.addEventListener("click", onClick);
    find(parent).append(element);
  };

  const render = () => {
    const day = drinkOfDay(Date.now());
    for (const [seat, card] of cards.entries()) {
      const guest = guests[seat];
      const wanted = guest?.drink;
      card.button.disabled = !wanted;
      card.button.setAttribute("aria-pressed", String(seat === chosen));
      // Andere Gäste mit demselben Wunsch bekommen dasselbe Glas.
      card.button.dataset.same = String(wanted !== undefined && wanted === drink);
      card.button.dataset.vip = String(guest?.vip === true);
      card.button.dataset.urgent = String(guest !== undefined && guest !== null && guest.left <= 10);
      card.drink.textContent = wanted ?? "frei";
      card.image.hidden = !wanted;
      card.note.textContent = !guest ? "" : [guest.vip ? `★ ×${VIP_FACTOR}` : "", wanted === day ? "des Tages" : "", wanted && DRINKS[wanted].length > 3 ? "Cocktail" : ""].filter(Boolean).join(" · ");
      card.patience.style.setProperty("--left", guest ? String(Math.min(1, guest.left / (guest.patience / 1000))) : "0");
      card.patience.hidden = !guest;
    }
    glass.textContent = poured.length ? `Im Shaker: ${poured.join(", ")}` : "Der Shaker ist leer.";
    find("#recipe").textContent = drink
      ? `${drink}${chosen === undefined ? "" : ` für Platz ${chosen + 1}`}: ${DRINKS[drink].join(", dann ")}`
      : guests.some(Boolean) ? "Wähle zuerst einen Gast." : "Gerade will niemand etwas.";
    status();
    shakeButton.textContent = sweep ? "Stopp (Leertaste)" : "Shaken (Leertaste)";
    shakeButton.disabled = !drink || poured.length === 0;
    root.querySelector("#shaker-art")!.setAttribute("data-shaking", String(Boolean(sweep)));
  };

  /** Rang, Serie und das, was gerade los ist. */
  const status = () => {
    const rank = rankOf(drinks);
    const next = RANKS[rank + 1];
    find("#bar-rank").textContent = `${RANKS[rank].name}${RANKS[rank].bonus ? ` (+${Math.round(RANKS[rank].bonus * 100)} % Lohn)` : ""}`;
    find("#bar-progress").textContent = next ? `${drinks} von ${next.from} Getränken bis ${next.name}` : `${drinks} Getränke`;
    const combo = shift?.combo ?? 0;
    find("#bar-combo").textContent = combo > 0
      ? `Serie ${combo}: +${Math.round((comboFactor(combo) - 1) * 100)} %${combo >= COMBO_MAX ? " (Höchstwert)" : ""}${shift && shift.best > combo ? `, beste ${shift.best}` : ""}`
      : shift ? "Keine Serie. Ein Getränk nach dem anderen, ohne Fehler." : "";
    const time = Date.now();
    const event = find("#bar-event");
    const happy = happyHour(time);
    event.dataset.happy = String(happy);
    const soon = untilHappy(time);
    const day = drinkOfDay(time);
    event.textContent = happy
      ? `Happy Hour! Doppeltes Trinkgeld, ein Viertel mehr Lohn, die Gäste kommen schneller. Cocktail des Tages: ${day} (×${DAY_FACTOR}).`
      : `Cocktail des Tages: ${day} (×${DAY_FACTOR}). Happy Hour in ${Math.floor(soon / 60_000)}:${String(Math.floor(soon / 1000) % 60).padStart(2, "0")}.`;
  };

  const reset = () => {
    sweep?.kill();
    sweep = undefined;
    poured = [];
    gsap.set(marker, { xPercent: 0 });
    render();
  };

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    reset();
    actions.closed();
  };

  const shake = () => {
    if (shakeButton.disabled || !drink) return;
    if (!sweep) {
      position.value = -1;
      // Der Zeiger ist so breit wie der Balken, xPercent -50 bis 50 läuft also von Rand zu Rand.
      sweep = gsap.fromTo(position, { value: -1 }, {
        // Wer weiter oben steht, bekommt einen schnelleren Zeiger.
        value: 1, duration: 0.7 - 0.06 * rankOf(drinks), ease: "sine.inOut", repeat: -1, yoyo: true,
        onUpdate: () => void gsap.set(marker, { xPercent: position.value * 50 }),
      });
      return render();
    }
    const mix = { drink, ingredients: poured, shaken: Math.abs(position.value) <= ZONE, perfect: Math.abs(position.value) <= PERFECT };
    close();
    actions.mix(mix);
  };

  // Vier Karten in der Reihenfolge der Hocker, von links nach rechts wie im Raum.
  const cards = GUEST_CHARACTERS.map((character, seat) => {
    const card = Object.assign(document.createElement("button"), { type: "button", className: "order" });
    const number = Object.assign(document.createElement("small"), { textContent: `Platz ${seat + 1}` });
    const image = Object.assign(document.createElement("img"), {
      src: `${import.meta.env.BASE_URL}models/characters/previews/character-${character}.png`, alt: "", width: 64, height: 64,
    });
    const wanted = document.createElement("b");
    const note = Object.assign(document.createElement("small"), { className: "note" });
    const patience = Object.assign(document.createElement("span"), { className: "patience", ariaHidden: "true" });
    patience.append(document.createElement("i"));
    card.append(number, image, wanted, note, patience);
    card.addEventListener("click", () => {
      chosen = seat;
      drink = guests[seat]?.drink;
      reset();
    });
    find("#orders").append(card);
    return { button: card, image, drink: wanted, note, patience };
  });
  for (const ingredient of INGREDIENTS) {
    button(ingredient, "#ingredients", () => {
      // Einfache Getränke haben drei Zutaten, Cocktails vier.
      if (sweep || poured.length >= (drink ? DRINKS[drink].length : MAX_POURS)) return;
      poured.push(ingredient);
      render();
    });
  }
  shakeButton.addEventListener("click", shake);
  find("#dump").addEventListener("click", reset);
  find("#bar-close").addEventListener("click", close);
  find("#end-shift").addEventListener("click", () => {
    close();
    actions.end();
  });
  addEventListener("keydown", (event) => {
    if (root.hidden || !document.querySelector<HTMLElement>("#skills")!.hidden) return;
    if (event.code === "Escape") close();
    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) shake();
    }
  });

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
      drink = undefined;
      chosen = undefined;
      reset();
      // Die Uhr für Happy Hour und Cocktail des Tages läuft mit.
      clock ??= setInterval(() => (root.hidden ? (clearInterval(clock), (clock = undefined)) : status()), 1000);
    },
    close,
    setGuests(next: Guests) {
      // Nur bei Änderungen, der Gastgeber meldet sich viele Male je Sekunde.
      if (JSON.stringify(next) === JSON.stringify(guests)) return;
      guests = structuredClone(next);
      if (chosen !== undefined && !guests[chosen]) chosen = undefined;
      render();
    },
    /** Rang und Schicht des eigenen Spielers. */
    setSelf(nextDrinks: number, nextShift: Shift | undefined) {
      if (nextDrinks === drinks && JSON.stringify(nextShift) === JSON.stringify(shift)) return;
      drinks = nextDrinks;
      shift = nextShift && structuredClone(nextShift);
      if (!root.hidden) render();
    },
  };
}
