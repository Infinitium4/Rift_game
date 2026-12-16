import { levels } from "./levels.ts";
import type { Story } from "./story.ts";
import {
  specialize,
  allowance,
  challenges,
  connected,
  eligible,
} from "./talents.ts";
import {
  catalog,
  heroes,
  passives,
  ranked,
  rankSlot,
  unlocks,
} from "./powers.ts";
import type { Hero } from "./types.ts";
import type { Match } from "./sim.ts";
export const storageKey = "rift.progress.v2";
export const fresh = () => ({
  basicRank: 0,
  xp: 0,
  wins: 0,
  games: 0,
  damage: 0,
  kos: 0,
  ranks: unlocks.slice(0, 9).map(() => 0),
  active: [0, 1],
  mastery: [0, 0, 0, 0, 0],
  builds: [0, 1, 2].map((i) => ({
    name: "Build " + (i + 1),
    talents: [] as number[],
    skills: [0, 1, 2],
    ultimate: 8,
    passive: 0,
  })),
});
export type Profile = ReturnType<typeof fresh>;
export const levelOf = (p: Profile) => 1 + Math.floor(p.xp / 100);
export const points = (p: Profile) =>
  levelOf(p) - 1 - p.basicRank - p.ranks.reduce((a, b) => a + b, 0);
export function basicAttack(h: Hero, rank: number) {
  const base = h.moves[0];
  return rank ? { ...base, damage: base.damage + rank } : base;
}
export function upgrade(p: Profile, i: number | "basic") {
  if (i === "basic") {
    if (points(p) < 1 || p.basicRank >= 5) return false;
    p.basicRank++;
    return true;
  }
  if (
    !Number.isInteger(i) ||
    i < 0 ||
    i >= p.ranks.length ||
    points(p) < 1 ||
    !(levelOf(p) >= unlocks[i]) ||
    p.ranks[i] >= 5
  )
    return false;
  p.ranks[i]++;
  return true;
}
export const selected = (p: Profile, player: number) =>
  p.builds[p.active[player]];
