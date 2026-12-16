import type Phaser from "phaser";
import { hurtbox, meleeBox, shotBox, type Match, type Fighter } from "./sim.ts";
function state(p: Fighter) {
  if (p.dead) return "KO";
  if (p.stun) return "impact reçu";
  if (p.rescueTicks) return "retour";
  if (p.dash) return "esquive";
  if (p.action)
    return (
      p.action.move.name +
      " · " +
      (p.action.t <= p.action.move.wind ? "préparation" : "impact")
    );
  if (p.lag) return "récupération " + p.lag;
  if (!p.ground) return p.vy < 0 ? "saut" : "chute";
  return p.landing ? "réception" : p.vx ? "course" : "repos";
}
export function debug(
  g: Phaser.GameObjects.Graphics,
  m: Match,
  fps: number,
  panel: HTMLElement,
) {
  function draw(b: ReturnType<typeof meleeBox>) {
    g.lineStyle(2, 0xff2646).fillStyle(0xff2646, 0.22);
    if (b.r) g.fillCircle(b.x, b.y, b.r).strokeCircle(b.x, b.y, b.r);
    else
      g.fillRect(b.x - b.w, b.y - b.h, b.w * 2, b.h * 2).strokeRect(
        b.x - b.w,
        b.y - b.h,
        b.w * 2,
        b.h * 2,
      );
  }
  for (const s of m.shots) if (s.life) draw(shotBox(s));
  const rows = [
    Math.round(fps) + " FPS   ·   60 Hz   ·   Vx / Vy (px par pas)",
  ];
  for (const p of m.players) {
    rows.push(
      "J" +
        (p.index + 1) +
        "   " +
        p.vx.toFixed(1) +
        " / " +
        p.vy.toFixed(1) +
        "   " +
        state(p) +
        (p.combo ? " · combo" : "") +
        (p.rescueReady ? " · retour prêt" : ""),
    );
    if (p.dead) continue;
    const b = hurtbox(p);
    g.lineStyle(2, p.shield || p.hitGuard ? 0xffde37 : 0x00ffae).strokeRect(
      b.x - b.w,
      b.y - b.h,
      2 * b.w,
      2 * b.h,
    );
    const a = p.action;
    if (a && a.t > a.move.wind && !a.move.duration) draw(meleeBox(p, a.move));
  }
  panel.textContent = rows.join("\n");
}
