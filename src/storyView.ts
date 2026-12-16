import Phaser from "phaser";
import type { Story } from "./story.ts";
import type { Fighter } from "./sim.ts";

export function automaton(f: Phaser.GameObjects.Image, p: Fighter, t: number) {
  const kind = ["Piston", "Bobine", "Contremaître"].indexOf(p.hero.id);
  if (kind < 0) return false;
  f.setVisible(!p.dead);
  if (!p.dead) {
    const size = [92, 96, 141][kind],
      stride = Math.sin(t * 0.28),
      casting = p.action && p.action.t >= p.action.move.wind;
    f.setTexture("bots", kind)
      .setOrigin(0.5, 0.96)
      .setFlipX(p.dir > 0)
      .setAlpha(1)
      .setDisplaySize(size, size)
      .setPosition(
        p.x + (casting ? p.dir * 13 : 0),
        p.y - (p.vx ? Math.abs(stride) * 6 : 0),
      )
      .setRotation(
        p.stun ? -0.23 * p.dir : casting ? p.dir * 0.22 : stride * 0.035,
      );
    if (p.stun) f.setTintFill(0xffffff);
    else if (p.action && !casting) f.setTint(0xff9b75);
    else f.clearTint();
  }
  return true;
}
export class StoryView {
  root: Phaser.GameObjects.Container;
  private fx: Phaser.GameObjects.Graphics;
  private factory: Phaser.GameObjects.Graphics;
  private center = 640;
  private cy = 360;
  constructor(
    scene: Phaser.Scene,
    private run: Story,
  ) {
    const map = run.map;
    this.root = scene.add.container(0, 0).setDepth(-1);
    const layer = () => {
      const g = scene.add.graphics();
      this.root.add(g);
      return g;
    };
    this.factory = layer();
    const g = layer();
    for (const p of map.platforms) {
      const l = p.x - p.w / 2,
        y = p.y,
        h = p.solid ? 150 : 31;
      g.fillStyle(0x28213c).fillRoundedRect(l, y, p.w, h, 6);
      for (let x = l; x < l + p.w - 30; x += 52) {
        g.fillStyle(0x54475a).fillRect(
          x + 2,
          y + 5,
          Math.min(49, l + p.w - x - 2),
          h - 12,
        );
        g.fillStyle(0xba7555).fillCircle(x + 10, y + 17, 4);
        if (p.solid) {
          g.fillStyle(0x302a41).fillRoundedRect(x + 6, y + 36, 39, 110, 12);
          g.fillStyle(0x885341).fillRect(x + 12, y + 42, 26, 4);
        }
      }
      g.fillStyle(0x99533c)
        .fillRect(l, y, p.w, 10)
        .fillStyle(0xffc66a)
        .fillRect(l, y, p.w, 4);
      if (p.solid) {
        for (let n = 0; n < 10; n++) {
          const x = l + 40 + ((n * 177) % Math.max(1, p.w - 75));
          g.fillStyle(0x204e46).fillEllipse(x, y + 7, 53, 13);
          for (let j = 0; j < 8; j++) {
            g.fillStyle(j % 2 ? 0x4c9447 : 0x90ba43).fillEllipse(
              x - 21 + j * 6,
              y + 5 + Math.sin(j) * 4,
              12,
              8,
            );
            g.fillStyle(j % 2 ? 0x2d764b : 0x417941).fillEllipse(
              x + Math.cos(j) * 3,
              y + 10 + j * 5,
              10,
              9,
            );
          }
        }
        g.fillStyle(0x392239)
          .fillRect(l, y + 68, p.w, 26)
          .fillStyle(0xbb6845)
          .fillRect(l, y + 71, p.w, 16)
          .fillStyle(0xfaa563)
          .fillRect(l, y + 73, p.w, 4);
        for (let x = l + 40; x < l + p.w - 28; x += 174)
          g.fillStyle(0x432836)
            .fillRoundedRect(x, y + 64, 24, 34, 4)
            .fillStyle(0xf0a255)
            .fillRect(x + 5, y + 65, 4, 30);
      } else {
        const rock = scene.add
          .image(p.x, p.y - 2, "rock")
          .setOrigin(0.5, 0.415)
          .setDisplaySize(p.w, 139);
        this.root.add(rock);
      }
    }
    for (const o of map.obstacles) {
      const l = o.x - o.w / 2;
      g.fillStyle(0x392235).fillRoundedRect(l, o.y, o.w, 610 - o.y, 6);
      g.fillStyle(0xa45438).fillRect(l + 6, o.y + 6, o.w - 12, 598 - o.y);
      g.lineStyle(7, 0xf5ae63)
        .lineBetween(l + 7, o.y + 8, l + o.w - 7, 601)
        .lineBetween(l + o.w - 7, o.y + 8, l + 7, 601);
    }
    for (const s of map.secrets) {
      g.fillStyle(0x25424b).fillRoundedRect(s.x - 40, s.y - 106, 80, 106, 32);
      g.fillStyle(0x162438).fillRoundedRect(s.x - 30, s.y - 96, 60, 101, 28);
      for (let i = 0; i < 24; i++)
        g.fillStyle(i % 2 ? 0x44944e : 0x39734c).fillEllipse(
          s.x + Math.cos(i) * 39,
          s.y - 72 + Math.sin(i) * 43,
          29,
          25,
        );
      g.fillStyle(0x9bfdab).fillCircle(s.x, s.y - 46, 5);
    }
    if (!run.boss) {
      const x = map.exit;
      g.fillStyle(0x5a303b)
        .fillRoundedRect(x - 76, 401, 152, 209, 46)
        .fillStyle(0x211c31)
        .fillRoundedRect(x - 57, 421, 114, 189, 36);
      this.root.add(
        scene.add
          .text(x, 380, "SORTIE", {
            font: "bold 18px sans-serif",
            color: "#fff6ac",
            backgroundColor: "#331c33",
            padding: { x: 10, y: 5 },
          })
          .setOrigin(0.5),
      );
    }
    this.fx = layer();
  }
  draw(
    cam: Phaser.Cameras.Scene2D.Camera,
    bg: Phaser.GameObjects.Image,
    dt: number,
  ) {
    const m = this.run,
      map = m.map,
      t = m.ticks,
      g = this.fx.clear(),
      boss = !!m.boss;
    const living = m.party.filter((p) => !p.dead);
    const xs = (living.length ? living : m.party).map((p) => p.x);
    const lo = Math.min(...xs),
      hi = Math.max(...xs);
    const zoom = boss ? 1280 / map.width : Math.min(1, 1100 / (hi - lo + 220));
    const half = 640 / zoom;
    const target = boss
      ? map.width / 2
      : Phaser.Math.Clamp((lo + hi) / 2 + 100, half, map.width - half);
    this.center = Phaser.Math.Clamp(
      this.center + (target - this.center) * (1 - Math.exp(-dt * 0.009)),
      half,
      map.width - half,
    );
    const cx = this.center;
    const top = Math.min(...(living.length ? living : m.party).map((p) => p.y));
    this.cy +=
      (Math.min(360, top + 180) - this.cy) * (1 - Math.exp(-dt * 0.012));
    cam.setZoom(zoom).centerOn(cx, this.cy);
    bg.setTexture(map.background)
      .setPosition(cx + (map.width / 2 - cx) * 0.16, this.cy)
      .setDisplaySize(boss ? 1450 : 2240 / zoom, 800 / zoom);
    const back = this.factory.clear();
    if (!boss) {
      for (let j = 0; j < 12; j++) {
        const x = j * 460 + (cx - 640) * 0.32;
        if (Math.abs(x - cx) > half + 160) continue;
        const y = 390 + Math.cos(j * 7) * 66;
        back
          .fillStyle(0x3e3951, 0.77)
          .fillRect(x, y - 95, 42, 340)
          .fillRect(x - 73, y + 65, 210, 270);
        for (let n = 0; n < 4; n++)
          back
            .fillStyle(0xc78262, 0.9)
            .fillRect(x - 4, y - 95 + n * 44, 50, 12);
        for (let n = 0; n < 7; n++)
          back
            .fillStyle(0xffcc79, 0.7)
            .fillRoundedRect(x - 58 + n * 26, y + 82, 13, 28, 5);
        for (let n = 0; n < 7; n++) {
          const k = (t * 0.35 + n * 24) % 168;
          back
            .fillStyle(0xece3dc, 0.48 * (1 - k / 168))
            .fillCircle(
              x + 20 + k * 0.42 + Math.sin(k / 20) * 7,
              y - 102 - k,
              13 + k * 0.18,
            );
        }
      }
    }
    for (const [i, x] of map.checkpoints.entries()) {
      const color = i <= m.checkpoint ? 0x57ffd9 : 0xffe6aa;
      g.fillStyle(0x43324b)
        .fillRect(x - 4, 478, 8, 132)
        .fillStyle(color)
        .fillCircle(x, 474, 8)
        .fillTriangle(x, 482, x + 58, 500 + 5 * Math.sin(t * 0.1), x, 520);
    }
    for (const [i, c] of map.chests.entries()) {
      const opened = m.opened.has(i),
        x = c.x,
        y = c.y;
      g.fillStyle(0x472136)
        .fillRoundedRect(x - 30, y - 41, 60, 41, 7)
        .fillStyle(opened ? 0x604247 : 0xc96023)
        .fillRect(x - 26, y - 25, 52, 21);
      g.fillStyle(opened ? 0x966053 : 0xffc648)
        .fillRoundedRect(x - 29, y - (opened ? 54 : 39), 58, 13, 5)
        .fillRect(x - 6, y - 29, 12, 16);
      if (!opened)
        g.fillStyle(0xffed87).fillCircle(x, y - 57 + 4 * Math.sin(t * 0.08), 5);
    }
    for (const trap of map.traps) {
      const u = (t % trap.period) / trap.period;
      g.fillStyle(0x292133).fillRect(
        trap.x - trap.w / 2,
        trap.y - 6,
        trap.w,
        14,
      );
      for (let x = trap.x - trap.w / 2 + 10; x < trap.x + trap.w / 2; x += 19) {
        const h = u < 0.52 ? 55 + Math.sin(t * 0.3 + x) * 9 : u > 0.82 ? 14 : 3;
        g.fillStyle(0xff4821).fillTriangle(
          x - 11,
          trap.y,
          x + 11,
          trap.y,
          x,
          trap.y - h,
        );
        g.fillStyle(0xffdc57).fillTriangle(
          x - 7,
          trap.y,
          x + 7,
          trap.y,
          x,
          trap.y - h * 0.7,
        );
      }
    }
    if (!boss) {
      if (!m.remaining)
        g.fillStyle(0xffdf75, 0.68).fillRoundedRect(
          map.exit - 52,
          425,
          104,
          185,
          34,
        );
      else
        for (let j = -2; j <= 2; j++)
          g.fillStyle(0xa15a46).fillRect(map.exit + j * 20, 438, 6, 171);
    }
    for (const p of m.foes)
      if (!p.dead) {
        const y = p.y - (p.hero.id === "Contremaître" ? 157 : 116);
        if (p.hero.id === "Contremaître") {
          g.lineStyle(3, 0xffd865).strokeRect(p.x - 43, y, 86, 10);
        }
        g.fillStyle(0x20182e)
          .fillRect(p.x - 43, y, 86, 10)
          .fillStyle(0xff5d47)
          .fillRect(p.x - 41, y + 2, (82 * p.hp) / p.hero.hp, 6);
        if (p.action && p.action.t < p.action.move.wind)
          g.fillStyle(0xffda49).fillTriangle(
            p.x - 8,
            y - 21,
            p.x + 8,
            y - 21,
            p.x,
            y - 3,
          );
      }
  }
}
