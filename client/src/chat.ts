// Chat: Eingabezeile unten in der Mitte und ein Verlauf links über dem Guthaben.
export function createChat(actions: { send: (text: string) => void; closed: () => void }) {
  const bar = document.querySelector<HTMLFormElement>("#chatbar")!;
  const field = bar.querySelector<HTMLInputElement>("input")!;
  const log = document.querySelector<HTMLElement>("#chatlog")!;

  const close = () => {
    if (bar.hidden) return;
    bar.hidden = true;
    field.value = "";
    field.blur();
    actions.closed();
  };
  bar.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = field.value.trim();
    if (text) actions.send(text);
    close();
  });
  field.addEventListener("keydown", (event) => {
    if (event.code !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    close();
  });

  return {
    get open() {
      return !bar.hidden;
    },
    show() {
      bar.hidden = false;
      field.focus();
    },
    close,
    /** Eine Zeile im Verlauf. Sie blendet nach einer Weile aus. */
    add(name: string, color: string, text: string) {
      const line = document.createElement("p");
      const who = Object.assign(document.createElement("strong"), { textContent: name });
      who.style.color = color;
      line.append(who, " ", text);
      setTimeout(() => line.remove(), 12_000);
      log.append(line);
      while (log.children.length > 7) log.firstElementChild!.remove();
    },
    setVisible(shown: boolean) {
      log.hidden = !shown;
    },
  };
}
