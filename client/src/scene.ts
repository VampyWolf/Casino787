import * as THREE from "three";
import type { Guests } from "../../shared/bar.ts";
import { BAR, HALF_DEPTH, HALF_WIDTH, SEATS, SLOT_MACHINES } from "../../shared/world.ts";
import { createAvatar } from "./avatar.ts";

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
    new THREE.MeshStandardMaterial({ color: 0x6e1f2a, roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const wall = new THREE.MeshStandardMaterial({ color: 0x3d2c28, roughness: 0.9 });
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
    { mesh: addBox(HALF_WIDTH * 2, height, thickness, 0, -outerZ, wall), hidden: (c: THREE.Vector3) => c.z < -HALF_DEPTH },
    { mesh: addBox(HALF_WIDTH * 2, height, thickness, 0, outerZ, wall), hidden: (c: THREE.Vector3) => c.z > HALF_DEPTH },
    { mesh: addBox(thickness, height, HALF_DEPTH * 2, -outerX, 0, wall), hidden: (c: THREE.Vector3) => c.x < -HALF_WIDTH },
    { mesh: addBox(thickness, height, HALF_DEPTH * 2, outerX, 0, wall), hidden: (c: THREE.Vector3) => c.x > HALF_WIDTH },
  ];

  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.6 });
  addBox(BAR.width, BAR.height, BAR.depth, BAR.x, BAR.z, wood);

  const stool = new THREE.MeshStandardMaterial({ color: 0x1f6b4a, roughness: 0.8 });
  for (const seat of SEATS) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, seat.height, 16), stool);
    mesh.position.set(seat.x, seat.height / 2, seat.z);
    mesh.castShadow = true;
    scene.add(mesh);
  }

  // Gäste: Das Schild zeigt, was sie wollen; bei jedem neuen Wunsch entsteht die Figur neu.
  const seated = SEATS.map(() => ({ drink: "", avatar: undefined as ReturnType<typeof createAvatar> | undefined }));
  const colors = [0x8a7f78, 0x6f7f95, 0x9a7b5f, 0x7d8b6a];
  const setGuests = (guests: Guests) => {
    seated.forEach((entry, index) => {
      const drink = guests[index]?.drink ?? "";
      if (drink === entry.drink) return;
      entry.avatar?.dispose();
      entry.drink = drink;
      entry.avatar = drink ? createAvatar(drink, colors[index]) : undefined;
      if (!entry.avatar) return;
      const { group } = entry.avatar;
      group.position.set(SEATS[index].x, SEATS[index].height - 0.15, SEATS[index].z);
      group.rotation.y = Math.PI;
      // Versetzt, damit sich die Schilder nicht überdecken.
      group.children.at(-1)!.position.y += index % 2 ? 0.4 : 0;
      group.children.at(-1)!.scale.multiplyScalar(0.8);
      scene.add(group);
    });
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

  return { scene, updateWalls, setGuests };
}
