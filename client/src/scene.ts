import { gsap } from "gsap";
import * as THREE from "three";
import { GUEST_CHARACTERS, type Guests } from "../../shared/bar.ts";
import { DECOR, DOOR_WIDTH, GATES, ROOMS, ROOM_LIST, ROOM_PLANTS, type Room, type Unlocked, BAR, CABINETS, LAMPS, PLANTS, HALF_DEPTH, HALF_WIDTH, BLACKJACK, ROULETTE, POKER, BACK_ROOM, DOOR, DUEL_TABLE, inBackRoom, SEATS, SHOP, SLOT_ISLAND, SLOT_MACHINES } from "../../shared/world.ts";
import { createAvatar, createLabel } from "./avatar.ts";
import { loadModel, placeFurniture } from "./models.ts";
import { calm } from "./feel.ts";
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
  scene.add(sun, sun.target);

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
  // `between`: Wand zwischen zwei Räumen, sie verschwindet, wenn die Kamera auf der anderen Seite steht als man selbst.
  const walls: { mesh: THREE.Mesh; hidden: (camera: THREE.Vector3) => boolean; between?: number }[] = [
    { mesh: addBox(HALF_WIDTH * 2, height, thickness, 0, outerZ, longWall), hidden: (c: THREE.Vector3) => c.z > HALF_DEPTH },
    { mesh: addBox(thickness, height, HALF_DEPTH * 2, -outerX, 0, sideWall), hidden: (c: THREE.Vector3) => c.x < -HALF_WIDTH },
  ];
  // Rechte Wand mit der Tür zum Blackjack-Raum in der Mitte.
  const sideLength = (HALF_DEPTH - DOOR_WIDTH / 2) ;
  for (const side of [-1, 1]) {
    const mesh = addBox(thickness, height, sideLength, outerX, side * (DOOR_WIDTH / 2 + sideLength / 2), sideWall);
    walls.push({ mesh, hidden: (c: THREE.Vector3) => c.x > HALF_WIDTH, between: outerX });
  }

  // Die zwei Räume hinter der rechten Wand: Boden, Wände, Pflanzen und Licht.
  const gates = {} as Record<Room, { shut: THREE.Object3D[]; open: THREE.Object3D[]; sign: ReturnType<typeof createLabel> }>;
  let unlockedNow: Unlocked = {};
  const showGates = () => {
    for (const roomName of ROOM_LIST) {
      const gate = gates[roomName];
      for (const model of gate.shut) model.visible = !unlockedNow[roomName];
      for (const model of gate.open) model.visible = Boolean(unlockedNow[roomName]);
      gate.sign.visible = !unlockedNow[roomName];
    }
  };
  /** Wandfarbe je Raum: Blackjack grün, Roulette rot, Poker violett. */
  const TINTS: Record<Room, number> = { blackjack: 0xb4e3c6, roulette: 0xe6b0b0, poker: 0xcbb8ea };
  for (const room of ROOM_LIST) {
    const { x: roomX, z: roomZ, width, depth, price, name } = ROOMS[room];
    const tint = TINTS[room];
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({ map: carpet(width / 2, depth / 2), color: tint, roughness: 0.95 }),
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(roomX, 0.001, roomZ);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);
    const paperLong = new THREE.MeshStandardMaterial({ map: wallpaper(width / 2), color: tint, roughness: 0.9 });
    const paperSide = new THREE.MeshStandardMaterial({ map: wallpaper(depth / 2), color: tint, roughness: 0.9 });
    const edgeZ = depth / 2 + thickness / 2;
    for (const side of [-1, 1]) {
      walls.push({
        mesh: addBox(width + thickness * 2, height, thickness, roomX, roomZ + side * edgeZ, paperLong),
        hidden: (c: THREE.Vector3) => (c.z - roomZ) * side > depth / 2,
      });
    }
    const lampLight = new THREE.PointLight(0xffd9a0, 22, 14);
    lampLight.position.set(roomX, 2.4, roomZ);
    scene.add(lampLight);
    for (const plant of ROOM_PLANTS.filter((box) => Math.abs(box.x - roomX) < width / 2)) void placeFurniture(scene, "pottedPlant", plant);
    // Die Tür zum Raum: Solange sie zu ist, steht sie im Durchgang und trägt den Preis.
    const gate = GATES[room];
    const entry = { shut: [] as THREE.Object3D[], open: [] as THREE.Object3D[], sign: undefined as unknown as ReturnType<typeof createLabel> };
    for (const [list, model] of [[entry.shut, "doorway"], [entry.open, "doorwayOpen"]] as const) {
      void placeFurniture(scene, model, { x: gate.x, z: 0, width: DOOR_WIDTH, depth: gate.width, height: 2.4, turn: Math.PI / 2 }).then((group) => {
        list.push(group);
        showGates();
      });
    }
    const sign = createLabel(`${name} ${price.toLocaleString("de-DE")}`, "#f4c95d");
    sign.position.set(gate.x - 0.5, 2.2, 0);
    scene.add(sign);
    entry.sign = sign;
    gates[room] = entry;
  }
  // Wände zwischen den Räumen (mit Tür) und das Ende des letzten Raums.
  ROOM_LIST.slice(1).forEach((room, index) => {
    const gate = GATES[room];
    const before = ROOMS[ROOM_LIST[index]];
    const part = before.depth / 2 - DOOR_WIDTH / 2;
    const paper = new THREE.MeshStandardMaterial({ map: wallpaper(part), roughness: 0.9, color: TINTS[room] });
    for (const side of [-1, 1]) {
      walls.push({
        mesh: addBox(gate.width, height, part, gate.x, side * (DOOR_WIDTH / 2 + part / 2), paper),
        hidden: () => false,
        between: gate.x,
      });
    }
  });
  {
    const last = ROOMS[ROOM_LIST[ROOM_LIST.length - 1]];
    const endX = last.x + last.width / 2 + thickness / 2;
    walls.push({
      mesh: addBox(thickness, height, last.depth + thickness * 2, endX, 0, new THREE.MeshStandardMaterial({ map: wallpaper(last.depth / 2), roughness: 0.9, color: TINTS[ROOM_LIST[ROOM_LIST.length - 1]] })),
      hidden: (c: THREE.Vector3) => c.x > last.x + last.width / 2,
    });
  }

  // Rückwand: links und rechts vom Durchgang, dazwischen ein Stück, durch das man einfach läuft.
  const left = DOOR.x - DOOR.width / 2;
  const right = DOOR.x + DOOR.width / 2;
  for (const [from, to] of [[-HALF_WIDTH, left], [left, right], [right, HALF_WIDTH]]) {
    const paper = new THREE.MeshStandardMaterial({ map: wallpaper((to - from) / 2), roughness: 0.9 });
    // Der Durchgang ist einen Hauch dunkler: Wer genau hinsieht, findet ihn.
    if (from === left) paper.color.setScalar(0.85);
    const mesh = addBox(to - from, height, thickness, (from + to) / 2, -outerZ, paper);
    walls.push({ mesh, hidden: (c: THREE.Vector3) => c.z < -HALF_DEPTH });
  }

  // Das Hinterzimmer ist nur zu sehen, solange man selbst drin ist.
  const room = new THREE.Group();
  scene.add(room);
  const addToRoom = (mesh: THREE.Object3D) => room.add(mesh);
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1c22, roughness: 0.95 });
  const planks = new THREE.Mesh(new THREE.PlaneGeometry(BACK_ROOM.width, BACK_ROOM.depth), dark);
  planks.rotation.x = -Math.PI / 2;
  planks.position.set(BACK_ROOM.x, 0.001, BACK_ROOM.z);
  planks.receiveShadow = true;
  addToRoom(planks);
  const farZ = BACK_ROOM.z - BACK_ROOM.depth / 2;
  const sideX = BACK_ROOM.width / 2 + thickness / 2;
  const roomWalls = [
    { mesh: addBox(BACK_ROOM.width, height, thickness, BACK_ROOM.x, farZ - thickness / 2, dark), hidden: (c: THREE.Vector3) => c.z < farZ },
    ...[-1, 1].map((side) => ({
      mesh: addBox(thickness, height, BACK_ROOM.depth, BACK_ROOM.x + side * sideX, BACK_ROOM.z, dark),
      hidden: (c: THREE.Vector3) => (c.x - BACK_ROOM.x) * side > BACK_ROOM.width / 2,
    })),
  ];
  for (const { mesh } of roomWalls) addToRoom(mesh);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x6e1622, roughness: 0.9 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(DUEL_TABLE.width / 2, DUEL_TABLE.width / 2, 0.1, 32), cloth);
  top.position.set(DUEL_TABLE.x, DUEL_TABLE.height - 0.05, DUEL_TABLE.z);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, DUEL_TABLE.height - 0.1, 16), dark);
  leg.position.set(DUEL_TABLE.x, (DUEL_TABLE.height - 0.1) / 2, DUEL_TABLE.z);
  top.castShadow = top.receiveShadow = leg.castShadow = true;
  const lamp = new THREE.PointLight(0xff5a4a, 6, 7);
  lamp.position.set(DUEL_TABLE.x, 2.4, DUEL_TABLE.z);
  room.add(top, leg, lamp);
  void loadModel("duel/revolver").then((gltf) => {
    const model = gltf.scene.clone();
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    model.scale.setScalar(0.6 / Math.max(size.x, size.y, size.z));
    // Flach auf den Tisch legen, je nachdem, welche Achse die dünnste ist.
    if (size.x < size.z) model.rotation.z = Math.PI / 2;
    else model.rotation.x = -Math.PI / 2;
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    model.position.set(DUEL_TABLE.x - center.x, DUEL_TABLE.height - bounds.min.y, DUEL_TABLE.z - center.z);
    room.add(model);
  });

  // Theke aus fünf Elementen, dahinter Schränke an der Wand.
  const part = BAR.width / 5;
  for (let i = 0; i < 5; i++) {
    const x = BAR.x - BAR.width / 2 + part * (i + 0.5);
    void placeFurniture(scene, "kitchenBar", { ...BAR, x, width: part });
  }
  for (const seat of SEATS) void placeFurniture(scene, "stoolBar", seat);
  for (const cabinet of CABINETS) void placeFurniture(scene, "kitchenCabinet", cabinet);
  for (const plant of PLANTS) void placeFurniture(scene, "pottedPlant", plant);
  for (const lamp of LAMPS) void placeFurniture(scene, "lampRoundFloor", lamp);

  // Auf der Theke und den Schränken: Flaschen und ein Shaker.
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfd4dc, roughness: 0.25, metalness: 0.8 });
  const cylinder = (top: number, bottom: number, size: number, x: number, y: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, size, 16), material);
    mesh.position.set(x, y + size / 2, z);
    mesh.castShadow = true;
    scene.add(mesh);
  };
  const bottle = (x: number, y: number, z: number, color: number) => {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.1 });
    cylinder(0.08, 0.08, 0.26, x, y, z, material);
    cylinder(0.03, 0.08, 0.08, x, y + 0.26, z, material);
    cylinder(0.03, 0.03, 0.1, x, y + 0.34, z, material);
  };
  bottle(-2.7, BAR.height, BAR.z, 0x2f8f5b);
  bottle(-2.45, BAR.height, BAR.z - 0.15, 0x9a5a1e);
  bottle(2.6, BAR.height, BAR.z - 0.1, 0x8e2340);
  [0x2f8f5b, 0x3e63dd, 0x9a5a1e, 0xd9a63a, 0x8e2340, 0x2f8f5b].forEach((color, index) => {
    bottle(-2.5 + index, 0.9, -HALF_DEPTH + 0.22, color);
  });
  cylinder(0.11, 0.08, 0.26, -1.5, BAR.height, BAR.z - 0.15, steel);
  cylinder(0.07, 0.11, 0.08, -1.5, BAR.height + 0.26, BAR.z - 0.15, steel);
  cylinder(0.04, 0.04, 0.06, -1.5, BAR.height + 0.34, BAR.z - 0.15, steel);

  // Shop: Theke mit zwei Truhen und Schild.
  for (const side of [-1, 1]) {
    void placeFurniture(scene, "kitchenBar", { ...SHOP, x: SHOP.x + (side * SHOP.width) / 4, width: SHOP.width / 2 });
  }
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a63a, roughness: 0.4, metalness: 0.5 });
  for (const [x, material, trim] of [[-0.55, wood, gold], [0.55, gold, wood]] as const) {
    const chest = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.4), material);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 16, 1, false, 0, Math.PI), material);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.15;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.04), trim);
    lock.position.set(0, 0.11, -0.21);
    chest.add(body, lid, lock);
    chest.position.set(SHOP.x + x, SHOP.height + 0.15, SHOP.z);
    scene.add(chest);
  }
  const sign = createLabel("Shop", "#f4c95d");
  sign.position.set(SHOP.x, 2.2, SHOP.z);
  scene.add(sign);

  // Blackjack-Tisch: Holzsockel, grüner Filz, dahinter der Geber.
  const rim = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.6 });
  const felt = new THREE.MeshStandardMaterial({ color: 0x1f7a4d, roughness: 0.95 });
  addBox(BLACKJACK.width * 0.7, BLACKJACK.height - 0.12, BLACKJACK.depth * 0.8, BLACKJACK.x, BLACKJACK.z, rim);
  addBox(BLACKJACK.width, 0.12, BLACKJACK.depth, BLACKJACK.x, BLACKJACK.z, rim).position.y = BLACKJACK.height - 0.06;
  addBox(BLACKJACK.width - 0.2, 0.02, BLACKJACK.depth - 0.2, BLACKJACK.x, BLACKJACK.z, felt).position.y = BLACKJACK.height + 0.01;
  const dealer = createAvatar("Blackjack", "male-d", "#f4c95d");
  dealer.group.position.set(BLACKJACK.x + BLACKJACK.width / 2 + 0.35, 0, BLACKJACK.z);
  dealer.group.rotation.y = -Math.PI / 2;
  scene.add(dealer.group);

  // Roulette-Tisch: derselbe Aufbau, mit kleinem Kessel und Croupier.
  addBox(ROULETTE.width * 0.7, ROULETTE.height - 0.12, ROULETTE.depth * 0.8, ROULETTE.x, ROULETTE.z, rim);
  addBox(ROULETTE.width, 0.12, ROULETTE.depth, ROULETTE.x, ROULETTE.z, rim).position.y = ROULETTE.height - 0.06;
  addBox(ROULETTE.width - 0.2, 0.02, ROULETTE.depth - 0.2, ROULETTE.x, ROULETTE.z, felt).position.y = ROULETTE.height + 0.01;
  const red = new THREE.MeshStandardMaterial({ color: 0xa3202f, roughness: 0.5 });
  for (const [radius, height, material] of [[0.46, 0.1, rim], [0.36, 0.14, red], [0.08, 0.26, felt]] as const) {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 24), material);
    part.position.set(ROULETTE.x, ROULETTE.height + height / 2, ROULETTE.z - 0.7);
    scene.add(part);
  }
  const croupier = createAvatar("Roulette", "female-c", "#f4c95d");
  croupier.group.position.set(ROULETTE.x + ROULETTE.width / 2 + 0.35, 0, ROULETTE.z);
  croupier.group.rotation.y = -Math.PI / 2;
  scene.add(croupier.group);

  // Poker-Tisch: dunkelvioletter Filz, fünf Karten und ein Stapel Chips, dahinter der Geber.
  const violet = new THREE.MeshStandardMaterial({ color: 0x3a2a6a, roughness: 0.95 });
  addBox(POKER.width * 0.7, POKER.height - 0.12, POKER.depth * 0.8, POKER.x, POKER.z, rim);
  addBox(POKER.width, 0.12, POKER.depth, POKER.x, POKER.z, rim).position.y = POKER.height - 0.06;
  addBox(POKER.width - 0.2, 0.02, POKER.depth - 0.2, POKER.x, POKER.z, violet).position.y = POKER.height + 0.01;
  const paperCard = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.6 });
  for (let card = 0; card < 5; card++) {
    const piece = addBox(0.24, 0.01, 0.34, POKER.x - 0.1, POKER.z - 0.88 + card * 0.44, paperCard);
    piece.position.y = POKER.height + 0.03;
    piece.rotation.y = (card - 2) * 0.05;
  }
  const chipGold = new THREE.MeshStandardMaterial({ color: 0xf4c95d, roughness: 0.4, metalness: 0.6 });
  for (let chip = 0; chip < 6; chip++) {
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20), chip % 2 ? red : chipGold);
    piece.position.set(POKER.x + 0.28, POKER.height + 0.04 + chip * 0.03, POKER.z + 0.7);
    scene.add(piece);
  }
  const pokerDealer = createAvatar("Poker", "male-b", "#f4c95d");
  pokerDealer.group.position.set(POKER.x + POKER.width / 2 + 0.35, 0, POKER.z);
  pokerDealer.group.rotation.y = -Math.PI / 2;
  scene.add(pokerDealer.group);

  // Gäste: Das Schild zeigt, was sie wollen; bei jedem neuen Wunsch entsteht die Figur neu.
  const seated = SEATS.map(() => ({ drink: "", avatar: undefined as ReturnType<typeof createAvatar> | undefined }));
  const setGuests = (guests: Guests) => {
    seated.forEach((entry, index) => {
      const guest = guests[index];
      const drink = guest ? `${guest.vip ? "★ " : ""}${guest.drink}` : "";
      if (drink === entry.drink) return;
      entry.avatar?.dispose();
      entry.drink = drink;
      entry.avatar = drink ? createAvatar(drink, GUEST_CHARACTERS[index]) : undefined;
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
    dealer.update(delta);
    croupier.update(delta);
    pokerDealer.update(delta);
    // Der Ring um die Automaten pulsiert, außer jemand mag keine Bewegung.
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      glowTime += delta;
      glow.opacity = 0.7 + Math.sin(glowTime * 3) * 0.3;
    }
    for (const { avatar } of seated) avatar?.update(delta, { sitting: true });
  };

  // Automaten (Modell von vinish.dev): das Hauptspiel, als Insel mitten im Raum.
  for (const machine of SLOT_MACHINES) {
    void loadModel("slot/slot-machine").then((gltf) => {
      const model = gltf.scene.clone();
      model.scale.setScalar(machine.height / new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3()).y);
      model.rotation.y = machine.turn;
      model.position.set(machine.x, 0, machine.z);
      scene.add(model);
    });
  }
  const flat = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(SLOT_ISLAND.x, y, SLOT_ISLAND.z);
    scene.add(mesh);
    return mesh;
  };
  flat(new THREE.CircleGeometry(SLOT_ISLAND.radius, 64), new THREE.MeshStandardMaterial({ color: 0x241033, roughness: 0.8 }), 0.012).receiveShadow = true;
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc247, transparent: true });
  flat(new THREE.RingGeometry(SLOT_ISLAND.radius - 0.16, SLOT_ISLAND.radius, 64), glow, 0.02);
  flat(new THREE.RingGeometry(SLOT_ISLAND.radius - 0.42, SLOT_ISLAND.radius - 0.36, 64), new THREE.MeshBasicMaterial({ color: 0xf75a12 }), 0.02);
  const spot = new THREE.PointLight(0xffc247, 14, 8);
  spot.position.set(SLOT_ISLAND.x, 3.4, SLOT_ISLAND.z);
  scene.add(spot);
  const title = createLabel("★ SLOTS ★", "#ffd257");
  title.scale.multiplyScalar(2.2);
  // Anders als Namensschilder soll es nicht durch alles hindurch leuchten.
  title.material.depthTest = true;
  title.position.set(SLOT_ISLAND.x, 3.3, SLOT_ISLAND.z);
  scene.add(title);
  let glowTime = 0;

  const setUnlocked = (unlocked: Unlocked = {}) => {
    unlockedNow = unlocked;
    showGates();
  };
  setUnlocked();
  // Möbel und Lampen aus dem Furniture Kit.
  for (const item of DECOR) void placeFurniture(scene, item.model, item);

  /** Beim Freischalten: Lichtsäule, Schockwellen und ein Blitz an der Tür. */
  const burst = (roomName: Room) => {
    if (calm()) return;
    const gate = GATES[roomName];
    const group = new THREE.Group();
    group.position.set(gate.x, 0, 0);
    scene.add(group);
    const glowMaterial = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beamMaterial = glowMaterial(0xffd257);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 9, 40, 1, true), beamMaterial);
    beam.position.y = 4.5;
    const flash = new THREE.PointLight(0xffd257, 0, 16);
    flash.position.set(-0.6, 1.8, 0);
    group.add(beam, flash);
    const timeline = gsap.timeline({
      onComplete: () => {
        scene.remove(group);
        beam.geometry.dispose();
        beamMaterial.dispose();
        flash.dispose();
        for (const mesh of rings) {
          mesh.geometry.dispose();
          (mesh.material as THREE.Material).dispose();
        }
      },
    });
    const rings = [0, 0.18, 0.36].map((delay, index) => {
      const material = glowMaterial(index === 1 ? 0xf75a12 : 0xffd257);
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 64), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.06;
      group.add(mesh);
      timeline.fromTo(mesh.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 9, y: 9, z: 9, duration: 1.5, ease: "power2.out" }, delay);
      timeline.fromTo(material, { opacity: 1 }, { opacity: 0, duration: 1.5, ease: "power1.in" }, delay);
      return mesh;
    });
    timeline
      .fromTo(beam.scale, { x: 0.1, z: 0.1, y: 0.2 }, { x: 1, z: 1, y: 1, duration: 0.45, ease: "back.out(2)" }, 0)
      .fromTo(beamMaterial, { opacity: 0 }, { opacity: 0.85, duration: 0.2 }, 0)
      .to(beamMaterial, { opacity: 0, duration: 1.6, ease: "power2.in" }, 0.5)
      .to(beam.scale, { x: 2.2, z: 2.2, duration: 1.8, ease: "power1.out" }, 0.45)
      .fromTo(flash, { intensity: 260 }, { intensity: 0, duration: 1.4, ease: "power3.out" }, 0);
  };

  const updateWalls = (camera: THREE.Vector3, player?: { x: number; z: number }) => {
    const secret = player !== undefined && inBackRoom(player);
    room.visible = secret;
    // Das Sonnenlicht und sein Schatten begleiten den Spieler in die hinteren Räume.
    if (player) {
      sun.position.set(player.x + 6, 12, player.z + 5);
      sun.target.position.set(player.x, 0, player.z);
    }
    // Von drinnen darf die Rückwand die Sicht nicht verstellen.
    for (const { mesh, hidden, between } of walls) {
      const across = between !== undefined && player !== undefined && (camera.x - between) * (player.x - between) < 0;
      mesh.visible = !hidden(camera) && !across && !(secret && mesh.position.z < -HALF_DEPTH);
    }
    for (const { mesh, hidden } of roomWalls) mesh.visible = !hidden(camera);
  };

  return { scene, updateWalls, setGuests, animate, setUnlocked, burst };
}
