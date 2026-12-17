// Gewinn-Animation über dem ganzen Bild: je höher der Gewinn, desto mehr passiert.
import { gsap } from "gsap";

interface Tier {
  from: number;
  power: number;
  title: string;
  /** Konfetti je Salve und Zahl der Salven. */
  pieces: number;
  bursts: number;
  seconds: number;
  /** Zusätze: wackelnde Walzen, Münzregen, Blitze, Strahlenkranz. */
  shake?: number;
  coins?: number;
  flashes?: number;
  rays?: boolean;
}

// `power` steuert Wucht, Bannergröße und Zähldauer (0 bis 6).
export const TIERS: Tier[] = [
  // Kleine Gewinne zeigen nur das Plus.
  { from: 0, power: 0, title: "Plus", pieces: 0, bursts: 0, seconds: 1.1 },
  { from: 100, power: 0, title: "Gewonnen", pieces: 20, bursts: 1, seconds: 1.3 },
  { from: 500, power: 2, title: "Stark!", pieces: 90, bursts: 2, seconds: 2.4, shake: 8, flashes: 1 },
  { from: 1000, power: 5, title: "Jackpot!", pieces: 180, bursts: 5, seconds: 4.2, shake: 16, flashes: 3, coins: 180, rays: true },
  { from: 10_000, power: 6, title: "Legendär!", pieces: 240, bursts: 12, seconds: 7, shake: 26, flashes: 6, coins: 550, rays: true },
];

export const tierFor = (win: number) => TIERS.findLastIndex((tier) => win >= tier.from);

interface Piece {
  x: number; y: number; vx: number; vy: number;
  spin: number; angle: number; size: number;
  color: string; coin: boolean; wait: number;
}

