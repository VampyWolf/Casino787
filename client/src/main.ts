import { num } from "../../shared/format.ts";
import * as THREE from "three";
import type { Guests } from "../../shared/bar.ts";
import {
  GATES, ROOMS, ROOM_LIST, BAR, distanceTo, nearSlotMachine, BLACKJACK, ROULETTE, POKER, DUEL_TABLE, inBackRoom, REACH, RUN_SPEED, SEATS, SEND_INTERVAL_MS, SERVE_REACH, SHOP, step, WALK_SPEED, type Position, type Room,
} from "../../shared/world.ts";
import { CHARACTERS, type Character } from "../../shared/characters.ts";
import { createBlackjackPanel } from "./blackjack/panel.ts";
import { createDuelPanel } from "./duel/panel.ts";
import { createRoulettePanel } from "./roulette/panel.ts";
import { createPokerPanel } from "./poker/panel.ts";
import { createBarPanel } from "./bar/panel.ts";
import { ACHIEVEMENT_IDS } from "../../shared/achievements.ts";
import { QUICK } from "../../shared/chat.ts";
import { toast } from "./achievements.ts";
import { createAvatar } from "./avatar.ts";
import { createChat } from "./chat.ts";
import { createDailyPanel } from "./daily/panel.ts";
import { createNews } from "./news.ts";
import { createRanking } from "./ranking.ts";
import { onSettings, settings } from "./settings.ts";
import { calm, rolling } from "./feel.ts";
import { celebration } from "./slots/celebrate.ts";
import { play } from "./sound.ts";
import { countEvent, countVisit } from "./stats.ts";
import { createInput } from "./input.ts";
import { is, keyName, onKeys } from "./keys.ts";
import { createLegal } from "./legal.ts";
import { createPauseMenu, playIntro } from "./menu.ts";
import type { Players } from "./net/lobby.ts";
import { hostSession, joinSession, type Events, type Session } from "./net/session.ts";
import { createShopPanel } from "./shop/panel.ts";
import { createScene } from "./scene.ts";
import { createSlotPanel } from "./slots/panel.ts";
import { createSkillPanel } from "./slots/skills.ts";

playIntro();
countVisit();
const form = document.querySelector<HTMLFormElement>("#join")!;
const nameInput = document.querySelector<HTMLInputElement>("#name")!;
const button = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
const back = document.querySelector<HTMLButtonElement>("#back")!;
const stepName = document.querySelector<HTMLElement>("#step-name")!;
const picker = document.querySelector<HTMLFieldSetElement>("#characters")!;
const error = document.querySelector<HTMLElement>("#error")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const status = document.querySelector<HTMLElement>("#status")!;
const invite = document.querySelector<HTMLButtonElement>("#invite")!;
const lockHint = document.querySelector<HTMLElement>("#lock-hint")!;
const money = document.querySelector<HTMLElement>("#money")!;
const showMoney = rolling(money, num);
const wallet = document.querySelector<HTMLElement>("#wallet")!;
const useHint = document.querySelector<HTMLElement>("#use-hint")!;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const { scene, updateWalls, setGuests, animate, setUnlocked, burst } = createScene();
// Die Spielerfarbe steht auf dem Namensschild.
const labelColor = (color: number) => `#${new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45).getHexString()}`;
const createPlayer = (name: string, character: Character, color: number) => createAvatar(name, character, labelColor(color));
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
const input = createInput(renderer.domElement);

const resize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
addEventListener("resize", resize);
resize();

const QUALITY = { hoch: { ratio: 2, shadows: true }, normal: { ratio: 1.5, shadows: true }, niedrig: { ratio: 1, shadows: false } };
/** Stellt Auflösung und Schatten nach der Einstellung "Grafik" ein. */
const applyQuality = () => {
  const { ratio, shadows } = QUALITY[settings.quality];
  renderer.setPixelRatio(Math.min(devicePixelRatio, ratio));
  if (renderer.shadowMap.enabled !== shadows) {
    renderer.shadowMap.enabled = shadows;
    scene.traverse((object) => {
      const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const entry of Array.isArray(material) ? material : material ? [material] : []) entry.needsUpdate = true;
    });
  }
  resize();
};

interface Avatar extends ReturnType<typeof createAvatar> {
  target: Position & { rotation: number; y?: number };
}
const avatars = new Map<string, Avatar>();
let session: Session | undefined;
let latest: Players = {};
let guests: Guests = [];

