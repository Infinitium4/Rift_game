import type { Hero, Move } from "./types.ts";
import { sky } from "./sky.ts";
export type Input = {
  axis: number;
  jump?: boolean;
  drop?: boolean;
  rescue?: boolean;
  dash?: boolean;
  attack?: number;
};
export class Fighter {
  x: number;
  y = 426;
  vx = 0;
  vy = 0;
  dir: number;
  hp: number;
  lives = 3;
  impactWave = 0;
  meter = 0;
  solidarity = 0;
  has(key: string) {
    return this.hero.talents?.includes(key) ?? false;
  }
  crit = 0;
  empowered = 0;
  fury = 0;
  burn = 0;
  explosion = 0;
  detonateCool = 0;
  reborn = false;
  calm = 0;
  healed = 0;
  dodged = false;
  burnOwner?: Fighter;
  lastMove?: Move;
  lastTick = -100;
  nextHit = 0;
  confused = 0;
  empire = 0;
  guards = new Map<
    number,
    { x: number; y: number; dir: number; age: number }
  >();
  phoenix = 0;
  counter = 0;
  jumps = 2;
  ground = false;
  stun = 0;
  landing = 0;
  rescueReady = true;
  rescueTicks = 0;
  lag = 0;
  combo = 0;
  pending = -1;
  buffer = 0;
  grace = 0;
  jumpBuffer = 0;
  dodgeBuffer = 0;
  hitGuard = 0;
  shield = 0;
  dead = 0;
  dash = 0;
  recover = 0;
  cd = Array(6).fill(0) as number[];
  stopped = 0;
  haste = 0;
  hpLog?: Float64Array;
  pastHp = 0;
  healedFx = 0;
  pause?: { x: number; y: number; r: number; left: number };

