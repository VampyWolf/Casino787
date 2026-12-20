// Kleine Rückmeldungen, die sich gut anfühlen. Wer weniger Bewegung will, bekommt keine.
import { gsap } from "gsap";
import { settings } from "./settings.ts";

export const calm = () => settings.calm || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Wackelt kurz zur Seite, etwa wenn das Geld nicht reicht. */
export function shake(element: HTMLElement) {
  if (calm()) return;
  gsap.fromTo(element, { x: -6 }, { x: 0, duration: 0.3, ease: "elastic.out(1, 0.25)", overwrite: true });
}

/** Zeigt eine Zahl und lässt sie beim Ändern zum neuen Wert laufen. */
export function rolling(element: HTMLElement, format: (value: number) => string) {
  const state = { value: NaN, target: NaN };
  return (target: number) => {
    if (target === state.target) return;
    state.target = target;
    if (Number.isNaN(state.value) || calm()) {
      state.value = target;
      element.textContent = format(target);
      return;
    }
    gsap.to(state, {
      value: target, duration: 0.5, ease: "power2.out", overwrite: true,
      onUpdate: () => (element.textContent = format(Math.round(state.value))),
      onComplete: () => (element.textContent = format(target)),
    });
  };
}