/** Die Raumkennung aus dem Einladungslink, leer beim Gastgeber. */
const invitedRoom = () => new URLSearchParams(location.hash.slice(1)).get("raum");
// Zuerst der Name, dann die Figur.
const updateButton = () =>
  (button.textContent = picker.hidden ? "Weiter" : invitedRoom() ? "Beitreten" : "Casino eröffnen");
const showPicker = (shown: boolean) => {
  picker.hidden = !shown;
  back.hidden = !shown;
  stepName.hidden = shown;
  updateButton();
};
const preselected = Math.floor(Math.random() * CHARACTERS.length);
CHARACTERS.forEach((character, index) => {
  const choice = document.createElement("label");
  const radio = Object.assign(document.createElement("input"), {
    type: "radio", name: "character", value: character, checked: index === preselected,
  });
  const image = Object.assign(document.createElement("img"), {
    src: `${import.meta.env.BASE_URL}models/characters/previews/character-${character}.png`,
    alt: `Figur ${index + 1}`, width: 64, height: 64,
  });
  choice.append(radio, image);
  picker.append(choice);
});
const chosen = () => picker.querySelector<HTMLInputElement>("input:checked")!.value as Character;
back.addEventListener("click", () => {
  showPicker(false);
  nameInput.focus();
});
addEventListener("hashchange", updateButton);
updateButton();

const slots = createSlotPanel({
  spin: (bet) => session?.spin(bet),
  skills: () => openSkills(),
  closed: () => updateLockHint(),
});
const skillPanel = createSkillPanel({
  buy: (skill) => session?.buy(skill),
  unlock: (room) => session?.unlock(room),
  tune: (skill, level) => session?.tune(skill, level),
  closed: () => updateLockHint(),
});
const bar = createBarPanel({
  mix: (mix) => session?.mix(mix),
  end: () => session?.endShift(),
  closed: () => updateLockHint(),
});
const shop = createShopPanel({
  openChest: (chest) => session?.openChest(chest),
  wear: (artifact, on) => session?.wear(artifact, on),
  closed: () => updateLockHint(),
});
const blackjack = createBlackjackPanel({
  table: (action, bet) => {
    // Erst die Position melden, damit der Gastgeber uns am Tisch sieht.
    const own = avatars.get(session?.selfId ?? "");
    if (own) session!.move({ x: own.group.position.x, z: own.group.position.z, rotation: own.group.rotation.y });
    session?.table(action, bet);
  },
  closed: () => updateLockHint(),
});
const roulette = createRoulettePanel({
  roulette: (bets) => {
    const own = avatars.get(session?.selfId ?? "");
    if (own) session!.move({ x: own.group.position.x, z: own.group.position.z, rotation: own.group.rotation.y });
    session?.roulette(bets);
  },
  closed: () => updateLockHint(),
});
const poker = createPokerPanel({
  poker: (action) => {
    const own = avatars.get(session?.selfId ?? "");
    if (own) session!.move({ x: own.group.position.x, z: own.group.position.z, rotation: own.group.rotation.y });
    session?.poker(action);
  },
  closed: () => updateLockHint(),
});
const autospin = document.querySelector<HTMLElement>("#autospin")!;
const autoButton = document.querySelector<HTMLButtonElement>("#auto")!;
const autoInfo = document.querySelector<HTMLElement>("#auto-info")!;
const toggleAuto = () => {
  const self = latest[session?.selfId ?? ""];
  if (self?.skills.auto) session!.auto(!self.auto);
};
autoButton.addEventListener("click", () => {
  toggleAuto();
  autoButton.blur();
});
const duel = createDuelPanel({
  duel: (action) => {
    const own = avatars.get(session?.selfId ?? "");
    if (own) session!.move({ x: own.group.position.x, z: own.group.position.z, rotation: own.group.rotation.y });
    session?.duel(action);
  },
  closed: () => updateLockHint(),
});
createLegal();
const chat = createChat({
  send: (text) => session?.chat(text),
  closed: () => updateLockHint(),
});
const ranking = createRanking({ closed: () => updateLockHint() });
const daily = createDailyPanel({
  spin: () => session?.daily(),
  closed: () => updateLockHint(),
});
const news = createNews({ closed: () => updateLockHint() });
const pause = createPauseMenu({ closed: () => updateLockHint(), news: () => openNews() });
/** Ist irgendein Fenster offen? Dann steht die Figur still. */
const busy = () =>
  [slots, skillPanel, bar, shop, blackjack, roulette, poker, duel, pause, chat, ranking, daily, news].some((panel) => panel.open);
