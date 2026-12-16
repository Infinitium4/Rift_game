import type Phaser from "phaser";
import type { Fighter, Shot } from "./sim.ts";
type Ink = Phaser.GameObjects.Graphics;
function dial(g: Ink, x: number, y: number, r: number, a: number) {
  g.fillStyle(0x37146c, 0.33)
    .fillCircle(x, y, r)
    .lineStyle(3, 0xffcf61, 0.9)
    .strokeCircle(x, y, r)
    .lineStyle(2, 0xdfaaff, 0.85)
    .strokeCircle(x, y, r * 0.92);
  for (let i = 0; i < 12; i++) {
    const c = Math.cos((i * Math.PI) / 6) * r,
      s = Math.sin((i * Math.PI) / 6) * r;
    g.lineBetween(x + c * 0.78, y + s * 0.78, x + c * 0.91, y + s * 0.91);
  }
  g.lineStyle(3, 0xffeda1, 0.93)
    .lineBetween(x, y, x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76)
    .lineBetween(
      x,
      y,
      x + Math.cos(a / 12) * r * 0.53,
      y + Math.sin(a / 12) * r * 0.53,
    );
}
export function timeFx(g: Ink, p: Fighter, t: number) {
  const { x, action: a } = p,
    y = p.y - 40;
  if (p.pause) {
    const { x, y, r, left } = p.pause;
    dial(g, x, y, r, -Math.PI / 2);
    g.lineStyle(6, 0xb6fcff)
      .beginPath()
      .arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * left) / 120)
      .strokePath();
  }
  if (p.healedFx) {
    const fy = y - 48 - (42 - p.healedFx);
    g.lineStyle(5, 0x63ffb9, p.healedFx / 42)
      .lineBetween(x - 10, fy, x + 10, fy)
      .lineBetween(x, fy - 10, x, fy + 10);
  }
  if (p.stopped) dial(g, x, y, 55, -Math.PI / 2);
  if (p.hero.id !== "Albert Einstein") return;
  if (p.haste) g.lineStyle(4, 0xffdf7c).strokeEllipse(x, p.y, 85, 13);
  if (!a) return;
  const m = a.move,
    u = a.t - m.wind;
  if (m.kind === "paradox") return;
  if (m.kind === "punch") {
    if (u > 0) dial(g, x + p.dir * 59, y, 18, t * 0.5);
    return;
  }
  if (m.kind === "warp") {
    dial(g, x, y, 58, t * 0.45);
    return;
  }
  if (m.kind === "midnight") {
    if (u <= 0) g.lineStyle(3, 0xffdb94, 0.6).strokeCircle(x, y, m.range);
    return;
  }
  if (m.kind === "rewind") {
    dial(g, x, y, 68, -t * 0.22);
    return;
  }
  if (u <= 0) {
    dial(g, x, y, 24 + (20 * a.t) / m.wind, t * 0.26);
    return;
  }
  const f = u / m.time;
  const size =
    m.kind === "collapse"
      ? 1 - f * 0.8
      : m.kind === "echo"
        ? 0.4 + 0.6 * ((u % 24) / 24)
        : Math.min(1, 0.35 + u / 5);
  dial(g, x, y, m.range * size, t * 0.15);
}
export function clockShot(g: Ink, s: Shot, t: number) {
  const bomb = s.move.kind === "paradox";
  dial(
    g,
    s.x,
    s.y,
    s.move.range,
    bomb ? Math.PI * (1.5 - (2 * s.life) / s.move.time) : t * 0.4,
  );
  if (bomb)
    g.lineStyle(4, 0xffe6a3).strokeCircle(
      s.x,
      s.y,
      (s.move.range * s.life) / s.move.time,
    );
  return true;
}
