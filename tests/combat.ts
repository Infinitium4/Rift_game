import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../src/sim.ts";
import { kael } from "../src/kael.ts";
import { blaze } from "../src/blaze.ts";
const idle = { axis: 0 };
function advance(m: Match, n: number) {
  while (n--) m.step([idle, idle]);
}
test("landing, double jump, platform", () => {
  const m = new Match(kael, blaze),
    p = m.players[0];
  advance(m, 50);
  assert.equal(p.y, 541);
  for (let i = 0; i < 2; i++) {
    m.step([{ axis: 0, jump: true }, idle]);
    advance(m, 6);
  }
  assert.equal(p.jumps, 0);
  advance(m, 120);
  assert.equal(p.y, 382);
  assert.equal(p.jumps, 2);
});
for (const h of [kael, blaze])
  h.moves.forEach((move, attack) =>
    test(h.id + " " + move.name, () => {
      const m = new Match(h, kael),
        [p, q] = m.players;
      advance(m, 30);
      p.meter = 100;
      q.x = p.x + (move.kind === "fire" ? 175 : 60);
      m.step([{ axis: 0, attack }, idle]);
      assert.equal(p.cd[attack], move.cool);
      if (attack === 5) assert.equal(p.meter, 0);
      advance(m, 100);
      assert.ok(q.hp < q.hero.hp);
    }),
  );
test("dash evades slash", () => {
  const m = new Match(kael, blaze),
    [p, q] = m.players;
  q.x = p.x + 50;
  m.step([
    { axis: 0, attack: 0 },
    { axis: 0, dash: true },
  ]);
  advance(m, 16);
  assert.equal(q.hp, q.hero.hp);
});
test("KO, respawn, fall, victory", () => {
  const m = new Match(kael, blaze),
    [p, q] = m.players;
  q.x = p.x + 50;
  q.hp = 1;
  m.step([{ axis: 0, attack: 0 }, idle]);
  advance(m, 100);
  assert.equal(q.lives, 2);
  assert.equal(q.hp, q.hero.hp);
  assert.ok(q.shield);
  for (let i = 0; i < 2; i++) {
    q.y = 840;
    advance(m, 110);
  }
  assert.equal(m.winner, p);
});
test("buffered jump triggers on landing and late jump after leaving edge", () => {
  const m = new Match(kael, blaze),
    p = m.players[0];
  Object.assign(p, { jumps: 0, y: 536, vy: 9 });
  m.step([{ axis: 0, jump: true }, idle]);
  assert.equal(p.ground, true);
  advance(m, 1);
  assert.ok(p.vy < 0);
  Object.assign(p, { ground: true, x: 1060, y: 541, vy: 0, jumps: 2 });
  m.step([{ axis: 1 }, idle]);
  assert.ok(!p.ground);
  m.step([{ axis: 0, jump: true }, idle]);
  assert.equal(p.jumps, 1);
});
test("swept landing chooses first crossed platform", () => {
  const m = new Match(kael, blaze, [
    { x: 420, y: 445, w: 100 },
    { x: 420, y: 433, w: 100 },
  ]);
  m.players[0].vy = 21;
  advance(m, 1);
  assert.equal(m.players[0].y, 433);
});
test("explosion misses outside circular radius", () => {
  const m = new Match(blaze, kael),
    [p, q] = m.players;
  p.action = { move: blaze.moves[1], t: blaze.moves[1].wind, hit: false };
  q.x = p.x + 134;
  q.y = p.y - 140;
  advance(m, 1);
  assert.equal(q.hp, kael.hp);
});
test("simultaneous meteors cannot chain stun", () => {
  const m = new Match(blaze, kael),
    [p, q] = m.players;
  for (const s of m.shots.slice(0, 5))
    Object.assign(s, {
      life: 2,
      x: q.x,
      y: q.y - 32,
      owner: p,
      move: blaze.moves[5],
    });
  advance(m, 1);
  assert.equal(q.hp, kael.hp - blaze.moves[5].damage);
  assert.ok(q.hitGuard > q.stun);
});
import { bot } from "../src/bot.ts";
import { STEP_MS } from "../src/sim.ts";
test("secondary platforms allow jumping up and dropping down, floor blocks drop", () => {
  const m = new Match(kael, blaze),
    p = m.players[0];
  advance(m, 40);
  m.step([{ axis: 0, jump: true }, idle]);
  advance(m, 65);
  assert.equal(p.y, 382);
  m.step([{ axis: 0, drop: true }, idle]);
  advance(m, 45);
  assert.equal(p.y, 541);
  m.step([{ axis: 0, drop: true }, idle]);
  assert.equal(p.y, 541);
});
for (const hero of [kael, blaze]) {
  test(hero.id + " can recover once per flight without jumps", () => {
    const m = new Match(hero, hero),
      p = m.players[0];
    Object.assign(p, { x: 135, y: 628, jumps: 0 });
    m.step([{ axis: 1, rescue: true }, idle]);
    assert.equal(p.rescueReady, false);
    for (let t = 0; t < 80 && !p.ground; t++) m.step([{ axis: 1 }, idle]);
    assert.ok(p.ground && p.rescueReady && p.lives === 3);
  });
}
test("a confirmed light attack links into a heavy before recovery ends", () => {
  for (const hit of [false, true]) {
    const m = new Match(kael, blaze),
      [p, q] = m.players;
    advance(m, 40);
    if (hit) q.x = p.x + 50;
    m.step([{ axis: 0, attack: 0 }, idle]);
    while (p.action) advance(m, 1);
    assert.equal(p.lag, kael.moves[0].recovery);
    m.step([{ axis: 0, attack: 1 }, idle]);
    assert.equal(p.action?.move === kael.moves[1], hit);
    if (hit) {
      advance(m, 25);
      assert.equal(q.hp, blaze.hp - 24);
    }
  }
});
test("training resets stocks, allows ultimates and an idle dummy", () => {
  const m = new Match(blaze, kael, undefined, true);
  const [p, q] = m.players;
  assert.deepEqual(bot(m, 0), idle);
  assert.equal(p.meter, 100);
  for (let i = 0; i < 5; i++) {
    q.hp = 0;
    advance(m, 50);
  }
  assert.equal(q.lives, 3);
  assert.equal(m.winner, undefined);
});
test("AI recovers and dodges a telegraphed heavy attack", () => {
  const m = new Match(kael, blaze),
    [q, p] = m.players;
  q.x = p.x - 75;
  q.action = { move: kael.moves[1], t: 10, hit: false };
  assert.ok(bot(m, 3).dash);
  q.action = undefined;
  q.x = 400;
  Object.assign(p, { x: 1150, y: 610, jumps: 0 });
  for (let i = 0; i < 100; i++) m.step([idle, bot(m, 2)]);
  assert.ok(p.ground && p.lives === 3);
});
test("identical inputs at 30, 60 and 120 rendering frames per second", () => {
  function simulate(rate: number) {
    const m = new Match(kael, blaze);
    let elapsed = 0;
    for (let frame = 0; frame < rate * 10; frame++) {
      elapsed += 1000 / rate;
      while (elapsed >= STEP_MS) {
        m.step([bot(m, 2, 0), bot(m, 3)]);
        elapsed -= STEP_MS;
      }
    }
    return [m.ticks, m.players, m.shots];
  }
  assert.deepEqual(simulate(30), simulate(60));
  assert.deepEqual(simulate(60), simulate(120));
});