const dailyOpen = document.querySelector<HTMLButtonElement>("#daily-open")!;
const fpsLabel = document.querySelector<HTMLElement>("#fps")!;
const openOverlay = (show: () => void) => {
  input.release();
  document.exitPointerLock();
  show();
  useHint.hidden = true;
  updateLockHint();
};
const openChat = () => openOverlay(() => chat.show());
const openRanking = () => openOverlay(() => ranking.show());
const openDaily = () => openOverlay(() => daily.show());
const openNews = () => openOverlay(() => news.show());
dailyOpen.addEventListener("click", () => {
  openDaily();
  dailyOpen.blur();
});
document.querySelector<HTMLElement>("[data-achievements]")!.textContent = String(ACHIEVEMENT_IDS.length);
document.querySelector<HTMLElement>("#chat-quick")!.textContent = `Ohne Eingabe sagen die Ziffern 1 bis 4: ${QUICK.map((text) => `„${text}“`).join(", ")}`;
onSettings(() => {
  chat.setVisible(settings.chat);
  fpsLabel.hidden = !settings.fps;
  applyQuality();
});
// Sprung: 0,75 m hoch, 0,32 s hinauf, hinunter mit mehr Schwerkraft. So wirkt er weniger schwebend.
const JUMP_HEIGHT = 0.75;
const RISE_TIME = 0.32;
const GRAVITY = (2 * JUMP_HEIGHT) / RISE_TIME ** 2;
const JUMP_SPEED = GRAVITY * RISE_TIME;
const FALL_GRAVITY = GRAVITY * 1.6;
let lift = 0;
/** Kurz vor der Landung gedrückt, zählt trotzdem. */
let jumpWanted = -Infinity;
// Zeit, in der die Geschwindigkeit etwa zwei Drittel des Wegs zum Ziel schafft (s).
const ACCELERATE = 0.09;
const INTO_SPRINT = 0.28;
const BRAKE = 0.07;
const IN_AIR = 0.35;
const velocity = { x: 0, z: 0 };
// Vor den Fenstern (capture): Hier zählt, was beim Drücken offen war, nicht, was danach noch offen ist.
addEventListener("keydown", (event) => {
  if (!session || event.target instanceof HTMLInputElement) return;
  if (event.code === "Escape") {
    if (pause.open) {
      event.stopImmediatePropagation();
      pause.escape();
    } else if (!busy()) {
      event.stopImmediatePropagation();
      openPause();
    }
  }
  if (is("jump", event) && !busy()) {
    event.preventDefault();
    if (!event.repeat) jumpWanted = performance.now();
  }
}, { capture: true });
// Kurz getippt springt man niedriger.
addEventListener("keyup", (event) => {
  if (is("jump", event) && lift > 0) lift *= 0.55;
});
const openPause = () => {
  input.release();
  pause.show();
  useHint.hidden = true;
  updateLockHint();
};
const job = document.querySelector<HTMLElement>("#job")!;
const notice = document.querySelector<HTMLElement>("#notice")!;
const updateLockHint = () =>
  (lockHint.hidden = !session || busy() || document.pointerLockElement !== null);

