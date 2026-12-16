import * as THREE from "three";
import { HALF_DEPTH, HALF_WIDTH, OBSTACLES } from "../../shared/world.ts";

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

  const furniture = new THREE.MeshStandardMaterial({ color: 0x1f6b4a, roughness: 0.8 });
  for (const box of OBSTACLES) addBox(box.width, box.height, box.depth, box.x, box.z, furniture);

  const updateWalls = (camera: THREE.Vector3) => {
    for (const { mesh, hidden } of walls) mesh.visible = !hidden(camera);
  };

  return { scene, updateWalls };
}
