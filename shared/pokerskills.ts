// Skills für den Poker-Raum (Videopoker gegen den Geber). Rechnen tut nur der Gastgeber, die Anzeige nutzt dieselben Werte.
import type { Skill, Skills } from "./slots.ts";

export type PokerSkill =
  | "pk-paar" | "pk-paarbonus" | "pk-zweipaar" | "pk-drilling" | "pk-strasse" | "pk-flush" | "pk-haus" | "pk-vierling" | "pk-royal"
  | "pk-joker" | "pk-hilfe" | "pk-glueck" | "pk-tausch" | "pk-risiko" | "pk-serie" | "pk-trost"
  | "pk-glanz" | "pk-hai" | "pk-koenig" | "pk-legende";

export const POKER_SKILLS: Record<PokerSkill, Skill> = {
  // Eine lange Linie: jede Hand zahlt mehr, wenn die davor schon stark ist.
  "pk-paar": { name: "Tiefere Paare", text: "Auch Zehner, dann Neuner, dann Achter zählen als Paar", costs: [1500, 6000, 25_000] },
  "pk-paarbonus": { name: "Paar-Prämie", text: "Ein Paar zahlt 0,25× mehr je Stufe", costs: [4000, 14_000, 45_000], needs: "pk-paar" },
  "pk-zweipaar": { name: "Zwei-Paare-Prämie", text: "Zwei Paare zahlen 0,5× mehr je Stufe", costs: [9000, 30_000, 90_000], needs: "pk-paarbonus" },
  "pk-drilling": { name: "Drilling-Prämie", text: "Ein Drilling zahlt 0,75× mehr je Stufe", costs: [20_000, 65_000, 190_000], needs: "pk-zweipaar" },
  "pk-strasse": { name: "Straßenfest", text: "Eine Straße zahlt 1× mehr je Stufe", costs: [45_000, 140_000, 400_000], needs: "pk-drilling" },
  "pk-flush": { name: "Flush-Fieber", text: "Ein Flush zahlt 1,5× mehr je Stufe", costs: [100_000, 300_000, 800_000], needs: "pk-strasse" },
  "pk-haus": { name: "Volles Haus", text: "Ein Full House zahlt 3× mehr je Stufe", costs: [220_000, 650_000, 1_600_000], needs: "pk-flush" },
  "pk-vierling": { name: "Vierling-Glück", text: "Ein Vierling zahlt 10× mehr je Stufe", costs: [500_000, 1_400_000, 3_200_000], needs: "pk-haus" },
  "pk-royal": { name: "Royal-Rausch", text: "Ein Straight Flush zahlt 20×, ein Royal Flush 100× mehr je Stufe", costs: [1_500_000, 4_000_000], needs: "pk-vierling" },

  "pk-hilfe": { name: "Haltehilfe", text: "Die Karten, die ein Profi behalten würde, sind markiert", costs: [2000] },
  "pk-glueck": { name: "Glückskarte", text: "Beim Ziehen wird mit 5 % je Stufe eine neue Karte gegen die beste im Stapel getauscht", costs: [6000, 25_000, 90_000], needs: "pk-hilfe" },
  "pk-tausch": { name: "Zweiter Tausch", text: "Du darfst zweimal Karten tauschen statt einmal", costs: [150_000], needs: "pk-glueck" },
  "pk-risiko": { name: "Risikoleiter", text: "Nach einem Gewinn: Rot oder Schwarz raten, bis zu dreimal. Gewinn verdoppelt oder weg. 50 %, dann 52 %, dann 54 %", costs: [20_000, 90_000, 300_000], needs: "pk-paar" },
  "pk-trost": { name: "Trostpreis", text: "Bei einer Hand ohne Gewinn kommen 10 % des Einsatzes je Stufe zurück", costs: [1200, 4000, 12_000], needs: "pk-paar" },
  "pk-serie": { name: "Siegesserie", text: "Jede Gewinnhand in Folge hebt den nächsten Gewinn um 4 % je Stufe, bis zu fünfmal", costs: [8000, 30_000, 100_000], needs: "pk-glueck" },
  "pk-joker": { name: "Joker", text: "Ein Joker liegt im Stapel und zählt als jede Karte. Dafür gibt es den Fünfling (100×)", costs: [80_000], needs: "pk-zweipaar" },

  "pk-glanz": { name: "Spielerglanz", text: "Gewinne am Pokertisch 10 % höher je Stufe", costs: [20_000, 60_000, 180_000], needs: "pk-strasse" },
  "pk-hai": { name: "Pokerhai", text: "Meilenstein: alle Poker-Gewinne ×1,5", costs: [100_000], needs: "pk-glanz", star: 1.5 },
  "pk-koenig": { name: "Pokerkönig", text: "Meilenstein: alle Poker-Gewinne noch einmal ×2", costs: [800_000], needs: "pk-hai", star: 2 },
  "pk-legende": { name: "Pokerlegende", text: "Meilenstein: alle Poker-Gewinne noch einmal ×3", costs: [7_000_000], needs: "pk-koenig", star: 3 },
};

const level = (skills: Skills, id: PokerSkill) => skills[id] ?? 0;

/** Niedrigster Wert, mit dem ein Paar zählt: Bube (11), dann 10, 9, 8. */
export const minPair = (skills: Skills) => 11 - level(skills, "pk-paar");
export const jokers = (skills: Skills) => (level(skills, "pk-joker") ? 1 : 0);
export const hasHint = (skills: Skills) => level(skills, "pk-hilfe") > 0;
export const luckChance = (skills: Skills) => 0.05 * level(skills, "pk-glueck");
export const draws = (skills: Skills) => 1 + level(skills, "pk-tausch");
export const canGamble = (skills: Skills) => level(skills, "pk-risiko") > 0;
export const gambleChance = (skills: Skills) => 0.5 + 0.02 * Math.max(0, level(skills, "pk-risiko") - 1);
export const GAMBLE_STEPS = 3;
export const pokerTrost = (skills: Skills) => 0.1 * level(skills, "pk-trost");
export const pokerStreak = (skills: Skills, streak: number) => 1 + 0.04 * level(skills, "pk-serie") * Math.min(streak, 5);
export const pokerFactor = (skills: Skills) =>
  (1 + 0.1 * level(skills, "pk-glanz")) *
  (level(skills, "pk-hai") ? 1.5 : 1) * (level(skills, "pk-koenig") ? 2 : 1) * (level(skills, "pk-legende") ? 3 : 1);
/** Zuschläge auf die Grundauszahlung je Handart. */
export const handBonus = (hand: string, skills: Skills) => {
  switch (hand) {
    case "paar": return 0.25 * level(skills, "pk-paarbonus");
    case "zweipaar": return 0.5 * level(skills, "pk-zweipaar");
    case "drilling": return 0.75 * level(skills, "pk-drilling");
    case "strasse": return 1 * level(skills, "pk-strasse");
    case "flush": return 1.5 * level(skills, "pk-flush");
    case "haus": return 3 * level(skills, "pk-haus");
    case "vierling": return 10 * level(skills, "pk-vierling");
    case "strassenflush": return 20 * level(skills, "pk-royal");
    case "royal": return 100 * level(skills, "pk-royal");
    default: return 0;
  }
};
