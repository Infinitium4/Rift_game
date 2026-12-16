import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../src/sim.ts";
import { catalog, heroes, ranked, unlocks } from "../src/powers.ts";
import {
  Progress,
  build,
  equip,
  fresh,
  upgrade,
  points,
  levelOf,
} from "../src/progression.ts";
const [kael, blaze] = heroes;
const idle = { axis: 0 };
function advance(m: Match, n: number) {
  while (n--) m.step([idle, idle]);
}
function setup(hero = kael, index = 3, dist = 66) {
  const p = fresh();
  p.xp = 4900;
  assert.ok(equip(p, 0, 0, index));
  const m = new Match(build(hero, p, 0), kael);
  advance(m, 35);
  const [a, b] = m.players;
  b.x = a.x + dist;
  return { m, a, b };
}
for (const h of heroes) {
  test(h.id + " · thresholds, points and ranks", () => {
    const p = fresh();
    for (let i = 0; i < 9; i++) {
      const lvl = unlocks[i];
      if (lvl > 1) {
        p.xp = (lvl - 1) * 100 - 1;
        assert.equal(equip(p, 0, 0, i), false);
        assert.equal(upgrade(p, i), false);
      }
      p.xp = (lvl - 1) * 100;
      if (i < 8) assert.ok(equip(p, 0, 0, i));
    }
    p.xp = 4900;
    for (let i = 0; i < 9; i++) {
      for (let j = 1; j <= 5; j++) {
        const old = ranked(h.id, i, j - 1);
        assert.ok(upgrade(p, i));
        const next = ranked(h.id, i, j);
        assert.ok(next.cool < old.cool && next.damage >= old.damage);
        assert.equal(points(p), 49 - 5 * i - j);
      }
    }
    assert.ok(!equip(p, 0, 0, 8));
    assert.equal(build(h, p, 0).moves[5].damage, ranked(h.id, 8, 5).damage);
  });
  for (let i = 3; i < 8; i++) {
    const move = catalog[h.id].moves[i];
    test(h.id + " · " + move.name, () => {
      const { m, a, b } = setup(
        h,
        i,
        (
          {
            blink: 202,
            ghost: 215,
            dragon: 320,
            wall: 118,
            dive: 74,
          } as Record<string, number>
        )[move.kind] ?? 58,
      );
      if (move.kind === "dive") {
        m.step([{ axis: 0, attack: 2 }, idle]);
        assert.equal(a.cd[2], 0);
        a.y -= 125;
        a.ground = false;
      }
      if (move.kind === "execute") b.hp = 32;
      const hp = b.hp;
      m.step([
        { axis: 0, attack: 2 },
        move.kind === "parry" ? { axis: 0, attack: 0 } : idle,
      ]);
      assert.equal(a.cd[2], move.cool);
      advance(m, move.wind - 1);
      assert.equal(b.hp, hp);
      advance(m, 70);
      assert.ok(b.hp < hp);
      assert.equal(m.damage[0], hp - b.hp);
      if (move.kind === "parry") assert.equal(a.hp, h.hp);
      if (move.kind === "execute") assert.equal(b.hp, 2);
      if (move.kind === "dance") assert.ok(m.damage[0] > move.damage);
      if (move.kind === "phoenix") assert.ok(a.phoenix > 0);
      if (move.kind === "blink") assert.equal(a.x, 624);
      if (move.kind === "dive") assert.ok(a.ground);
    });
  }
}
test("three ghost blades have distinct trajectories", () => {
  const { m } = setup(kael, 5, 490);
  m.step([{ axis: 0, attack: 2 }, idle]);
  advance(m, 39);
  const active = m.shots.filter((s) => s.life);
  assert.equal(active.length, 3);
  assert.equal(new Set(active.map((s) => s.y)).size, 3);
});
test("wall blocks standard fireballs", () => {
  const { m, a, b } = setup(blaze, 3, 300);
  m.step([
    { axis: 0, attack: 2 },
    { axis: 0, attack: 4 },
  ]);
  advance(m, 55);
  assert.equal(a.hp, a.hero.hp);
  assert.equal(b.hp, b.hero.hp);
  assert.ok(m.shots.some((s) => s.life && s.move.kind === "wall"));
});
test("phoenix boosts a following attack then expires", () => {
  const { m, a, b } = setup(blaze, 7, 250);
  m.step([{ axis: 0, attack: 2 }, idle]);
  advance(m, 42);
  m.step([{ axis: 0, attack: 0 }, idle]);
  advance(m, 45);
  assert.equal(b.hero.hp - b.hp, 7);
  advance(m, 250);
  assert.equal(a.phoenix, 0);
});
test("separate local builds, snapshot and save round trip", () => {
  let raw = "";
  const disk = {
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  };
  const store = new Progress(disk),
    p = store.profiles.Kael;
  p.xp = 900;
  equip(p, 0, 1, 3);
  p.builds[0].passive = 1;
  const first = build(kael, p, 0);
  assert.equal(first.hp, 115);
  equip(p, 0, 1, 4);
  equip(p, 1, 2, 3);
  upgrade(p, 3);
  assert.equal(first.moves[3].kind, "parry");
  assert.equal(first.moves[3].damage, 12);
  assert.equal(build(kael, p, 0).moves[3].kind, "dive");
  assert.equal(build(kael, p, 1).moves[4].kind, "parry");
  assert.equal(build(kael, p, 0).moves[0], kael.moves[0]);
  store.save();
  assert.equal(JSON.parse(raw).version, 2);
  assert.deepEqual(new Progress(disk).profiles, store.profiles);
  raw = "broken";
  assert.deepEqual(new Progress(disk).profiles.Kael, fresh());
  p.builds[0].skills = [0, 0, 42];
  store.save();
  assert.deepEqual(new Progress(disk).profiles.Kael, fresh());
});
test("rewards once per duel, no bot or training XP, unlock, XP carry", () => {
  const store = new Progress(),
    p = store.profiles.Kael;
  const m = new Match(kael, blaze);
  m.winner = m.players[0];
  m.damage[0] = 201;
  m.kos[0] = 3;
  p.xp = 300;
  assert.deepEqual(store.reward(m, false)[0].unlocked, ["Parade"]);
  assert.equal(store.profiles.Blaze.xp, 45);
  assert.equal(p.xp, 400);
  assert.equal(p.damage, 201);
  assert.equal(p.kos, 3);
  assert.deepEqual(store.reward(m, false), []);
  const free = new Match(kael, blaze, undefined, true);
  free.winner = free.players[0];
  assert.deepEqual(store.reward(free, true), []);
  assert.equal(p.xp, 400);
  p.xp = 4898;
  const cpu = new Match(kael, blaze);
  cpu.winner = cpu.players[1];
  assert.equal(store.reward(cpu, true)[0].xp, 45);
  assert.equal(levelOf(p), 50);
  assert.equal(store.profiles.Blaze.xp, 45);
});
for (const hero of heroes)
  test(hero.id + " · basic ranks, cost, damage and legacy save", () => {
    const old = { ...fresh(), xp: 100 };
    let raw = JSON.stringify({
      version: 2,
      profiles: { [hero.id]: { ...old, basicRank: undefined } },
    });
    const disk = {
      getItem: () => raw,
      setItem: (_: string, s: string) => {
        raw = s;
      },
    };
    const store = new Progress(disk),
      p = store.profiles[hero.id];
    assert.deepEqual(p, old);
    assert.ok(upgrade(p, "basic"));
    assert.equal(points(p), 0);
    assert.ok(!upgrade(p, "basic"));
    p.xp = 600;
    for (let i = 2; i <= 6; i++) assert.ok(upgrade(p, "basic"));
    assert.ok(!upgrade(p, "basic"));
    assert.equal(points(p), 0);
    const actor = build(hero, p, 1);
    const m = new Match(actor, kael);
    const [a, b] = m.players;
    a.y = b.y = 541;
    b.x = a.x + 65;
    m.step([{ axis: 0, attack: 0 }, idle]);
    advance(m, 25);
    assert.equal(m.damage[0], hero.moves[0].damage + 6);
    assert.equal(actor.moves[1].damage, hero.moves[1].damage);
    store.save();
    assert.equal(new Progress(disk).profiles[hero.id].basicRank, 6);
  });
