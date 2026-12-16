import test from "node:test";
import assert from "node:assert/strict";
import { tesla, teslaBoss, teslaExtras } from "../src/tesla.ts";
import { Match } from "../src/sim.ts";
import { Progress, build, learn } from "../src/progression.ts";
import { bot } from "../src/bot.ts";
const idle = { axis: 0 };
function advance(m: Match, n: number) {
  while (n--) m.step([idle, idle]);
}
function cast(extra: number, dx: number) {
  const moves = tesla.moves.slice();
  if (extra >= 0) moves[2] = teslaExtras[extra];
  const m = new Match({ ...tesla, moves }, tesla);
  advance(m, 45);
  const [p, q] = m.players;
  q.x = p.x + dx;
  p.meter = 100;
  m.step([{ axis: 0, attack: extra < 0 ? ~extra : 2 }, idle]);
  return m;
}
for (const [i, move] of tesla.moves.entries())
  test("Tesla · " + move.name, () => {
    const m = cast(~i, 80);
    advance(m, 105);
    assert.ok(m.damage[0] >= move.damage);
    if (i === 2) assert.equal(m.signature[0], move.damage);
    if (i === 3) assert.ok(m.players[0].x > 600);
    if (i === 4 || i === 5) assert.ok(m.damage[0] > move.damage);
  });
test("Tesla · magnet intercepts a moving shot; overcharge boosts the next discharge", () => {
  for (const extra of [0, 1]) {
    const m = cast(extra, 200);
    advance(m, 42);
    m.step(
      extra ? [{ axis: 0, attack: 0 }, idle] : [idle, { axis: 0, attack: 0 }],
    );
    advance(m, 30);
    assert.deepEqual(m.damage, extra ? [7, 0] : [0, 0]);
  }
});
test("Tesla · telegraphed thunder misses a moving target", () => {
  const m = cast(2, 200);
  for (let i = 0; i < 30; i++) m.step([idle, { axis: 1 }]);
  assert.equal(m.damage[0], 0);
});
test("Tesla · cage slows; singularity attracts before exploding", () => {
  const cage = cast(3, 122);
  advance(cage, 22);
  assert.ok(cage.players[1].slow);
  const v = cast(4, 214),
    q = v.players[1],
    x = q.x;
  advance(v, 45);
  assert.ok(q.x < x);
  assert.equal(v.damage[0], 0);
  advance(v, 40);
  assert.equal(v.damage[0], 20);
});
test("Tesla · builds persist across v2 migration", () => {
  let raw = JSON.stringify({
    version: 2,
    profiles: { Kael: new Progress().profiles.Kael },
  });
  const storage = {
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  };
  const store = new Progress(storage),
    p = store.profiles[tesla.id];
  p.xp = 4900;
  for (let b = 0; b < 3; b++) {
    p.active[0] = b;
    for (let j = 0; j < 6; j++) assert.ok(learn(p, 0, b * 6 + j));
    const h = build(tesla, p, 0);
    if (b === 0) assert.equal(h.moves[2].range, 298);
    if (b === 1) assert.equal(h.moves[4].interval, 32);
    if (b === 2) assert.equal(h.moves[3].speed, 20);
  }
  store.save();
  assert.deepEqual(new Progress(storage).profiles[tesla.id], p);
});
test("Tesla · bot attacks and boss phases remain separate", () => {
  const m = new Match(tesla, tesla);
  for (let i = 0; i < 350; i++) m.step([idle, bot(m, 3)]);
  assert.ok(m.damage[1] > 0);
  assert.equal(teslaBoss.phases?.length, 3);
  assert.ok(teslaBoss.hero.hp > tesla.hp);
});
