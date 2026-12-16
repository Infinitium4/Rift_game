import test from "node:test";
import assert from "node:assert/strict";
import { einstein, extraTime } from "../src/einstein.ts";
import { Match } from "../src/sim.ts";
import { bot } from "../src/bot.ts";
import { Progress, build, learn } from "../src/progression.ts";
const idle = { axis: 0 };
function duel(extra = -1) {
  const moves = einstein.moves.slice();
  if (extra >= 0) moves[2] = extraTime[extra];
  const m = new Match({ ...einstein, moves }, einstein);
  const [p, q] = m.players;
  p.x = 420;
  q.x = 500;
  p.y = q.y = 541;
  p.meter = 100;
  return m;
}
function cast(m: Match, slot: number) {
  const start = m.ticks;
  m.step([{ axis: 0, attack: slot }, idle]);
  while (m.ticks <= start + m.players[0].hero.moves[slot].wind)
    m.step([idle, idle]);
}
test("Einstein · rewind uses HP exactly 180 steps earlier without moving anyone", () => {
  const m = duel(),
    [p, q] = m.players;
  p.hp = 72;
  q.hp = 55;
  for (let i = 0; i < 20; i++) m.step([idle, idle]);
  p.hp = 33;
  while (m.ticks < 189) m.step([idle, idle]);
  cast(m, 4);
  assert.equal(p.hp, 72);
  assert.equal(p.x, 420);
  assert.equal(q.hp, 55);
  assert.equal(m.damage[0], 0);
});
test("Einstein · fixed field pauses foes and projectiles for 120 steps", () => {
  const m = duel(),
    [p, q] = m.players;
  cast(m, 5);
  assert.equal(q.stopped, 120);
  const x = q.x,
    start = m.ticks;
  p.x = 1010;
  Object.assign(m.shots[0], {
    life: 40,
    x: 560,
    y: 500,
    vx: 5,
    owner: q,
    move: q.hero.moves[0],
  });
  while (m.ticks < start + 119) m.step([idle, { axis: 1 }]);
  assert.equal(q.x, x);
  assert.equal(m.shots[0].life, 40);
  m.step([idle, { axis: 1 }]);
  assert.ok(q.x > x);
  assert.equal(m.shots[0].x, 565);
  assert.equal(p.pause, undefined);
});
test("Einstein · crosses Sky Ruins both ways", () => {
  const m = duel(),
    p = m.players[0];
  cast(m, 3);
  assert.equal(p.x, 992);
  assert.ok(p.ground);
  while (p.cd[3]) m.step([idle, idle]);
  cast(m, 3);
  assert.equal(p.x, 288);
});
test("Einstein · slow, haste and stolen time", () => {
  const m = duel();
  cast(m, 2);
  assert.ok(m.players[1].slow > 0);
  assert.equal(m.signature[0], 6);
  for (const i of [1, 3]) {
    const d = duel(i),
      p = d.players[0];
    p.cd[3] = 190;
    cast(d, 2);
    while (d.ticks < 40) d.step([idle, idle]);
    assert.equal(p.cd[3], i === 3 ? 90 : 120);
  }
});
test("Einstein · bot and specializations", () => {
  const m = duel();
  for (let i = 0; i < 200; i++) m.step([idle, bot(m, 3)]);
  assert.ok(m.damage[1] > 0);
  const p = new Progress().profiles[einstein.id];
  p.xp = 4900;
  for (let b = 0; b < 3; b++) {
    p.active[0] = b;
    for (let i = 0; i < 6; i++) assert.ok(learn(p, 0, 6 * b + i));
    assert.equal(build(einstein, p, 0).talents?.length, 6);
  }
});
import { Story } from "../src/story.ts";
import { levels } from "../src/levels.ts";
import { kael } from "../src/kael.ts";
test("Einstein · heals living allies only, no resurrection or HP loss", () => {
  const m = new Story(levels[0], [einstein, kael, kael, kael]);
  const [p, a, b, c] = m.party;
  for (let i = 0; i < 180; i++) {
    b.hp = 70;
    m.step([]);
  }
  p.hp = 48;
  a.hp = 53;
  b.hp = 95;
  c.hp = 0;
  c.dead = 50;
  cast(m, 4);
  assert.equal(p.hp, p.hero.hp);
  assert.equal(a.hp, a.hero.hp);
  assert.equal(b.hp, 95);
  assert.equal(c.hp, 0);
  assert.ok(c.dead);

  while (p.action || p.lag) m.step([]);
  p.meter = 100;
  cast(m, 5);
  assert.equal(a.stopped, 0);
});
