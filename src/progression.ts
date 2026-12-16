import {
  freshLoot,
  legacyLoot,
  validLoot,
  xpPerShard,
  tiers,
  recruits,
  daily,
  botTier,
  rollTier,
} from "./loot.ts";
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
import type { Hero, Move } from "./types.ts";
import type { Match } from "./sim.ts";
export const storageKey = "rift.progress.v2";
export const fresh = () => ({
  rebirths: 0,
  basicRank: 0,
  heavyRank: 0,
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
  levelOf(p) -
  1 -
  p.basicRank -
  p.heavyRank -
  p.ranks.reduce((a, b) => a + b, 0);
export function basicAttack(h: Hero, rank: number, slot = 0) {
  const base = h.moves[slot];
  return rank ? { ...base, damage: base.damage + rank } : base;
}
export function upgrade(p: Profile, i: number | "basic" | "heavy") {
  if (i === "basic" || i === "heavy") {
    if (points(p) < 1) return false;
    p[i === "basic" ? "basicRank" : "heavyRank"]++;
    return true;
  }
  if (
    !Number.isInteger(i) ||
    i < 0 ||
    i >= p.ranks.length ||
    points(p) < 1 ||
    levelOf(p) < unlocks[i]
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
export const rebirthLevel = 50;
export const multiplier = (p: Profile) => 1 + p.rebirths * 0.5;
export function rebirthPreview(p: Profile): Profile {
  const reset = fresh();
  return {
    ...p,
    xp: 0,
    rebirths: p.rebirths + 1,
    basicRank: 0,
    heavyRank: 0,
    ranks: reset.ranks,
    builds: reset.builds.map((b, i) => ({
      ...b,
      name: p.builds[i].name,
      passive: p.builds[i].passive,
    })),
  };
}
export function rebirth(p: Profile) {
  if (levelOf(p) < rebirthLevel || !Number.isSafeInteger(p.rebirths + 1))
    return false;
  Object.assign(p, rebirthPreview(p));
  return true;
}
export function scaledMove(m: Move, p: Profile): Move {
  if (!p.rebirths) return m;
  const factor = multiplier(p);
  return {
    ...m,
    damage: Math.round(m.damage * factor),
    ...(m.nextHit ? { nextHit: Math.round(m.nextHit * factor) } : {}),
  };
}
export function build(hero: Hero, p: Profile, player: number): Hero {
  const b = selected(p, player);
  const result = specialize(
    {
      ...hero,
      passive: b.passive,
      hp: hero.hp + (b.passive === 1 ? 5 : 0),
      speed: hero.speed * (b.passive === 0 ? 1.05 : 1),
      moves: [
        basicAttack(hero, p.basicRank),
        basicAttack(hero, p.heavyRank, 1),
        ...[...b.skills, b.ultimate].map((i) =>
          ranked(hero.id, i, p.ranks[rankSlot(i)]),
        ),
      ],
    },
    b.talents,
  );
  if (!p.rebirths) return result;
  return {
    ...result,
    hp: Math.round(result.hp * multiplier(p)),
    moves: result.moves.map((m) => scaledMove(m, p)),
  };
}
const bounded = (n: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isInteger(n) && n >= 0 && n <= max;
function valid(p: Profile, id: string) {
  return (
    p &&
    bounded(p.rebirths) &&
    bounded(p.xp) &&
    bounded(p.basicRank) &&
    bounded(p.heavyRank) &&
    [p.games, p.damage, p.kos].every((n) => bounded(n)) &&
    bounded(p.wins, p.games) &&
    Array.isArray(p.ranks) &&
    p.ranks.length === 9 &&
    p.ranks.every((r, i) => bounded(r) && (!r || unlocks[i] <= levelOf(p))) &&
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
  loot = freshLoot();
  prize = "";
  onlineReward(receipt: string, won: boolean, tier: number, damage: number) {
    const v = this.loot;
    if (!receipt || v.receipts.includes(receipt) || !tiers[tier]) return "";
    v.receipts.push(receipt);
    if (v.receipts.length > 64) v.receipts.shift();
    if (won) v.chests[tier]++;
    else v.coins += 15;
    daily(v, 1, damage);
    this.save();
    return won ? "+1 coffre " + tiers[tier].name : "+15 pièces";
  }

  canStart(i: number) {
    return (
      !!levels[i] && (i === 0 || this.completed.includes(levels[i - 1].id))
    );
  }
  unlocked(hero: string) {
    const i = recruits.findIndex((h) => h.id === hero);
    if (i >= 0) return this.loot.owned[i];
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
      amount = Math.min(Number.MAX_SAFE_INTEGER - p.xp, 100 + m.chestXP);
    p.xp += amount;
    daily(this.loot, 0, m.damage[0], 1);
    this.prize = "";
    if (m.boss) {
      const tier = rollTier(true);
      this.loot.chests[tier]++;
      this.prize = "+1 coffre " + tiers[tier].name;
    }
    this.save();
    return amount;
  }
  profiles: Record<string, Profile> = {};
  error = false;
  private paid = new WeakSet<Match>();
  constructor(private storage?: Pick<Storage, "getItem" | "setItem">) {
    let saved: Record<string, Profile> = {};
    let legacy = true;
    try {
      const raw =
        storage?.getItem(storageKey) ?? storage?.getItem("rift.progress.v1");
      if (raw) {
        const data = JSON.parse(raw);
        migrateRoster(data);
        if (data?.version === 2) {
          saved = data.profiles ?? {};
          if (data.loot !== undefined) {
            legacy = false;
            if (validLoot(data.loot)) this.loot = data.loot;
            else this.error = true;
          }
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
      const profile = { ...{ rebirths: 0, basicRank: 0 }, ...saved[h.id] };
      this.profiles[h.id] = valid(profile, h.id) ? profile : fresh();
    }
    if (legacy) this.loot = legacyLoot(this.profiles);
    recoverShards(this.loot, this.profiles);
  }
  snapshot() {
    return JSON.stringify({
      version: 2,
      profiles: this.profiles,
      completed: this.completed,
      loot: this.loot,
    });
  }
  static parseSnapshot(raw: string) {
    const data = JSON.parse(raw);
    migrateRoster(data);
    if (
      data?.version !== 2 ||
      (data.loot !== undefined && !validLoot(data.loot)) ||
      !Array.isArray(data.completed) ||
      data.completed.length > levels.length ||
      data.completed.some((id: unknown, i: number) => id !== levels[i].id) ||
      !heroes.every((h) => valid(data.profiles?.[h.id], h.id))
    )
      throw Error("Invalid save");
    if (data.loot) recoverShards(data.loot, data.profiles);
    return { ...data, loot: data.loot ?? legacyLoot(data.profiles) } as Pick<
      Progress,
      "profiles" | "completed" | "loot"
    >;
  }
  previous() {
    try {
      return this.storage?.getItem(storageKey + ".previous");
    } catch {
      return null;
    }
  }
  restore(raw: string) {
    const data = Progress.parseSnapshot(raw);
    if (!this.storage) throw Error("Storage unavailable");
    this.storage.setItem(storageKey + ".previous", this.snapshot());
    this.storage.setItem(storageKey, raw);
    this.profiles = data.profiles;
    this.completed = data.completed;
    this.loot = data.loot;
    this.error = false;
  }
  save() {
    try {
      if (!this.storage) throw Error();
      const last = this.storage.getItem(storageKey);
      const current = this.snapshot();
      if (last && last !== current) {
        try {
          Progress.parseSnapshot(last);
          this.storage.setItem(storageKey + ".previous", last);
        } catch {
          /* A broken or inaccessible backup should not prevent saving. */
        }
      }
      this.storage.setItem(storageKey, current);
      this.error = false;
    } catch {
      this.error = true;
    }
  }
  reward(m: Match, cpu: boolean, difficulty = 2) {
    if (!m.winner || m.training || this.paid.has(m)) return [];
    this.paid.add(m);
    daily(this.loot, 1, m.damage[0] + (cpu ? 0 : m.damage[1]));
    this.prize = "";
    if (cpu && m.winner === m.players[0]) {
      const tier = botTier(difficulty);
      this.loot.chests[tier]++;
      this.prize = "+1 coffre " + tiers[tier].name;
    } else if (!cpu) {
      const tier = rollTier();
      this.loot.chests[tier]++;
      this.loot.coins += 15;
      this.prize =
        "Inventaire partagé · +1 coffre " + tiers[tier].name + " · +15 pièces";
    }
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
      p.xp = Math.min(
        Number.MAX_SAFE_INTEGER,
        before + (won ? 100 : 45) + titles.length * 50,
      );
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

function migrateRoster(data: {
  version: number;
  profiles?: Record<string, Profile>;
  loot?: ReturnType<typeof freshLoot>;
}) {
  if (data?.version !== 2) return;
  for (const profile of Object.values(data.profiles ?? {})) {
    if (profile && typeof profile === "object" && !("rebirths" in profile))
      Object.assign(profile, { rebirths: 0 });
    if (profile && typeof profile === "object" && !("heavyRank" in profile))
      Object.assign(profile, { heavyRank: 0 });
  }
  if (
    data.profiles &&
    typeof data.profiles === "object" &&
    !("Charlie Kirk" in data.profiles)
  )
    data.profiles["Charlie Kirk"] = fresh();
  const v = data.loot;
  if (
    v &&
    Array.isArray(v.owned) &&
    Array.isArray(v.shards) &&
    [2, 3].includes(v.owned.length) &&
    v.shards.length === v.owned.length
  ) {
    const preEmpire = v.owned.length === 2;
    while (v.owned.length < recruits.length) {
      v.owned.push(false);
      v.shards.push(0);
    }
    if (!preEmpire) return;
  } else if (v) return;
  if (
    data.profiles &&
    typeof data.profiles === "object" &&
    !("Napoléon" in data.profiles)
  )
    data.profiles.Napoléon = fresh();
}

function recoverShards(
  loot: ReturnType<typeof freshLoot>,
  profiles: Record<string, Profile>,
) {
  recruits.forEach(({ id }, i) => {
    if (!loot.owned[i] || !loot.shards[i]) return;
    profiles[id].xp = Math.min(
      Number.MAX_SAFE_INTEGER,
      profiles[id].xp + loot.shards[i] * xpPerShard,
    );
    loot.shards[i] = 0;
  });
}
