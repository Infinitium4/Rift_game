import {
  kirkCells,
  empireCells,
  einsteinCells,
  teslaCells,
  marxCells,
} from "./frames.ts";
import Phaser from "phaser";
import type { Fighter } from "./sim.ts";

const heights = [
  96, 96, 79, 88, 97, 100, 72, 71, 91, 92, 93, 105, 73, 113, 88, 107,
];
export function animate(
  f: Phaser.GameObjects.Image,
  p: Fighter,
  t: number,
  endTime: number,
  dt: number,
) {
  const a = p.action,
    d = p.dir,
    running = p.ground && Math.abs(p.vx) > 1;
  let frame = 0,
    tilt = 0,
    dx = 0,
    dy = 0,
    squash = 0,
    alpha = p.shield ? 0.72 : 1;
  if (p.dead) {
    const age = 70 - p.dead + endTime;
    if (age > 27) {
      f.setVisible(false);
      return;
    }
    frame = 9;
    tilt = -age * 0.17;
    dy = -age * 5;
    alpha = 1 - age / 28;
  } else if (p.stun) {
    frame = 8;
    tilt = -p.stun * 0.018;
  } else if (p.dash) {
    frame = 7;
    tilt = p.vx ? 0.1 : Math.PI * 2 * (1 - p.dash / 10);
    alpha = 0.6;
  } else if (a) {
    const k = a.move.pose ?? p.hero.moves.indexOf(a.move);
    const phase = a.t - a.move.wind;
    if (phase < 0) {
      frame = k === 1 || k === 5 ? 11 : 6;
      tilt = -0.14;
      dx = -6;
    } else {
      frame = 10 + k;
      const u = Math.min(
        1,
        phase /
          (a.move.kind === "shot" || a.move.kind === "fire" ? 9 : a.move.time),
      );
      const swing = Math.sin(u * Math.PI);
      switch (k) {
        case 0:
          dx = 13 * swing;
          tilt = 0.12 * swing;
          break;
        case 1:
          if (p.hero.id === "Kael") {
            frame = 10;
            dx = 21 * swing;
            tilt = (u - 0.5) * 0.8;
          } else squash = -0.12 * swing;
          break;
        case 2:
          dx = 12 * swing;
          tilt = 0.09 * swing;
          break;
        case 3:
          tilt = -0.24 * (1 - u);
          dy = -7 * swing;
          break;
        case 4:
          tilt = 0.16 * swing;
          dx = 9 * swing;
          break;
        case 6:
          tilt = 0.09 * Math.sin(phase * 0.4);
          dy = -4 * swing;
          break;
        case 7:
          dy = 8 * swing;
          alpha = p.hero.id === "Blaze" ? 0.45 + 0.5 * swing : 1;
          break;
        case 8:
          dx = 9 * Math.sin(phase * 0.44);
          tilt = -0.08;
          break;
        case 9:
          dy = -15 * swing;
          tilt = 0.26 * (u - 0.5);
          break;
        case 10:
          tilt = 0.21 * Math.sin(phase * 0.45);
          dy = -9 * swing;
          break;
        case 5:
          dy = -8 * Math.abs(Math.sin(phase * 0.16));
          tilt = 0.13 * Math.sin(phase * 0.33);
      }
    }
  } else if (!p.ground) {
    frame = p.vy < 0 ? 4 : 5;
    tilt = p.vy * 0.009;
  } else if (p.landing) {
    frame = 6;
    squash = (0.13 * p.landing) / 6;
  } else if (running) {
    frame = 2 + (Math.floor(t / 5) % 2);
    dy = -Math.abs(Math.sin((t * Math.PI) / 10)) * 6;
  } else {
    frame = Math.floor(t / 32) % 2;
    squash = 0.02 * Math.sin((t * Math.PI) / 32);
  }
  const marx = p.hero.id === "Karl Marx";
  const tesla = p.hero.id === "Nikola Tesla";
  const clock = p.hero.id === "Albert Einstein";
  const imperial = p.hero.id === "Napoléon";
  const voice = p.hero.id === "Charlie Kirk";
  const special =
    !voice && !imperial && !clock && !tesla && !marx && frame >= 16;
  const key = special ? "powers" : p.hero.id;
  const cell = voice
    ? kirkCells[frame]
    : imperial
      ? empireCells[frame]
      : clock
        ? einsteinCells[frame]
        : tesla
          ? teslaCells[frame]
          : marx
            ? marxCells[frame]
            : special
              ? frame - 16 + (p.hero.id === "Kael" ? 0 : 5)
              : frame;
  if (f.texture.key !== key || f.frame.name !== String(cell))
    f.setTexture(key, String(cell));
  const blend = 1 - Math.exp(-dt * 0.105);
  const height =
    (voice || imperial || clock || tesla
      ? frame >= 10
        ? 110
        : 94
      : marx
        ? [3, 9].includes(cell)
          ? 116
          : frame === 6
            ? 79
            : 92
        : special
          ? 120
          : heights[frame]) *
    (1 - squash);
  const scale = Math.min(height / f.height, 155 / f.width);
  f.setVisible(true)
    .setFlipX(d < 0)
    .setAlpha(alpha)
    .setPosition(p.x + dx * d, p.y - 48 + dy)
    .setOrigin(0.5, 1 - 48 / (scale * f.height))
    .setScale(scale * (1 + squash), scale)
    .setRotation(
      Phaser.Math.Angle.RotateTo(f.rotation, d * tilt, blend * 0.68),
    );
  if (p.stun && t % 4 < 2) f.setTintFill(0xffffff);
  else f.clearTint();
}
