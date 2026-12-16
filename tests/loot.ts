import test from "node:test";
import assert from "node:assert/strict";
import { Progress } from "../src/progression.ts";
import { claim, daily, openChest, recruit, rollTier } from "../src/loot.ts";
import { Match } from "../src/sim.ts";
import { kael } from "../src/kael.ts";
import { blaze } from "../src/blaze.ts";
test("Online receipts, inventory and daily claims survive reload", () => {
  const data = new Map<string, string>();
  const disk = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
  };
  const p = new Progress(disk);
  assert.ok(p.onlineReward("one", true, 2, 200));
  assert.ok(p.onlineReward("two", false, 0, 100));
  assert.ok(p.onlineReward("three", true, 0, 0));
  const q = new Progress(disk);
  assert.equal(q.onlineReward("one", true, 2, 200), "");
  const v = q.loot;
  assert.deepEqual(v.chests, [1, 0, 1, 0]);
  assert.equal(v.coins, 15);
  assert.ok(claim(v, 0));
  assert.ok(claim(v, 1));
  assert.equal(claim(v, 1), "");
  assert.equal(claim(v, 2), "");
  assert.equal(v.chests[1], 2);
  v.day = "2020-01-01";
  daily(v);
  assert.deepEqual(v.claimed, [false, false, false]);
  assert.deepEqual(v.counts, [0, 0, 0]);
  const copy = new Progress(disk);
  copy.restore(q.snapshot());
  assert.deepEqual(copy.loot, v);
});
test("Chests, coins, duplicate fragments, full recruit and XP beyond level 50", () => {
  const p = new Progress(),
    v = p.loot;
  assert.ok(!p.unlocked("Nikola Tesla") && !p.unlocked("Albert Einstein"));
  v.chests = [1, 2, 1, 1];
  const eligible = [{ id: "Kael", profile: p.profiles.Kael }];
  p.profiles.Kael.xp = 4890;
  const open = (i: number) => openChest(v, i, eligible, () => 0);
  assert.ok(open(0));
  assert.equal(open(0), "");
  assert.equal(p.profiles.Kael.xp, 4930);
  assert.equal(v.coins, 20);
  v.shards[0] = 49;
  open(1);
  assert.equal(v.coins, 100);
  assert.ok(p.unlocked("Nikola Tesla"));
  open(1);
  assert.equal(v.coins, 190);
  open(2);
  assert.equal(v.coins, 430);
  open(3);
  assert.ok(p.unlocked("Albert Einstein"));
  assert.equal(recruit(v, 1), "");
  for (let i = 0; i < 100; i++) assert.ok(rollTier(true) >= 2);
});
test("No farming in training, local party shares loot, legacy progress retained", () => {
  const p = new Progress();
  const m = new Match(kael, blaze, undefined, true);
  m.winner = m.players[0];
  p.reward(m, false);
  assert.equal(p.loot.coins, 0);
  m.training = false;
  p.reward(m, false);
  p.reward(m, false);
  assert.equal(p.loot.coins, 15);
  assert.equal(
    p.loot.chests.reduce((a, b) => a + b),
    1,
  );
  const legacy = JSON.parse(p.snapshot());
  delete legacy.loot;
  legacy.profiles["Nikola Tesla"].xp = 100;
  const q = new Progress({
    getItem: () => JSON.stringify(legacy),
    setItem() {},
  });
  assert.ok(q.unlocked("Nikola Tesla"));
  assert.equal(recruit(q.loot, 1), "");
  q.loot.coins = 5000;
  assert.ok(recruit(q.loot, 1));
  assert.equal(q.loot.coins, 0);
  assert.ok(q.unlocked("Albert Einstein"));
});