test("Backup transfer, validation and undo", () => {
  const data = new Map<string, string>();
  const disk = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
  };
  const p = new Progress(disk);
  p.profiles.Kael.xp = 450;
  p.save();
  p.profiles.Kael.xp = 650;
  p.save();
  assert.equal(Progress.parseSnapshot(p.previous()!).profiles.Kael.xp, 450);
  const other = new Progress();
  other.profiles.Blaze.xp = 800;
  other.completed.push("faubourgs");
  const before = p.snapshot();
  p.restore(other.snapshot());
  assert.equal(new Progress(disk).snapshot(), other.snapshot());
  assert.throws(() => p.restore("{}"));
  assert.throws(() =>
    p.restore(other.snapshot().replace('"xp":800', '"xp":-1')),
  );
  assert.equal(p.snapshot(), other.snapshot());
  p.restore(p.previous()!);
  assert.equal(new Progress(disk).snapshot(), before);
});
test("Beyond level 50 · all ranks persist, non-damage bonuses remain bounded", () => {
  const save = new Progress();
  for (const h of heroes) {
    const p = save.profiles[h.id];
    p.xp = 110000;
    for (const slot of ["basic", "heavy", ...p.ranks.keys()] as const)
      for (let n = 0; n < 100; n++) assert.ok(upgrade(p, slot));
    assert.equal(points(p), 0);
    assert.ok(!upgrade(p, "heavy"));
    assert.equal(build(h, p, 0).moves[1].damage, h.moves[1].damage + 100);
    for (const [i, m] of catalog[h.id].moves.entries()) {
      const boosted = ranked(h.id, i, 100);
      assert.equal(boosted.damage || boosted.nextHit, m.damage + 100);
      assert.equal(boosted.cool, ranked(h.id, i, 5).cool);
      assert.ok(boosted.cool > 0);
    }
  }
  assert.deepEqual(
    Progress.parseSnapshot(save.snapshot()).profiles,
    save.profiles,
  );
  const old = JSON.parse(save.snapshot());
  delete old.profiles.Kael.heavyRank;
  assert.equal(
    Progress.parseSnapshot(JSON.stringify(old)).profiles.Kael.heavyRank,
    0,
  );
});
test("Utility rank adds damage to one successful hit", () => {
  const p = fresh();
  p.xp = 700;
  for (let n = 0; n < 7; n++) assert.ok(upgrade(p, 2));
  const hero = build(heroes[4], p, 0);
  const m = new Match(hero, kael);
  const [a, b] = m.players;
  a.y = b.y = 541;
  b.x = a.x + 55;
  m.step([{ axis: 0, attack: 4 }, idle]);
  advance(m, 45);
  assert.equal(a.nextHit, 7);
  m.step([{ axis: 0, attack: 0 }, idle]);
  advance(m, 12);
  assert.equal(m.damage[0], hero.moves[0].damage + 7);
  assert.equal(a.nextHit, 0);
});
