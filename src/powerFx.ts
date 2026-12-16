import { timeFx, clockShot } from "./clockFx.ts";
import { electric, device } from "./electricFx.ts";
import type Phaser from "phaser";
import type { Fighter, Shot } from "./sim.ts";
type Ink = Phaser.GameObjects.Graphics;
export function powerFx(g: Ink, p: Fighter, t: number) {
  timeFx(g, p, t);
  if (p.hero.id === "Nikola Tesla") electric(g, p, t);
  const x = p.x,
    y = p.y - 42,
    c = p.hero.color,
    d = p.dir,
    a = p.action;
  if (p.burn)
    for (let i = 0; i < 5; i++) {
      const bx = x - 24 + i * 12;
      g.fillStyle(i % 2 ? 0xff4626 : 0xffb226, 0.8).fillTriangle(
        bx - 7,
        y + 35,
        bx + 7,
        y + 35,
        bx + 4,
        y + 12 + Math.sin(t * 0.21 + i) * 12,
      );
    }
  if (p.explosion)
    g.lineStyle(7, 0xff9a22, p.explosion / 15).strokeCircle(
      x,
      y,
      100 - 6 * p.explosion,
    );
  if (p.fury || p.empowered)
    g.lineStyle(3, p.fury ? 0xc668ff : 0xffcd46, 0.8).strokeEllipse(
      x,
      p.y,
      86,
      17,
    );
  if (p.impactWave)
    g.lineStyle(5, c, p.impactWave / 110).strokeEllipse(
      x,
      p.y - 5,
      238 - 2 * p.impactWave,
      23,
    );
  if (p.counter)
    g.lineStyle(6, 0xffffff, p.counter / 12).lineBetween(
      x - d * 68,
      y + 37,
      x + d * 114,
      y - 57,
    );
  if (!a) return;
  const k = a.move.kind,
    r = a.move.range,
    u = a.t - a.move.wind;
  if (u < 0) return;
  switch (k) {
    case "parry":
      g.lineStyle(4, c)
        .strokeCircle(x, y, 54)
        .fillStyle(c, 0.23)
        .fillCircle(x, y, 54);
      g.lineStyle(6, 0xffffff).lineBetween(
        x + d * 40,
        y - 42,
        x + d * 40,
        y + 42,
      );
      break;
    case "dive":
      for (let i = -1; i <= 1; i++)
        g.fillStyle(c, 0.8).fillTriangle(
          x + 22 * i,
          y - 72,
          x + 22 * i - 10,
          y,
          x,
          y + 58,
        );
      break;
    case "execute":
      for (const v of [-1, 1])
        g.lineStyle(9, c)
          .lineBetween(x, y + v * 45, x + r * d, y - v * 48)
          .lineStyle(3, 0xffffff)
          .lineBetween(x, y + v * 45, x + r * d, y - v * 48);
      break;
    case "dance":
      for (let j = 0; j < 3; j++) {
        const angle = j * 2 + t * 0.45;
        g.lineStyle(6, j === 1 ? 0xffffff : c, 0.8)
          .beginPath()
          .arc(x + d * 25, y, r * 0.79, angle, angle + 1.6)
          .strokePath();
      }
      break;
  }
}
export function shotFx(g: Ink, s: Shot, t: number) {
  if (s.owner.hero.id === "Albert Einstein") return clockShot(g, s, t);
  if (s.owner.hero.id === "Nikola Tesla") return device(g, s, t);
  const { x, y, move: m } = s,
    d = Math.sign(s.vx);
  if (s.owner.hero.id === "Karl Marx") {
    if (m.kind === "wall") {
      g.fillStyle(0x591831).fillRect(x - m.range, y - 98, m.range * 2, 196);
      for (let row = 0; row < 10; row++) {
        const yy = y - 95 + row * 19;
        g.fillStyle(0xb72d34).fillRect(
          x - m.range + 2,
          yy,
          m.range * 2 - 4,
          17,
        );
        g.fillStyle(0x54172a).fillRect(x + (row % 2 ? 7 : -9), yy, 3, 17);
        g.fillStyle(0xffcd48).fillRect(x - 4, yy + 4, 7, 9);
      }
      for (let j = 0; j < 3; j++)
        g.fillStyle(0x51304d, 0.4).fillCircle(
          x + Math.sin(j + t * 0.09) * 9,
          y - 104 - j * 10,
          8 + j * 3,
        );
      return true;
    }
    if (m.kind === "march") {
      for (let i = -2; i <= 2; i++) {
        const cx = x + i * 28,
          cy = y + Math.sin(i + t * 0.38) * 4;
        g.fillStyle(0x7d162e)
          .fillCircle(cx, cy - 23, 11)
          .fillRoundedRect(cx - 13, cy - 14, 26, 48, 7);
        g.lineStyle(3, 0xffbd4b).lineBetween(cx, cy, cx + d * 20, cy - 30);
        if (i % 2 === 0) {
          g.lineBetween(cx, cy, cx, cy - 67);
          g.fillStyle(0xf2272e).fillTriangle(
            cx,
            cy - 67,
            cx,
            cy - 39,
            cx - d * 41,
            cy - 55 + Math.sin(t * 0.3) * 5,
          );
        }
      }
      return true;
    }
    if (m.kind === "shot" || m.kind === "ghost") {
      const r = m.range;
      g.fillStyle(0xffc752, 0.35).fillTriangle(
        x,
        y - r,
        x,
        y + r,
        x - 5 * r * d,
        y,
      );
      g.fillStyle(0xffedc4).fillRoundedRect(
        x - r,
        y - r * 0.75,
        r * 2,
        r * 1.5,
        3,
      );
      for (let i = -1; i < 2; i++)
        g.lineStyle(2, i === -1 ? 0xce2939 : 0x75463b).lineBetween(
          x - r * 0.7,
          y + i * 5,
          x + r * 0.7,
          y + i * 5,
        );
      return true;
    }
  }
  switch (m.kind) {
    case "ghost":
      g.fillStyle(0x66eaff, 0.6).fillTriangle(
        x - d * 54,
        y - 13,
        x - d * 54,
        y + 13,
        x + d * 19,
        y,
      );
      g.lineStyle(4, 0xedffff).lineBetween(x - d * 21, y, x + d * 18, y);
      return true;
    default:
      return false;
  }
}
