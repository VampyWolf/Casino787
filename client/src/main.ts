import * as THREE from "three";
import { SEND_INTERVAL_MS, step, WALK_SPEED, type Position } from "../../shared/world.ts";
import { createAvatar } from "./avatar.ts";
import { createInput } from "./input.ts";
import type { Players } from "./net/lobby.ts";
import { hostSession, joinSession, type Events, type Session } from "./net/session.ts";
import { createScene } from "./scene.ts";

const form = document.querySelector<HTMLFormElement>("#join")!;
const nameInput = document.querySelector<HTMLInputElement>("#name")!;
const button = form.querySelector("button")!;
const error = document.querySelector<HTMLElement>("#error")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const status = document.querySelector<HTMLElement>("#status")!;
const invite = document.querySelector<HTMLButtonElement>("#invite")!;
const lockHint = document.querySelector<HTMLElement>("#lock-hint")!;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const { scene, updateWalls } = createScene();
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

/** Die Raumkennung aus dem Einladungslink, leer beim Gastgeber. */
const invitedRoom = () => new URLSearchParams(location.hash.slice(1)).get("raum");
const updateButton = () => (button.textContent = invitedRoom() ? "Beitreten" : "Casino eröffnen");
addEventListener("hashchange", updateButton);
updateButton();

const updateLockHint = () => (lockHint.hidden = !session || document.pointerLockElement !== null);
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
      avatar = { ...createAvatar(player.name, player.color), target: { ...player } };
      avatar.group.position.set(player.x, 0, player.z);
      avatar.group.rotation.y = player.rotation;
      scene.add(avatar.group);
      avatars.set(id, avatar);
    }
    avatar.target = { x: player.x, z: player.z, rotation: player.rotation };
  }
  status.textContent = `Im Casino: ${avatars.size}`;
}

function leave(reason: string) {
  session = undefined;
  latest = {};
  sync(latest);
  document.exitPointerLock();
  updateLockHint();
  form.hidden = false;
  hud.hidden = true;
  error.textContent = reason;
}

const events: Events = {
  players: (players) => sync((latest = players)),
  correct: ({ x, z }) => session && avatars.get(session.selfId)?.group.position.set(x, 0, z),
  closed: leave,
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  button.disabled = true;
  error.textContent = "";
  try {
    const roomId = invitedRoom();
    session = roomId
      ? await joinSession(roomId, nameInput.value, events)
      : await hostSession(nameInput.value, events);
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
    const { x: right, y: forward } = input.direction();
    if (right !== 0 || forward !== 0) {
      const dx = (right * Math.cos(yaw) - forward * Math.sin(yaw)) * WALK_SPEED * delta;
      const dz = (-right * Math.sin(yaw) - forward * Math.cos(yaw)) * WALK_SPEED * delta;
      const next = step(own.group.position, dx, dz);
      own.group.position.set(next.x, 0, next.z);
      own.group.rotation.y = turn(own.group.rotation.y, Math.atan2(dx, dz), smooth);
    }

    const message = { x: own.group.position.x, z: own.group.position.z, rotation: own.group.rotation.y };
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
  camera.position.set(
    lookAt.x + Math.sin(yaw) * Math.cos(pitch) * distance,
    lookAt.y + Math.sin(pitch) * distance,
    lookAt.z + Math.cos(yaw) * Math.cos(pitch) * distance,
  );
  camera.lookAt(lookAt);
  updateWalls(camera.position);
  renderer.render(scene, camera);
});
