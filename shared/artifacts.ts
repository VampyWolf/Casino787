// Artefakte und Truhen: Werte und Wirkungen. Gewürfelt wird nur beim Gastgeber.
import type { SlotSymbol } from "./slots.ts";

export type Kind = "gewoehnlich" | "episch" | "riskant" | "legendaer" | "geheim" | "bar";

export interface Stats {
  /** Zusätzliche Chance, eine Niete neu zu drehen. */
  luck: number;
  /** Zuschlag auf jeden Gewinn an der Slotmaschine (0,1 = +10 %). */
  payout: number;
  /** Um so viel häufiger liegt das Symbol auf den Walzen. */
  zitrone: number;
  kirsche: number;
  sieben: number;
  /** Zuschlag auf den Barlohn, auf das Trinkgeld und auf die Zeit dafür. */
  barPay: number;
  tip: number;
  tipTime: number;
}

export interface Artifact {
  name: string;
  kind: Kind;
  text: string;
  stats?: Partial<Stats>;
  /**
   * Verstärkt die Stats anderer ausgerüsteter Artefakte: `bonus` = um so viel stärker,
   * `double` = Chance je Auslösen, dass ein Effekt doppelt zählt. `only` beschränkt auf eine Art.
   */
  boost?: { only?: Kind; bonus?: number; double?: number };
  /** Liegen genau zwei dieser Symbole, kostet es so viele Einsätze. */
  risk?: { two: SlotSymbol; bets: number };
  /** Zahlt `factor` Einsätze, wenn sonst nichts zahlt und beide Symbole eines Paares liegen. */
  mix?: { pairs: [SlotSymbol, SlotSymbol][]; factor: number };
}

const list = {
  kleeblatt: { name: "Kleeblatt", kind: "gewoehnlich", text: "+2 % Glück", stats: { luck: 0.02 } },
  hufeisen: { name: "Hufeisen", kind: "gewoehnlich", text: "+3 % Gewinn", stats: { payout: 0.03 } },
  zitronenkern: { name: "Zitronenkern", kind: "gewoehnlich", text: "10 % mehr Zitronen", stats: { zitrone: 0.1 } },
  kirschstiel: { name: "Kirschstiel", kind: "gewoehnlich", text: "10 % mehr Kirschen", stats: { kirsche: 0.1 } },

  obstsalat: { name: "Obstsalat", kind: "gewoehnlich", text: "Eine Kirsche und eine Zitrone zahlen 1×", mix: { pairs: [["kirsche", "zitrone"]], factor: 1 } },
  sternenlaeuten: { name: "Sternenläuten", kind: "episch", text: "Eine Glocke und ein Stern zahlen 3×", mix: { pairs: [["glocke", "stern"]], factor: 3 } },
  zuckerdiamant: {
    name: "Zuckerdiamant", kind: "legendaer", text: "Ein Diamant mit einer Kirsche oder Zitrone zahlt 5×",
    mix: { pairs: [["diamant", "kirsche"], ["diamant", "zitrone"]], factor: 5 },
  },

  echo: {
    name: "Echokristall", kind: "episch", text: "+2 % Glück; gewöhnliche Artefakte zählen mit 1:3 doppelt",
    stats: { luck: 0.02 }, boost: { only: "gewoehnlich", double: 1 / 3 },
  },
  lupe: { name: "Lupe", kind: "episch", text: "Andere Artefakte sind 20 % stärker", boost: { bonus: 0.2 } },
  wuerfel: {
    name: "Zwillingswürfel", kind: "episch", text: "Riskante Artefakte: Vorteile zählen doppelt",
    boost: { only: "riskant", double: 1 },
  },

  saurewette: {
    name: "Saure Wette", kind: "riskant", text: "30 % mehr Zitronen, +10 % Gewinn; zwei Siebenen kosten 10 Einsätze",
    stats: { zitrone: 0.3, payout: 0.1 }, risk: { two: "sieben", bets: 10 },
  },
  heisseseisen: {
    name: "Heißes Eisen", kind: "riskant", text: "+25 % Gewinn; zwei Sterne kosten 4 Einsätze",
    stats: { payout: 0.25 }, risk: { two: "stern", bets: 4 },
  },
  schwarzekatze: {
    name: "Schwarze Katze", kind: "riskant", text: "+12 % Glück; zwei Diamanten kosten 6 Einsätze",
    stats: { luck: 0.12 }, risk: { two: "diamant", bets: 6 },
  },

  goldsieben: {
    name: "Goldene Sieben", kind: "legendaer", text: "40 % mehr Siebenen, +10 % Gewinn",
    stats: { sieben: 0.4, payout: 0.1 },
  },
  vierblatt: { name: "Vierblattkrone", kind: "legendaer", text: "+10 % Glück, +15 % Gewinn", stats: { luck: 0.1, payout: 0.15 } },

  auge: {
    name: "Auge des Hauses", kind: "geheim", text: "+30 % Gewinn, +10 % Glück; andere sind 50 % stärker",
    stats: { payout: 0.3, luck: 0.1 }, boost: { bonus: 0.5 },
  },
  spiegel: { name: "Walzenspiegel", kind: "geheim", text: "+10 % Glück; alle anderen zählen doppelt", stats: { luck: 0.1 }, boost: { double: 1 } },

  shaker: { name: "Silberner Shaker", kind: "bar", text: "+30 % Barlohn", stats: { barPay: 0.3 } },
  schuhe: { name: "Kellnerschuhe", kind: "bar", text: "50 % länger Zeit fürs Trinkgeld", stats: { tipTime: 0.5 } },
  glas: { name: "Trinkgeldglas", kind: "bar", text: "Doppeltes Trinkgeld", stats: { tip: 1 } },
} satisfies Record<string, Artifact>;

