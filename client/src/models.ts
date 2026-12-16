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
  { x, z, width, depth, height }: { x: number; z: number; width: number; depth: number; height: number },
) {
  const model = (await loadModel(`furniture/${name}`)).scene.clone();
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = new THREE.Vector3(width / size.x, height / size.y, depth / size.z);
  const wrapper = new THREE.Group();
  model.position.set(-center.x, -bounds.min.y, -center.z);
  wrapper.add(model);
  wrapper.scale.copy(scale);
  wrapper.position.set(x, 0, z);
  scene.add(wrapper);
}
