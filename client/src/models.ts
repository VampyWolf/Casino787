// Lädt die Modelle aus public/models (Kenney, CC0). Jede Datei wird nur einmal geholt.
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();

export function loadModel(path: string) {
  let entry = cache.get(path);
  if (!entry) {
    entry = loader.loadAsync(`${import.meta.env.BASE_URL}models/${path}.glb`).then((gltf) => {
      gltf.scene.traverse((object) => {
        if (object instanceof THREE.Mesh) object.castShadow = object.receiveShadow = true;
      });
      return gltf;
    });
    cache.set(path, entry);
  }
  return entry;
}

/** Stellt ein Möbelstück so hin, dass es genau den Kasten (Mitte x/z, Maße) ausfüllt. */
export async function placeFurniture(
  scene: THREE.Scene, name: string,
  { x, z, width, depth, height, turn = 0, y = 0, tint }: { x: number; z: number; width: number; depth: number; height: number; turn?: number; y?: number; tint?: number },
) {
  const model = (await loadModel(`furniture/${name}`)).scene.clone();
  // Die Kenney-Farben sind knallig, mit `tint` passen sie besser zu Teppich und Tapete.
  if (tint !== undefined) {
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const tinted = (object.material as THREE.MeshStandardMaterial).clone();
      tinted.color.multiply(new THREE.Color(tint));
      object.material = tinted;
    });
  }
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = new THREE.Vector3(width / size.x, height / size.y, depth / size.z);
  const wrapper = new THREE.Group();
  model.position.set(-center.x, -bounds.min.y, -center.z);
  wrapper.add(model);
  wrapper.scale.copy(scale);
  // Gedreht wird in einer Hülle außen, damit Breite und Tiefe vor dem Drehen gelten.
  const outer = new THREE.Group();
  outer.add(wrapper);
  outer.rotation.y = turn;
  outer.position.set(x, y, z);
  scene.add(outer);
  return outer;
}