export function learn(p: Profile, player: number, i: number) {
  const ids = selected(p, player).talents;
  if (!eligible(ids, i, levelOf(p))) return false;
  ids.push(i);
  return true;
}
function validUltimate(id: string, p: Profile, i: number) {
  return (
    (i === 8 || i === 9) && !!catalog[id]?.moves[i] && levelOf(p) >= unlocks[i]
  );
}
export function equipUltimate(
  id: string,
  p: Profile,
  player: number,
  i: number,
) {
  if (!validUltimate(id, p, i)) return false;
  selected(p, player).ultimate = i;
  return true;
}
export function equip(p: Profile, player: number, slot: number, i: number) {
  const b = selected(p, player);
  if (
    !b ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot > 2 ||
    !Number.isInteger(i) ||
    i < 0 ||
    i >= 8 ||
    levelOf(p) < unlocks[i]
  )
    return false;
  const old = b.skills.indexOf(i);
  if (old !== -1) b.skills[old] = b.skills[slot];
  b.skills[slot] = i;
  return true;
}
export function build(hero: Hero, p: Profile, player: number): Hero {
  const b = selected(p, player);
  return specialize(
    {
      ...hero,
      passive: b.passive,
      hp: hero.hp + (b.passive === 1 ? 5 : 0),
      speed: hero.speed * (b.passive === 0 ? 1.05 : 1),
      moves: [
        basicAttack(hero, p.basicRank),
        hero.moves[1],
        ...[...b.skills, b.ultimate].map((i) =>
          ranked(hero.id, i, p.ranks[rankSlot(i)]),
        ),
      ],
    },
    b.talents,
  );
}
const bounded = (n: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isInteger(n) && n >= 0 && n <= max;
function valid(p: Profile, id: string) {
  return (
    p &&
    bounded(p.xp, 4900) &&
    bounded(p.basicRank, 5) &&
    [p.games, p.damage, p.kos].every((n) => bounded(n)) &&
    bounded(p.wins, p.games) &&
    Array.isArray(p.ranks) &&
    p.ranks.length === 9 &&
    p.ranks.every(
      (r, i) => bounded(r, 5) && (!r || unlocks[i] <= levelOf(p)),
    ) &&
    points(p) >= 0 &&
    Array.isArray(p.builds) &&
    p.builds.length === 3 &&
    Array.isArray(p.active) &&
    p.active.length === 2 &&
    p.active.every((i) => bounded(i, 2)) &&
    Array.isArray(p.mastery) &&
    p.mastery.length === 5 &&
    p.mastery.every((n) => bounded(n)) &&
    p.builds.every(
      (b) =>
        b &&
        typeof b.name === "string" &&
        b.name.length <= 22 &&
        b.name.trim().length > 0 &&
        Array.isArray(b.talents) &&
        b.talents.length <= allowance(levelOf(p)) &&
        new Set(b.talents).size === b.talents.length &&
        b.talents.every((i) => bounded(i, 17) && connected(b.talents, i)) &&
        bounded(b.passive, passives.length - 1) &&
        validUltimate(id, p, b.ultimate) &&
        Array.isArray(b.skills) &&
        new Set(b.skills).size === 3 &&
        b.skills.length === 3 &&
        b.skills.every((i) => bounded(i, 7) && unlocks[i] <= levelOf(p)),
    )
  );
}
export class Progress {
  completed: string[] = [];
  canStart(i: number) {
    return (
      !!levels[i] && (i === 0 || this.completed.includes(levels[i - 1].id))
    );
  }
  unlocked(hero: string) {
    return !levels.some(
      (l) => l.unlock === hero && !this.completed.includes(l.id),
    );
  }
  finishStory(m: Story) {
    if (
      !m.cleared ||
      !m.winner ||
      this.paid.has(m) ||
      !this.canStart(levels.indexOf(m.map))
    )
      return 0;
    this.paid.add(m);
    if (!this.completed.includes(m.map.id)) this.completed.push(m.map.id);
    const p = this.profiles[m.party[0].hero.id],
      amount = Math.min(4900 - p.xp, 100 + m.chestXP);
    p.xp += amount;
    this.save();
    return amount;
  }
  profiles: Record<string, Profile> = {};
  error = false;
  private paid = new WeakSet<Match>();
  constructor(private storage?: Pick<Storage, "getItem" | "setItem">) {
    let saved: Record<string, Profile> = {};
    try {
      const raw =
        storage?.getItem(storageKey) ?? storage?.getItem("rift.progress.v1");
      if (raw) {
        const data = JSON.parse(raw);
        if (data?.version === 2) {
          saved = data.profiles ?? {};
          for (const l of levels) {
            if (
              !Array.isArray(data.completed) ||
              !data.completed.includes(l.id)
            )
              break;
            this.completed.push(l.id);
          }
        }
        if (data?.version === 1)
          for (const h of heroes) {
            const old = data.profiles?.[h.id];
            if (!Array.isArray(old?.builds) || old.builds.length !== 2)
              continue;
            const p = fresh();
            saved[h.id] = {
              ...p,
              ...old,
              builds: p.builds.map((b, i) => ({ ...b, ...old.builds[i] })),
            };
          }
      }
    } catch {
      this.error = true;
    }
    for (const h of heroes) {
      const profile = { ...{ basicRank: 0 }, ...saved[h.id] };
      this.profiles[h.id] = valid(profile, h.id) ? profile : fresh();
    }
  }
  save() {
    try {
      if (!this.storage) throw Error();
      this.storage.setItem(
        storageKey,
        JSON.stringify({
          version: 2,
          profiles: this.profiles,
          completed: this.completed,
        }),
      );
      this.error = false;
    } catch {
      this.error = true;
    }
  }
  reward(m: Match, cpu: boolean) {
    if (!m.winner || m.training || this.paid.has(m)) return [];
    this.paid.add(m);
    const rows = m.players.slice(0, cpu ? 1 : 2).map((f) => {
      const id = f.hero.id,
        p = this.profiles[id],
        won = f === m.winner,
        old = levelOf(p),
        before = p.xp;
      p.games++;
      if (won) p.wins++;
      p.damage += m.damage[f.index];
      p.kos += m.kos[f.index];
      const gains = [
        +won,
        m.signature[f.index],
        m.combos[f.index],
        m.dodges[f.index],
        m.kos[f.index],
      ];
      const titles: string[] = [];
      challenges(id).forEach(([, goal, title], i) => {
        if (p.mastery[i] >= goal) return;
        p.mastery[i] = Math.min(goal, p.mastery[i] + gains[i]);
        if (p.mastery[i] === goal) titles.push(title);
      });
      p.xp = Math.min(4900, before + (won ? 100 : 45) + titles.length * 50);
      const level = levelOf(p);
      return {
        id,
        titles,
        index: f.index,
        won,
        old,
        level,
        xp: p.xp - before,
        total: p.xp,
        damage: m.damage[f.index],
        kos: m.kos[f.index],
        unlocked: catalog[id].moves
          .filter((_, i) => unlocks[i] > old && unlocks[i] <= level)
          .map((v) => v.name),
      };
    });
    this.save();
    return rows;
  }
}
