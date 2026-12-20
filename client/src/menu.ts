// Studio-Intro beim Öffnen und das Pausenmenü.
import { renderAchievements } from "./achievements.ts";
import { actionLabel, ACTIONS, cancelCapture, capture, keyName, onKeys, resetKeys, type Action } from "./keys.ts";
import type { Player } from "./net/lobby.ts";
import { change, reset, settings, onSettings, type Settings } from "./settings.ts";
import { isMuted, onMute, setMuted } from "./sound.ts";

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

/** Verbindet die Regler im Einstellungsfenster mit den gespeicherten Einstellungen. */
function bindSettings(form: HTMLElement) {
  const fields = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-setting]")];
  const shown: Record<string, (value: number) => string> = {
    volume: (value) => `${Math.round(value * 100)} %`,
    sensitivity: (value) => `${Math.round(value * 100)} %`,
    distance: (value) => `${value.toLocaleString("de-DE")} m`,
  };
  const write = () => {
    for (const field of fields) {
      const name = field.dataset.setting!;
      const output = field.nextElementSibling instanceof HTMLOutputElement ? field.nextElementSibling : undefined;
      if (name === "muted") (field as HTMLInputElement).checked = isMuted();
      else if (field.type === "checkbox") (field as HTMLInputElement).checked = Boolean(settings[name as keyof Settings]);
      else if (field.type === "range") {
        const value = settings[name as "volume" | "sensitivity" | "distance"];
        field.value = String(name === "distance" ? value : Math.round(value * 100));
        if (output) output.value = shown[name](value);
      } else field.value = String(settings[name as keyof Settings]);
    }
  };
  form.addEventListener("input", (event) => {
    const field = event.target as HTMLInputElement | HTMLSelectElement;
    const name = field.dataset.setting as keyof Settings | "muted" | undefined;
    if (!name) return;
    if (name === "muted") return setMuted((field as HTMLInputElement).checked);
    if (field.type === "checkbox") return change({ [name]: (field as HTMLInputElement).checked });
    if (field.type === "range") return change({ [name]: name === "distance" ? Number(field.value) : Number(field.value) / 100 });
    change({ [name]: field.value });
  });
  onSettings(write);
  onMute(write);
}

export function createPauseMenu(actions: { closed: () => void; news: () => void }) {
  const root = document.querySelector<HTMLElement>("#pause")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const views = { main: find("#pause-main"), controls: find("#pause-controls"), settings: find("#pause-settings"), credits: find("#pause-credits"), achievements: find("#pause-achievements") };
  bindSettings(find("#settings-form"));
  find("#reset-settings").addEventListener("click", () => {
    reset();
    setMuted(false);
  });
  let self: Player | undefined;
  const showAchievements = () => {
    if (self && !views.achievements.hidden) renderAchievements(find("#achievements-list"), find("#achievements-summary"), self);
  };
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
    find("#pause-title").textContent = { main: "Pause", controls: "Controls", settings: "Einstellungen", credits: "Credits", achievements: "Erfolge" }[next];
    showAchievements();
    views[next].querySelector<HTMLElement>("button, input, select")?.focus();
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
  find("#to-achievements").addEventListener("click", () => view("achievements"));
  find("#to-news").addEventListener("click", () => {
    close();
    actions.news();
  });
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
    /** Der eigene Spieler, für die Erfolgsliste. */
    set(player: Player | undefined) {
      self = player;
      showAchievements();
    },
  };
}
