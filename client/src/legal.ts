// Datenschutz und Hinweise: ein Fenster, vor dem Beitritt und im Pausenmenü erreichbar.
const LEGAL_UPDATED = "20. Dezember 2026";

type Section = "datenschutz" | "hinweise";

export function createLegal() {
  const root = document.querySelector<HTMLElement>("#legal")!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-section]")];
  const sections = [...root.querySelectorAll<HTMLElement>("[data-legal]")];
  let opener: HTMLElement | null = null;

  for (const element of root.querySelectorAll<HTMLElement>("[data-updated]")) element.textContent = LEGAL_UPDATED;

  const show = (section: Section) => {
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.section === section));
    for (const element of sections) element.hidden = element.dataset.legal !== section;
    root.querySelector<HTMLElement>("#legal-body")!.scrollTop = 0;
  };
  for (const button of buttons) button.addEventListener("click", () => show(button.dataset.section as Section));

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    opener?.focus();
  };
  root.querySelector("#legal-close")!.addEventListener("click", close);
  // Esc schließt nur dieses Fenster, nicht das Pausenmenü dahinter.
  addEventListener(
    "keydown",
    (event) => {
      if (root.hidden || event.code !== "Escape") return;
      event.stopImmediatePropagation();
      event.preventDefault();
      close();
    },
    true,
  );
  document.addEventListener("click", (event) => {
    const trigger = (event.target as Element).closest<HTMLElement>("[data-open-legal]");
    if (!trigger) return;
    opener = trigger;
    show(trigger.dataset.openLegal as Section);
    root.hidden = false;
    root.querySelector<HTMLElement>("#legal-close")!.focus();
  });
}
