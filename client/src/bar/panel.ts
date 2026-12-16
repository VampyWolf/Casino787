// Mix-Fenster: Bestellungen ansehen, Getränk mixen, shaken, Schicht beenden.
import { gsap } from "gsap";
import { DRINKS, INGREDIENTS, type Drink, type Guests, type Ingredient, type Mix } from "../../../shared/bar.ts";

/** Halbe Breite der Trefferzone, gemessen von der Mitte (Balken von -1 bis 1). */
const ZONE = 0.2;

export function createBarPanel(actions: { mix: (mix: Mix) => void; end: () => void; closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#bar")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const glass = find("#glass");
  const marker = find("#marker");
  const shakeButton = find<HTMLButtonElement>("#shake");
  let drink: Drink | undefined;
  let poured: Ingredient[] = [];
  let sweep: gsap.core.Tween | undefined;
  const position = { value: -1 };

  const button = (label: string, parent: string, onClick: () => void) => {
    const element = Object.assign(document.createElement("button"), { type: "button", textContent: label });
    element.addEventListener("click", onClick);
    find(parent).append(element);
  };

  const render = () => {
    for (const element of find("#drinks").querySelectorAll("button")) {
      element.setAttribute("aria-pressed", String(element.textContent === drink));
    }
    glass.textContent = poured.length ? `Im Shaker: ${poured.join(", ")}` : "Der Shaker ist leer.";
    find("#recipe").textContent = drink ? `Rezept: ${DRINKS[drink].join(", dann ")}` : "Wähle zuerst das Getränk.";
    shakeButton.textContent = sweep ? "Stopp (Leertaste)" : "Shaken (Leertaste)";
    shakeButton.disabled = !drink || poured.length === 0;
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

  for (const name of Object.keys(DRINKS) as Drink[]) {
    button(name, "#drinks", () => {
      drink = name;
      reset();
    });
  }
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
      reset();
    },
    close,
    setGuests(guests: Guests) {
      const orders = guests.flatMap((guest, seat) => (guest ? [`Hocker ${seat + 1}: ${guest.drink}`] : []));
      find("#waiting").textContent = orders.length ? orders.join(", ") : "Gerade will niemand etwas.";
    },
  };
}