/** Was E gerade an Ort und Stelle tun würde. */
function actionAt(position: Position) {
  const shift = latest[session!.selfId]?.shift;
  if (nearSlotMachine(position)) return { kind: "slots" as const, label: "Slotmaschine spielen" };
  // Mit vollem Glas hat der nächste Gast Vorrang, sonst wird an der Theke gemixt.
  const distance = (seat: number) => Math.hypot(position.x - SEATS[seat].x, position.z - SEATS[seat].z);
  if (shift?.tray) {
    const [seat] = SEATS.map((_, index) => index)
      .filter((index) => guests[index] && distance(index) <= SERVE_REACH)
      .sort((a, b) => distance(a) - distance(b));
    if (seat !== undefined) return { kind: "serve" as const, seat, label: `${guests[seat]!.drink} servieren` };
  }
  const self = latest[session!.selfId];
  for (const room of ROOM_LIST) {
    if (self?.unlocked[room] || distanceTo(position, GATES[room]) > REACH) continue;
    const { name, price } = ROOMS[room];
    const enough = (self?.money ?? 0) >= price;
    return { kind: "unlock" as const, room, label: `${name} öffnen für ${num(price)}${enough ? "" : ", zu wenig Geld"}` };
  }
  if (distanceTo(position, DUEL_TABLE) <= REACH) return { kind: "duel" as const, label: "Russisch Roulette" };
  if (distanceTo(position, BLACKJACK) <= REACH) return { kind: "blackjack" as const, label: "Blackjack spielen" };
  if (distanceTo(position, ROULETTE) <= REACH) return { kind: "roulette" as const, label: "Roulette spielen" };
  if (distanceTo(position, POKER) <= REACH) return { kind: "poker" as const, label: "Videopoker spielen" };
  if (distanceTo(position, SHOP) <= REACH) return { kind: "shop" as const, label: "Shop öffnen" };
  if (distanceTo(position, BAR) <= REACH) {
    return { kind: "bar" as const, label: shift ? "an der Bar mixen" : "an der Bar arbeiten" };
  }
  return undefined;
}
const openShop = (atCounter: boolean) => {
  input.release();
  document.exitPointerLock();
  shop.show(atCounter);
  useHint.hidden = true;
  updateLockHint();
};
const openSkills = () => {
  input.release();
  document.exitPointerLock();
  skillPanel.show();
  useHint.hidden = true;
  updateLockHint();
};
// An den Tischen gibt es einen Knopf zum Skilltree.
document.addEventListener("click", (event) => {
  if (session && (event.target as Element).closest("[data-open-skills]")) openSkills();
});
addEventListener("keydown", (event) => {
  if (!session || event.target instanceof HTMLInputElement || pause.open) return;
  // Chat, Glücksrad, Rangliste und Neuigkeiten: Esc schließt sie, ihre Tasten wechseln zwischen auf und zu.
  if (event.code === "Escape" && (chat.open || ranking.open || daily.open || news.open)) {
    chat.close();
    ranking.close();
    daily.close();
    return news.close();
  }
  if (!event.repeat && (is("ranking", event) || is("daily", event))) {
    const panel = is("ranking", event) ? { open: ranking.open, close: ranking.close, show: openRanking } : { open: daily.open, close: daily.close, show: openDaily };
    if (panel.open) return panel.close();
    if (!busy()) return panel.show();
  }
  if (!busy()) {
    if (is("chat", event)) {
      event.preventDefault();
      return openChat();
    }
    const quick = /^Digit([1-4])$/.exec(event.code);
    if (quick && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) return session.chat(QUICK[Number(quick[1]) - 1]);
  }
  if (is("auto", event) && !event.repeat) return toggleAuto();
  if (skillPanel.open && (event.code === "Escape" || (is("use", event) && !event.repeat))) return skillPanel.close();
  if (blackjack.open || roulette.open || poker.open || duel.open) return;
  if (shop.open) {
    if (!event.repeat && (event.code === "Escape" || is("inventory", event) || is("use", event))) shop.close();
    return;
  }
  if (is("inventory", event) && !event.repeat && !slots.open && !skillPanel.open && !bar.open) return openShop(false);
  if (is("endShift", event) && !event.repeat) {
    bar.close();
    return session.endShift();
  }
  if (!is("use", event) || event.repeat || bar.open) return;
  const own = avatars.get(session.selfId);
  if (!own) return;
  // E tut, was am Ort möglich ist, sonst (und im Automatenfenster) öffnet es den Skilltree.
  const action = slots.open ? undefined : actionAt(own.group.position);
  if (!action) return openSkills();
  if (action.kind === "unlock") return session.unlock(action.room);
  // Die letzte Position sofort melden, damit der Gastgeber uns dort sieht.
  session.move({ x: own.group.position.x, z: own.group.position.z, rotation: own.group.rotation.y });
  if (action.kind === "serve") return session.serve(action.seat);
  if (action.kind === "bar" && !latest[session.selfId]?.shift) return session.startShift();
  if (action.kind === "shop") return openShop(true);
  input.release();
  document.exitPointerLock();
  if (action.kind === "bar") bar.show();
  else if (action.kind === "blackjack") blackjack.show();
  else if (action.kind === "roulette") roulette.show();
  else if (action.kind === "poker") poker.show();
  else if (action.kind === "duel") duel.show();
  else void slots.show();
  useHint.hidden = true;
  updateLockHint();
});
document.addEventListener("pointerlockchange", () => {
  // Gibt der Browser die Maus frei (Esc), ohne dass ein Fenster der Grund war, ist Pause.
  if (document.pointerLockElement) pause.close();
  else if (session && !busy()) openPause();
  updateLockHint();
});
addEventListener("pagehide", () => session?.close());

