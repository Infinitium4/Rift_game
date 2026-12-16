import { Versus } from "./versus.ts";
import { Inferno } from "./inferno.ts";
import { Story } from "./story.ts";
import { StoryView, automaton } from "./storyView.ts";
import { powerFx, shotFx } from "./powerFx.ts";
import { impact, tone } from "./sound.ts";
import Phaser from "phaser";
import { debug } from "./debug.ts";
import { Match, STEP_MS } from "./sim.ts";
import { animate } from "./animation.ts";
import {
  kirkFrames,
  empireFrames,
  einsteinFrames,
  frames,
  marxFrames,
  teslaFrames,
} from "./frames.ts";
import { sky } from "./sky.ts";
import { bot } from "./bot.ts";
import { read } from "./input.ts";
export class Arena extends Phaser.Scene {
  match?: Match;
  remote?: number;
  private lastSound = -1;
  private storyView?: StoryView;
  private rocks: Phaser.GameObjects.Image[] = [];
  script?: (t: number) => import("./sim.ts").Input[];
  cpu = true;
  level = 2;
  debugOn = false;
  paused = false;
  elapsed = 0;
  hud = (m: Match) => {};
  private bg!: Phaser.GameObjects.Image;
  private figures: Phaser.GameObjects.Image[] = [];
  private tags: Phaser.GameObjects.Text[] = [];
  private fx!: Phaser.GameObjects.Graphics;
  private sparks = Array.from({ length: 160 }, () => ({
    x: 0,
    y: 0,
    dx: 0,
    dy: 0,
    c: 0,
    t: 0,
  }));
  private clouds: Phaser.GameObjects.Image[] = [];
  private numbers: {
    label: Phaser.GameObjects.Text;
    t: number;
    x: number;
    y: number;
  }[] = [];
  private flashes = Array.from({ length: 8 }, () => ({
    x: 0,
    y: 0,
    t: 0,
    c: 0,
  }));
  private trails: Phaser.GameObjects.Image[][] = [[], []];
  private endTime = 0;
  private next = 0;
  private cx = 640;
  private cy = 360;
  private fire!: Inferno;
  private night!: Phaser.GameObjects.Rectangle;
  private infantry: Phaser.GameObjects.Image[] = [];
  preload() {
    this.load.image("Charlie Kirk", "/kirk.png");
    this.load.image("Napoléon", "/empire.png");
    this.load.image("inferno", "/inferno.png");
    this.load.image("district", "/district.png");
    this.load.image("citadel", "/citadel.png");
    this.load.spritesheet("bots", "/bots.png", {
      frameWidth: 724,
      frameHeight: 724,
    });
    this.load.image("Albert Einstein", "/einstein.png");
    this.load.image("Nikola Tesla", "/tesla-poses.png");
    this.load.image("Karl Marx", "/marx.png");
    for (const key of ["sky", "Kael", "Blaze", "rock", "cloud", "powers"])
      this.load.image(key, "/" + key.toLowerCase() + ".png");
  }
  create() {
    this.bg = this.add.image(640, 360, "sky").setDepth(-3);
    for (let i = 0; i < 3; i++)
      this.clouds.push(
        this.add.image(0, 0, "cloud").setDepth(-2).setAlpha(0.68),
      );
    for (const { x, y, w } of sky) {
      const rock = this.add.image(x, y, "rock").setOrigin(0.5, 0.415);
      this.rocks.push(rock);
      rock.setDisplaySize(w * 1.015, w > 300 ? 441 : 171);
    }
    for (const key of ["Kael", "Blaze"] as const) {
      const texture = this.textures.get(key);
      frames[key].forEach(([x, y, w, h], i) =>
        texture.add(String(i), 0, x, y, w, h),
      );
    }
    this.night = this.add
      .rectangle(640, 360, 6000, 4000, 0x080924)
      .setDepth(-0.5)
      .setScrollFactor(0)
      .setAlpha(0);
    kirkFrames.forEach(([x, y, w, h], i) =>
      this.textures.get("Charlie Kirk").add(String(i), 0, x, y, w, h),
    );
    empireFrames.forEach(([x, y, w, h], i) =>
      this.textures.get("Napoléon").add(String(i), 0, x, y, w, h),
    );
    const clock = this.textures.get("Albert Einstein");
    einsteinFrames.forEach(([x, y, w, h], i) =>
      clock.add(String(i), 0, x, y, w, h),
    );
    teslaFrames.forEach(([x, y, w, h], i) =>
      this.textures.get("Nikola Tesla").add(String(i), 0, x, y, w, h),
    );
    marxFrames.forEach(([x, y, w, h], i) =>
      this.textures.get("Karl Marx").add(String(i), 0, x, y, w, h),
    );
    const atlas = this.textures.get("powers");
    for (let i = 0; i < 10; i++)
      atlas.add(
        String(i),
        0,
        Math.round((i % 5) * 396.6),
        Math.floor(i / 5) * 396,
        396,
        396,
      );
    for (const trail of this.trails)
      for (let k = 0; k < 4; k++)
        trail.push(this.add.image(0, 0, "Kael", "0").setAlpha(0));
    for (let i = 0; i < 10; i++) {
      const label = this.add
        .text(0, 0, "", {
          font: "900 29px sans-serif",
          stroke: "#131630",
          strokeThickness: 6,
        })
        .setDepth(5)
        .setOrigin(0.5)
        .setVisible(false);
      this.numbers.push({ label, t: 0, x: 0, y: 0 });
    }
    for (let i = 0; i < 2; i++) {
      this.figures.push(this.add.image(0, 0, "Kael", "0").setVisible(false));
      this.tags.push(
        this.add
          .text(0, 0, "", {
            font: "bold 16px Arial",
            backgroundColor: i ? "#ad351e" : "#065291",
            padding: { x: 6, y: 2 },
          })
          .setOrigin(0.5),
      );
    }
    this.fire = new Inferno(this);
    this.fx = this.add.graphics();
  }
  startMatch(m: Match, cpu: boolean) {
    this.remote = undefined;
    this.lastSound = -1;
    this.storyView?.root.destroy();
    this.storyView = m instanceof Story ? new StoryView(this, m) : undefined;
    this.bg.setTexture("sky");
    for (const obj of [...this.rocks, ...this.clouds])
      obj.setVisible(!this.storyView);
    while (this.figures.length < m.players.length) {
      this.figures.push(this.add.image(0, 0, "bots", 0).setVisible(false));
      this.tags.push(
        this.add
          .text(0, 0, "", {
            font: "bold 16px Arial",
            backgroundColor: "#065291",
          })
          .setOrigin(0.5),
      );
      this.trails.push([]);
    }
    this.figures.forEach((f) => f.setVisible(false));
    this.tags.forEach((f, i) =>
      f.setVisible(false).setBackgroundColor(i ? "#ad351e" : "#065291"),
    );
    this.cx = 640;
    this.cy = 390;
    this.cameras.main.setZoom(1);
    this.match = m;
    this.cpu = cpu;
    this.elapsed = 0;
    this.paused = false;
    this.endTime = 0;
    this.numbers.forEach((n) => {
      n.t = 0;
      n.label.setVisible(false);
    });
    this.flashes.forEach((f) => (f.t = 0));
    this.trails.flat().forEach((f) => f.setAlpha(0));
    this.sparks.forEach((s) => (s.t = 0));
    m.effect = (x, y, c, n, damage = 0) => {
      if (damage) {
        if (damage > 0) impact(c === 0x39eaff, damage);
        else tone(520, 970, 0.32);
        const num = this.numbers.find((a) => !a.t);
        if (num) {
          num.t = 46;
          num.x = x;
          num.y = y - 52;
          num.label
            .setText(damage < 0 ? "+" + -damage : "−" + damage)
            .setColor(
              damage < 0 ? "#63ffb9" : c === 0x39eaff ? "#95faff" : "#ffad52",
            )
            .setVisible(true);
        }
        if (damage < 0) return;
        const flash = this.flashes.find((f) => !f.t);
        if (flash) Object.assign(flash, { x, y, c, t: 12 });
      } else if (n > 10)
        tone(n > 20 ? 450 : 180, 32, n > 20 ? 0.62 : 0.22, 0.22, "sawtooth");
      else tone(210, 530, 0.17);
      if (n > 10)
        this.cameras.main.shake(
          n > 20 ? 115 : 70,
          n > 20 ? 0.005 : damage > 10 ? 0.0035 : 0.0018,
        );
      for (let i = 0; i < n; i++) {
        const s = this.sparks[this.next++ % this.sparks.length];
        s.x = x;
        s.y = y;
        s.dx = Math.random() * 17 - 8;
        s.dy = Math.random() * 15 - 10;
        s.t = 19;
        s.c = i % 2 ? c : 0xffffff;
      }
    };
  }
  update(_: number, dt: number) {
    const m = this.match;
    if (!m || this.paused || this.endTime >= 36) return;
    this.elapsed += Math.min(dt, 100);
    const step = STEP_MS;
    while (this.elapsed >= step) {
      if (m.winner) this.endTime++;
      else if (this.remote === undefined)
        m.step(
          m.freeze
            ? []
            : (this.script?.(m.ticks) ?? [
                read(0),
                this.cpu ? bot(m, this.level) : read(1),
              ]),
        );
      for (const f of this.flashes) if (f.t) f.t--;
      for (const num of this.numbers)
        if (num.t) {
          num.t--;
          num.y -= 1.3;
          num.label
            .setPosition(num.x, num.y)
            .setScale(1 + Math.max(0, num.t - 36) * 0.05)
            .setAlpha(Math.min(1, num.t / 14))
            .setVisible(num.t > 0);
        }
      for (const p of m.players) {
        const trail = this.trails[p.index],
          f = this.figures[p.index];
        for (const ghost of trail)
          if (ghost.alpha > 0) ghost.setAlpha(Math.max(0, ghost.alpha - 0.05));
        if (
          trail.length &&
          !m.freeze &&
          !p.dead &&
          f.visible &&
          (p.dash || (p.action && p.action.t >= p.action.move.wind)) &&
          m.ticks % 2 === 0
        ) {
          trail[(m.ticks / 2) % 4]
            .setTexture(f.texture.key, f.frame.name)
            .setOrigin(f.originX, f.originY)
            .setFlipX(f.flipX)
            .setPosition(f.x, f.y)
            .setRotation(f.rotation)
            .setScale(f.scaleX, f.scaleY)
            .setTint(p.hero.color)
            .setAlpha(0.36);
        }
      }
      for (const s of this.sparks)
        if (s.t) {
          s.x += s.dx;
          s.y += s.dy;
          s.dy += 0.5;
          s.t--;
        }
      if (!m.freeze && this.lastSound !== m.ticks) {
        this.lastSound = m.ticks;
        for (const p of m.players) {
          if (
            p.action?.move.kind === "titan" &&
            p.action.t === p.action.move.wind + 1
          ) {
            tone(140, 24, 0.75, 0.22);
            this.cameras.main.shake(210, 0.007);
          }
          if (p.action?.t === 1)
            tone(p.hero.id === "Kael" ? 1050 : 340, 67, 0.25, 0.07, "triangle");
          if (p.dash === 10) tone(420, 85, 0.15);
        }
      }
      this.elapsed -= step;
    }
    this.fire.clear();
    const [a, b] = m.players,
      t = m.ticks,
      g = this.fx.clear(),
      cam = this.cameras.main;
    const blend = 1 - Math.exp(-Math.min(dt, 80) * 0.007);
    if (this.storyView) this.storyView.draw(cam, this.bg, dt);
    else {
      const live =
        m.players.length > 2 ? m.players.filter((p) => p.lives > 0) : [a, b];
      const left = Math.min(...live.map((p) => p.x)),
        right = Math.max(...live.map((p) => p.x)),
        top = Math.min(...live.map((p) => p.y)),
        bottom = Math.max(...live.map((p) => p.y));
      this.cx += ((left + right) / 2 - this.cx) * blend;
      this.cy += ((top + bottom) / 2 - 108 - this.cy) * blend;
      const z = Math.min(
        1.14,
        325 / Math.max(1, 604 - this.cy),
        570 /
          (Math.max(Math.abs(left - this.cx), Math.abs(right - this.cx)) + 65),
        290 /
          (Math.max(Math.abs(top - this.cy), Math.abs(bottom - this.cy)) + 120),
      );
      cam
        .setZoom(
          Phaser.Math.Clamp(cam.zoom + (z - cam.zoom) * blend, 0.38, z + 0.045),
        )
        .centerOn(this.cx, this.cy);
      this.bg
        .setPosition(
          this.cx + Phaser.Math.Clamp((640 - this.cx) * 0.12, -32, 32),
          this.cy + Phaser.Math.Clamp((360 - this.cy) * 0.12, -20, 20),
        )
        .setDisplaySize(1370 / cam.zoom, 775 / cam.zoom);
      this.clouds.forEach((cloud, i) => {
        const shift =
          ((t * (0.13 + i * 0.04) +
            i * 620 +
            3000 -
            this.cx * (0.2 + i * 0.09)) %
            2200) -
          1100;
        cloud
          .setPosition(
            this.cx + shift / cam.zoom,
            this.cy + (i * 123 - 190 - (this.cy - 360) * 0.18) / cam.zoom,
          )
          .setDisplaySize((430 + i * 40) / cam.zoom, (103 + i * 10) / cam.zoom);
      });
    }
    for (let i = 0; i < 32; i++) {
      const x =
          (this.storyView ? cam.scrollX : 0) +
          ((t * 0.42 + i * 217) % 1470) -
          90,
        y = ((t * 0.23 + i * 83) % 720) + Math.sin(t * 0.023 + i) * 14;
      g.fillStyle(i % 3 ? 0xfffbc1 : 0x9fe34a, 0.72).fillEllipse(
        x,
        y,
        5,
        2 + Math.cos(i + t * 0.05),
      );
    }
    let count = 0,
      darkness = 0;
    for (const p of m.players) {
      if (!p.empire) continue;
      const ultimate = p.hero.moves[5];
      darkness = Math.max(
        darkness,
        Math.min(1, p.empire / 35, (ultimate.buff! - p.empire + 1) / 22),
      );
      for (const soldier of p.guards.values()) {
        const phase = (soldier.age - 1) % ultimate.interval!;
        const frame =
          phase < 23 || phase >= 48
            ? 12
            : phase < 36
              ? 13
              : phase < 43
                ? 14
                : 15;
        const sprite = (this.infantry[count] ??= this.add
          .image(0, 0, "Napoléon", "12")
          .setOrigin(0.5, 1));
        sprite
          .setFrame(String(frame))
          .setScale(74 / sprite.height)
          .setPosition(
            soldier.x + (frame === 14 ? 15 * soldier.dir : 0),
            soldier.y - (frame === 12 ? Math.abs(Math.sin(t * 0.36)) * 5 : 0),
          )
          .setFlipX(soldier.dir < 0)
          .setAlpha(Math.min(0.92, soldier.age / 10, p.empire / 20))
          .setVisible(true);
        count++;
      }
    }
    this.night.setAlpha(darkness * 0.65);
    for (let i = count; i < this.infantry.length; i++)
      this.infantry[i].setVisible(false);
    for (const p of m.players) {
      const { x, y, dir: d, index: i, action: act } = p,
        c = p.hero.color;
      const f = this.figures[i],
        tag = this.tags[i];
      if (p.dead === Infinity) {
        tag.setVisible(false);
        f.setVisible(false);
        continue;
      }
      if (!this.storyView || !automaton(f, p, t))
        animate(f, p, t, this.endTime, dt);
      tag.setVisible(
        !p.dead && (!(m instanceof Story) || p.index < m.party.length),
      );
      if (p.dead) continue;
      const wind = act && act.t < act.move.wind;
      tag
        .setText(
          this.remote !== undefined
            ? i === this.remote
              ? "TOI"
              : m instanceof Versus
                ? m.label(i)
                : "J" + (i + 1)
            : this.storyView
              ? "J" + (i + 1)
              : i
                ? this.cpu
                  ? "BOT"
                  : "J2"
                : "J1",
        )
        .setPosition(x, y - 119);
      if (p.confused) {
        tag.setText(
          tag.text + " · INVERSÉ " + (p.confused / 60).toFixed(1) + " s",
        );
        for (let j = 0; j < 3; j++)
          g.fillStyle(0x66ffcf, 1).fillCircle(
            x + Math.cos(t * 0.14 + j * 2.094) * 28,
            y - 94 + Math.sin(t * 0.14 + j * 2.094) * 6,
            4,
          );
      }
      if (act && (act.move.kind === "speech" || act.move.kind === "rally")) {
        const m = act.move;
        const u = (act.t - m.wind) / m.time;
        if (wind) g.lineStyle(2, c, 0.45).strokeCircle(x, y - 42, m.range);
        else
          for (let j = 0; j < 3; j++) {
            const r = u - j * 0.16;
            if (r >= 0)
              g.lineStyle(5, c, 1 - r).strokeCircle(
                x,
                y - 42,
                10 + r * m.range,
              );
          }
      }
      if (p.empire)
        tag.setText(tag.text + " · +25% · " + Math.ceil(p.empire / 60) + "s");
      if (this.remote !== undefined)
        tag.setBackgroundColor(i % 2 ? "#ad351e" : "#065291");
      // Keep labels readable during aerial crossings and knockback.
      if (tag.visible) {
        let top = tag.y;
        for (let j = 0; j < i; j++) {
          const other = this.tags[j];
          if (
            other.visible &&
            Math.abs(x - other.x) < (tag.width + other.width) / 2 + 4 &&
            Math.abs(tag.y - other.y) < tag.height + 4
          ) {
            top = Math.min(top, other.y - other.height - 4);
          }
        }
        tag.y = top;
      }
      if (!this.storyView) {
        const color = i % 2 ? 0xff6752 : 0x56eaff;
        const radius = this.remote === i ? 31 : 23;
        g.lineStyle(this.remote === i ? 4 : 2, color, 0.9).strokeEllipse(
          x,
          y - 1,
          radius * 2,
          11,
        );
        g.fillStyle(color, 1).fillTriangle(
          x + d * (radius + 9),
          y - 1,
          x + d * radius,
          y - 6,
          x + d * radius,
          y + 4,
        );
      }
      if (p.ground) g.fillStyle(0x121536, 0.32).fillEllipse(x, y, 76, 11);
      if (p.shield) g.lineStyle(3, c, 0.8).strokeCircle(x, y - 45, 58);
      if (p.dash || act?.move.kind === "ion" || act?.move.kind === "rush")
        g.fillStyle(c, 0.42).fillTriangle(
          x,
          y,
          x,
          y - 80,
          x - p.vx * 9,
          y - 38,
        );
      powerFx(g, p, t);
      this.fire.cast(p, t, g);
      if (act && p.hero.id !== "Blaze" && act.move.kind !== "rift") {
        const { range: r, kind: k, time } = act.move,
          progress = (act.t - act.move.wind) / time;
        if (wind) g.fillStyle(c, 0.6).fillCircle(x + d * 48, y - 46, 14);
        else if (
          k === "slash" ||
          k === "storm" ||
          k === "rise" ||
          k === "blast"
        ) {
          const u =
            k === "storm"
              ? t * 0.45
              : k === "slash"
                ? (d === 1 ? 0 : Math.PI) + d * (progress - 0.5)
                : t * 0.24;
          const radius =
            k === "blast" ? r * Math.min(1, progress * 3 + 0.25) : r;
          if (k !== "slash") g.fillStyle(c, 0.24).fillCircle(x, y - 42, radius);
          for (let j = 0; j < (k === "slash" ? 1 : 4); j++) {
            const angle = u + (j * Math.PI) / 2;
            g.lineStyle(16, c, 0.65)
              .beginPath()
              .arc(x, y - 42, radius - 8, angle - 0.78, angle + 0.78)
              .strokePath();
            g.lineStyle(4, 0xffffff)
              .beginPath()
              .arc(x, y - 42, radius, angle - 0.72, angle + 0.72)
              .strokePath();
          }
        }
      }
    }
    for (const s of m.shots)
      if (s.life) {
        const { x, y, move, owner } = s,
          r = move.range;
        if (owner.hero.id === "Blaze" && this.fire.shot(s, t)) continue;
        if (shotFx(g, s, t)) continue;
        if (owner.hero.id === "Kael") {
          const angle = s.vx > 0 ? 0 : Math.PI;
          for (const [width, color] of [
            [15, owner.hero.color],
            [5, 0xffffff],
          ]) {
            g.lineStyle(width, color)
              .beginPath()
              .arc(x - Math.sign(s.vx) * 24, y, 40, angle - 1.08, angle + 1.08)
              .strokePath();
          }
        } else if (move.kind === "fire") {
          for (let j = -r + 12; j <= r - 12; j += 16) {
            const top = y - 20 - 26 * Math.sin(t * 0.25 + j);
            g.fillStyle(0xff4521, 0.84)
              .fillEllipse(x + j, y + 17, 35, 43)
              .fillTriangle(
                x + j - 17,
                y + 15,
                x + j + 17,
                y + 15,
                x + j + 10,
                top,
              );
            g.fillStyle(0xffcf2b, 0.86).fillEllipse(x + j, y + 26, 26, 24);
            g.fillStyle(0xffb521, 0.9).fillCircle(x + j + 4, top - 12, 3);
            g.fillStyle(0xffdf53).fillTriangle(
              x + j - 9,
              y + 36,
              x + j + 9,
              y + 36,
              x + j,
              top + 23,
            );
          }
        } else {
          const c = owner.hero.color;
          g.fillStyle(c, 0.65).fillTriangle(
            x - s.vy * 2,
            y - s.vx * 2,
            x + s.vy * 2,
            y + s.vx * 2,
            x - s.vx * 8,
            y - s.vy * 8,
          );
          g.fillStyle(c)
            .fillCircle(x, y, r)
            .fillStyle(0xfffedd)
            .fillCircle(x, y, r * 0.58);
        }
      }
    for (const s of this.sparks)
      if (s.t)
        g.lineStyle(4, s.c, s.t / 19).lineBetween(
          s.x,
          s.y,
          s.x + s.dx * 2,
          s.y + s.dy * 2,
        );
    for (const f of this.flashes)
      if (f.t) {
        const size = (13 - f.t) * 5,
          ice = f.c === 0x39eaff;
        if (ice) {
          g.fillStyle(0xdfffff, f.t / 12);
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4 + 0.4,
              r = size * (i % 2 ? 0.7 : 1.55);
            g.fillTriangle(
              f.x - 6 * Math.sin(a),
              f.y + 6 * Math.cos(a),
              f.x + 6 * Math.sin(a),
              f.y - 6 * Math.cos(a),
              f.x + Math.cos(a) * r,
              f.y + Math.sin(a) * r,
            );
          }
        } else {
          g.fillStyle(0xff9a22, f.t / 18).fillCircle(f.x, f.y, size);
          g.lineStyle(6, 0xffec93, f.t / 12).strokeCircle(
            f.x,
            f.y,
            size * 1.14,
          );
        }
      }
    const panel = document.getElementById("debug");
    if (panel) {
      if (this.debugOn) debug(g, m, this.game.loop.actualFps, panel);
      else if (panel.textContent) panel.textContent = "";
    }
    if (!m.winner || this.endTime >= 36) this.hud(m);
  }
}
