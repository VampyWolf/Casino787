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
  glocke: number;
  stern: number;
  diamant: number;
  /** Anteil des Einsatzes, der bei Nieten zurückkommt (0,05 = 5 %). */
  back: number;
  /** Kombo-Zuschläge der Slotmaschine fallen um so viel höher aus. */
  comboBoost: number;
  /** Zuschlag auf den Bonus fürs Shaken, und um so viel länger hält die Serie an der Bar. */
  shake: number;
  comboTime: number;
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
  // Gewöhnlich
  kleeblatt: { name: "Kleeblatt", kind: "gewoehnlich", text: "+2 % Glück", stats: { luck: 0.02 } },
  hufeisen: { name: "Hufeisen", kind: "gewoehnlich", text: "+3 % Gewinn", stats: { payout: 0.03 } },
  zitronenkern: { name: "Zitronenkern", kind: "gewoehnlich", text: "10 % mehr Zitronen", stats: { zitrone: 0.1 } },
  kirschstiel: { name: "Kirschstiel", kind: "gewoehnlich", text: "10 % mehr Kirschen", stats: { kirsche: 0.1 } },
  obstsalat: { name: "Obstsalat", kind: "gewoehnlich", text: "Eine Kirsche und eine Zitrone zahlen 1×", mix: { pairs: [["kirsche", "zitrone"]], factor: 1 } },
  glockenklang: { name: "Glockenklang", kind: "gewoehnlich", text: "10 % mehr Glocken", stats: { glocke: 0.1 } },
  sternenstaub: { name: "Sternenstaub", kind: "gewoehnlich", text: "10 % mehr Sterne", stats: { stern: 0.1 } },
  glitzerstein: { name: "Glitzerstein", kind: "gewoehnlich", text: "8 % mehr Diamanten", stats: { diamant: 0.08 } },
  sparschwein: { name: "Sparschwein", kind: "gewoehnlich", text: "Bei Nieten 2 % des Einsatzes zurück", stats: { back: 0.02 } },
  gluecksmuenze: { name: "Glücksmünze", kind: "gewoehnlich", text: "+1 % Glück, +2 % Gewinn", stats: { luck: 0.01, payout: 0.02 } },

  // Episch
  echo: {
    name: "Echokristall", kind: "episch", text: "+2 % Glück; gewöhnliche Artefakte zählen mit 1:3 doppelt",
    stats: { luck: 0.02 }, boost: { only: "gewoehnlich", double: 1 / 3 },
  },
  lupe: { name: "Lupe", kind: "episch", text: "Andere Artefakte sind 20 % stärker", boost: { bonus: 0.2 } },
  wuerfel: {
    name: "Zwillingswürfel", kind: "episch", text: "Riskante Artefakte: Vorteile zählen doppelt",
    boost: { only: "riskant", double: 1 },
  },
  sternenlaeuten: { name: "Sternenläuten", kind: "episch", text: "Eine Glocke und ein Stern zahlen 3×", mix: { pairs: [["glocke", "stern"]], factor: 3 } },
  kristallkugel: { name: "Kristallkugel", kind: "episch", text: "+5 % Glück, +5 % Gewinn", stats: { luck: 0.05, payout: 0.05 } },
  kombokompass: { name: "Kombokompass", kind: "episch", text: "Kombo-Zuschläge 25 % höher, +3 % Glück", stats: { comboBoost: 0.25, luck: 0.03 } },
  glockenturm: { name: "Glockenturm", kind: "episch", text: "25 % mehr Glocken, 15 % mehr Sterne", stats: { glocke: 0.25, stern: 0.15 } },
  kronjuwel: { name: "Kronjuwel", kind: "episch", text: "Ein Stern und ein Diamant zahlen 4×", mix: { pairs: [["stern", "diamant"]], factor: 4 } },
  zinsschein: { name: "Zinsschein", kind: "episch", text: "Bei Nieten 8 % des Einsatzes zurück", stats: { back: 0.08 } },
  sanduhr: { name: "Sanduhr", kind: "episch", text: "Andere epische Artefakte sind 30 % stärker, +2 % Glück", stats: { luck: 0.02 }, boost: { only: "episch", bonus: 0.3 } },

  // Riskant: starke Vorteile, dafür kostet ein bestimmtes Paar Einsätze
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
  feuerkirsche: {
    name: "Feuerkirsche", kind: "riskant", text: "35 % mehr Kirschen, +15 % Gewinn; zwei Kirschen kosten 3 Einsätze",
    stats: { kirsche: 0.35, payout: 0.15 }, risk: { two: "kirsche", bets: 3 },
  },
  teufelspakt: {
    name: "Teufelspakt", kind: "riskant", text: "+30 % Gewinn; zwei Glocken kosten 5 Einsätze",
    stats: { payout: 0.3 }, risk: { two: "glocke", bets: 5 },
  },
  zockerhandschuh: {
    name: "Zockerhandschuh", kind: "riskant", text: "+15 % Glück, +10 % Gewinn; zwei Zitronen kosten 4 Einsätze",
    stats: { luck: 0.15, payout: 0.1 }, risk: { two: "zitrone", bets: 4 },
  },
  giftkelch: {
    name: "Giftkelch", kind: "riskant", text: "40 % mehr Diamanten; zwei Kirschen kosten 6 Einsätze",
    stats: { diamant: 0.4 }, risk: { two: "kirsche", bets: 6 },
  },
  blutmuenze: {
    name: "Blutmünze", kind: "riskant", text: "+35 % Gewinn; zwei Siebenen kosten 12 Einsätze",
    stats: { payout: 0.35 }, risk: { two: "sieben", bets: 12 },
  },
  pechrabe: {
    name: "Pechrabe", kind: "riskant", text: "+20 % Glück; zwei Sterne kosten 5 Einsätze",
    stats: { luck: 0.2 }, risk: { two: "stern", bets: 5 },
  },
  totenschaedel: {
    name: "Totenschädel", kind: "riskant", text: "Kombo-Zuschläge 50 % höher, +10 % Gewinn; zwei Glocken kosten 4 Einsätze",
    stats: { comboBoost: 0.5, payout: 0.1 }, risk: { two: "glocke", bets: 4 },
  },

  // Legendär
  zuckerdiamant: {
    name: "Zuckerdiamant", kind: "legendaer", text: "Ein Diamant mit einer Kirsche oder Zitrone zahlt 5×",
    mix: { pairs: [["diamant", "kirsche"], ["diamant", "zitrone"]], factor: 5 },
  },
  goldsieben: {
    name: "Goldene Sieben", kind: "legendaer", text: "40 % mehr Siebenen, +10 % Gewinn",
    stats: { sieben: 0.4, payout: 0.1 },
  },
  vierblatt: { name: "Vierblattkrone", kind: "legendaer", text: "+10 % Glück, +15 % Gewinn", stats: { luck: 0.1, payout: 0.15 } },
  drachenhort: { name: "Drachenhort", kind: "legendaer", text: "+25 % Gewinn, 20 % mehr Diamanten", stats: { payout: 0.25, diamant: 0.2 } },
  himmelskrone: { name: "Himmelskrone", kind: "legendaer", text: "50 % mehr Sterne, +10 % Gewinn", stats: { stern: 0.5, payout: 0.1 } },
  phoenixfeder: { name: "Phönixfeder", kind: "legendaer", text: "+15 % Glück; bei Nieten 10 % des Einsatzes zurück", stats: { luck: 0.15, back: 0.1 } },
  assimaermel: { name: "Ass im Ärmel", kind: "legendaer", text: "+8 % Glück, +20 % Gewinn", stats: { luck: 0.08, payout: 0.2 } },
  schatzkarte: { name: "Schatzkarte", kind: "legendaer", text: "Kombo-Zuschläge doppelt so hoch, +5 % Gewinn", stats: { comboBoost: 1, payout: 0.05 } },
  mitternacht: { name: "Mitternachtsläuten", kind: "legendaer", text: "Eine Glocke und eine Sieben zahlen 8×", mix: { pairs: [["glocke", "sieben"]], factor: 8 } },
  midashand: { name: "Midashand", kind: "legendaer", text: "+20 % Gewinn; bei Nieten 10 % des Einsatzes zurück", stats: { payout: 0.2, back: 0.1 } },

  // Geheim: nur eines gleichzeitig
  auge: {
    name: "Auge des Hauses", kind: "geheim", text: "+30 % Gewinn, +10 % Glück; andere sind 50 % stärker",
    stats: { payout: 0.3, luck: 0.1 }, boost: { bonus: 0.5 },
  },
  spiegel: { name: "Walzenspiegel", kind: "geheim", text: "+10 % Glück; alle anderen zählen doppelt", stats: { luck: 0.1 }, boost: { double: 1 } },
  schattenzwilling: {
    name: "Schattenzwilling", kind: "geheim", text: "+25 % Gewinn; riskante Artefakte: Vorteile zählen doppelt",
    stats: { payout: 0.25 }, boost: { only: "riskant", double: 1 },
  },
  zeitriss: {
    name: "Zeitriss", kind: "geheim", text: "+20 % Glück; epische Artefakte sind 50 % stärker",
    stats: { luck: 0.2 }, boost: { only: "episch", bonus: 0.5 },
  },
  geisterhemd: { name: "Geisterhemd", kind: "geheim", text: "Bei Nieten 25 % des Einsatzes zurück, +15 % Gewinn", stats: { back: 0.25, payout: 0.15 } },
  kartenmischer: {
    name: "Kartenmischer", kind: "geheim", text: "Kombo-Zuschläge doppelt so hoch, +15 % Glück",
    stats: { comboBoost: 1, luck: 0.15 },
  },
  ewigerjackpot: {
    name: "Ewiger Jackpot", kind: "geheim", text: "60 % mehr Siebenen, 40 % mehr Diamanten, +10 % Gewinn",
    stats: { sieben: 0.6, diamant: 0.4, payout: 0.1 },
  },
  spinnennetz: {
    name: "Spinnennetz", kind: "geheim", text: "+10 % Glück; gewöhnliche Artefakte sind 100 % stärker",
    stats: { luck: 0.1 }, boost: { only: "gewoehnlich", bonus: 1 },
  },
  falschspieler: { name: "Falschspielerzylinder", kind: "geheim", text: "+25 % Glück, +25 % Gewinn", stats: { luck: 0.25, payout: 0.25 } },
  tresorschluessel: {
    name: "Tresorschlüssel", kind: "geheim", text: "+100 % Barlohn, doppeltes Trinkgeld, 50 % mehr Zeit fürs Trinkgeld",
    stats: { barPay: 1, tip: 1, tipTime: 0.5 },
  },

  // Bar
  shaker: { name: "Silberner Shaker", kind: "bar", text: "+30 % Barlohn", stats: { barPay: 0.3 } },
  schuhe: { name: "Kellnerschuhe", kind: "bar", text: "50 % länger Zeit fürs Trinkgeld", stats: { tipTime: 0.5 } },
  glas: { name: "Trinkgeldglas", kind: "bar", text: "Doppeltes Trinkgeld", stats: { tip: 1 } },
  zapfhahn: { name: "Goldener Zapfhahn", kind: "bar", text: "+25 % Barlohn, +25 % Trinkgeld", stats: { barPay: 0.25, tip: 0.25 } },
  schirmchen: { name: "Cocktailschirmchen", kind: "bar", text: "+40 % Trinkgeld", stats: { tip: 0.4 } },
  taschenuhr: { name: "Taschenuhr", kind: "bar", text: "30 % länger Zeit fürs Trinkgeld, +10 % Trinkgeld", stats: { tipTime: 0.3, tip: 0.1 } },
  ruehrloeffel: { name: "Rührlöffel", kind: "bar", text: "Der Bonus fürs Shaken ist 50 % höher", stats: { shake: 0.5 } },
  metronom: { name: "Metronom", kind: "bar", text: "Die Serie hält 50 % länger", stats: { comboTime: 0.5 } },
  fliege: { name: "Fliege", kind: "bar", text: "+15 % Barlohn, +30 % Trinkgeld", stats: { barPay: 0.15, tip: 0.3 } },
  bierkrug: { name: "Bierkrug", kind: "bar", text: "+20 % Barlohn; die Serie hält 25 % länger", stats: { barPay: 0.2, comboTime: 0.25 } },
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
  const total: Stats = {
    luck: 0, payout: 0, zitrone: 0, kirsche: 0, sieben: 0, glocke: 0, stern: 0, diamant: 0, back: 0, comboBoost: 0, shake: 0, comboTime: 0, barPay: 0, tip: 0, tipTime: 0,
  };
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
