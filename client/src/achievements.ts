// Erfolge: Liste im Pausenmenü und kleine Meldung beim Erreichen.
import { gsap } from "gsap";
import { ACHIEVEMENTS, ACHIEVEMENT_IDS, achievementProgress, isSecret, type AchievementId } from "../../shared/achievements.ts";
import { num } from "../../shared/format.ts";
import { calm } from "./feel.ts";
import type { Player } from "./net/lobby.ts";
import { play } from "./sound.ts";

const standingOf = (player: Player) => ({
  money: player.money, skills: player.skills, unlocked: player.unlocked, artifacts: player.artifacts, stats: player.stats, dailyStreak: player.daily?.streak ?? 0,
});

/** Erreichte zuerst, dann nach Fortschritt. */
export const sortAchievements = (player: Player) =>
  [...ACHIEVEMENT_IDS].sort((a, b) => {
    const done = Number(Boolean(player.achievements[b])) - Number(Boolean(player.achievements[a]));
    if (done) return done;
    const ratio = (id: AchievementId) => achievementProgress(id, standingOf(player)) / ACHIEVEMENTS[id].goal;
    return ratio(b) - ratio(a);
  });

export function renderAchievements(list: HTMLElement, summary: HTMLElement, player: Player) {
  const earned = ACHIEVEMENT_IDS.filter((id) => player.achievements[id]).length;
  summary.textContent = `${earned} von ${ACHIEVEMENT_IDS.length} erreicht`;
  list.replaceChildren(
    ...sortAchievements(player).map((id) => {
      const { name, text, reward, goal } = ACHIEVEMENTS[id];
      const done = player.achievements[id] === true;
      const value = achievementProgress(id, standingOf(player));
      const item = document.createElement("li");
      item.dataset.done = String(done);
      if (isSecret(id) && !done) {
        item.dataset.secret = "true";
        item.append(Object.assign(document.createElement("strong"), { textContent: "Geheimer Erfolg" }), Object.assign(document.createElement("span"), { textContent: "Den findest du nur, wenn du ihn erreichst." }));
        return item;
      }
      const title = Object.assign(document.createElement("strong"), { textContent: name });
      const detail = Object.assign(document.createElement("span"), { textContent: text });
      const meter = Object.assign(document.createElement("progress"), { max: goal, value });
      meter.setAttribute("aria-label", `${name}: ${num(value)} von ${num(goal)}`);
      const prize = Object.assign(document.createElement("small"), { textContent: done ? `Belohnung erhalten: ${num(reward)}` : `${num(value)} / ${num(goal)}, Belohnung ${num(reward)}` });
      item.append(title, detail, meter, prize);
      return item;
    }),
  );
}

/** Meldung oben in der Mitte, verschwindet von selbst. */
export function toast(id: AchievementId) {
  const holder = document.querySelector<HTMLElement>("#toasts")!;
  const { name, reward } = ACHIEVEMENTS[id];
  const card = document.createElement("div");
  card.className = "toast";
  card.append(
    Object.assign(document.createElement("small"), { textContent: "Erfolg" }),
    Object.assign(document.createElement("strong"), { textContent: name }),
    Object.assign(document.createElement("span"), { textContent: `+${num(reward)}` }),
  );
  holder.append(card);
  play("win");
  const done = () => card.remove();
  if (calm()) return void setTimeout(done, 4000);
  gsap.timeline({ onComplete: done })
    .from(card, { y: -40, opacity: 0, scale: 0.9, duration: 0.45, ease: "back.out(2)" })
    .to(card, { opacity: 0, y: -20, duration: 0.4, delay: 3.4, ease: "power2.in" });
}
