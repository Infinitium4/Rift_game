import test from "node:test";
import assert from "node:assert/strict";
import { marx } from "../src/marx.ts";
import { Match } from "../src/sim.ts";
import { Progress, build, learn } from "../src/progression.ts";
import { kael } from "../src/kael.ts";
const idle = { axis: 0 };
function advance(m: Match, n: number) {
  while (n--) m.step([idle, idle]);
}
for (const [i, move] of marx.moves.entries())
  test("Karl Marx · " + move.name, () => {
    const m = new Match(marx, kael),
      [p, q] = m.players;
    advance(m, 36);
    q.x = p.x + (i === 4 ? 118 : 55);
    p.meter = 100;
    m.step([{ axis: 0, attack: i }, idle]);
    advance(m, 95);
    assert.ok(m.damage[0] >= move.damage);
    if (i === 5) assert.equal(p.meter, 0);
  });
test("Tracts store three stars and boost one special hit", () => {
  const m = new Match(marx, kael),
    [p, q] = m.players;
  advance(m, 40);
  for (let i = 0; i < 4; i++) {
    q.x = p.x + 100;
    m.step([{ axis: 0, attack: 0 }, idle]);
    advance(m, 42);
  }
  assert.equal(p.solidarity, 3);
  q.x = p.x + 70;
  const before = q.hp;
  m.step([{ axis: 0, attack: 2 }, idle]);
  advance(m, 20);
  assert.equal(p.solidarity, 0);
  assert.equal(before - q.hp, marx.moves[2].damage + 6);
});
test("Marx is added to existing v2 saves and can use each branch", () => {
  const initial = new Progress();
  initial.profiles.Kael.xp = 400;
  const store = new Progress({
    getItem: () =>
      JSON.stringify({ version: 2, profiles: { Kael: initial.profiles.Kael } }),
    setItem() {},
  });
  assert.equal(store.profiles.Kael.xp, 400);
  const p = store.profiles[marx.id];
  assert.equal(p.xp, 0);
  p.xp = 4900;
  for (let b = 0; b < 3; b++) {
    p.active[0] = b;
    for (let i = 0; i < 6; i++) assert.ok(learn(p, 0, b * 6 + i));
    assert.equal(build(marx, p, 0).talents?.length, 6);
  }
});