let knownRooms: Partial<Record<Room, boolean>> | undefined;
let knownAchievements: Set<string> | undefined;
/** Welche Chatnachricht jedes Spielers schon gezeigt wurde. */
const seenSay = new Map<string, number>();
const ROOM_NOTES: Record<Room, string> = { blackjack: "Neues Spiel, neue Skills", roulette: "Der Einsatz wird höher", poker: "Fünf Karten, ein Tausch" };
function celebrateRoom(room: Room) {
  countEvent(`raum-${room}`);
  burst(room);
  celebration().play(10_000, 1, document.body, [`${ROOMS[room].name} frei!`, ROOM_NOTES[room]]);
  play("bigWin");
  setTimeout(() => play("rare"), 350);
  setTimeout(() => play("chip"), 700);
  setTimeout(() => play("chip"), 950);
}

function sync(players: Players) {
  for (const [id, avatar] of avatars) {
    if (players[id]) continue;
    avatar.dispose();
    avatars.delete(id);
    seenSay.delete(id);
  }
  for (const [id, player] of Object.entries(players)) {
    let avatar = avatars.get(id);
    if (!avatar) {
      avatar = { ...createPlayer(player.name, player.character, player.color), target: { ...player } };
      avatar.group.position.set(player.x, 0, player.z);
      avatar.group.rotation.y = player.rotation;
      scene.add(avatar.group);
      avatars.set(id, avatar);
    }
    avatar.target = { x: player.x, z: player.z, rotation: player.rotation, y: player.y };
    // Eine neue Nachricht: Sprechblase über dem Kopf und Zeile im Verlauf.
    if (player.say && seenSay.get(id) !== player.say.seq) {
      seenSay.set(id, player.say.seq);
      if (settings.chat || id === session?.selfId) {
        avatar.say(player.say.text);
        chat.add(player.name, labelColor(player.color), player.say.text);
      }
    }
  }
  ranking.set(players, session?.selfId ?? "");
  status.textContent = `Im Casino: ${avatars.size}`;
  const self = session && players[session.selfId];
  if (self) {
    slots.set(self.money, self.skills, self.luck, self.streak);
    skillPanel.set(self.money, self.skills, self.tuned, self.unlocked);
    setUnlocked(self.unlocked);
    // Ein neuer Raum ist ein Meilenstein: groß feiern, aber nicht beim Laden des Spielstands.
    const opened = ROOM_LIST.filter((room) => self.unlocked[room] && knownRooms && !knownRooms[room]);
    knownRooms = { ...self.unlocked };
    for (const room of opened) celebrateRoom(room);
    shop.set(self.money, self.artifacts);
    bar.setSelf(self.stats.drinks, self.shift);
    pause.set(self);
    // Neue Erfolge melden, aber nicht beim Laden des Spielstands.
    const earned = ACHIEVEMENT_IDS.filter((id) => self.achievements[id]);
    for (const id of earned) if (knownAchievements && !knownAchievements.has(id)) toast(id);
    knownAchievements = new Set(earned);
    daily.set(Boolean(self.dailyReady), self.daily);
    dailyOpen.hidden = !self.dailyReady;
    dailyOpen.dataset.ready = String(Boolean(self.dailyReady));
    blackjack.set(self.money, self.skills, self.table);
    roulette.set(self.money, self.skills, self.roulette);
    poker.set(self.money, self.skills, self.poker);
    notice.textContent = self.notice ?? "";
    autospin.hidden = !self.skills.auto;
    autoButton.textContent = `Autospin ${self.auto ? "aus" : "an"} (${keyName("auto")})`;
    const net = self.auto?.net ?? 0;
    autoInfo.textContent = self.auto ? `läuft: ${net > 0 ? "+" : ""}${num(net)}` : "";
    if (!self.shift) bar.close();
  }
}