export type ArtifactId = keyof typeof list;
export const ARTIFACTS: Record<ArtifactId, Artifact> = list;
export const ARTIFACT_IDS = Object.keys(list) as ArtifactId[];
export const isArtifact = (id: unknown): id is ArtifactId => typeof id === "string" && Object.hasOwn(list, id);

export const SLOTS = 5;
export interface Collection {
  owned: Partial<Record<ArtifactId, number>>;
  equipped: ArtifactId[];
}

/** false, wenn kein Platz oder keine weitere Kopie da ist oder schon ein geheimes ausgerüstet ist. */
export function equip({ owned, equipped }: Collection, id: ArtifactId) {
  const used = equipped.filter((other) => other === id).length;
  if (equipped.length >= SLOTS || used >= (owned[id] ?? 0)) return false;
  if (ARTIFACTS[id].kind === "geheim" && equipped.some((other) => ARTIFACTS[other].kind === "geheim")) return false;
  equipped.push(id);
  return true;
}

export function unequip({ equipped }: Collection, id: ArtifactId) {
  const index = equipped.indexOf(id);
  if (index >= 0) equipped.splice(index, 1);
}

/**
 * Zählt die ausgerüsteten Artefakte zusammen, für jedes Auslösen neu (wegen der Doppel-Chancen).
 * Verstärker wirken nur auf die Stats der anderen, nie auf andere Verstärker und nie auf Risiken.
 */
export function resolveStats(equipped: ArtifactId[], random: () => number): Stats {
  const total: Stats = { luck: 0, payout: 0, zitrone: 0, kirsche: 0, sieben: 0, barPay: 0, tip: 0, tipTime: 0 };
  equipped.forEach((id, index) => {
    const { stats, kind } = ARTIFACTS[id];
    if (!stats) return;
    let factor = 1;
    let double = false;
    equipped.forEach((other, position) => {
      const boost = ARTIFACTS[other].boost;
      if (!boost || position === index || (boost.only && boost.only !== kind)) return;
      factor += boost.bonus ?? 0;
      // Mehr als einmal doppelt gibt es nicht.
      if (!double && boost.double) double = boost.double >= 1 || random() < boost.double;
    });
    for (const [key, value] of Object.entries(stats)) total[key as keyof Stats] += value * factor * (double ? 2 : 1);
  });
  return total;
}

/** Was gemischte Paare zahlen; mehrere Kopien addieren sich. */
export function mixFactor(equipped: ArtifactId[], reels: SlotSymbol[]) {
  return equipped.reduce((sum, id) => {
    const mix = ARTIFACTS[id].mix;
    return sum + (mix?.pairs.some(([a, b]) => reels.includes(a) && reels.includes(b)) ? mix.factor : 0);
  }, 0);
}

/** Wie viele Einsätze die Risiken bei diesem Ergebnis kosten. */
export function riskBets(equipped: ArtifactId[], reels: SlotSymbol[]) {
  return equipped.reduce((sum, id) => {
    const risk = ARTIFACTS[id].risk;
    return sum + (risk && reels.filter((symbol) => symbol === risk.two).length === 2 ? risk.bets : 0);
  }, 0);
}

export type ChestId = "holz" | "bar" | "verflucht" | "arkan" | "gold";
export interface Chest {
  name: string;
  price: number;
  /** Gewichte je Art. */
  odds: Partial<Record<Kind, number>>;
}

export const CHESTS: Record<ChestId, Chest> = {
  holz: { name: "Holztruhe", price: 250, odds: { gewoehnlich: 85, episch: 12, riskant: 3 } },
  bar: { name: "Bartruhe", price: 400, odds: { bar: 80, gewoehnlich: 20 } },
  verflucht: { name: "Verfluchte Truhe", price: 900, odds: { riskant: 70, episch: 25, legendaer: 5 } },
  arkan: { name: "Arkane Truhe", price: 1500, odds: { episch: 70, gewoehnlich: 20, legendaer: 9, geheim: 1 } },
  gold: { name: "Goldtruhe", price: 6000, odds: { legendaer: 55, episch: 30, riskant: 11, geheim: 4 } },
};

/** Erst die Art nach Gewicht, dann gleich verteilt ein Artefakt dieser Art. */
export function openChest(chest: ChestId, random: () => number): ArtifactId {
  const odds = Object.entries(CHESTS[chest].odds) as [Kind, number][];
  let rest = random() * odds.reduce((sum, [, weight]) => sum + weight, 0);
  const [kind] = odds.find(([, weight]) => (rest -= weight) < 0) ?? odds[0];
  const pool = ARTIFACT_IDS.filter((id) => ARTIFACTS[id].kind === kind);
  return pool[Math.floor(random() * pool.length)];
}
