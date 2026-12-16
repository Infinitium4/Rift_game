import test from "node:test";
import assert from "node:assert/strict";
import { build, Progress, equipUltimate, upgrade } from "../src/progression.ts";
import { kael } from "../src/kael.ts";
import { blaze } from "../src/blaze.ts";
import { Match } from "../src/sim.ts";
const idle = { axis: 0 };
function duel(hero: typeof kael, dx: number) {
  const profile = new Progress().profiles[hero.id];
  profile.xp = 4400;
  assert.ok(equipUltimate(hero.id, profile, 0, 9));
  const m = new Match(build(hero, profile, 0), kael);
  const [p, q] = m.players;
  p.x = 470;
  p.y = q.y = 541;
  q.x = p.x + dx;
  p.meter = 100;
  m.step([{ axis: 0, attack: 5 }, idle]);
  return m;
}
test("Level 45 variants persist per build and share ranks", () => {
  let raw = "";
  const disk = {
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  };
  const store = new Progress(disk);
  for (const h of [kael, blaze]) {
    const p = store.profiles[h.id];
    p.xp = 4399;
    assert.equal(equipUltimate(h.id, p, 0, 9), false);
    p.xp = 4400;
    assert.ok(equipUltimate(h.id, p, 0, 9));
    assert.equal(p.builds[1].ultimate, 8);
    const before = build(h, p, 0).moves[5];
    assert.ok(upgrade(p, 8));
    assert.ok(build(h, p, 0).moves[5].cool < before.cool);
  }
  store.save();
  assert.deepEqual(new Progress(disk).profiles, store.profiles);
});
test("Titan destroys hostile shots and hits once; timed dodge avoids it", () => {
  for (const dodge of [true, false]) {
    const m = duel(blaze, 320);
    while (m.ticks < 42) m.step([idle, idle]);
    const s = m.shots[0];
    Object.assign(s, {
      life: 80,
      x: 600,
      y: 500,
      vx: -10,
      owner: m.players[1],
      move: blaze.moves[0],
    });
    m.step([idle, { axis: 0, dash: dodge }]);
    assert.equal(s.life, 0);
    while (m.ticks < 75) m.step([idle, idle]);
    assert.equal(m.damage[0], dodge ? 0 : 34);
  }
});
test("Rift hits twice ahead and never behind", () => {
  for (const dx of [-100, 200]) {
    const m = duel(kael, dx);
    while (m.ticks < 72) m.step([idle, idle]);
    assert.equal(m.damage[0], dx < 0 ? 0 : 36);
  }
});
