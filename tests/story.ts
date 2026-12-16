import { Story } from "../src/story.ts";
import { levels } from "../src/levels.ts";
import { heroes } from "../src/powers.ts";
import { build, fresh } from "../src/progression.ts";
export function drive(m: Story) {
  const p = m.party[0],
    x = p.x;
  const q = m.foes
    .filter((f) => !f.dead)
    .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
  const dx = q ? q.x - x : 10000,
    d = Math.abs(dx),
    dir = Math.sign(dx),
    mage = p.hero.id === "Blaze";
  const fight = d < (mage ? 440 : 300);
  let axis = fight ? (d > (mage ? 218 : 74) || dir * p.dir < 0 ? dir : 0) : 1;
  let jump = false;
  if (p.ground) {
    const gap = m.map.platforms.some(
      (f) =>
        f.solid &&
        x <= f.x + f.w / 2 + 9 &&
        x > f.x + f.w / 2 - 50 &&
        f.x + f.w / 2 < m.map.width,
    );
    jump =
      gap ||
      m.map.obstacles.some((o) => o.x > x && o.x - x < 120 && p.y > o.y) ||
      m.map.traps.some((o) => o.x > x && o.x - x < 130 && p.y >= 600);
  }
  if (!p.ground && p.y > 550 && p.vy > 0 && p.x > 1100 && p.jumps === 1)
    jump = true;
  if (fight && q.y < p.y - 100 && p.ground) jump = true;
  const drop = p.ground && p.y < 500 && (!fight || q.y > p.y + 100);
  let attack: number | undefined;
  if (fight && Math.abs(q.y - p.y) < 82 && !q.shield) {
    const order =
      p.meter === 100 && (mage || d < 150)
        ? [5]
        : d < 90
          ? [0, 1]
          : mage
            ? [2, 0]
            : [4];
    attack = order.find((k) => !p.cd[k]);
  }
  return { axis, jump, drop, attack };
}
import test from "node:test";
import assert from "node:assert/strict";
import { Progress } from "../src/progression.ts";
import { catalog } from "../src/powers.ts";
function run(level: number, index = 0) {
  const m = new Story(levels[level], [build(heroes[index], fresh(), 0)]);
  const phases = new Set<number>();
  for (let t = 0; t < 5000 && !m.winner; t++) {
    phases.add(m.phase);
    m.step([drive(m)]);
  }
  assert.equal(m.winner, m.party[0]);
  assert.ok(m.cleared);
  assert.equal(m.remaining, 0);
  if (level === 0) {
    assert.equal(m.checkpoint, 2);
    assert.ok(m.party[0].x >= m.map.exit);
  } else assert.deepEqual([...phases], [1, 2, 3]);
  return m;
}
for (const [i, h] of heroes.entries()) {
  test(h.id + " · both missions with real inputs", () => {
    run(0, i);
    run(1, i);
  });
  for (const [k, move] of catalog[h.id].moves.entries()) {
    test(h.id + " story · " + move.name, () => {
      const hero = { ...h, moves: h.moves.slice() };
      const slot = k >= 8 ? 5 : 2;
      hero.moves[slot] = move;
      const m = new Story(levels[0], [hero]),
        p = m.leader,
        q = m.foes[0];
      p.meter = 100;
      p.y = move.kind === "dive" ? 497 : 610;
      p.x =
        q.x -
        ((
          {
            solar: 162,
            blink: 202,
            wall: 118,
            fire: 176,
            shot: 270,
            ghost: 260,
            dragon: 320,
          } as Record<string, number>
        )[move.kind] ?? 58);
      if (move.kind === "parry") for (let t = 0; t < 4; t++) m.step([]);
      if (move.kind === "rewind") p.hp -= 30;
      m.step([{ axis: 0, attack: slot }]);
      assert.equal(p.cd[slot], move.cool);
      if (["rewind", "warp", "midnight"].includes(move.kind)) {
        while (m.ticks <= move.wind) m.step([]);
        if (move.kind === "rewind") assert.equal(p.hp, p.hero.hp);
        if (move.kind === "warp") {
          assert.equal(p.x, m.map.exit);
          assert.equal(m.checkpoint, -1);
        }
        if (move.kind === "midnight") assert.equal(q.stopped, 120);
        assert.equal(m.damage[0], 0);
        return;
      }
      for (let tick = 0; tick < 130; tick++) m.step([{ axis: 0 }]);
      assert.ok(m.damage[0] > 0);
    });
  }
}
test("story unlocks and rewards persist, no skipping, no duplicate payouts", () => {
  let raw = "";
  const disk = {
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  };
  const p = new Progress(disk);
  assert.ok(p.canStart(0) && !p.canStart(1) && !p.unlocked("Karl Marx"));
  const boss = run(1);
  assert.equal(p.finishStory(boss), 0);
  const street = run(0);
  assert.equal(p.finishStory(street), 100 + street.chestXP);
  assert.equal(p.finishStory(street), 0);
  const read = new Progress(disk);
  assert.ok(read.canStart(1));
  assert.ok(!read.unlocked("Karl Marx"));
  assert.equal(read.finishStory(boss), 100);
  assert.equal(read.finishStory(boss), 0);
  assert.equal(read.loot.chests[2] + read.loot.chests[3], 1);
  assert.equal(read.loot.counts[2], 1);
  assert.ok(new Progress(disk).unlocked("Karl Marx"));
});
test("conduits, single-use chests, traps, blocked exit, checkpoint and game over", () => {
  const m = new Story(levels[0], [heroes[0]]),
    p = m.leader;
  p.x = 1990;
  p.y = 610;
  p.hp = 55;
  m.step([{ axis: 0, drop: true }]);
  assert.equal(m.found.size, 1);
  assert.equal(m.chestXP, 35);
  assert.equal(p.meter, 35);
  assert.equal(m.checkpoint, 0);
  m.step([{ axis: 0 }]);
  assert.equal(p.meter, 35);
  p.x = 1640;
  p.y = 610;
  m.step([{ axis: 0 }]);
  assert.equal(p.hp, p.hero.hp - 9);
  p.y = 820;
  m.step([{ axis: 0 }]);
  assert.equal(p.lives, 2);
  while (p.dead) m.step([{ axis: 0 }]);
  assert.equal(p.x, m.map.checkpoints[0]);
  assert.ok(p.shield);
  p.x = m.map.exit;
  p.y = 610;
  m.step([{ axis: 0 }]);
  assert.ok(!m.cleared);
  p.y = 820;
  p.lives = 1;
  m.step([{ axis: 0 }]);
  assert.ok(m.winner && !m.cleared);
  assert.equal(new Progress().finishStory(m), 0);
});
test("party of four, ranged and melee friendly fire disabled", () => {
  const m = new Story(levels[0], heroes.slice(0, 4));
  const friends = m.party.map((p) => p.hp);
  for (let t = 0; t < 35; t++)
    m.step(m.party.map(() => ({ axis: 0, attack: 0 })));
  assert.deepEqual(
    m.party.map((p) => p.hp),
    friends,
  );
  while (m.freeze) m.step([]);
  m.party[0].lives = 1;
  m.party[0].y = 830;
  m.step([]);
  assert.ok(!m.winner && m.leader === m.party[1]);
  assert.throws(() => new Story(levels[0], [...heroes, ...heroes]));
});
