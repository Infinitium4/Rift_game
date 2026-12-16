import { Fighter, Match, type Input } from "./sim.ts";
import { heroes } from "./powers.ts";
export type Seat = {
  bot?: number;
  hero: number;
  ready: boolean;
  online: boolean;
};
export type Lobby = {
  allowed: number[];
  code: string;
  seats: (Seat | null)[];
  you: number;
};
export type Result = {
  receipt: string;
  tier: number;
  winner: number;
  damage: number[];
  kos: number[];
};

// Slots 1 and 3 play blue, 2 and 4 play red.
export class Versus extends Match {
  constructor(
    ids: number[],
    readonly coop = false,
  ) {
    if (ids.length !== 2 && ids.length !== 4) throw Error("Invalid roster");
    super(heroes[ids[0]], heroes[ids[1]]);
    this.players = ids.map((id, i) => {
      const p = new Fighter(heroes[id], i);
      this.spawn(p);
      return p;
    });
    for (const counts of [
      this.kos,
      this.damage,
      this.signature,
      this.combos,
      this.dodges,
    ])
      while (counts.length < ids.length) counts.push(0);
  }
  label(i: number) {
    return this.coop
      ? (i % 2 ? "Bot " : "J") + (1 + Math.floor(i / 2))
      : "J" + (i + 1);
  }
  private spawn(p: Fighter) {
    p.dir = p.index % 2 ? -1 : 1;
    p.x = 640 - p.dir * (p.index < 2 ? 218 : 310);
  }
  protected respawn(p: Fighter) {
    this.spawn(p);
  }
  protected hostile(a: Fighter, b: Fighter) {
    return a.index % 2 !== b.index % 2;
  }
  protected opponents(p: Fighter) {
    return this.players.filter((q) => this.hostile(p, q));
  }
  protected defeated(p: Fighter) {
    if (p.lives) return;
    p.dead = Infinity;
    if (!this.players.some((q) => !this.hostile(p, q) && q.lives))
      this.winner = this.opponents(p).find((q) => q.lives > 0);
  }
}
// Compact input log allows deterministic catch-up after a brief disconnection.
export function encode(i: Input) {
  return (
    (i.axis + 1) |
    (+!!i.jump << 2) |
    (+!!i.dash << 3) |
    (+!!i.drop << 4) |
    (+!!i.rescue << 5) |
    (((i.attack ?? -1) + 1) << 6)
  );
}
export function decode(n: number): Input {
  return {
    axis: (n & 3) - 1,
    jump: !!(n & 4),
    dash: !!(n & 8),
    drop: !!(n & 16),
    rescue: !!(n & 32),
    attack: n >= 64 ? (n >> 6) - 1 : undefined,
  };
}
