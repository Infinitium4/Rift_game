import type Phaser from "phaser";
import type { Fighter, Shot } from "./sim.ts";

// Tight atlas bounds keep neighbouring trails out of each effect.
const cuts = [
  [0, 90, 410, 238],
  [414, 35, 428, 316],
  [901, 0, 320, 399],
  [0, 418, 402, 411],
  [416, 523, 423, 280],
  [841, 431, 413, 377],
  [0, 834, 410, 420],
  [413, 839, 425, 415],
  [844, 833, 410, 421],
];
export class Inferno {
  private pool: Phaser.GameObjects.Image[] = [];
  private used = 0;
  constructor(private scene: Phaser.Scene) {
    const tex = scene.textures.get("inferno");
    cuts.forEach(([x, y, w, h], i) => tex.add(String(i), 0, x, y, w, h));
  }
  clear() {
    while (this.used) this.pool[--this.used].setVisible(false);
  }
  private stamp(
    index: number,
    x: number,
    y: number,
    w: number,
    h: number,
    alpha = 1,
    angle = 0,
    flip = false,
  ) {
    const i = this.used++;
    const sprite = (this.pool[i] ??= this.scene.add.image(0, 0, "inferno"));
    sprite
      .setFrame(String(index))
      .setVisible(true)
      .setPosition(x, y)
      .setDisplaySize(w, h)
      .setAlpha(alpha)
      .setRotation(angle)
      .setFlipX(flip);
  }
  shot(s: Shot, t: number) {
    const { x, y, move: m } = s,
      r = m.range,
      d = Math.sign(s.vx);
    const wave = Math.sin(t * 0.38 + x * 0.04);
    switch (m.kind) {
      case "shot":
        this.stamp(
          0,
          x - d * r * 1.6,
          y,
          r * 5.7,
          r * (2.9 + 0.16 * wave),
          1,
          0,
          d < 0,
        );
        break;
      case "dragon":
        this.stamp(
          1,
          x - d * r,
          y,
          5.6 * r,
          r * (3.25 + 0.22 * wave),
          1,
          0.05 * wave,
          d < 0,
        );
        break;
      case "rain":
        this.stamp(2, x, y - 1.42 * r, 3.3 * r, 5.2 * r, 1, 0.04 * wave);
        break;
      case "wall": {
        const height = 211 + wave * 11;
        this.stamp(
          3,
          x,
          y + 98 - height / 2,
          2.7 * r,
          height,
          Math.min(1, s.life / 12),
          0,
          t % 16 < 8,
        );
        break;
      }
      case "fire": {
        const height = 104 + wave * 9;
        this.stamp(
          4,
          x,
          y + 36 - height / 2,
          2.25 * r,
          height,
          Math.min(1, s.life / 14),
        );
        this.stamp(
          4,
          x + wave * 6,
          y + 5,
          1.9 * r,
          65 - wave * 10,
          0.69,
          0,
          true,
        );
        break;
      }
      default:
        return false;
    }
    return true;
  }
  cast(p: Fighter, t: number, g: Phaser.GameObjects.Graphics) {
    const { action: a, x, dir: d } = p,
      y = p.y - 42;
    if (p.phoenix)
      this.stamp(5, x, y - 23, 197, 135 + 22 * Math.sin(t * 0.19), 0.92);
    if (!a) return;
    const m = a.move,
      r = m.range,
      u = a.t - m.wind,
      charge = a.t / m.wind;
    if (m.kind === "rift") {
      if (u <= 0) {
        g.fillStyle(0x56eaff, 0.08 + 0.14 * charge).fillRect(
          x + Math.min(0, d * r),
          y - 68,
          r,
          136,
        );
        return;
      }
      const second = u > m.interval!,
        f = (u - (second ? m.interval! : 0)) / 12;
      if (f <= 1)
        this.stamp(
          8,
          x + d * r * 0.47,
          y,
          r * 1.16,
          166,
          1 - f * f,
          d * (second ? -0.11 : 0.11),
          d < 0,
        );
      return;
    }
    if (p.hero.id !== "Blaze") return;
    if (u <= 0) {
      if (m.kind === "titan" || m.kind === "solar") {
        const size = 30 + charge * (m.kind === "titan" ? 150 : 65);
        g.lineStyle(3, 0xff9834, 0.45 + charge * 0.5).strokeCircle(x, y, r);
        this.stamp(6, x, y - 86, size, size, 1, t * 0.11);
        this.stamp(7, x, y - 86, size * 0.64, size * 0.64, 0.9, -t * 0.04);
      } else
        this.stamp(0, x + d * 44, y, 48 * charge, 28 * charge, 0.95, 0, d < 0);
      return;
    }
    const f = u / m.time,
      fade = Math.min(1, (1 - f) * 2.5);
    if (m.kind === "rise") this.stamp(3, x, y + 72, 102, 191, fade, Math.PI);
    if (m.kind === "blink")
      this.stamp(0, x - d * 103, y, 265, 90, fade, 0, d < 0);
    if (m.kind === "rain")
      this.stamp(6, x, y - 80, 132, 48, 0.85, 0.08 * Math.sin(t * 0.15));
    if (
      m.kind === "blast" ||
      m.kind === "blink" ||
      m.kind === "solar" ||
      m.kind === "titan"
    ) {
      const titan = m.kind === "titan",
        size = r * 2.15 * Math.min(1, Math.sqrt(u / (titan ? 8 : 5)));
      this.stamp(
        7,
        x,
        y,
        size * (titan ? 1 : 0.82),
        size * (titan ? 1 : 0.82),
        fade * (1 - f) * 0.94,
      );
      this.stamp(6, x, y, size, size, fade, t * 0.035);
      if (titan) {
        const radius = size * 0.48;
        g.lineStyle(6, 0xffefac, fade * 0.7).strokeCircle(x, y, radius);
        for (let i = 0; i < 32; i++) {
          const a = i * 2.4,
            distance = radius * (0.54 + 0.35 * Math.sin(i * 37) + f * 0.27);
          const dx = Math.cos(a),
            dy = Math.sin(a);
          g.lineStyle((i % 3) + 1, 0xffefb5, fade * 0.8).lineBetween(
            x + dx * distance,
            y + dy * distance,
            x + dx * (distance + 14 + i),
            y + dy * (distance + 14 + i),
          );
        }
      }
    }
  }
}