test("Walking holds melee distance, dash crosses and an idle defender keeps the edge", () => {
  const m = new Match(kael, blaze),
    [a, b] = m.players;
  a.y = b.y = 541;
  for (let t = 0; t < 90; t++) m.step([{ axis: 1 }, { axis: -1 }]);
  assert.ok(b.x - a.x >= 71);
  m.step([{ axis: 1, dash: true }, idle]);
  advance(m, 13);
  assert.ok(a.x > b.x);
  a.x = 904;
  b.x = 1051;
  a.vx = b.vx = 0;
  for (let t = 0; t < 70; t++) m.step([{ axis: 1 }, idle]);
  assert.equal(b.x, 1051);
  assert.ok(b.ground);
});
test("A special survives held light during recovery", () => {
  const m = new Match(kael, blaze),
    p = m.players[0];
  p.lag = 4;
  for (let t = 0; t < 6; t++) m.step([{ axis: 0, attack: t ? 0 : 2 }, idle]);
  assert.equal(p.action?.move.kind, "rush");
});
test("Fast fall accelerates descent and lands on the platform", () => {
  const m = new Match(kael, blaze),
    p = m.players[0];
  p.y = 310;
  p.vy = 1;
  m.step([{ axis: 0, drop: true }, idle]);
  assert.ok(p.vy >= 16);
  advance(m, 5);
  assert.equal(p.y, 382);
});
