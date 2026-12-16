import test from "node:test";
import assert from "node:assert/strict";
import {
  Progress,
  build,
  levelOf,
  points,
  rebirth,
  rebirthPreview,
  upgrade,
} from "../src/progression.ts";
import { heroes } from "../src/powers.ts";
import { Match } from "../src/sim.ts";
for (const hero of heroes)
  test(hero.id + " · rebirth cycle, builds and save", () => {
    const store = new Progress(),
      p = store.profiles[hero.id];
    p.xp = 4899;
    assert.equal(rebirth(p), false);
    p.xp = 4900;
    p.games = 5;
    p.mastery[0] = 3;
    for (const b of p.builds) {
      b.skills = [5, 6, 7];
      b.talents = [0];
      b.name = "Mon build";
      b.passive = 2;
    }
    upgrade(p, "heavy");
    upgrade(p, "basic");
    upgrade(p, 7);
    const preview = rebirthPreview(p);
    assert.equal(p.xp, 4900);
    assert.ok(rebirth(p));
    assert.deepEqual(p, preview);
    assert.equal(levelOf(p), 1);
    assert.equal(points(p), 0);
    assert.equal(p.games, 5);
    assert.equal(p.mastery[0], 3);
    for (const b of p.builds)
      assert.deepEqual(b, {
        name: "Mon build",
        skills: [0, 1, 2],
        passive: 2,
        talents: [],
        ultimate: 8,
      });
    assert.equal(rebirth(p), false);
    const actor = build(hero, p, 1);
    assert.equal(actor.hp, Math.round(hero.hp * 1.5));
    actor.moves.forEach((m, i) =>
      assert.equal(m.damage, Math.round(hero.moves[i].damage * 1.5)),
    );
    assert.deepEqual(
      Progress.parseSnapshot(store.snapshot()).profiles[hero.id],
      p,
    );
    p.xp = 4900;
    assert.ok(rebirth(p));
    assert.equal(build(hero, p, 0).hp, hero.hp * 2);
  });
test("Rebirth · legacy save, actual hit and upgrades", () => {
  const old = JSON.parse(new Progress().snapshot());
  delete old.profiles.Kael.rebirths;
  const p = Progress.parseSnapshot(JSON.stringify(old)).profiles.Kael;
  assert.equal(p.rebirths, 0);
  p.xp = 4900;
  rebirth(p);
  p.xp = 100;
  upgrade(p, "basic");
  const m = new Match(build(heroes[0], p, 0), heroes[1]);
  m.players[1].x = m.players[0].x + 80;
  for (let i = 0; i < 15; i++)
    m.step([{ axis: 0, attack: i === 0 ? 0 : undefined }, { axis: 0 }]);
  assert.equal(m.damage[0], 12);
});
