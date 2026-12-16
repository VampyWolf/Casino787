import * as THREE from "three";
import type { Guests } from "../../shared/bar.ts";
import { BAR, HALF_DEPTH, HALF_WIDTH, SEATS, SLOT_MACHINES } from "../../shared/world.ts";
import { createAvatar } from "./avatar.ts";
import { placeFurniture } from "./models.ts";
import { carpet, wallpaper } from "./textures.ts";

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14100f);

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x3a2320, 1.6));
  const sun = new THREE.DirectionalLight(0xffe2b0, 1.4);
  sun.position.set(6, 12, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
  scene.add(sun);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_WIDTH * 2, HALF_DEPTH * 2),
    new THREE.MeshStandardMaterial({ map: carpet(HALF_WIDTH, HALF_DEPTH), roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const longWall = new THREE.MeshStandardMaterial({ map: wallpaper(HALF_WIDTH), roughness: 0.9 });
  const sideWall = new THREE.MeshStandardMaterial({ map: wallpaper(HALF_DEPTH), roughness: 0.9 });
  const addBox = (width: number, height: number, depth: number, x: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, height / 2, z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  const thickness = 0.3;
  const height = 2.6;
  const outerX = HALF_WIDTH + thickness / 2;
  const outerZ = HALF_DEPTH + thickness / 2;
  // Wände werden ausgeblendet, wenn die Kamera hinter ihnen steht.
  const walls = [
    { mesh: addBox(HALF_WIDTH * 2, height, thickness, 0, -outerZ, longWall), hidden: (c: THREE.Vector3) => c.z < -HALF_DEPTH },
    { mesh: addBox(HALF_WIDTH * 2, height, thickness, 0, outerZ, longWall), hidden: (c: THREE.Vector3) => c.z > HALF_DEPTH },
    { mesh: addBox(thickness, height, HALF_DEPTH * 2, -outerX, 0, sideWall), hidden: (c: THREE.Vector3) => c.x < -HALF_WIDTH },
    { mesh: addBox(thickness, height, HALF_DEPTH * 2, outerX, 0, sideWall), hidden: (c: THREE.Vector3) => c.x > HALF_WIDTH },
  ];

  // Theke aus fünf Elementen, dahinter Schränke an der Wand.
  const part = BAR.width / 5;
  for (let i = 0; i < 5; i++) {
    const x = BAR.x - BAR.width / 2 + part * (i + 0.5);
    void placeFurniture(scene, "kitchenBar", { ...BAR, x, width: part });
    void placeFurniture(scene, "kitchenCabinet", { x, z: -HALF_DEPTH + 0.22, width: part, depth: 0.44, height: 0.9 });
  }
  for (const seat of SEATS) void placeFurniture(scene, "stoolBar", seat);
  for (const x of [-HALF_WIDTH + 0.4, HALF_WIDTH - 0.4]) {
    for (const z of [-HALF_DEPTH + 0.4, HALF_DEPTH - 0.4]) {
      void placeFurniture(scene, "pottedPlant", { x, z, width: 0.6, depth: 0.6, height: 1.3 });
    }
  }
  for (const x of [-4.5, 4.5]) {
    void placeFurniture(scene, "lampRoundFloor", { x, z: -HALF_DEPTH + 0.35, width: 0.5, depth: 0.5, height: 2 });
  }

  // Gäste: Das Schild zeigt, was sie wollen; bei jedem neuen Wunsch entsteht die Figur neu.
  const seated = SEATS.map(() => ({ drink: "", avatar: undefined as ReturnType<typeof createAvatar> | undefined }));
  const guestCharacters = ["male-e", "female-e", "male-f", "female-f"];
  const setGuests = (guests: Guests) => {
    seated.forEach((entry, index) => {
      const drink = guests[index]?.drink ?? "";
      if (drink === entry.drink) return;
      entry.avatar?.dispose();
      entry.drink = drink;
      entry.avatar = drink ? createAvatar(drink, guestCharacters[index]) : undefined;
      if (!entry.avatar) return;
      const { group, label } = entry.avatar;
      group.position.set(SEATS[index].x, SEATS[index].height - 0.2, SEATS[index].z);
      group.rotation.y = Math.PI;
      // Versetzt, damit sich die Schilder nicht überdecken.
      label.position.y += index % 2 ? 0.4 : 0;
      label.scale.multiplyScalar(0.8);
      scene.add(group);
    });
  };
  const animate = (delta: number) => {
    for (const { avatar } of seated) avatar?.update(delta, { sitting: true });
  };

  // Automaten: Gehäuse, leuchtender Bildschirm und Aufsatz, zum Raum hin ausgerichtet.
  const cabinet = new THREE.MeshStandardMaterial({ color: 0xa3202f, roughness: 0.5 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xe0b155, emissiveIntensity: 0.9 });
  for (const machine of SLOT_MACHINES) {
    addBox(machine.width, machine.height, machine.depth, machine.x, machine.z, cabinet);
    const front = machine.x + machine.width / 2;
    addBox(0.05, 0.5, machine.depth * 0.75, front, machine.z, glow).position.y = 1.35;
    addBox(machine.width * 0.6, 0.25, machine.depth * 0.8, machine.x, machine.z, glow).position.y = machine.height + 0.12;
  }

  const updateWalls = (camera: THREE.Vector3) => {
    for (const { mesh, hidden } of walls) mesh.visible = !hidden(camera);
  };

  return { scene, updateWalls, setGuests, animate };
}
