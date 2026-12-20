// „Neu im Update“: erscheint einmal nach jeder neuen Version.
const VERSION = "2026-12-20-2";
const STORAGE = "casino.news";

const seen = () => {
  try {
    return localStorage.getItem(STORAGE);
  } catch {
    return VERSION;
  }
};

export function createNews(actions: { closed: () => void }) {
  const root = document.querySelector<HTMLElement>("#news")!;
  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    try {
      localStorage.setItem(STORAGE, VERSION);
    } catch {
      // Dann erscheint es beim nächsten Mal wieder.
    }
    actions.closed();
  };
  root.querySelector("#news-close")!.addEventListener("click", close);
  return {
    get open() {
      return !root.hidden;
    },
    show() {
      root.hidden = false;
      root.querySelector<HTMLButtonElement>("#news-close")!.focus();
    },
    /** Zeigt die Neuigkeiten, wenn es seit dem letzten Besuch ein Update gab. */
    showOnce() {
      if (seen() !== VERSION) this.show();
    },
    close,
  };
}
