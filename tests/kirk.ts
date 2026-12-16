import { recruit, openChest } from "../src/loot.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { Versus } from "../src/versus.ts";
import { Progress } from "../src/progression.ts";
function arena(slot: number) {
  const m = new Versus([6, 0, 1, 3]);
  m.players.forEach((p, i) => {
    p.x = 500 + i * 60;
    p.y = 541;
    p.hp -= 15;
  });
  m.players[0].meter = 100;
  const idle = m.players.map(() => ({ axis: 0 }));
  m.step([{ axis: 0, attack: slot }, ...idle.slice(1)]);
  return {
    m,
    idle,
    cast: () => {
      for (let i = 0; i < m.players[0].hero.moves[slot].wind; i++) m.step(idle);
    },
  };
}
test("Parler · hostile targets, expiration and dodge", () => {
  const { m, idle, cast } = arena(2);
  cast();
  assert.deepEqual(
    m.players.map((p) => p.confused),
    [0, 180, 0, 180],
  );
  for (let i = 0; i < 180; i++) {
    while (m.freeze) m.step(idle);
    m.step(idle);
  }
  assert.equal(m.players[1].confused, 0);
  const b = arena(2);
  b.m.players[1].shield = 60;
  b.m.players[3].x = 970;
  b.cast();
  assert.ok(b.m.players.every((p) => !p.confused));
});
test("Parler · invert controls without mutating network input", () => {
  for (const [attack, slot] of [1, 0, 4, 3, 2, 5].entries()) {
    const m = new Versus([0, 6]);
    const p = m.players[0];
    p.meter = 100;
    p.confused = 1;
    const input = Object.freeze({ axis: 1, attack });
    m.step([input, { axis: 0 }]);
    assert.equal(p.action?.move, p.hero.moves[slot]);
    assert.equal(p.dir, -1);
    assert.equal(p.confused, 0);
  }
});
test("Ovation · heal and accelerate allies only", () => {
  const { m, cast } = arena(5);
  cast();
  assert.deepEqual(
    m.players.map((p) => p.hero.hp - p.hp),
    [3, 25, 3, 25],
  );
  assert.deepEqual(
    m.players.map((p) => p.haste),
    [180, 0, 180, 0],
  );
});
test("Kirk · migrate previous saves", () => {
  const save = JSON.parse(new Progress().snapshot());
  save.loot.owned.pop();
  save.loot.shards.pop();
  delete save.profiles["Charlie Kirk"];
  save.loot.coins = 231;
  const migrated = Progress.parseSnapshot(JSON.stringify(save));
  assert.equal(migrated.profiles["Charlie Kirk"].xp, 0);
  assert.equal(migrated.loot.coins, 231);
});
test("Kirk · locked until recruited, previous XP preserved", () => {
  const p = new Progress();
  assert.equal(p.unlocked("Charlie Kirk"), false);
  const old = JSON.parse(p.snapshot());
  old.profiles["Charlie Kirk"].xp = 500;
  old.loot.owned = [true, false, true];
  old.loot.shards = [0, 12, 0];
  const data = Progress.parseSnapshot(JSON.stringify(old));
  assert.deepEqual(data.loot.owned, [true, false, true, false]);
  assert.equal(data.profiles["Charlie Kirk"].xp, 500);
  p.loot.coins = 3999;
  assert.equal(recruit(p.loot, 3), "");
  p.loot.coins++;
  assert.ok(recruit(p.loot, 3));
  assert.equal(p.loot.coins, 0);
  assert.ok(p.unlocked("Charlie Kirk"));
  data.loot.chests[3] = 3;
  for (let i = 0; i < 3; i++) openChest(data.loot, 3, [], () => 0.99);
  assert.equal(data.loot.owned[3], true);
});
