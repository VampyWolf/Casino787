import * as THREE from "three";
import type { Guests } from "../../shared/bar.ts";
import {
  BAR, distanceTo, nearSlotMachine, REACH, RUN_SPEED, SEATS, SEND_INTERVAL_MS, SERVE_REACH, step, WALK_SPEED, type Position,
} from "../../shared/world.ts";
import { CHARACTERS, type Character } from "../../shared/characters.ts";
import { createBarPanel } from "./bar/panel.ts";
import { createAvatar } from "./avatar.ts";
import { createInput } from "./input.ts";
import type { Players } from "./net/lobby.ts";
import { hostSession, joinSession, type Events, type Session } from "./net/session.ts";
import { createScene } from "./scene.ts";
import { createSlotPanel } from "./slots/panel.ts";
import { createSkillPanel } from "./slots/skills.ts";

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
const wallet = document.querySelector<HTMLElement>("#wallet")!;
const useHint = document.querySelector<HTMLElement>("#use-hint")!;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const { scene, updateWalls, setGuests, animate } = createScene();
// Die Spielerfarbe steht auf dem Namensschild.
const createPlayer = (name: string, character: Character, color: number) =>
  createAvatar(
    name,
    character,
    `#${new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45).getHexString()}`,
  );
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
const input = createInput(renderer.domElement);

const resize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
addEventListener("resize", resize);
resize();

interface Avatar extends ReturnType<typeof createAvatar> {
  target: Position & { rotation: number };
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
  closed: () => updateLockHint(),
});
const bar = createBarPanel({
  mix: (mix) => session?.mix(mix),
  end: () => session?.endShift(),
  closed: () => updateLockHint(),
});
const job = document.querySelector<HTMLElement>("#job")!;
const notice = document.querySelector<HTMLElement>("#notice")!;
const updateLockHint = () =>
  (lockHint.hidden = !session || slots.open || skillPanel.open || bar.open || document.pointerLockElement !== null);

/** Was E gerade an Ort und Stelle tun würde. */
function actionAt(position: Position) {
  const shift = latest[session!.selfId]?.shift;
  if (nearSlotMachine(position)) return { kind: "slots" as const, label: "E: Slotmaschine spielen" };
  // Mit vollem Glas hat der nächste Gast Vorrang, sonst wird an der Theke gemixt.
  const distance = (seat: number) => Math.hypot(position.x - SEATS[seat].x, position.z - SEATS[seat].z);
  if (shift?.tray) {
    const [seat] = SEATS.map((_, index) => index)
      .filter((index) => guests[index] && distance(index) <= SERVE_REACH)
      .sort((a, b) => distance(a) - distance(b));
    if (seat !== undefined) return { kind: "serve" as const, seat, label: `E: ${guests[seat]!.drink} servieren` };
  }
  if (distanceTo(position, BAR) <= REACH) {
    return { kind: "bar" as const, label: shift ? "E: an der Bar mixen" : "E: an der Bar arbeiten" };
  }
  return undefined;
}
const openSkills = () => {
  input.release();
  document.exitPointerLock();
  skillPanel.show();
  useHint.hidden = true;
  updateLockHint();
};
addEventListener("keydown", (event) => {
  if (!session || event.target instanceof HTMLInputElement) return;
  if (skillPanel.open && (event.code === "Escape" || (event.code === "KeyE" && !event.repeat))) return skillPanel.close();
  if (event.code === "KeyQ" && !event.repeat) {
    bar.close();
    return session.endShift();
  }
  if (event.code !== "KeyE" || event.repeat || bar.open) return;
  const own = avatars.get(session.selfId);
  if (!own) return;
  // E tut, was am Ort möglich ist, sonst (und im Automatenfenster) öffnet es den Skilltree.
  const action = slots.open ? undefined : actionAt(own.group.position);
  if (!action) return openSkills();
  // Die letzte Position sofort melden, damit der Gastgeber uns dort sieht.
  session.move({ x: own.group.position.x, z: own.group.position.z, rotation: own.group.rotation.y });
  if (action.kind === "serve") return session.serve(action.seat);
  if (action.kind === "bar" && !latest[session.selfId]?.shift) return session.startShift();
  input.release();
  document.exitPointerLock();
  if (action.kind === "bar") bar.show();
  else void slots.show();
  useHint.hidden = true;
  updateLockHint();
});
document.addEventListener("pointerlockchange", updateLockHint);
addEventListener("pagehide", () => session?.close());