function leave(reason: string) {
  slots.close();
  skillPanel.close();
  bar.close();
  shop.close();
  blackjack.close();
  roulette.close();
  poker.close();
  duel.close();
  chat.close();
  ranking.close();
  daily.close(true);
  news.close();
  pause.close();
  seenSay.clear();
  knownAchievements = undefined;
  useHint.hidden = true;
  session = undefined;
  latest = {};
  sync(latest);
  setGuests([]);
  document.exitPointerLock();
  updateLockHint();
  form.hidden = false;
  hud.hidden = true;
  error.textContent = reason;
}

const events: Events = {
  state: (players, nextGuests, nextDuel) => {
    duel.set(session?.selfId ?? "", nextDuel);
    guests = nextGuests;
    setGuests(guests);
    bar.setGuests(guests);
    sync((latest = players));
  },
  correct: ({ x, z }) => session && avatars.get(session.selfId)?.group.position.set(x, 0, z),
  spin: (result) => void slots.result(result),
  found: (artifact) => shop.found(artifact),
  daily: (result) => daily.result(result),
  closed: leave,
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (picker.hidden) {
    showPicker(true);
    picker.querySelector<HTMLInputElement>("input:checked")!.focus();
    return;
  }
  button.disabled = true;
  error.textContent = "";
  try {
    const roomId = invitedRoom();
    session = roomId
      ? await joinSession(roomId, nameInput.value, chosen(), events)
      : await hostSession(nameInput.value, chosen(), events);
    sync(latest);
    countEvent("spiel");
    form.hidden = true;
    hud.hidden = false;
    invite.hidden = !session.isHost;
    invite.textContent = "Einladungslink kopieren";
    nameInput.blur();
    news.showOnce();
    updateLockHint();
  } catch (reason) {
    console.error(reason);
    error.textContent = reason instanceof Error ? reason.message : "Verbindung fehlgeschlagen.";
  } finally {
    button.disabled = false;
  }
});

invite.addEventListener("click", async () => {
  if (!session) return;
  const link = `${location.origin}${location.pathname}#raum=${session.roomId}`;
  try {
    await navigator.clipboard.writeText(link);
    invite.textContent = "Kopiert";
  } catch {
    prompt("Diesen Link an deine Freunde schicken:", link);
  }
  invite.blur();
});

