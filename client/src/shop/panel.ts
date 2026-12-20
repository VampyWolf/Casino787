// Shop und Inventar: Truhen kaufen (nur am Stand), Artefakte an- und ablegen (überall).
import { gsap } from "gsap";
import { play, tick } from "../sound.ts";
import {
  ARTIFACTS, ARTIFACT_IDS, CHESTS, SLOTS, type ArtifactId, type ChestId, type Collection, type Kind,
} from "../../../shared/artifacts.ts";

const BASE = import.meta.env.BASE_URL;
/** Welche Farbe zu welcher Truhe gehört. */
const CHEST_KIND: Record<ChestId, Kind> = { holz: "gewoehnlich", bar: "bar", verflucht: "riskant", arkan: "episch", gold: "legendaer" };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (seconds: number) => new Promise<void>((resolve) => setTimeout(resolve, seconds * 1000));

/** Ein Icon, das sich über die Farbe des Elements einfärben lässt. */
const icon = (name: string, size = 40) => {
  const span = document.createElement("span");
  span.className = "icon";
  span.setAttribute("aria-hidden", "true");
  span.style.setProperty("--icon", `url(${BASE}icons/${name}.svg)`);
  span.style.setProperty("--size", `${size}px`);
  return span;
};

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
  /** Welche Art das Inventar zeigt, ob auch Unbekanntes, und was gerade gewählt ist. */
  let filter: Kind | "alle" = "alle";
  let showMissing = false;
  let selected: ArtifactId | undefined;
  let drawn = "";
  let opened: ChestId = "holz";
  /** Läuft, bis die Truhe fertig gewackelt hat; der Fund wird erst danach gezeigt. */
  let shaken: Promise<void> = Promise.resolve();
  let stage: { box: HTMLElement; glow: HTMLElement; rays: HTMLElement; flash: HTMLElement; chest: HTMLElement; sparks: HTMLElement[] } | undefined;

  const buildStage = (chest: ChestId) => {
    const part = (className: string) => Object.assign(document.createElement("div"), { className });
    const box = part("stage");
    const glow = part("glow"), rays = part("rays"), flash = part("flash");
    const closed = icon(`truhe-${chest}`, 96);
    closed.classList.add("chest");
    const sparks = Array.from({ length: 16 }, () => part("spark"));
    box.append(glow, rays, closed, ...sparks, flash);
    stage = { box, glow, rays, flash, chest: closed, sparks };
    return stage;
  };

  /** Die Truhe wackelt immer stärker, das Leuchten nimmt zu. */
  const shake = ({ glow, chest }: NonNullable<typeof stage>) => {
    if (calm()) {
      gsap.set(glow, { opacity: 0.7 });
      return wait(0.4);
    }
    return new Promise<void>((resolve) => {
      const timeline = gsap.timeline({ onComplete: resolve });
      timeline
        .to(glow, { opacity: 0.9, scale: 1.3, duration: 0.6, ease: "power1.in" }, 0)
        .to(chest, { scale: 1.15, duration: 0.6, ease: "power1.in" }, 0)
        .to(chest, {
          keyframes: [-4, 4, -7, 7, -10, 10, 0].map((rotation) => ({ rotation })),
          duration: 0.6, ease: "none",
        }, 0);
    });
  };

  /** Was in dieser Truhe stecken kann, nach ihren Chancen. */
  const pick = (chest: ChestId, won: ArtifactId) => {
    const odds = CHESTS[chest].odds;
    const kinds = Object.keys(odds) as Kind[];
    const weights = kinds.map((kind) => odds[kind] ?? 0);
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let roll = Math.random() * total;
    const kind = kinds.find((_, index) => (roll -= weights[index]) < 0) ?? kinds[0];
    const same = ARTIFACT_IDS.filter((id) => ARTIFACTS[id].kind === kind);
    return same.length ? same[Math.floor(Math.random() * same.length)] : won;
  };

  /**
   * Wie bei Counter-Strike: ein Band mit Artefakten läuft durch, bremst und bleibt auf dem Fund stehen.
   * Der Fund steht schon fest, das Band ist nur die Show.
   */
  const roll = (chest: ChestId, id: ArtifactId, landed: () => void) => {
    const CARD = 88, GAP = 8, STEP = CARD + GAP, COUNT = 44, WIN = 37;
    const box = Object.assign(document.createElement("div"), { className: "roller" });
    const track = Object.assign(document.createElement("div"), { className: "track" });
    const cards = Array.from({ length: COUNT }, (_, index) => {
      const artifact = index === WIN ? id : pick(chest, id);
      const cell = Object.assign(document.createElement("div"), { className: "cell" });
      cell.dataset.kind = ARTIFACTS[artifact].kind;
      cell.append(icon(artifact, 52));
      return cell;
    });
    track.append(...cards);
    const marker = Object.assign(document.createElement("div"), { className: "marker" });
    const flash = Object.assign(document.createElement("div"), { className: "flash" });
    box.append(track, marker, flash);

    const start = () => {
      const width = box.clientWidth;
      // Wie bei CS landet das Band nicht immer mittig auf dem Feld.
      const offset = (Math.random() - 0.5) * CARD * 0.6;
      const end = WIN * STEP + CARD / 2 + offset - width / 2;
      if (calm()) {
        gsap.set(track, { x: -end });
        return landed();
      }
      const state = { x: 0 };
      let last = -1;
      gsap.fromTo(flash, { opacity: 0.8 }, { opacity: 0, duration: 0.35 });
      gsap.to(state, {
        x: end, duration: 6, ease: "power4.out",
        onUpdate: () => {
          gsap.set(track, { x: -state.x });
          const under = Math.floor((state.x + width / 2) / STEP);
          if (under !== last) {
            last = under;
            tick();
          }
        },
        onComplete: () => {
          cards.forEach((cell, index) => cell.classList.toggle("won", index === WIN));
          box.classList.add("done");
          gsap.fromTo(cards[WIN], { scale: 1 }, { scale: 1.12, duration: 0.5, ease: "back.out(3)" });
          landed();
        },
      });
    };
    return { box, start };
  };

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
    const button = card(CHEST_KIND[id], () => {
      opening = true;
      reveal.hidden = false;
      reveal.dataset.kind = CHEST_KIND[id];
      opened = id;
      const parts = buildStage(id);
      reveal.replaceChildren(parts.box, element("span", `${chest.name} wird geöffnet`));
      shaken = shake(parts);
      render();
      actions.openChest(id);
    }, icon(`truhe-${id}`, 44), element("strong", `${chest.name}: ${chest.price.toLocaleString("de-DE")}`), element("small", odds));
    find("#chests").append(button);
    return { button, price: chest.price };
  });

  const render = () => {
    for (const { button, price } of chests) button.disabled = opening || money < price;
    // Während eine Truhe aufgeht, bleibt der alte Stand stehen, sonst verrät er den Fund.
    if (opening) return;
    find("#shop-money").textContent = money.toLocaleString("de-DE");
    // Nur bei Änderungen neu bauen, sonst verlieren die Knöpfe ständig den Fokus.
    const next = JSON.stringify([collection, filter, showMissing, selected]);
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
        const button = card(ARTIFACTS[id].kind, () => actions.wear(id, false), icon(id, 32), element("span", ARTIFACTS[id].name));
        button.title = `${ARTIFACTS[id].text}. Klicken zum Ablegen.`;
        return button;
      }),
    );
    renderCollection();
  };

  /** Wie viele Artefakte einer Art schon gefunden sind. */
  const found = (kind: Kind) => ARTIFACT_IDS.filter((id) => ARTIFACTS[id].kind === kind && collection.owned[id]).length;
  const total = (kind: Kind) => ARTIFACT_IDS.filter((id) => ARTIFACTS[id].kind === kind).length;

  const renderCollection = () => {
    const { owned, equipped } = collection;
    const kinds = Object.keys(KINDS) as Kind[];
    find("#inv-count").textContent = `${kinds.reduce((sum, kind) => sum + found(kind), 0)} von ${ARTIFACT_IDS.length}`;

    const chip = (label: string, active: boolean, kind: Kind | undefined, onClick: () => void) => {
      const button = card(kind, onClick, element("span", label));
      button.setAttribute("aria-pressed", String(active));
      return button;
    };
    find("#inv-filter").replaceChildren(
      chip(`Alle ${ARTIFACT_IDS.filter((id) => owned[id]).length}/${ARTIFACT_IDS.length}`, filter === "alle", undefined, () => ((filter = "alle"), (drawn = ""), render())),
      ...kinds.map((kind) => chip(`${KINDS[kind]} ${found(kind)}/${total(kind)}`, filter === kind, kind, () => ((filter = kind), (drawn = ""), render()))),
      Object.assign(chip(showMissing ? "Unbekannte verbergen" : "Unbekannte zeigen", showMissing, undefined, () => ((showMissing = !showMissing), (drawn = ""), render()))),
    );

    const shown = ARTIFACT_IDS.filter((id) => (filter === "alle" || ARTIFACTS[id].kind === filter) && (owned[id] || showMissing));
    const tiles = shown.map((id) => {
      const { name, kind } = ARTIFACTS[id];
      const count = owned[id] ?? 0;
      const used = equipped.filter((other) => other === id).length;
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "tile";
      tile.dataset.kind = kind;
      tile.dataset.owned = String(count > 0);
      tile.setAttribute("aria-pressed", String(selected === id));
      tile.setAttribute("aria-label", count ? `${name}, ${KINDS[kind]}, ${count} Stück${used ? `, ${used} ausgerüstet` : ""}` : `Noch nicht gefunden, ${KINDS[kind]}`);
      tile.append(icon(id, 34), element("span", count ? name : "???"));
      if (count > 1) tile.append(Object.assign(element("em", `×${count}`), { className: "count" }));
      if (used) tile.append(Object.assign(element("em", "an"), { className: "worn", title: `${used} ausgerüstet` }));
      tile.addEventListener("click", () => {
        selected = id;
        drawn = "";
        render();
      });
      return tile;
    });
    const grid = find("#inventory");
    const scrolled = grid.scrollTop;
    const hadFocus = grid.contains(document.activeElement);
    grid.replaceChildren(...(tiles.length ? tiles : [element("p", owned && Object.keys(owned).length ? "Hier ist nichts. Mit „Unbekannte zeigen“ siehst du, was noch fehlt." : "Noch keine Artefakte. Truhen gibt es im Shop.")]));

    // Neu aufbauen darf weder die Scrollposition noch den Tastaturfokus kosten.
    grid.scrollTop = scrolled;
    if (hadFocus) grid.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });

    const detail = find("#inv-detail");
    if (!selected) {
      detail.replaceChildren(element("p", "Wähle ein Artefakt, um Details zu sehen."));
      detail.removeAttribute("data-kind");
      return;
    }
    const { name, kind, text } = ARTIFACTS[selected];
    const count = owned[selected] ?? 0;
    const id = selected;
    detail.dataset.kind = kind;
    if (!count) {
      const where = (Object.entries(CHESTS) as [ChestId, (typeof CHESTS)[ChestId]][])
        .filter(([, chest]) => chest.odds[kind]).map(([, chest]) => chest.name).join(", ");
      detail.replaceChildren(icon(id, 48), element("strong", "Noch nicht gefunden"), element("span", `${KINDS[kind]}. Zu finden in: ${where}.`));
      return;
    }
    const used = equipped.filter((other) => other === id).length;
    const secretTaken = kind === "geheim" && equipped.some((other) => ARTIFACTS[other].kind === "geheim");
    const wear = card(undefined, () => actions.wear(id, true), element("span", "Ausrüsten"));
    wear.classList.add("primary");
    const why = equipped.length >= SLOTS ? "Alle fünf Plätze sind belegt." : used >= count ? "Alle Kopien sind schon ausgerüstet." : secretTaken ? "Es geht nur ein geheimes Artefakt." : "";
    wear.disabled = Boolean(why);
    const off = card(undefined, () => actions.wear(id, false), element("span", "Ablegen"));
    off.disabled = !used;
    detail.replaceChildren(
      icon(id, 48),
      element("strong", `${name} ×${count}`),
      element("span", `${KINDS[kind]}${used ? `, ${used} ausgerüstet` : ""}`),
      element("p", text),
      Object.assign(document.createElement("div"), { className: "row" }),
    );
    detail.lastElementChild!.append(wear, off, ...(why ? [element("small", why)] : []));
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
        if (!id) {
          opening = false;
          reveal.hidden = true;
          return render();
        }
        const { name, kind, text } = ARTIFACTS[id];
        // Die Farbe des Fundes verrät sich erst, wenn das Band steht.
        const words = [element("span", KINDS[kind]), element("strong", name), element("span", text)];
        const band = roll(opened, id, () => {
          // Erst jetzt zeigt sich der Fund, auch im Inventar.
          reveal.dataset.kind = kind;
          opening = false;
          render();
          reveal.append(...words);
          play(kind === "legendaer" || kind === "geheim" ? "rare" : "win");
          if (!calm()) gsap.from(words, { opacity: 0, y: 8, duration: 0.35, stagger: 0.12 });
        });
        reveal.replaceChildren(band.box);
        band.start();
      };
      // Erst wackelt die Truhe, dann kommt der Fund.
      void shaken.then(show);
    },
  };
}
