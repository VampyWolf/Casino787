import * as THREE from "three";

/** Platzhalterfigur: Kapsel mit Visier (zeigt die Blickrichtung) und Namensschild. */
export function createAvatar(name: string, color: number) {
  // Spieler und Gäste an den Tischen sehen gleich aus, nur die Farbe unterscheidet sie.
  const group = new THREE.Group();

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.8, 4, 16), new THREE.MeshStandardMaterial({ color }));
  body.position.y = 0.75;
  body.castShadow = true;

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.16, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x14100f, roughness: 0.3 }),
  );
  visor.position.set(0, 1.15, 0.28);

  const label = createLabel(name);
  label.position.y = 1.9;

  group.add(body, visor, label);

  const dispose = () => {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
        (object.material as THREE.SpriteMaterial).map?.dispose();
        (object.material as THREE.Material).dispose();
      }
    });
    group.removeFromParent();
  };

  return { group, dispose };
}

function createLabel(text: string) {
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
  context.fillStyle = "#f4ede4";
  context.fillText(text, 256, 48, 500);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(2, 0.375, 1);
  return sprite;
}
