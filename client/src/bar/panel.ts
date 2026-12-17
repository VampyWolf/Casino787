// Mix-Fenster: Bestellungen ansehen, Getränk mixen, shaken, Schicht beenden.
import { gsap } from "gsap";
import { DRINKS, GUEST_CHARACTERS, INGREDIENTS, type Drink, type Guests, type Ingredient, type Mix } from "../../../shared/bar.ts";

/** Halbe Breite der Trefferzone, gemessen von der Mitte (Balken von -1 bis 1). */
const ZONE = 0.2;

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
  let poured: Ingredient[] = [];
  let sweep: gsap.core.Tween | undefined;
  const position = { value: -1 };

  const button = (label: string, parent: string, onClick: () => void) => {
    const element = Object.assign(document.createElement("button"), { type: "button", textContent: label });
    element.addEventListener("click", onClick);
    find(parent).append(element);
  };

  const render = () => {
    for (const [seat, card] of cards.entries()) {
      const wanted = guests[seat]?.drink;
      card.button.disabled = !wanted;
      card.button.setAttribute("aria-pressed", String(seat === chosen));
      // Andere Gäste mit demselben Wunsch bekommen dasselbe Glas.
      card.button.dataset.same = String(wanted !== undefined && wanted === drink);
      card.drink.textContent = wanted ?? "frei";
      card.image.hidden = !wanted;
    }
    glass.textContent = poured.length ? `Im Shaker: ${poured.join(", ")}` : "Der Shaker ist leer.";
    find("#recipe").textContent = drink
      ? `${drink}${chosen === undefined ? "" : ` für Platz ${chosen + 1}`}: ${DRINKS[drink].join(", dann ")}`
      : guests.some(Boolean) ? "Wähle zuerst einen Gast." : "Gerade will niemand etwas.";
    shakeButton.textContent = sweep ? "Stopp (Leertaste)" : "Shaken (Leertaste)";
    shakeButton.disabled = !drink || poured.length === 0;
    root.querySelector("#shaker-art")!.setAttribute("data-shaking", String(Boolean(sweep)));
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
        value: 1, duration: 0.7, ease: "sine.inOut", repeat: -1, yoyo: true,
        onUpdate: () => void gsap.set(marker, { xPercent: position.value * 50 }),
      });
      return render();
    }
    const mix = { drink, ingredients: poured, shaken: Math.abs(position.value) <= ZONE };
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
    card.append(number, image, wanted);
    card.addEventListener("click", () => {
      chosen = seat;
      drink = guests[seat]?.drink;
      reset();
    });
    find("#orders").append(card);
    return { button: card, image, drink: wanted };
  });
  for (const ingredient of INGREDIENTS) {
    button(ingredient, "#ingredients", () => {
      if (sweep || poured.length >= 3) return;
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
    },
    close,
    setGuests(next: Guests) {
      // Nur bei Änderungen, der Gastgeber meldet sich viele Male je Sekunde.
      if (JSON.stringify(next) === JSON.stringify(guests)) return;
      guests = structuredClone(next);
      if (chosen !== undefined && !guests[chosen]) chosen = undefined;
      render();
    },
  };
}