function createCelebration() {
  const root = document.createElement("div");
  root.id = "win";
  root.hidden = true;
  root.setAttribute("aria-hidden", "true");
  const flash = Object.assign(document.createElement("div"), { id: "win-flash" });
  const rays = Object.assign(document.createElement("div"), { id: "win-rays" });
  const canvas = document.createElement("canvas");
  const banner = Object.assign(document.createElement("div"), { id: "win-banner" });
  const title = document.createElement("strong");
  const amount = document.createElement("span");
  banner.append(title, amount);
  root.append(rays, canvas, banner, flash);
  document.body.append(root);

  const context = canvas.getContext("2d")!;
  let pieces: Piece[] = [];
  let timeline: gsap.core.Timeline | undefined;

  const draw = (_time: number, deltaMs: number) => {
    const delta = Math.min(deltaMs, 50) / 1000;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const piece of pieces) {
      if ((piece.wait -= delta) > 0) continue;
      piece.vy += 900 * delta;
      if (!piece.coin) piece.vx *= 1 - 1.2 * delta;
      // Konfetti segelt, Münzen fallen schnell.
      if (!piece.coin) piece.vy = Math.min(piece.vy, 220);
      piece.x += piece.vx * delta;
      piece.y += piece.vy * delta;
      piece.angle += piece.spin * delta;
      context.save();
      context.translate(piece.x, piece.y);
      context.fillStyle = piece.color;
      if (piece.coin) {
        context.beginPath();
        // Die schmaler werdende Ellipse sieht wie eine sich drehende Münze aus.
        context.ellipse(0, 0, piece.size * Math.max(0.15, Math.abs(Math.cos(piece.angle))), piece.size, 0, 0, Math.PI * 2);
        context.fill();
      } else {
        context.rotate(piece.angle);
        context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      }
      context.restore();
    }
    pieces = pieces.filter((piece) => piece.y < canvas.height + 30);
  };

  let shaken: HTMLElement = root;
  const stop = () => {
    timeline?.kill();
    timeline = undefined;
    gsap.ticker.remove(draw);
    gsap.set(shaken, { x: 0, y: 0 });
    pieces = [];
    root.hidden = true;
  };

  /** `headline` ersetzt Titel und Betrag, etwa bei Meilensteinen. */
  const play = (win: number, times: number, target: HTMLElement, headline?: [string, string]) => {
    stop();
    shaken = target;
    const level = tierFor(win);
    const tier = TIERS[level];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.hidden = false;
    root.dataset.level = String(tier.power);
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    title.textContent = times > 1 ? `${tier.title} ${times.toLocaleString("de-DE")}×` : tier.title;
    amount.textContent = `+${win.toLocaleString("de-DE")}`;
    if (headline) [title.textContent, amount.textContent] = headline;
    rays.hidden = still || !tier.rays;
    gsap.set(flash, { opacity: 0 });
    timeline = gsap.timeline({ onComplete: stop });
    if (still) {
      timeline.to({}, { duration: tier.seconds });
      return;
    }

    const style = getComputedStyle(root);
    const colors = ["--color-accent", "--color-accent-2", "--color-crt-r", "--color-crt-b", "--color-crt-c", "--color-ink"]
      .map((name) => style.getPropertyValue(name));
    const gold = style.getPropertyValue("--color-coin");
    for (let burst = 0; burst < tier.bursts; burst++) {
      // Die erste Salve kommt aus der Mitte, weitere von wechselnden Stellen.
      const x = canvas.width * (burst ? 0.1 + Math.random() * 0.8 : 0.5);
      const y = canvas.height * (burst ? 0.15 + Math.random() * 0.4 : 0.45);
      for (let i = 0; i < tier.pieces; i++) {
        const direction = Math.random() * Math.PI * 2;
        const force = 150 + Math.random() * (350 + tier.power * 90);
        pieces.push({
          x, y, vx: Math.cos(direction) * force, vy: Math.sin(direction) * force - 250,
          angle: direction, spin: (Math.random() - 0.5) * 14, size: 7 + Math.random() * 9,
          color: colors[i % colors.length], coin: false, wait: burst * 0.35,
        });
      }
    }
    for (let i = 0; i < (tier.coins ?? 0); i++) {
      pieces.push({
        x: Math.random() * canvas.width, y: -20, vx: 0, vy: Math.random() * 200,
        angle: Math.random() * 6, spin: 6 + Math.random() * 6, size: 9 + Math.random() * 9,
        color: gold, coin: true, wait: Math.random() * tier.seconds * 0.6,
      });
    }
    gsap.ticker.add(draw);

    const counter = { value: 0 };
    const count = () => {
      if (!headline) amount.textContent = `+${Math.round(counter.value).toLocaleString("de-DE")}`;
    };
    timeline
      .fromTo(banner, { scale: 0.2, opacity: 0 }, { scale: 1 + tier.power * 0.07, opacity: 1, duration: 0.45, ease: "back.out(2)" }, 0)
      .to(counter, {
        value: win, duration: Math.min(0.3 + tier.power * 0.3, 2.5), ease: "power2.out",
        onUpdate: count,
      }, 0)
      .to(banner, { opacity: 0, duration: 0.3 }, tier.seconds - 0.3);
    if (tier.power >= 5) {
      timeline.to(title, { scale: 1.18, duration: 0.3, yoyo: true, repeat: Math.floor(tier.seconds / 0.3) - 3 }, 0.45);
    }
    if (tier.shake) {
      timeline.fromTo(shaken, { x: -tier.shake }, { x: tier.shake, duration: 0.06, yoyo: true, repeat: 5 + tier.power * 3 }, 0)
        .set(shaken, { x: 0 });
    }
    // Höchstens zwei Blitze pro Sekunde.
    for (let i = 0; i < (tier.flashes ?? 0); i++) {
      timeline.fromTo(flash, { opacity: 0.45 }, { opacity: 0, duration: 0.4, immediateRender: false }, i * 0.55);
    }
    if (tier.rays) timeline.fromTo(rays, { rotation: 0, opacity: 0 }, { rotation: 25 * tier.seconds, opacity: 1, duration: tier.seconds, ease: "none" }, 0);
  };

  return { play, stop };
}

let shared: ReturnType<typeof createCelebration> | undefined;
/** Alle Fenster teilen sich eine Animation. */
export const celebration = () => (shared ??= createCelebration());
