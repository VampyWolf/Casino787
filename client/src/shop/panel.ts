// Shop und Inventar: Truhen kaufen (nur am Stand), Artefakte an- und ablegen (überall).
import { gsap } from "gsap";
import { play } from "../sound.ts";
import {
  ARTIFACTS, ARTIFACT_IDS, CHESTS, SLOTS, type ArtifactId, type ChestId, type Collection, type Kind,
} from "../../../shared/artifacts.ts";

const KINDS: Record<Kind, string> = {
  gewoehnlich: "Gewöhnlich", episch: "Episch", riskant: "Riskant", legendaer: "Legendär", geheim: "Geheim", bar: "Bar",
};

export function createShopPanel(actions: {
  openChest: (chest: ChestId) => void;
  wear: (artifact: ArtifactId, on: boolean) => void;
  closed: () => void;
}) {
  const root = document.querySelector<HTMLElement>("#shop")!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const reveal = find("#found");
  let money = 0;
  let collection: Collection = { owned: {}, equipped: [] };
  let opening = false;
  let drawn = "";

  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string) =>
    Object.assign(document.createElement(tag), { textContent: text });
  const card = (kind: Kind | undefined, onClick: () => void, ...content: Node[]) => {
    const button = document.createElement("button");
    button.type = "button";
    if (kind) button.dataset.kind = kind;
    button.append(...content);
    button.addEventListener("click", onClick);
    return button;
  };

  const chests = (Object.entries(CHESTS) as [ChestId, (typeof CHESTS)[ChestId]][]).map(([id, chest]) => {
    const total = Object.values(chest.odds).reduce((sum, weight) => sum + weight, 0);
    const odds = Object.entries(chest.odds)
      .map(([kind, weight]) => `${KINDS[kind as Kind]} ${Math.round((weight / total) * 100)} %`)
      .join(", ");
    const button = card(undefined, () => {
      opening = true;
      reveal.hidden = false;
      delete reveal.dataset.kind;
      reveal.replaceChildren(element("strong", "…"), element("span", `${chest.name} wird geöffnet`));
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.fromTo(reveal, { x: -6 }, { x: 6, duration: 0.07, yoyo: true, repeat: 11, onComplete: () => void gsap.set(reveal, { x: 0 }) });
      }
      render();
      actions.openChest(id);
    }, element("strong", `${chest.name}: ${chest.price.toLocaleString("de-DE")}`), element("small", odds));
    find("#chests").append(button);
    return { button, price: chest.price };
  });

  const render = () => {
    for (const { button, price } of chests) button.disabled = opening || money < price;
    // Während eine Truhe aufgeht, bleibt der alte Stand stehen, sonst verrät er den Fund.
    if (opening) return;
    find("#shop-money").textContent = money.toLocaleString("de-DE");
    // Nur bei Änderungen neu bauen, sonst verlieren die Knöpfe ständig den Fokus.
    const next = JSON.stringify(collection);
    if (next === drawn) return;
    drawn = next;

    const { owned, equipped } = collection;
    find("#loadout").replaceChildren(
      ...Array.from({ length: SLOTS }, (_, index) => {
        const id = equipped[index];
        if (!id) {
          const empty = card(undefined, () => {}, element("span", "Leer"));
          empty.disabled = true;
          return empty;
        }
        const button = card(ARTIFACTS[id].kind, () => actions.wear(id, false), element("span", ARTIFACTS[id].name));
        button.title = `${ARTIFACTS[id].text}. Klicken zum Ablegen.`;
        return button;
      }),
    );
    const items = ARTIFACT_IDS.filter((id) => owned[id]).map((id) => {
      const { name, kind, text } = ARTIFACTS[id];
      const used = equipped.filter((other) => other === id).length;
      const secretTaken = kind === "geheim" && equipped.some((other) => ARTIFACTS[other].kind === "geheim");
      const button = card(
        kind, () => actions.wear(id, true),
        element("b", `${name} ×${owned[id]}`),
        element("small", `${KINDS[kind]}${used ? `, ${used} ausgerüstet` : ""}`),
        element("small", text),
      );
      button.disabled = equipped.length >= SLOTS || used >= owned[id]! || secretTaken;
      return button;
    });
    find("#inventory").replaceChildren(...(items.length ? items : [element("p", "Noch keine Artefakte. Truhen gibt es im Shop.")]));
  };

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    actions.closed();
  };
  find("#shop-close").addEventListener("click", close);

  return {
    get open() {
      return !root.hidden;
    },
    show(atCounter: boolean) {
      root.hidden = false;
      find("#shop-title").textContent = atCounter ? "Shop" : "Artefakte";
      find("#chests").hidden = !atCounter;
      reveal.hidden = true;
      render();
    },
    close,
    set(nextMoney: number, next: Collection) {
      money = nextMoney;
      collection = next;
      render();
    },
    /** Die Antwort des Gastgebers; ohne Artefakt wurde nicht gekauft. */
    found(id?: ArtifactId) {
      const show = () => {
        opening = false;
        reveal.hidden = !id;
        if (id) {
          const { name, kind, text } = ARTIFACTS[id];
          reveal.dataset.kind = kind;
          play(kind === "legendaer" || kind === "geheim" ? "rare" : "win");
          reveal.replaceChildren(element("span", KINDS[kind]), element("strong", name), element("span", text));
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
            gsap.fromTo(reveal, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2)" });
          }
        }
        render();
      };
      // Kurze Spannung, erst dann der Fund.
      setTimeout(show, 900);
    },
  };
}