/** Dreht auf dem kürzeren Weg zum Zielwinkel. */
const turn = (from: number, to: number, amount: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;

// Feste Beschriftungen folgen der Belegung.
onKeys(() => {
  document.querySelector("#open-skills")!.textContent = `Skilltree (${keyName("use")})`;
  document.querySelector("#skills-close")!.textContent = `Schließen (${keyName("use")})`;
  document.querySelector("#end-shift")!.textContent = `Schicht beenden (${keyName("endShift")})`;
  dailyOpen.textContent = `Glücksrad bereit (${keyName("daily")})`;
  const self = latest[session?.selfId ?? ""];
  if (self) autoButton.textContent = `Autospin ${self.auto ? "aus" : "an"} (${keyName("auto")})`;
});

const lookAt = new THREE.Vector3();
let frames = 0;
let framesTime = 0;
let last = performance.now();
let lastSent = 0;
let sent = "";

renderer.setAnimationLoop((now) => {
  const delta = Math.min((now - last) / 1000, 0.1);
  last = now;
  const smooth = 1 - Math.exp(-15 * delta);
  const own = session && avatars.get(session.selfId);

  for (const avatar of avatars.values()) {
    if (avatar === own) continue;
    const { x, z, rotation } = avatar.target;
    avatar.group.position.x += (x - avatar.group.position.x) * smooth;
    avatar.group.position.z += (z - avatar.group.position.z) * smooth;
    avatar.group.position.y += ((avatar.target.y ?? 0) - avatar.group.position.y) * smooth;
    avatar.group.rotation.y = turn(avatar.group.rotation.y, rotation, smooth);
  }

  const { yaw, pitch } = input.camera;
  if (own) {
    const still = busy();
    const feet = own.group.position.y;
    if (feet === 0 && !still && now - jumpWanted < 120) {
      lift = JUMP_SPEED;
      jumpWanted = -Infinity;
    }
    const gravity = lift > 0 ? GRAVITY : FALL_GRAVITY;
    const height = Math.max(0, feet + lift * delta - (gravity * delta ** 2) / 2);
    lift = height > 0 ? lift - gravity * delta : 0;
    own.group.position.y = height;
    const running = input.running();
    const speed = running ? RUN_SPEED : WALK_SPEED;
    const { x: right, y: forward } = still ? { x: 0, y: 0 } : input.direction();
    const moving = right !== 0 || forward !== 0;
    const goal = {
      x: (right * Math.cos(yaw) - forward * Math.sin(yaw)) * speed,
      z: (-right * Math.sin(yaw) - forward * Math.cos(yaw)) * speed,
    };
    const time = height > 0 ? IN_AIR : !moving ? BRAKE : running ? INTO_SPRINT : ACCELERATE;
    const blend = still ? 1 : 1 - Math.exp(-delta / time);
    velocity.x += (goal.x - velocity.x) * blend;
    velocity.z += (goal.z - velocity.z) * blend;
    if (!moving && Math.hypot(velocity.x, velocity.z) < 0.05) velocity.x = velocity.z = 0;
    const action = still ? undefined : actionAt(own.group.position);
    useHint.hidden = !action;
    if (action) useHint.textContent = `${keyName("use")}: ${action.label}`;
    const shift = latest[session!.selfId]?.shift;
    job.hidden = !shift;
    wallet.hidden = slots.open || blackjack.open || roulette.open || poker.open || duel.open || daily.open;
    if (!wallet.hidden) showMoney(latest[session!.selfId]?.money ?? 0);
    if (shift) {
      const tray = shift.tray ? `, du trägst ${shift.tray.drink}` : "";
      job.textContent = `Schicht: ${num(shift.earned)} verdient${tray}. ${keyName("endShift")} beendet sie.`;
    }
    if (velocity.x !== 0 || velocity.z !== 0) {
      const from = own.group.position;
      const next = step(from, velocity.x * delta, velocity.z * delta, latest[session!.selfId]?.unlocked);
      // Wer anstößt, verliert in der Richtung den Schwung.
      if (next.x === from.x) velocity.x = 0;
      if (next.z === from.z) velocity.z = 0;
      own.group.position.set(next.x, height, next.z);
      if (moving) own.group.rotation.y = turn(own.group.rotation.y, Math.atan2(goal.x, goal.z), smooth);
    }

    const message = {
      x: own.group.position.x, z: own.group.position.z, y: height, rotation: own.group.rotation.y,
      run: running && moving,
    };
    const key = JSON.stringify(message);
    if (now - lastSent >= SEND_INTERVAL_MS && key !== sent) {
      session!.move(message);
      lastSent = now;
      sent = key;
    }
    lookAt.set(own.group.position.x, 1, own.group.position.z);
  } else {
    lookAt.set(0, 0, 0);
  }

  // Beim Sprinten weitet sich der Blick ein wenig, das gibt Tempo.
  const fov = 55 + (calm() ? 0 : 7) * Math.min(1, Math.max(0, (Math.hypot(velocity.x, velocity.z) - WALK_SPEED) / (RUN_SPEED - WALK_SPEED)));
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov += (fov - camera.fov) * smooth * 0.5;
    camera.updateProjectionMatrix();
  }

  const distance = own ? settings.distance : 16;
  frames++;
  framesTime += delta;
  if (framesTime >= 0.5) {
    if (settings.fps) fpsLabel.textContent = `${Math.round(frames / framesTime)} FPS`;
    frames = 0;
    framesTime = 0;
  }
  for (const [id, avatar] of avatars) avatar.update(delta, { carrying: Boolean(latest[id]?.shift?.tray) });
  animate(delta);
  camera.position.set(
    lookAt.x + Math.sin(yaw) * Math.cos(pitch) * distance,
    lookAt.y + Math.sin(pitch) * distance,
    lookAt.z + Math.cos(yaw) * Math.cos(pitch) * distance,
  );
  camera.lookAt(lookAt);
  updateWalls(camera.position, own?.group.position);
  // Wer im Hinterzimmer ist, bleibt für die Halle unsichtbar.
  const secret = own !== undefined && inBackRoom(own.group.position);
  for (const avatar of avatars.values()) avatar.group.visible = secret || !inBackRoom(avatar.group.position);
  renderer.render(scene, camera);
});
