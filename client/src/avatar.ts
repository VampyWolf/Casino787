import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadModel } from "./models.ts";

const SCALE = 2;

export interface Pose {
  sitting?: boolean;
  carrying?: boolean;
}

/** Figur mit Namensschild. Spieler und Gäste benutzen dieselbe. */
export function createAvatar(name: string, character: string, labelColor = "#f4ede4") {
  const group = new THREE.Group();
  const label = createLabel(name, labelColor);
  label.position.y = 1.95;
  group.add(label);

  let mixer: THREE.AnimationMixer | undefined;
  let clips: THREE.AnimationClip[] = [];
  let playing = "";
  let disposed = false;
  const last = new THREE.Vector3(Number.NaN);
  let speed = 0;
  let body: THREE.Object3D | undefined;
  /** Von 1 nach 0: wie stark die Figur nach der Landung noch gestaucht ist. */
  let squash = 0;
  let airborne = false;
  let falling = false;

  void loadModel(`characters/character-${character}`).then((gltf) => {
    if (disposed) return;
    const model = clone(gltf.scene);
    model.scale.setScalar(SCALE);
    group.add(model);
    body = model;
    mixer = new THREE.AnimationMixer(model);
    clips = gltf.animations;
  });

  const play = (next: string, rate = 1) => {
    if (!mixer) return;
    const clip = THREE.AnimationClip.findByName(clips, next);
    if (!clip) return;
    mixer.clipAction(clip).timeScale = rate;
    if (next === playing) return;
    const previous = THREE.AnimationClip.findByName(clips, playing);
    if (previous) mixer.clipAction(previous).fadeOut(0.15);
    mixer.clipAction(clip).reset().fadeIn(previous ? 0.15 : 0).play();
    playing = next;
  };

  /** Wählt die Bewegung danach, wie schnell die Figur gerade vorankommt. */
  const update = (delta: number, { sitting, carrying }: Pose = {}) => {
    const height = group.position.y;
    if (delta > 0 && !Number.isNaN(last.x)) {
      // Nur waagerecht, sonst sähe ein Sprung nach Sprinten aus.
      speed += (Math.hypot(group.position.x - last.x, group.position.z - last.z) / delta - speed) * Math.min(1, delta * 12);
      if (height !== last.y) falling = height < last.y;
    }
    last.copy(group.position);
    const inAir = !sitting && height > 0.03;
    if (airborne && !inAir) squash = 1;
    airborne = inAir;
    squash = Math.max(0, squash - delta / 0.16);
    if (body) {
      const press = Math.sin(squash * Math.PI) * 0.16;
      body.scale.set(SCALE * (1 + press / 2), SCALE * (1 - press), SCALE * (1 + press / 2));
    }
    if (sitting) play("sit");
    else if (inAir) play(falling ? "fall" : "jump");
    else if (speed > 4.8) play("sprint", speed / 6);
    else if (speed > 0.4) play("walk", Math.min(1.2, Math.max(0.6, speed / 4)));
    else play(carrying ? "holding-right" : "idle");
    mixer?.update(delta);
  };

  // Geometrie und Texturen der Figur sind geteilt, nur das Schild gehört ihr allein.
  const dispose = () => {
    disposed = true;
    mixer?.stopAllAction();
    label.material.map?.dispose();
    label.material.dispose();
    group.removeFromParent();
  };

  return { group, label, update, dispose };
}

export function createLabel(text: string, color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const context = canvas.getContext("2d")!;
  context.font = "600 52px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 8;
  context.strokeStyle = "#14100f";
  context.strokeText(text, 256, 48, 500);
  context.fillStyle = color;
  context.fillText(text, 256, 48, 500);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(2, 0.375, 1);
  return sprite;
}
