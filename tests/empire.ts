import test from "node:test";
import assert from "node:assert/strict";
import { Versus } from "../src/versus.ts";
import { Progress } from "../src/progression.ts";
import { openChest } from "../src/loot.ts";

test("L’Empire · flanking guards, team targeting and 720 simulation ticks", () => {
  const m = new Versus([5, 1, 0, 3]);
  const [p, a, ally, b] = m.players;
  const idle = m.players.map(() => ({ axis: 0 }));
  p.meter = 100;
  m.step([{ axis: 0, attack: 5 }, ...idle.slice(1)]);
  for (let i = 0; i < 20; i++) m.step(idle);
  assert.equal(p.empire, 720);
  assert.equal(p.guards.size, 4);
  const start = m.ticks;
  for (let i = 0; i < 850 && m.ticks < start + 719; i++) m.step(idle);
  assert.equal(p.empire, 1);
  assert.equal(a.hero.hp - a.hp, 40);
  assert.equal(b.hero.hp - b.hp, 40);
  assert.equal(ally.hp, ally.hero.hp);
  m.step(idle);
  assert.equal(p.empire, 0);
  assert.equal(p.guards.size, 0);
});
test("L’Empire · +25% on Estoc only during buff", () => {
  for (const duration of [0, 60]) {
    const m = new Versus([5, 0]);
    const [p, q] = m.players;
    p.empire = duration;
    p.x = 600;
    q.x = 660;
    for (let i = 0; i < 12; i++)
      m.step([{ axis: 0, attack: i === 0 ? 0 : undefined }, { axis: 0 }]);
    assert.equal(m.damage[0], duration ? 10 : 8);
  }
});
test("Napoléon · pre-Empire save and legendary fragments", () => {
  const data = JSON.parse(new Progress().snapshot());
  delete data.profiles.Napoléon;
  data.loot.owned = [true, false];
  data.loot.shards = [0, 24];
  const { loot, profiles } = Progress.parseSnapshot(JSON.stringify(data));
  assert.deepEqual(loot.owned, [true, false, false, false]);
  assert.deepEqual(loot.shards, [0, 24, 0, 0]);
  assert.equal(profiles.Napoléon.xp, 0);
  loot.chests = [0, 1, 1, 5];
  for (const tier of [1, 2]) openChest(loot, tier, [], () => 0.99);
  assert.equal(loot.shards[2], 0);
  for (let i = 0; i < 5; i++) openChest(loot, 3, [], () => 0.65);
  assert.equal(loot.owned[2], true);
});