  magnet = 0;
  charge = 0;
  slow = 0;
  strikeX = 0;
  action?: { move: Move; t: number; hit: boolean };
  constructor(
    public hero: Hero,
    public index: number,
  ) {
    this.x = index ? 858 : 422;
    this.dir = index ? -1 : 1;
    this.hp = hero.hp;
  }
}
export class Shot {
  life = 0;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  owner!: Fighter;
  move!: Move;
  lock = 0;
  zap?: Fighter;
  fragment = false;
}
export const STEP_MS = 1000 / 60;
export function hurtbox(p: Fighter) {
  const [w, h] = p.hero.body;
  return { x: p.x, y: p.y - h, w, h };
}
export function meleeBox(p: Fighter, m: Move) {
  if (m.kind === "rift")
    return {
      x: p.x + (p.dir * m.range) / 2,
      y: p.y - 42,
      w: m.range / 2,
      h: 68,
      r: 0,
    };
  if (m.kind === "dive")
    return {
      x: p.x,
      y: p.y - 9,
      w: p.ground ? m.range : 25,
      h: p.ground ? 28 : 34,
      r: 0,
    };
  if (m.kind === "dance")
    return { x: p.x + p.dir * 26, y: p.y - 40, w: m.range * 0.76, h: 38, r: 0 };
  if (m.kind === "solar")
    return {
      x: p.x,
      y: p.y - 42,
      r: m.range * Math.min(1, ((p.action?.t ?? m.wind) - m.wind) / 6),
      w: 0,
      h: 0,
    };
  if (m.kind === "thunder")
    return { x: p.strikeX, y: 350, w: m.range, h: 550, r: 0 };
  const front =
    m.kind === "punch" ||
    m.kind === "arc" ||
    m.kind === "ion" ||
    m.kind === "slash" ||
    m.kind === "rush" ||
    m.kind === "execute";
  return front
    ? {
        x: p.x + (p.dir * m.range) / 2,
        y: p.y - 42,
        w: m.range / 2,
        h: m.kind === "arc" ? 18 : m.kind === "rush" ? 26 : 32,
        r: 0,
      }
    : { x: p.x, y: p.y - 42, w: 0, h: 0, r: m.range };
}
export function shotBox(s: Shot) {
  if (s.move.kind === "march")
    return { x: s.x, y: s.y, w: s.move.range, h: 37, r: 0 };
  if (s.move.kind === "wall")
    return { x: s.x, y: s.y, w: s.move.range, h: 98, r: 0 };
  if (s.move.kind === "dragon")
    return {
      x: s.x,
      y: s.y,
      w: s.move.range * 1.6,
      h: s.move.range * 0.82,
      r: 0,
    };
  const zone = s.move.kind === "fire";
  return {
    x: s.x,
    y: s.y,
    w: zone ? s.move.range : 0,
    h: zone ? 38 : 0,
    r: zone ? 0 : s.move.range,
  };
}
function touches(q: Fighter, box: ReturnType<typeof meleeBox>) {
  const body = hurtbox(q);
  const dx = Math.max(0, Math.abs(body.x - box.x) - body.w - box.w);
  const dy = Math.max(0, Math.abs(body.y - box.y) - body.h - box.h);
  return dx * dx + dy * dy <= box.r * box.r;
}
export class Match {
  players: Fighter[];
  shots = Array.from({ length: 48 }, () => new Shot());
  ticks = 0;
  damage = [0, 0];
  dodges = [0, 0];
  combos = [0, 0];
  signature = [0, 0];
  kos = [0, 0];
  freeze = 0;
  winner?: Fighter;
  effect = (
    x: number,
    y: number,
    color: number,
    size: number,
    damage = 0,
  ) => {};
  constructor(
    a: Hero,
    b: Hero,
    public stage: { x: number; y: number; w: number; solid?: boolean }[] = sky,
    public training = false,
  ) {
    this.players = [new Fighter(a, 0), new Fighter(b, 1)];
    if (training) this.players[0].meter = 100;
  }
  protected opponents(p: Fighter): Fighter[] {
    return [this.players[1 - p.index]];
  }
  target(p: Fighter) {
    let best: Fighter | undefined;
    for (const q of this.opponents(p))
      if (!q.dead && (!best || Math.abs(q.x - p.x) < Math.abs(best.x - p.x)))
        best = q;
    return best;
  }
  protected hostile(a: Fighter, b: Fighter) {
    return a !== b;
  }
  protected outside(p: Fighter) {
    return p.y > 830 || p.x < -80 || p.x > 1360;
  }
  protected afterMove(_p: Fighter) {}
  protected rescueX(_p: Fighter) {
    return this.stage[0].x;
  }
  protected respawn(_p: Fighter) {}
  protected defeated(p: Fighter) {
    if (!p.lives) this.winner = this.players[1 - p.index];
  }
  protected warp(p: Fighter) {
    const floor = this.stage[0];
    const side = p.x < floor.x ? 1 : -1;
    p.x = floor.x + side * (floor.w / 2 - 60);
    p.y = floor.y;
    p.dir = -side;
  }
  private frozenAt(target: Fighter, x: number, y: number) {
    let remaining = 0;
    for (const owner of this.players) {
      const zone = owner.pause;
      if (
        zone &&
        this.hostile(owner, target) &&
        Math.hypot(x - zone.x, y - zone.y) <= zone.r
      )
        remaining = Math.max(remaining, zone.left);
    }
    return remaining;
  }
  // Only walking bodies block each other. Keep attacks and hurtboxes independent.
  private canPass(p: Fighter) {
    const kind = p.action?.move.kind;
    return (
      p.dead ||
      !p.ground ||
      p.dash ||
      p.stun ||
      p.rescueTicks ||
      kind === "rush" ||
      kind === "ion" ||
      kind === "blink"
    );
  }
  private makeRoom(p: Fighter, dir: number, amount: number) {
    if (p.stopped || amount <= 0) return 0;
    // Walking into another character cannot push them off their ledge.
    const floor = this.stage.find(
      (f) => f.y === p.y && Math.abs(f.x - p.x) <= f.w / 2 + 9,
    );
    if (!floor) return 0;
    const space = floor.w / 2 + 8 - (p.x - floor.x) * dir;
    const shift = Math.min(amount, Math.max(0, space));
    p.x += dir * shift;
    if (p.vx * dir < 0) p.vx = 0;
    return shift;
  }
  private inMelee(p: Fighter) {
    return this.players.some(
      (q) =>
        !q.dead &&
        this.hostile(p, q) &&
        Math.abs(q.x - p.x) < 145 &&
        Math.abs(q.y - p.y) < 75,
    );
  }
  private separate() {
    // In groups, moving one fighter can close a gap resolved earlier in this step.
    for (let pass = 0; pass < (this.players.length > 2 ? 4 : 1); pass++) {
      let changed = false;
      for (let i = 0; i < this.players.length; i++) {
        const a = this.players[i];
        if (this.canPass(a)) continue;
        for (let j = i + 1; j < this.players.length; j++) {
          const b = this.players[j];
          if (a.y !== b.y || this.canPass(b)) continue;
          const hostile = this.hostile(a, b);

          const dx = b.x - a.x,
            dir = dx < 0 ? -1 : 1;
          const overlap = (hostile ? 72 : 54) - Math.abs(dx);
          if (overlap <= 0.01) continue;
          // Allies can swap lanes freely outside melee range.
          if (
            !hostile &&
            (Math.abs(a.vx) > 0.5 || Math.abs(b.vx) > 0.5) &&
            !this.inMelee(a) &&
            !this.inMelee(b)
          )
            continue;
          changed = true;
          const av = Math.max(0, a.vx * dir),
            bv = Math.max(0, -b.vx * dir);
          const step = Math.min(overlap, Math.max(6, av + bv));
          const share = av + bv > 0 ? av / (av + bv) : 0.5;
          const left = this.makeRoom(a, -dir, step * share);
          const right = this.makeRoom(b, dir, step - left);
          if (left + right < step) this.makeRoom(a, -dir, step - left - right);
        }
      }
      if (!changed) break;
    }
  }
  step(inputs: Input[]) {
    if (this.winner) return;
    if (this.freeze) {
      this.freeze--;
      return;
    }
    this.ticks++;
    for (const p of this.players) {
      if (p.pause && !--p.pause.left) p.pause = undefined;
      if (p.empire && !--p.empire) p.guards.clear();
      if (p.healedFx) p.healedFx--;
      if (p.dead) continue;
      // An independent three-second ring per life. Unfilled slots use spawn HP.
      const log = (p.hpLog ??= new Float64Array(180).fill(p.hero.hp));
      const index = this.ticks % log.length;
      p.pastHp = log[index];
      log[index] = p.hp;
    }
    for (const p of this.players) p.stopped = this.frozenAt(p, p.x, p.y - 40);

    this.players.forEach((p, i) => this.move(p, inputs[i]));
    this.separate();
    for (const p of this.players) if (!p.dead && !p.stopped) this.afterMove(p);
    for (const p of this.players) if (!p.dead && !p.stopped) this.attack(p);
    for (const p of this.players)
      if (p.empire && !p.stopped && p.hp) this.march(p);
    for (const s of this.shots)
      if (s.life) {
        if (this.frozenAt(s.owner, s.x, s.y)) continue;
        s.life--;
        s.x += s.vx;
        s.y += s.vy;
        if (s.move.kind === "paradox") {
          if (s.owner.dead) s.life = 0;
          else if (!s.life) {
            for (const enemy of this.opponents(s.owner))
              if (!enemy.dead && touches(enemy, shotBox(s)))
                this.hit(s.owner, enemy, s.move, enemy.x - s.x);
            this.effect(s.x, s.y, s.owner.hero.color, 22);
          }
          continue;
        }
        if (
          s.move.kind === "coil" ||
          s.move.kind === "cage" ||
          s.move.kind === "vortex"
        ) {
          this.field(s);
          continue;
        }
        if (s.vx || s.vy) {
          const defender = this.opponents(s.owner).find(
            (q) =>
              !q.dead &&
              ((q.magnet && Math.hypot(s.x - q.x, s.y - q.y + 42) < 105) ||
                (q.action?.move.kind === "emp" &&
                  q.action.t > q.action.move.wind &&
                  Math.hypot(s.x - q.x, s.y - q.y + 42) < q.action.move.range)),
          );
          if (defender) {
            s.life = 0;
            this.effect(s.x, s.y, defender.hero.color, 8);
            continue;
          }
        }

        if (
          s.vx &&
          s.move.kind !== "dragon" &&
          s.move.kind !== "march" &&
          this.shots.some(
            (w) =>
              w.life &&
              this.hostile(w.owner, s.owner) &&
              w.move.kind === "wall" &&
              Math.abs(w.x - s.x) < w.move.range + s.move.range &&
              Math.abs(w.y - s.y) < 98 + s.move.range,
          )
        ) {
          s.life = 0;
          this.effect(s.x, s.y, s.owner.hero.color, 8);
          continue;
        }
        if (s.lock) s.lock--;
        else
          for (const q of this.opponents(s.owner))
            if (
              !q.dead &&
              touches(q, shotBox(s)) &&
              this.hit(s.owner, q, s.move, s.vx || q.x - s.x, s.fragment)
            ) {
              if (s.fragment) {
                // The pair shares one impact, even if the second shard arrives later.
                for (const other of this.shots)
                  if (other.move === s.move) other.life = 0;
              } else if (s.move.kind === "dragon") s.lock = s.life;
              else if (
                s.move.kind === "fire" ||
                s.move.kind === "wall" ||
                s.move.kind === "march"
              )
                s.lock = s.move.interval!;
              else s.life = 0;
              break;
            }
      }
    for (const p of this.players)
      if (!p.dead && (p.hp <= 0 || this.outside(p))) {
        this.effect(p.x, p.y - 40, p.hero.color, 35);
        const other = this.target(p) ?? this.opponents(p)[0];
        this.kos[other.index]++;
        if (other.has("reset")) {
          other.recover = 0;
          const slot = other.hero.moves.findIndex(
            (v) => v.kind === "rush" || v.kind === "ion",
          );
          if (slot >= 0) other.cd[slot] = 0;
        }
        if (other.has("renew") && other.hp > 0 && !other.dead)
          other.hp = Math.min(other.hero.hp, other.hp + 5);
        if (!this.training) p.lives--;
        p.empire = 0;
        p.guards.clear();
        p.dead = this.training ? 28 : 70;
        p.action = undefined;
        this.defeated(p);
        if (this.winner) break;
      }
  }
  private move(p: Fighter, i: Input) {
    if (p.dead) {
      if (!--p.dead) {
        Object.assign(p, new Fighter(p.hero, p.index), {
          lives: p.lives,
          reborn: p.reborn,
          shield: this.training ? 24 : 80,
          y: this.training ? 426 : 180,
          meter: p.meter,
        });
        this.respawn(p);
      }
      return;
    }
    const h = p.hero;
    if (p.confused) {
      p.confused--;
      i = {
        ...i,
        axis: -i.axis,
        attack:
          i.attack === undefined ? undefined : [1, 0, 4, 3, 2, 5][i.attack],
      };
    }
    if (p.hitGuard) p.hitGuard--;
    if (p.stopped) return;
    if (p.haste) {
      p.haste--;
      for (let i = 2; i <= 4; i++) if (p.cd[i]) p.cd[i]--;
    }
    if (p.magnet) p.magnet--;
    if (p.charge) p.charge--;
    if (p.slow) p.slow--;
    if (p.fury) p.fury--;
    if (p.empowered) p.empowered--;
    if (p.explosion) p.explosion--;
    if (p.detonateCool) p.detonateCool--;
    if (p.burn && --p.burn % 60 === 0 && !p.shield) {
      const owner = p.burnOwner ?? this.opponents(p)[0];
      this.wound(owner, p, 1);
      this.effect(p.x, p.y - 40, owner.hero.color, 5, 1);
    }
    if (!p.hp) return;
    if (
      p.has("heal") &&
      ++p.calm >= 180 &&
      p.calm % 60 === 0 &&
      p.hp < h.hp &&
      p.healed < 6
    ) {
      p.hp++;
      p.healed++;
    }
    for (let k = 0; k < 6; k++) if (p.cd[k]) p.cd[k]--;
    if (this.training && !p.index) {
      p.meter = 100;
      p.cd.fill(0);
    }
    if (p.impactWave) p.impactWave = Math.max(0, p.impactWave - 7);
    if (p.phoenix) p.phoenix--;
    if (p.counter) p.counter--;
    if (p.lag) p.lag--;
    if (p.combo) p.combo--;
    if (p.buffer) p.buffer--;
    if (
      i.attack !== undefined &&
      !(i.attack === 0 && p.buffer && p.pending > 0)
    ) {
      p.pending = i.attack;
      p.buffer = 7;
    }
    if (p.recover) p.recover--;
    if (p.shield) p.shield--;

    if (p.landing) p.landing--;
    if (i.jump) p.jumpBuffer = 6;
    else if (p.jumpBuffer) p.jumpBuffer--;
    if (i.dash) p.dodgeBuffer = 6;
    else if (p.dodgeBuffer) p.dodgeBuffer--;
    if (p.grace && !--p.grace) p.jumps = Math.min(1, p.jumps);
    if (p.stun) {
      p.stun--;
      p.vx *= 0.975;
    } else if (p.rescueTicks) {
      p.rescueTicks--;
    } else if (p.dash) {
      if (!--p.dash) p.vx *= 0.35;
    } else {
      if (i.axis && !p.action) p.dir = i.axis;
      const speed =
        i.axis *
        h.speed *
        (p.haste ? 1.3 : 1) *
        (p.slow ? 0.45 : 1) *
        (p.action?.move.kind === "storm" ? 1.25 : p.action ? 0.62 : 1);
      const control = p.ground
        ? i.axis
          ? h.accel
          : h.brake
        : i.axis
          ? h.air
          : h.air * 0.53;
      p.vx += (speed - p.vx) * control;
      if (Math.abs(p.vx) < 0.04) p.vx = 0;
      if (i.drop && !p.ground && p.vy >= 0 && !p.action && !p.rescueTicks)
        p.vy = Math.max(16, p.vy);
      if (
        i.drop &&
        p.ground &&
        this.stage.some(
          (f, n) =>
            n > 0 &&
            !f.solid &&
            p.y === f.y &&
            Math.abs(p.x - f.x) <= f.w / 2 + 9,
        )
      ) {
        p.y += 2;
        p.vy = 3;
        p.ground = false;
        p.jumps = 1;
        p.jumpBuffer = 0;
      }
      if (i.rescue && !p.ground && p.rescueReady && !p.action && !p.lag) {
        p.rescueReady = false;
        p.rescueTicks = 12;
        p.dir = Math.sign(this.rescueX(p) - p.x) || p.dir;
        p.vx = p.dir * h.returnSpeed * 0.72;
        p.vy = -h.returnSpeed;
        p.jumpBuffer = p.dodgeBuffer = 0;
        this.effect(p.x, p.y, h.color, 9);
      }
      if (p.jumpBuffer && p.jumps) {
        p.jumpBuffer = p.grace = p.landing = 0;
        p.jumps--;
        p.vy = -h.jump;
        this.effect(p.x, p.y, 0xffffff, 6);
      }
      const k = p.buffer ? p.pending : undefined;
      const link = p.combo > 0 && k !== undefined && k > 0 && k < 5;
      if (!p.rescueTicks) {
        if (p.dodgeBuffer && !p.recover && !p.action && !p.lag) {
          p.dodgeBuffer = 0;
          p.dash = 10;
          p.dodged = false;
          p.recover = h.dashCool;
          p.shield = Math.max(p.shield, 10);
          p.vx = i.axis * h.dashSpeed;
          p.vy = 0;
        } else if (
          k !== undefined &&
          !p.action &&
          (!p.lag || link) &&
          h.moves[k] &&
          !(h.moves[k].kind === "dive" && p.ground && !p.vy) &&
          !p.cd[k] &&
          (k !== 5 || p.meter >= 100)
        ) {
          p.buffer = p.lag = p.combo = 0;
          if (k === 5) p.meter = 0;
          p.shield = 0;
          if (h.moves[k].kind === "thunder") {
            const r = h.moves[k].offset!;
            p.strikeX = Math.max(
              p.x - r,
              Math.min(p.x + r, this.target(p)?.x ?? p.x),
            );
          }
          p.action = { move: h.moves[k], t: 0, hit: false };
          p.cd[k] = h.moves[k].cool;
        }
      }
    }
    const a = p.action;
    if (a && a.t >= a.move.wind) {
      if (a.move.kind === "dive") p.vy = a.move.speed!;
      if (a.move.kind === "ion") {
        p.vx = p.dir * a.move.speed!;
        p.vy = -3;
      }
      if (a.move.kind === "dance") p.vx = p.dir * a.move.speed!;
      if (a.move.kind === "blink" && a.t === a.move.wind) {
        this.effect(p.x, p.y - 40, h.color, 10);
        p.x += a.move.offset! * p.dir;
        this.effect(p.x, p.y - 40, h.color, 10);
      }
      if (a.move.kind === "rush") {
        p.vx = p.dir * a.move.speed!;
        p.vy = 0;
      }
      if (a.move.kind === "rise") p.vy = -a.move.speed!;
    }
    const wasGrounded = p.ground;
    p.x += p.vx;
    if (!p.dash) p.vy = Math.min(21, p.vy + h.gravity * (p.vy > 0 ? 1.32 : 1));
    p.ground = false;
    let floor = Infinity;
    if (p.vy >= 0)
      for (const f of this.stage) {
        if (f.y < p.y || f.y > p.y + p.vy || f.y >= floor) continue;
        const fraction = p.vy ? (f.y - p.y) / p.vy : 1;
        const crossingX = p.x - p.vx * (1 - fraction);
        if (Math.abs((wasGrounded ? p.x : crossingX) - f.x) < f.w / 2 + 9)
          floor = f.y;
      }
    if (floor !== Infinity) {
      if (!wasGrounded && p.vy > 5) p.landing = 6;
      p.y = floor;
      p.vy = 0;
      p.ground = true;
      p.jumps = 2;
      p.rescueReady = true;
      p.rescueTicks = 0;
      p.grace = 0;
    } else {
      if (wasGrounded && p.jumps === 2) p.grace = 5;
      p.y += p.vy;
    }
  }
  private finish(p: Fighter, m: Move) {
    p.action = undefined;
    p.lag = m.recovery;
  }
  private field(s: Shot) {
    const { owner: p, move: m } = s;
    if (p.dead) {
      s.life = 0;
      return;
    }
    const age = m.time - s.life - 1;
    let nearest: Fighter | undefined,
      distance = m.range;
    for (const q of this.opponents(p)) {
      if (q.dead || q.shield || q.dash || !q.hp) continue;
      const dx = s.x - q.x,
        d = Math.hypot(dx, s.y - q.y + q.hero.body[1]);
      if (d > m.range) continue;
      if (m.kind === "coil") {
        if (d <= distance) {
          nearest = q;
          distance = d;
        }
      } else if (m.kind === "cage") {
        q.slow = 2;
        if (age % m.interval! === 0) this.hit(p, q, m, -dx);
      } else if (s.life) q.vx += Math.max(-3, Math.min(3, dx * 0.14));
      else this.hit(p, q, m, -dx);
    }
    if (m.kind === "coil" && age % m.interval! === 0) {
      s.zap = nearest;
      if (nearest) this.hit(p, nearest, m, nearest.x - s.x);
    }
    if (m.kind === "vortex" && !s.life) this.effect(s.x, s.y, 0xaa70ff, 24);
  }
  private march(p: Fighter) {
    const m = p.hero.moves[5];
    for (const q of this.opponents(p)) {
      for (const side of [0, 1]) {
        const key = q.index * 2 + side;
        if (q.dead || !q.hp) {
          p.guards.delete(key);
          continue;
        }
        let g = p.guards.get(key);
        if (!g) {
          const dir = side ? -1 : 1;
          g = {
            x: q.x - dir * 215,
            y: q.y,
            dir,
            age: (side * m.interval!) / 2,
          };
          p.guards.set(key, g);
        }
        if (this.frozenAt(p, g.x, g.y - 40)) continue;
        const phase = g.age++ % m.interval!;
        if (phase < 23 || phase >= 48) {
          const dx = q.x - g.x;

          g.x += Math.max(-9, Math.min(9, dx - g.dir * 46));
          g.y += Math.max(-10, Math.min(10, q.y - g.y));
        }
        if (
          phase === 36 &&
          touches(q, {
            x: g.x + (g.dir * m.range) / 2,
            y: g.y - 34,
            w: m.range / 2,
            h: 23,
            r: 0,
          })
        )
          this.hit(p, q, m, g.dir);
      }
    }
  }
  private attack(p: Fighter) {
    const a = p.action;
    if (!a) return;
    const q = this.target(p),
      m = a.move,
      t = a.t++ - m.wind,
      k = m.kind;
    if (t < 0) return;
    if (k === "empire") {
      if (t === 0) {
        p.empire = m.buff!;
        p.guards.clear();
      }
      if (t + 1 >= m.time) this.finish(p, m);
      return;
    }
    if (t === 0 && k === "haste") p.haste = m.buff!;
    if (k === "midnight" || k === "rewind" || k === "warp") {
      if (t === 0) {
        p.nextHit = Math.max(p.nextHit, m.nextHit ?? 0);
        if (k === "midnight") {
          p.pause = { x: p.x, y: p.y - 40, r: m.range, left: m.buff! };
          for (const q of this.opponents(p))
            q.stopped = this.frozenAt(q, q.x, q.y - 40);
        } else if (k === "rewind") {
          for (const ally of this.players) {
            if (ally.dead || !ally.hp || this.hostile(p, ally)) continue;
            const gain = Math.min(ally.pastHp, ally.hero.hp) - ally.hp;
            if (gain <= 0) continue;
            ally.hp += gain;
            ally.healedFx = 42;
            this.effect(ally.x, ally.y - 40, 0x63ffb9, 12, -gain);
          }
        } else {
          this.effect(p.x, p.y - 40, p.hero.color, 14);
          this.warp(p);
          p.vx = p.vy = 0;
          p.ground = true;
          p.jumps = 2;
          p.rescueReady = true;
          this.effect(p.x, p.y - 40, p.hero.color, 14);
        }
      }
      if (t + 1 >= m.time) this.finish(p, m);
      return;
    }
    if (k === "rally" && t === 0) {
      for (const ally of this.players) {
        if (ally.dead || !ally.hp || this.hostile(p, ally)) continue;
        const gain = Math.min(12, ally.hero.hp - ally.hp);
        ally.hp += gain;
        ally.healedFx = 42;
        ally.haste = Math.max(ally.haste, m.buff!);
        this.effect(ally.x, ally.y - 40, p.hero.color, 12, -gain);
      }
    }
    if (
      k === "speech" ||
      k === "rally" ||
      k === "echo" ||
      k === "titan" ||
      k === "rift"
    ) {
      if (t === 0 || t === m.interval) {
        const box = meleeBox(p, m);
        if (k === "titan") {
          for (const s of this.shots)
            if (
              s.life &&
              this.hostile(p, s.owner) &&
              Math.hypot(s.x - p.x, s.y - p.y + 42) <= m.range
            )
              s.life = 0;
          this.effect(p.x, p.y - 42, p.hero.color, 32);
        }
        for (const enemy of this.opponents(p))
          if (!enemy.dead && touches(enemy, box))
            this.hit(p, enemy, m, k === "rift" ? p.dir : enemy.x - p.x);
      }
      if (t + 1 >= m.time) this.finish(p, m);
      return;
    }
    if (k === "parry") {
      if (t + 1 >= m.time) this.finish(p, m);
      return;
    }
    if (t === 0 && (k === "magnet" || k === "charge")) p[k] = m.buff!;
    if (k === "phoenix" && t === 0) p.phoenix = m.buff!;
    if (m.duration) {
      if (k === "rain" || k === "ghost" ? t % m.interval! === 0 : t === 0) {
        if (k === "coil" || k === "cage" || k === "vortex")
          for (const old of this.shots)
            if (old.life && old.owner === p && old.move.kind === k)
              old.life = 0;
        const s = this.shots.find((s) => !s.life);
        if (s)
          Object.assign(s, {
            owner: p,
            fragment: false,
            move: m,
            lock: 0,
            life: m.time,
            x:
              k === "rain"
                ? (q?.x ?? p.x) + (((t / m.interval!) * 137) % 400) - 180
                : p.x + p.dir * m.offset!,
            y:
              k === "rain"
                ? -70
                : k === "wall"
                  ? p.y - 98
                  : k === "ghost"
                    ? p.y - 20 - t * 1.45
                    : p.y - 36,
            vx:
              k === "shot" || k === "ghost" || k === "dragon" || k === "march"
                ? p.dir * m.speed!
                : 0,
            vy: k === "rain" ? m.speed! : 0,
          });
      }
      if (t + 1 >= (m.duration ?? 1)) this.finish(p, m);
      return;
    }
    if (
      (k === "storm" || k === "tempest" || k === "dance") &&
      t % m.interval! === 0
    )
      a.hit = false;
    if (!a.hit)
      for (const q of this.opponents(p))
        if (!q.dead && touches(q, meleeBox(p, m)))
          a.hit =
            this.hit(
              p,
              q,
              m,
              k === "slash" || k === "rush" ? p.dir : q.x - p.x,
            ) || a.hit;
    if (k === "dive" && p.ground) {
      p.impactWave = m.range;
      this.effect(p.x, p.y - 4, p.hero.color, 12);
    }
    if (t + 1 >= m.time || (k === "dive" && p.ground)) this.finish(p, m);
  }
  protected wound(p: Fighter, q: Fighter, amount: number) {
    const lost = Math.min(q.hp, amount);
    q.hp -= lost;
    this.damage[p.index] += lost;
    q.calm = 0;
    if (!q.hp && !q.reborn && q.has("rebirth")) {
      q.reborn = true;
      q.hp = 12;
      q.shield = 45;
      q.burn = 0;
      this.effect(q.x, q.y - 50, q.hero.color, 14);
    }
    return lost;
  }
  private split(p: Fighter, q: Fighter, m: Move, d: number) {
    const fragmentMove = { ...m, damage: 3, power: 2, range: 10 };
    for (const side of [-1, 1]) {
      const shot = this.shots.find((s) => !s.life);
      if (!shot) return;
      Object.assign(shot, {
        owner: p,
        fragment: true,
        move: fragmentMove,
        x: q.x + side * 80,
        y: q.y - 105,
        vx: -side * 4 + Math.sign(d) * 2,
        vy: 3,
        life: 30,
        lock: 15,
      });
    }
  }
  private hit(p: Fighter, q: Fighter, m: Move, d: number, fragment = false) {
    if (q.dash) {
      if (!q.dodged) {
        this.dodges[q.index]++;
        q.dodged = true;
      }
      return !m.duration;
    }
    if (!q.hp || q.dead || q.shield || q.hitGuard) return false;
    const guard = q.action;
    if (guard?.move.kind === "parry" && guard.t >= guard.move.wind) {
      this.finish(q, guard.move);
      q.counter = 12;
      q.shield = 10;
      this.effect(q.x, q.y - 45, q.hero.color, 10);
      if (touches(p, meleeBox(q, guard.move)))
        this.hit(q, p, guard.move, p.x - q.x);
      if (q.has("avenge")) q.empowered = 180;
      return true;
    }
    if (m.kind === "speech" && !q.confused) q.confused = m.buff!;
    if (m.kind === "delay") q.slow = m.buff!;

    if (m.kind === "steal") {
      p.recover = 0;
      for (let i = 2; i <= 4; i++)
        if (p.hero.moves[i] !== m) p.cd[i] = Math.max(0, p.cd[i] - 60);
    }
    let bonus = m.kind === "collapse" && (q.slow || q.stopped) ? 3 : 0;
    if (!fragment && m.kind !== "empire") {
      if (p.hero.id === "Karl Marx" && !p.dead) {
        if (m === p.hero.moves[0]) p.solidarity = Math.min(3, p.solidarity + 1);
        else if (p.hero.moves.slice(2, 5).includes(m)) {
          bonus += 2 * p.solidarity;
          p.solidarity = 0;
        }
      }
      if (p.has("keen") && ++p.crit % 4 === 0) bonus += 3;
      if (p.empowered && m.kind !== "parry") {
        bonus += 5;
        p.empowered = 0;
      }
      if (p.fury) bonus += 2;
      if (p.has("detonate") && q.burn && !p.detonateCool) {
        q.burn = 0;
        q.explosion = 15;
        p.detonateCool = 180;
        bonus += 5;
      } else if (p.has("ignite")) {
        q.burnOwner = p;
        q.burn = p.has("embers") ? 180 : 120;
      }
      if (p.lastMove && p.lastMove !== m && this.ticks - p.lastTick <= 45) {
        this.combos[p.index]++;
        if (p.has("fury")) p.fury = 120;
        p.lastMove = undefined;
      } else {
        p.lastMove = m;
        p.lastTick = this.ticks;
      }
      if (p.has("split") && m.kind === "shot") this.split(p, q, m, d);
    }
    q.lastMove = undefined;
    const base =
      m.damage *
      (p.charge && m.kind !== "charge" ? 1.2 : 1) *
      (m.kind === "execute" && q.hp <= q.hero.hp * 0.3 ? 2 : 1);
    const raw = fragment
      ? 3
      : Math.round(
          base *
            (p.empire && m.kind !== "empire" ? 1.25 : 1) *
            (p.phoenix && m.kind !== "phoenix" ? 1.15 : 1),
        ) +
        Math.min(6, bonus) +
        p.nextHit;
    if (!fragment) p.nextHit = 0;
    const dmg = this.wound(
      p,
      q,
      Math.max(1, raw - (q.has("fort") && q.hp <= q.hero.hp * 0.35 ? 1 : 0)),
    );
    if (
      !fragment &&
      (m.kind === "speech" ||
        (m.kind === "delay" && p.hero.id !== "Charlie Kirk") ||
        m.kind === "arc" ||
        m.kind === "rush" ||
        (m.kind === "shot" && m !== p.hero.moves[0]))
    )
      this.signature[p.index] += dmg;
    const power =
      m.power *
      (m.kind === "rift" && p.action?.t === m.wind + m.interval! + 1 ? 2 : 1) *
      (q.has("anchor") ? 0.9 : 1) *
      (1 + p.hero.launchScale * (1 - q.hp / q.hero.hp) ** 1.4);
    q.rescueTicks = q.combo = 0;
    if (m === p.hero.moves[0] && !p.dead) p.combo = p.has("tempo") ? 24 : 18;
    // Finishers create room without lengthening stun or breaking light links.
    const launch = power * (m.power >= 9 ? 1.18 : 1);
    q.vx = (Math.sign(d) || 1) * launch;
    q.vy = m.kind === "rise" ? -m.lift! : -launch * 0.55;
    q.stun = Math.round(4 + m.power * 0.68);
    // Guarantee a window to dodge even when several meteors overlap.
    q.hitGuard = q.stun + 5;
    if (q.action && q.action.move !== q.hero.moves[5]) q.action = undefined;
    if (!fragment && m !== p.hero.moves[5])
      p.meter = Math.min(
        100,
        p.meter + dmg * 1.35 * (p.hero.passive === 2 ? 1.1 : 1),
      );
    q.meter = Math.min(100, q.meter + dmg * 0.72);
    this.freeze = Math.max(this.freeze, m.power >= 10 ? 4 : 2);
    this.effect(q.x, q.y - 42, p.hero.color, 18, dmg);
    return true;
  }
}