function sync(players: Players) {
  for (const [id, avatar] of avatars) {
    if (players[id]) continue;
    avatar.dispose();
    avatars.delete(id);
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
    avatar.target = { x: player.x, z: player.z, rotation: player.rotation };
  }
  status.textContent = `Im Casino: ${avatars.size}`;
  const self = session && players[session.selfId];
  if (self) {
    slots.set(self.money, self.skills, self.luck, self.streak);
    skillPanel.set(self.money, self.skills);
    notice.textContent = self.notice ?? "";
    if (!self.shift) bar.close();
  }
}

function leave(reason: string) {
  slots.close();
  skillPanel.close();
  bar.close();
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
  state: (players, nextGuests) => {
    guests = nextGuests;
    setGuests(guests);
    bar.setGuests(guests);
    sync((latest = players));
  },
  correct: ({ x, z }) => session && avatars.get(session.selfId)?.group.position.set(x, 0, z),
  spin: (result) => void slots.result(result),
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
    form.hidden = true;
    hud.hidden = false;
    invite.hidden = !session.isHost;
    invite.textContent = "Einladungslink kopieren";
    nameInput.blur();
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

const lookAt = new THREE.Vector3();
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
    avatar.group.rotation.y = turn(avatar.group.rotation.y, rotation, smooth);
  }

  const { yaw, pitch } = input.camera;
  if (own) {
    const busy = slots.open || skillPanel.open || bar.open;
    const running = input.running();
    const speed = running ? RUN_SPEED : WALK_SPEED;
    const { x: right, y: forward } = busy ? { x: 0, y: 0 } : input.direction();
    const action = busy ? undefined : actionAt(own.group.position);
    useHint.hidden = !action;
    if (action) useHint.textContent = action.label;
    const shift = latest[session!.selfId]?.shift;
    job.hidden = !shift;
    wallet.hidden = slots.open;
    if (!slots.open) money.textContent = String(latest[session!.selfId]?.money ?? "");
    if (shift) {
      const tray = shift.tray ? `, du trägst ${shift.tray.drink}` : "";
      job.textContent = `Schicht: ${shift.earned} verdient${tray}. Q beendet sie.`;
    }
    if (right !== 0 || forward !== 0) {
      const dx = (right * Math.cos(yaw) - forward * Math.sin(yaw)) * speed * delta;
      const dz = (-right * Math.sin(yaw) - forward * Math.cos(yaw)) * speed * delta;
      const next = step(own.group.position, dx, dz);
      own.group.position.set(next.x, 0, next.z);
      own.group.rotation.y = turn(own.group.rotation.y, Math.atan2(dx, dz), smooth);
    }

    const message = {
      x: own.group.position.x, z: own.group.position.z, rotation: own.group.rotation.y,
      run: running && (right !== 0 || forward !== 0),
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

  const distance = own ? 7 : 16;
  for (const [id, avatar] of avatars) avatar.update(delta, { carrying: Boolean(latest[id]?.shift?.tray) });
  animate(delta);
  camera.position.set(
    lookAt.x + Math.sin(yaw) * Math.cos(pitch) * distance,
    lookAt.y + Math.sin(pitch) * distance,
    lookAt.z + Math.cos(yaw) * Math.cos(pitch) * distance,
  );
  camera.lookAt(lookAt);
  updateWalls(camera.position);
  renderer.render(scene, camera);
});
