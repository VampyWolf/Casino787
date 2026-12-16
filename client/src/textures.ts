// Selbst gezeichnete Muster für Teppich und Wände.
import * as THREE from "three";

function pattern(size: number, repeatX: number, repeatY: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  return texture;
}

/** Roter Casinoteppich mit goldenen Rauten. */
export const carpet = (repeatX: number, repeatY: number) =>
  pattern(256, repeatX, repeatY, (context) => {
    context.fillStyle = "#6a1c28";
    context.fillRect(0, 0, 256, 256);
    const diamond = (x: number, y: number, radius: number) => {
      context.beginPath();
      context.moveTo(x, y - radius);
      context.lineTo(x + radius, y);
      context.lineTo(x, y + radius);
      context.lineTo(x - radius, y);
      context.closePath();
    };
    context.strokeStyle = "#b9873e";
    context.lineWidth = 5;
    diamond(128, 128, 126);
    context.stroke();
    context.fillStyle = "#4c1220";
    diamond(128, 128, 70);
    context.fill();
    context.stroke();
    context.fillStyle = "#b9873e";
    for (const [x, y] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) {
      diamond(x, y, 16);
      context.fill();
    }
  });

/** Dunkle Holzvertäfelung unten, gestreifte Tapete oben. */
export const wallpaper = (repeatX: number) =>
  pattern(256, repeatX, 1, (context) => {
    context.fillStyle = "#2f2233";
    context.fillRect(0, 0, 256, 256);
    context.fillStyle = "#3a2a40";
    for (let x = 0; x < 256; x += 64) context.fillRect(x, 0, 32, 256);
    context.fillStyle = "#4a2c1d";
    context.fillRect(0, 160, 256, 96);
    context.strokeStyle = "#2b180f";
    context.lineWidth = 6;
    for (let x = 8; x < 256; x += 64) context.strokeRect(x, 176, 48, 68);
    context.fillStyle = "#b9873e";
    context.fillRect(0, 154, 256, 8);
  });
