import { Fighter, Match, type Input } from "./sim.ts";
import type { Level, Spawn } from "./levels.ts";
import type { Hero } from "./types.ts";
const idle = { axis: 0 };
export class Story extends Match {
  party: Fighter[];
  foes: Fighter[];
  checkpoint = -1;
  opened = new Set<number>();
  found = new Set<number>();
  phase = 1;
  phaseTimer = 0;
  message = "";
  notice = 0;
  cleared = false;
  private previous: number[] = [];
  constructor(
    public map: Level,
    heroes: Hero[],
  ) {
    if (heroes.length < 1 || heroes.length > 4) throw Error("1–4 joueurs");
    super(heroes[0], map.enemies[0].hero, [
      ...map.platforms,
      ...map.obstacles.map((o) => ({ ...o, solid: true })),
    ]);
    this.party = heroes.map((h, i) =>
      Object.assign(new Fighter(h, i), {
        x: map.start + i * 55,
        y: 590,
        dir: 1,
      }),
    );
    this.foes = map.enemies.map((e, i) =>
      Object.assign(
        new Fighter(
          {
            ...e.hero,
            hp: Math.round(e.hero.hp * (1 + 0.55 * (heroes.length - 1))),
          },
          heroes.length + i,
        ),
        { x: e.x, y: e.y, lives: 1 },
      ),
    );
    this.players = [...this.party, ...this.foes];
    for (const a of [
      this.kos,
      this.damage,
      this.dodges,
      this.combos,
      this.signature,
    ]) {
      a.length = this.players.length;
      a.fill(0);
    }
  }
  get boss() {
    return this.foes.find((_, i) => this.map.enemies[i].style === "boss");
  }
  get chestXP() {
    return [...this.opened].reduce((sum, i) => sum + this.map.chests[i].xp, 0);
  }
  get remaining() {
    return this.foes.filter((p) => !p.dead).length;
  }
  get spawnX() {
    return this.map.checkpoints[this.checkpoint] ?? this.map.start;
  }
  get leader() {
    return this.party.find((p) => !p.dead) ?? this.party[0];
  }
  get hint() {
    const p = this.leader;
    if (
      this.map.secrets.some(
        (s) => Math.abs(p.x - s.x) < 75 && Math.abs(p.y - s.y) < 50,
      )
    )
      return "T · Entrer dans le conduit";
    if (this.notice) return this.message;
    if (this.boss)
      return ["I · Les tracts", "II · La barricade", "III · La révolution"][
        this.phase - 1
      ];
    const behind = this.foes.find((q) => !q.dead && q.x < p.x - 360);
    if (behind) return "← Ennemi derrière toi";
    return this.remaining
      ? "Vaincre les automates · " + this.remaining + " restants"
      : "Sortie →";
  }
  private announce(msg: string) {
    this.notice = 112;
    this.message = msg;
  }
  protected opponents(p: Fighter) {
    return p.index < this.party.length ? this.foes : this.party;
  }
  protected hostile(a: Fighter, b: Fighter) {
    return a.index < this.party.length !== b.index < this.party.length;
  }
  protected outside(p: Fighter) {
    return p.y > 805;
  }
  private warped = new Set<Fighter>();
  protected warp(p: Fighter) {
    const right = p.x < this.map.width / 2;
    p.x = right ? this.map.exit : this.map.start;
    this.previous[p.index] = p.x;
    if (right) this.warped.add(p);
    else this.warped.delete(p);
    p.y = this.map.platforms.find(
      (f) => f.solid && Math.abs(f.x - p.x) <= f.w / 2,
    )!.y;
    p.dir = right ? -1 : 1;
  }
  protected rescueX(p: Fighter) {
    const floors = this.map.platforms.filter((f) => f.solid);
    const closest = floors.reduce((a, b) =>
      Math.abs(p.x - a.x) - a.w / 2 < Math.abs(p.x - b.x) - b.w / 2 ? a : b,
    );
    return closest.x;
  }
  protected respawn(p: Fighter) {
    this.warped.delete(p);
    p.x = this.spawnX;
    p.y = 520;
    p.dir = 1;
  }
  protected defeated(p: Fighter) {
    if (!p.lives) p.dead = Infinity;
    if (!this.party.some((h) => h.lives > 0)) {
      this.winner = this.foes[0];
      return;
    }
    if (this.boss === p) {
      this.cleared = true;
      this.winner = this.leader;
    } else if (this.foes.includes(p)) this.announce(p.hero.id + " vaincu");
  }
  protected wound(p: Fighter, q: Fighter, amount: number) {
    const phases = this.map.enemies[q.index - this.party.length]?.phases;
    if (phases) {
      const gate = Math.round(q.hero.hp * (1 - this.phase / phases.length));
      amount = Math.min(amount, Math.max(0, q.hp - gate));
    }
    return super.wound(p, q, amount);
  }
  protected afterMove(p: Fighter) {
    p.x = Math.max(24, Math.min(this.map.width - 24, p.x));
    for (const o of this.map.obstacles) {
      if (p.y <= o.y || Math.abs(p.x - o.x) >= o.w / 2 + 17) continue;
      p.x = o.x + (this.previous[p.index] < o.x ? -1 : 1) * (o.w / 2 + 17);
      p.vx = 0;
    }
    if (this.foes.includes(p)) {
      // Keep patrols on their own section of the street.
      const home = this.map.enemies[p.index - this.party.length];
      const floor = this.map.platforms.find(
        (f) => f.solid && Math.abs(home.x - f.x) <= f.w / 2,
      )!;
      p.x = Math.max(
        floor.x - floor.w / 2 + 24,
        Math.min(floor.x + floor.w / 2 - 24, p.x),
      );
      return;
    }
    for (const trap of this.map.traps)
      if (
        this.ticks % trap.period < trap.period * 0.52 &&
        Math.abs(p.x - trap.x) < trap.w / 2 + 14 &&
        p.y > trap.y - 53 &&
        p.y <= trap.y + 10 &&
        !p.shield &&
        !p.hitGuard
      ) {
        p.hp = Math.max(0, p.hp - 9);
        p.vy = -10;
        p.shield = 45;
        this.effect(p.x, p.y - 25, 0xff6532, 15, 9);
      }
  }
  private ai(p: Fighter, e: Spawn): Input {
    const q = this.target(p);
    if (!q || p.dead) return idle;
    const dx = q.x - p.x,
      d = Math.abs(dx),
      dy = q.y - p.y,
      dir = Math.sign(dx),
      boss = e.style === "boss";
    if (!boss && d > 540) return idle;
    if (boss && this.phaseTimer === 1) return { axis: dir, attack: 2 };
    if (boss && this.phaseTimer) return idle;
    const caster = e.style === "caster";
    const axis =
      d > (caster ? 280 : boss ? 102 : 80) || dir * p.dir < 0 ? dir : 0;
    const obstacle = this.map.obstacles.some(
      (o) => Math.abs(p.x - o.x) < o.w / 2 + 64 && (o.x - p.x) * dir > 0,
    );
    const jump = p.ground && (dy < -105 || obstacle) && this.ticks % 12 === 0;
    const drop = p.ground && p.y < 600 && dy > 95;
    let attack: number | undefined;
    if (
      !p.action &&
      !p.lag &&
      !p.stun &&
      !q.shield &&
      !drop &&
      Math.abs(dy) < 95 &&
      this.ticks % (boss ? 10 : 17) === 0
    ) {
      let order: number[];
      if (boss) {
        order =
          this.phase === 1
            ? d < 114
              ? [1, 0]
              : d < 269
                ? [2, 0]
                : [0]
            : this.phase === 2
              ? d < 128
                ? [1, 3, 0]
                : [4, 2, 0]
              : d < 145
                ? [5, 4, 1, 3, 0]
                : [2, 0];
      } else order = d < 87 && e.style !== "brawler" ? [1, 0] : [0];
      if (d < (boss || caster ? 420 : e.style === "warden" ? 132 : 89))
        attack = order.find((k) => !p.cd[k] && (k !== 5 || p.meter === 100));
    }
    return { axis, jump, drop, attack };
  }
  step(inputs: Input[]) {
    if (this.winner) return;
    if (this.freeze) {
      super.step([]);
      return;
    }
    if (this.notice) this.notice--;
    if (this.phaseTimer) this.phaseTimer--;
    for (const p of this.players) this.previous[p.index] = p.x;
    const commands = this.party.map((p, i) => {
      const input = inputs[i] ?? idle;
      if (input.drop && !p.dead) {
        const n = this.map.secrets.findIndex(
          (s) => Math.abs(s.x - p.x) < 75 && Math.abs(p.y - s.y) < 50,
        );
        if (n !== -1) {
          const s = this.map.secrets[n];
          p.x = s.toX;
          p.y = s.toY;
          p.vy = 0;
          this.found.add(n);
          this.announce("Passage secret découvert");
          return idle;
        }
      }
      return input;
    });
    this.foes.forEach((p, i) => commands.push(this.ai(p, this.map.enemies[i])));
    super.step(commands);
    if (this.winner) return;
    const boss = this.boss;
    if (boss) {
      const phases = this.map.enemies[boss.index - this.party.length].phases!;
      const gate = Math.round(boss.hero.hp * (1 - this.phase / phases.length));
      if (this.phase < phases.length && boss.hp <= gate) {
        boss.hero.moves = phases[this.phase++];
        boss.hp = gate;
        boss.shield = 65;
        boss.stun = 0;
        boss.lag = boss.buffer = 0;
        boss.action = undefined;
        boss.vx = 0;
        boss.cd.fill(0);
        boss.meter = 100;
        boss.burn = 0;
        this.phaseTimer = 65;
        this.effect(boss.x, boss.y - 48, 0xff3344, 30);
        this.announce("Karl Marx · Phase " + this.phase);
      }
    }
    for (const p of this.party)
      if (!p.dead) {
        this.map.checkpoints.forEach((x, i) => {
          if (
            i > this.checkpoint &&
            p.x >= x &&
            (!this.warped.has(p) || this.previous[p.index] < x)
          ) {
            this.checkpoint = i;
            p.hp = p.hero.hp;
            this.announce("Relais activé · Vie restaurée");
            this.effect(x, 560, 0x68ffdc, 9);
          }
        });
        this.map.chests.forEach((c, i) => {
          if (
            !this.opened.has(i) &&
            Math.abs(c.x - p.x) < 50 &&
            Math.abs(c.y - p.y) < 48
          ) {
            this.opened.add(i);
            p.hp = Math.min(p.hero.hp, p.hp + 20);
            p.meter = Math.min(100, p.meter + 35);
            this.effect(c.x, c.y - 30, 0xffc64a, 10);
            this.announce(
              (this.map.secrets.some((s) => s.toX === c.x)
                ? "Secret · "
                : "Coffre · ") +
                "+" +
                c.xp +
                " XP en fin de mission",
            );
          }
        });
        if (!boss && p.x >= this.map.exit && p.ground && !this.remaining) {
          this.cleared = true;
          this.winner = p;
        }
      }
  }
}
