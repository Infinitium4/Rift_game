import test from "node:test";
import assert from "node:assert/strict";
import { Progress } from "../src/progression.ts";
import {
  botTier,
  train,
  recruitPrice,
  chestContents,
  claim,
  daily,
  openChest,
  recruit,
  rollTier,
} from "../src/loot.ts";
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
  assert.equal(v.coins, 70);
  assert.equal(v.shards[1], 3);
  assert.ok(p.unlocked("Nikola Tesla"));
  open(1);
  assert.equal(v.coins, 120);
  assert.equal(v.shards[1], 7);
  open(2);
  assert.equal(v.coins, 270);
  assert.equal(v.shards[1], 16);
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
test("AI chest odds by difficulty and solo victory payouts", () => {
  const odds = [
    [55, 30, 12, 3],
    [30, 40, 24, 6],
    [0, 45, 43, 12],
  ];
  for (const [index, expected] of odds.entries()) {
    const level = index + 1,
      counts = [0, 0, 0, 0];
    for (let i = 0; i < 100; i++)
      counts[botTier(level, () => (i + 0.5) / 100)]++;
    assert.deepEqual(counts, expected);
    const p = new Progress();
    for (const [training, won] of [
      [true, true],
      [false, false],
      [false, true],
    ]) {
      const m = new Match(kael, blaze, undefined, training);
      m.winner = m.players[won ? 0 : 1];
      p.reward(m, true, level);
      p.reward(m, true, level);
      assert.equal(
        p.loot.chests.reduce((a, b) => a + b),
        Number(!training && won),
      );
    }
    if (level === 3) assert.equal(p.loot.chests[0], 0);
  }
});
test("No duplicate rewards, even when only legendary recruitment remains", () => {
  const p = new Progress(),
    v = p.loot;
  v.owned = [true, true, false, true];
  v.chests = [0, 1, 1, 2];
  const profile = p.profiles.Kael;
  const open = (tier: number) =>
    openChest(v, tier, [{ id: "Kael", profile }], () => 0);
  assert.match(chestContents(v, 2), /210 XP/);
  open(1);
  open(2);
  assert.equal(profile.xp, 250);
  assert.deepEqual(v.shards, [0, 0, 0, 0]);
  open(3);
  assert.ok(p.unlocked("Napoléon"));
  open(3);
  assert.equal(profile.xp, 450);
  assert.deepEqual(v.shards, [0, 0, 0, 0]);
});
test("A single pack can complete several recruits, then convert the remainder", () => {
  const p = new Progress(),
    v = p.loot;
  v.shards = [49, 73, 0, 59];
  assert.match(chestContents(v, 2), /170 XP · 4 fragments/);
  v.chests[2] = 1;
  const drops = openChest(
    v,
    2,
    [{ id: "Kael", profile: p.profiles.Kael }],
    () => 0,
  );
  assert.ok(drops);
  assert.equal(drops.filter((r) => r.unlock).length, 3);
  assert.equal(p.profiles.Kael.xp, 170);
  assert.deepEqual(v.owned, [true, true, false, true]);
  assert.deepEqual(v.shards, [0, 0, 0, 0]);
});
test("Recruitment discount, legacy conversion and spending spare coins", () => {
  const p = new Progress(),
    v = p.loot;
  v.coins = 2000;
  v.shards[0] = 25;
  assert.equal(recruitPrice(v, 0), 1500);
  assert.equal(recruitPrice(v, 2), Infinity);
  assert.ok(recruit(v, 0));
  assert.equal(v.coins, 500);
  assert.equal(train(v, p.profiles.Kael), false);
  v.owned[1] = v.owned[3] = true;
  assert.equal(train(v, p.profiles.Kael), true);
  assert.equal(train(v, p.profiles.Kael), false);
  assert.equal(p.profiles.Kael.xp, 100);
  v.shards[0] = 12;
  const first = Progress.parseSnapshot(p.snapshot());
  const again = Progress.parseSnapshot(JSON.stringify(first));
  assert.equal(again.profiles["Nikola Tesla"].xp, 120);
  assert.equal(again.loot.shards[0], 0);
});
