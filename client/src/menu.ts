// Studio-Intro beim Öffnen und das Pausenmenü.
import { actionLabel, ACTIONS, cancelCapture, capture, keyName, onKeys, resetKeys, type Action } from "./keys.ts";

export function playIntro() {
  const splash = document.querySelector<HTMLElement>("#splash")!;
  const skip = () => {
    splash.remove();
    clearTimeout(timer);
    removeEventListener("keydown", skip);
  };
  const timer = setTimeout(skip, 3200);
  splash.addEventListener("click", skip);
  addEventListener("keydown", skip);
}

export function createPauseMenu(actions: { closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#pause")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const views = { main: find("#pause-main"), controls: find("#pause-controls"), settings: find("#pause-settings"), credits: find("#pause-credits") };
  const hint = find("#binding-hint");
  const rows = ACTIONS.map((action: Action) => {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.addEventListener("click", () => {
      stopCapture();
      button.textContent = "Taste drücken";
      hint.textContent = `Neue Taste für „${actionLabel(action)}“, Esc bricht ab.`;
      capture(action, (problem) => {
        hint.textContent = problem ?? "";
        if (!problem) button.textContent = keyName(action);
      });
    });
    row.append(actionLabel(action), button);
    find("#bindings").append(row);
    return { action, button };
  });
  const showKeys = () => {
    for (const { action, button } of rows) {
      button.textContent = keyName(action);
      button.setAttribute("aria-label", `${actionLabel(action)}: ${keyName(action)}`);
    }
  };
  const stopCapture = () => {
    cancelCapture();
    hint.textContent = "";
    showKeys();
  };
  onKeys(showKeys);
  find("#reset-keys").addEventListener("click", () => {
    stopCapture();
    resetKeys();
  });

  const view = (next: keyof typeof views) => {
    stopCapture();
    for (const [name, element] of Object.entries(views)) element.hidden = name !== next;
    find("#pause-title").textContent = { main: "Pause", controls: "Controls", settings: "Einstellungen", credits: "Credits" }[next];
    views[next].querySelector("button")?.focus();
  };
  let openedAt = 0;

  const close = () => {
    if (root.hidden) return;
    stopCapture();
    root.hidden = true;
    actions.closed();
  };
  find("#resume").addEventListener("click", close);
  find("#to-controls").addEventListener("click", () => view("controls"));
  find("#to-settings").addEventListener("click", () => view("settings"));
  find("#to-credits").addEventListener("click", () => view("credits"));
  for (const back of root.querySelectorAll(".pause-back")) back.addEventListener("click", () => view("main"));

  return {
    get open() {
      return !root.hidden;
    },
    show() {
      openedAt = performance.now();
      root.hidden = false;
      view("main");
    },
    /** Esc im Menü: aus einer Unterseite zurück, sonst weiterspielen. */
    escape() {
      // Manche Browser melden das Esc, das die Maus freigegeben hat, noch nach.
      if (performance.now() - openedAt < 250) return;
      if (views.main.hidden) return view("main");
      close();
    },
    close,
  };
}
