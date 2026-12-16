import type Phaser from "phaser";
import type { Fighter, Shot } from "./sim.ts";
type Ink = Phaser.GameObjects.Graphics;
const blue = 0x40baff,
  white = 0xeaffff;
function bolt(g: Ink, x: number, y: number, X: number, Y: number, t: number) {
  const dx = X - x,
    dy = Y - y,
    len = Math.max(1, Math.hypot(dx, dy)),
    n = Math.ceil(len / 16);
  g.beginPath().moveTo(x, y);
  for (let i = 1; i < n; i++) {
    const offset = (9 * Math.sin(i * 37 + Math.floor(t / 2) * 7)) / len;
    g.lineTo(x + (dx * i) / n + dy * offset, y + (dy * i) / n - dx * offset);
  }
  g.lineTo(X, Y)
    .lineStyle(8, blue, 0.48)
    .strokePath()
    .lineStyle(2, white)
    .strokePath();
}
export function electric(g: Ink, p: Fighter, t: number) {
  const { x, dir: d, action: a } = p,
    y = p.y - 42;
  if (p.magnet)
    g.lineStyle(3, blue, 0.65)
      .strokeCircle(x, y, 105)
      .strokeEllipse(x, y, 210, 35);
  if (p.charge)
    for (const side of [-1, 1])
      bolt(g, x + side * 30, y + 38, x + side * 42, y - 52, t);
  if (!a) return;
  const { kind: k, range: r, wind, time } = a.move,
    u = a.t - wind;
  if (k === "thunder") {
    g.fillStyle(blue, u <= 0 ? 0.17 : 0.48).fillRect(
      p.strikeX - r,
      -200,
      r * 2,
      1100,
    );
    if (u > 0) bolt(g, p.strikeX, -200, p.strikeX, 900, t);
    return;
  }
  if (u <= 0) return;
  if (k === "arc") bolt(g, x + 30 * d, y, x + d * r, y, t);
  if (k === "ion") bolt(g, x - 145 * d, y + 16, x + d * r, y, t);
  if (k === "emp" || k === "magnet" || k === "charge") {
    g.lineStyle(5, white, 1 - u / time).strokeCircle(
      x,
      y,
      k === "charge" ? r * (1 - u / time) : r * Math.sqrt(u / time),
    );
    g.fillStyle(blue, 0.17).fillCircle(x, y, r);
  }
  if (k === "tempest") {
    g.lineStyle(3, blue, 0.6).strokeCircle(x, y, r);
    for (let i = 0; i < 5; i++) {
      const angle = t * 0.065 + i * Math.PI * 0.4;
      bolt(g, x, y, x + r * Math.cos(angle), y + r * Math.sin(angle), t + i);
    }
  }
}
export function device(g: Ink, s: Shot, t: number) {
  const { x, y, move: m } = s,
    r = m.range;
  if (m.kind === "shot") {
    bolt(g, x, y, x - s.vx * 4, y, t);
    g.fillStyle(blue)
      .fillCircle(x, y, r)
      .fillStyle(white)
      .fillCircle(x, y, r * 0.65);
    return true;
  }
  if (m.kind === "coil") {
    g.lineStyle(2, blue, 0.3).strokeCircle(x, y, r);
    g.fillStyle(0x182853)
      .fillRoundedRect(x - 9, y, 18, 35, 4)
      .fillEllipse(x, y + 33, 48, 12);
    for (let j = 1; j <= 4; j++)
      g.fillStyle(0xffb450).fillEllipse(x, y + j * 6, 28, 4);
    g.fillStyle(blue, 0.5)
      .fillCircle(x, y, 21 + 3 * Math.sin(t * 0.3))
      .fillStyle(white)
      .fillCircle(x, y, 12);
    if (s.zap && (m.time - s.life - 1) % m.interval! < 8)
      bolt(g, x, y, s.zap.x, s.zap.y - 38, t);
    return true;
  }
  if (m.kind === "cage") {
    g.lineStyle(3, blue).strokeCircle(x, y, r);
    for (let i = -2; i <= 2; i++) {
      const dx = i * r * 0.4,
        h = Math.sqrt(r * r - dx * dx);
      bolt(g, x + dx, y - h, x + dx, y + h, t + i);
    }
    return true;
  }
  if (m.kind === "vortex") {
    g.fillStyle(0x6220da, 0.21)
      .fillCircle(x, y, r)
      .fillStyle(0x140d32)
      .fillCircle(x, y, 33);
    for (let i = 0; i < 4; i++) {
      const a = t * 0.12 + (i * Math.PI) / 2;
      g.lineStyle(5, 0xc573ff)
        .beginPath()
        .arc(x, y, 35 + i * 28, a, a + 3)
        .strokePath();
    }
    g.lineStyle(3, white).strokeCircle(x, y, (r * s.life) / m.time);
    return true;
  }
  return false;
}
