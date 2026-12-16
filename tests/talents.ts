import test from "node:test";
import assert from "node:assert/strict";
import { kael as K } from "../src/kael.ts";
import { blaze as B } from "../src/blaze.ts";
import { catalog } from "../src/powers.ts";
import { Match } from "../src/sim.ts";
import { specialize, modify, allowance, refundable } from "../src/talents.ts";
import {
  fresh,
  build,
  learn,
  Progress,
  selected,
  storageKey,
  points,
} from "../src/progression.ts";
const idle = { axis: 0 };
function advance(m: Match, n: number) {
  while (n--) m.step([idle, idle]);
}
function duel(a = K, b = K) {
  const m = new Match(a, b);
  advance(m, 40);
  m.players[1].x = m.players[0].x + 55;
  return m;
}
// Start at the first active frame, keeping real collision and damage resolution.
function strike(m: Match, k = 0, i = 0) {
  const p = m.players[i],
    q = m.players[1 - i],
    move = p.hero.moves[k];
  p.action = { move, t: move.wind, hit: false };
  m.step([idle, idle]);
  return q.hp;
}
function ready(m: Match) {
  advance(m, 27);
  m.players.forEach((p, i) =>
    Object.assign(p, {
      x: 420 + 55 * i,
      y: 541,
      vx: 0,
      vy: 0,
      action: undefined,
      ground: true,
    }),
  );
}
test("assassin movement, critical cadence and KO cooldown reset", () => {
  const h = specialize(K, [0, 1, 2, 3, 4, 5]);
  assert.ok(
    h.speed > K.speed &&
      h.jump > K.jump &&
      h.dashCool < K.dashCool &&
      h.dashSpeed > K.dashSpeed &&
      h.moves[2].speed! > 16,
  );
  const m = duel(h);
  for (let i = 1; i <= 4; i++) {
    strike(m);
    assert.equal(m.damage[0], i * 7 + (i === 4 ? 3 : 0));
    ready(m);
  }
  m.players[0].cd[2] = 130;
  m.players[0].recover = 20;
  m.players[1].hp = 0;
  advance(m, 1);
  assert.equal(m.players[0].recover + m.players[0].cd[2], 0);
});
test("knight armor, knockback, low health reduction, extended parry and single counter buff", () => {
  const ids = [6, 7, 8, 9, 10, 11];
  const h = specialize(K, ids);
  assert.equal(h.hp, K.hp + 6);
  const m = duel(h),
    base = duel();
  strike(base, 0, 1);
  strike(m, 0, 1);
  assert.ok(Math.abs(m.players[0].vx) < Math.abs(base.players[0].vx));
  ready(m);
  m.players[0].hp = 30;
  assert.equal(strike(m, 0, 1), 24);
  ready(m);
  const guard = modify(catalog.Kael.moves[3], h.talents);
  assert.equal(guard.time, 24);
  m.players[0].action = { move: guard, t: 22, hit: false };
  strike(m, 0, 1);
  assert.equal(m.damage[0], 15);
  assert.equal(m.players[0].empowered, 180);
  ready(m);
  strike(m);
  assert.equal(m.damage[0], 27);
  ready(m);
  strike(m);
  assert.equal(m.damage[0], 34);
});
test("blade range, link, heavy, recovery, specials and temporary combo damage", () => {
  const h = specialize(K, [12, 13, 14, 15, 16, 17]);
  assert.equal(h.moves[0].range, 109);
  assert.equal(h.moves[1].damage, 19);
  assert.equal(h.moves[0].recovery, 7);
  assert.equal(h.moves[2].damage, 15);
  const m = duel(h);
  strike(m);
  assert.equal(m.players[0].combo, 24);
  ready(m);
  strike(m, 1);
  assert.equal(m.combos[0], 1);
  ready(m);
  strike(m);
  assert.equal(m.damage[0], 35);
  advance(m, 130);
  assert.equal(m.players[0].fury, 0);
});
test("inferno nonstacking burn, radius, duration, damage, detonation cooldown", () => {
  const h = specialize(B, [0, 1, 2, 3, 4, 5]),
    m = duel(h);
  assert.equal(h.moves[1].range, 134);
  assert.equal(h.moves[1].damage, 18);
  assert.equal(h.moves[2].damage, 17);
  strike(m, 1);
  assert.equal(m.players[1].burn, 180);
  advance(m, 65);
  assert.equal(m.damage[0], 19);
  ready(m);
  strike(m, 1);
  assert.equal(m.damage[0], 42);
  assert.equal(m.players[1].burn, 0);
  ready(m);
  strike(m, 1);
  ready(m);
  strike(m, 1);
  assert.equal(m.damage[0], 78);
});
test("phoenix flight, life, capped healing, KO and once per match survival", () => {
  const h = specialize(B, [6, 7, 8, 9, 10, 11]),
    m = duel(h),
    p = m.players[0];
  assert.ok(h.air > B.air && h.returnSpeed > B.returnSpeed && h.hp === 101);
  p.hp = 70;
  advance(m, 660);
  assert.equal(p.hp, 76);
  m.players[1].hp = 0;
  advance(m, 1);
  assert.equal(p.hp, 81);
  advance(m, 160);
  ready(m);
  p.hp = 1;
  strike(m, 0, 1);
  assert.equal(p.hp, 12);
  assert.equal(p.shield, 45);
  advance(m, 60);
  ready(m);
  p.hp = 1;
  strike(m, 0, 1);
  assert.equal(p.lives, 2);
  advance(m, 160);
  ready(m);
  p.hp = 1;
  strike(m, 0, 1);
  assert.equal(p.lives, 1);
  const fall = duel(h);
  fall.players[0].y = 850;
  advance(fall, 1);
  assert.equal(fall.players[0].lives, 2);
});
test("arcanist speed, distance, zone width, cooldown, duration and bounded split", () => {
  const h = specialize(B, [12, 13, 14, 15, 16, 17]),
    m = duel(h);
  assert.equal(h.moves[0].speed, 13.2);
  assert.equal(h.moves[0].time, 51);
  assert.equal(h.moves[4].range, B.moves[4].range + 12);
  assert.equal(h.moves[2].cool, B.moves[2].cool - 12);
  assert.equal(h.moves[4].time, B.moves[4].time + 30);
  strike(m);
  assert.equal(m.shots.filter((s) => s.life && s.fragment).length, 2);
  advance(m, 60);
  assert.equal(m.damage[0], 9);
  assert.ok(m.shots.every((s) => !s.life));
});
test("talent points, prerequisites, build switches, save validation and legacy import", () => {
  let raw = "";
  const old = {
    ...fresh(),
    xp: 4900,
    builds: [0, 1].map((passive) => ({
      passive,
      ultimate: 8,
      skills: [0, 1, 2],
    })),
  };
  const disk = {
    getItem: (key: string) =>
      key === storageKey
        ? raw || null
        : JSON.stringify({ version: 1, profiles: { Kael: old } }),
    setItem: (_: string, s: string) => {
      raw = s;
    },
  };
  const store = new Progress(disk),
    p = store.profiles.Kael;
  assert.equal(p.builds.length, 3);
  assert.equal(selected(p, 1).passive, 1);
  assert.equal(allowance(1), 1);
  assert.equal(allowance(50), 10);
  assert.equal(learn(p, 0, 5), false);
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) assert.ok(learn(p, 0, i));
  assert.ok(!learn(p, 0, 10));
  assert.equal(points(p), 49);
  const h = build(K, p, 0);
  p.active[0] = 2;
  selected(p, 0).name = "Céleste";
  assert.ok(learn(p, 0, 12));
  assert.equal(h.talents?.length, 10);
  store.save();
  assert.deepEqual(new Progress(disk).profiles, store.profiles);
  const bad = JSON.parse(raw);
  bad.profiles.Kael.builds[2].talents = [17];
  raw = JSON.stringify(bad);
  assert.deepEqual(new Progress(disk).profiles.Kael, fresh());
});
test("mastery requires real dodges, counts signature damage and pays once", () => {
  const m = duel();
  m.step([{ axis: 0, dash: true }, idle]);
  assert.equal(m.dodges[0], 0);
  strike(m, 0, 1);
  assert.equal(m.dodges[0], 1);
  ready(m);
  strike(m, 2);
  assert.equal(m.signature[0], 13);
  const store = new Progress(),
    p = store.profiles.Kael;
  p.mastery = [2, 90, 7, 9, 14];
  m.combos[0] = 1;
  m.kos[0] = 3;
  m.winner = m.players[0];
  const result = store.reward(m, true)[0];
  assert.equal(result.titles.length, 5);
  assert.equal(p.xp, 350);
  const next = duel();
  next.winner = next.players[0];
  assert.equal(store.reward(next, true)[0].titles.length, 0);
  assert.equal(p.xp, 450);
});
test("Forks allow either route, refunds preserve connectivity and saves", () => {
  let raw = "";
  const disk = {
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  };
  const store = new Progress(disk);
  for (const p of Object.values(store.profiles)) {
    p.xp = 4900;
    for (let j = 0; j < 3; j++) {
      p.active[0] = j;
      const start = j * 6;
      for (const n of [0, 2, 4, 5]) assert.ok(learn(p, 0, start + n));
      const ids = selected(p, 0).talents;
      assert.ok(!refundable(ids, start + 4));
      assert.ok(!learn(p, 0, start + 3));
      for (const n of [1, 3]) assert.ok(learn(p, 0, start + n));
      assert.ok(refundable(ids, start + 4));
      ids.splice(ids.indexOf(start + 4), 1);
    }
  }
  store.save();
  assert.deepEqual(new Progress(disk).profiles, store.profiles);
});
