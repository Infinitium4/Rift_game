import type { Profile } from "./progression.ts";

export const recruits = [
  { id: "Nikola Tesla", cost: 3000, goal: 50 },
  { id: "Albert Einstein", cost: 5000, goal: 75 },
  { id: "Napoléon", cost: Infinity, goal: 100, legendary: true },
  { id: "Charlie Kirk", cost: 4000, goal: 60 },
];
export const tiers = [
  { name: "Commun", color: "#79eac1", min: 20, max: 50, xp: 40, fragments: 0 },
  { name: "Rare", color: "#58c7ff", min: 50, max: 150, xp: 0, fragments: 4 },
  {
    name: "Épique",
    color: "#c391ff",
    min: 150,
    max: 300,
    xp: 120,
    fragments: 9,
  },
  {
    name: "Légendaire",
    color: "#ffca50",
    min: 500,
    max: 500,
    xp: 0,
    fragments: 20,
  },
];
export const quests = [
  { title: "Terminer 3 duels", goal: 3, tier: 1 },
  { title: "Infliger 300 dégâts", goal: 300, tier: 1 },
  { title: "Terminer une mission", goal: 1, tier: 2 },
];
export const today = () => new Date().toISOString().slice(0, 10);
export const freshLoot = () => ({
  coins: 0,
  chests: tiers.map(() => 0),
  shards: recruits.map(() => 0),
  owned: recruits.map(() => false),
  day: today(),
  counts: quests.map(() => 0),
  claimed: quests.map(() => false),
  receipts: [] as string[],
});
export type Loot = ReturnType<typeof freshLoot>;
export function validLoot(v: Loot) {
  const natural = (n: number) => Number.isSafeInteger(n) && n >= 0;
  const flags = (a: boolean[], n: number) =>
    Array.isArray(a) &&
    a.length === n &&
    a.every((x) => typeof x === "boolean");
  return (
    !!v &&
    natural(v.coins) &&
    Array.isArray(v.chests) &&
    v.chests.length === tiers.length &&
    v.chests.every(natural) &&
    flags(v.owned, recruits.length) &&
    Array.isArray(v.shards) &&
    v.shards.length === recruits.length &&
    v.shards.every((x, i) => natural(x) && x < recruits[i].goal) &&
    typeof v.day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v.day) &&
    flags(v.claimed, quests.length) &&
    Array.isArray(v.counts) &&
    v.counts.length === quests.length &&
    v.counts.every((x, i) => natural(x) && x <= quests[i].goal) &&
    Array.isArray(v.receipts) &&
    v.receipts.length <= 64 &&
    v.receipts.every((x) => typeof x === "string" && x.length <= 64)
  );
}
export function legacyLoot(profiles: Record<string, Profile>) {
  const v = freshLoot();
  v.owned = recruits.map(
    ({ id }) =>
      id !== "Charlie Kirk" && !!(profiles[id]?.xp || profiles[id]?.games),
  );
  return v;
}
export function daily(v: Loot, duels = 0, damage = 0, missions = 0) {
  if (v.day !== today()) {
    v.day = today();
    v.counts.fill(0);
    v.claimed.fill(false);
  }
  const gains = [duels, damage, missions];
  quests.forEach(
    (q, i) => (v.counts[i] = Math.min(q.goal, v.counts[i] + gains[i])),
  );
}
// Percentages in tier order, indexed by AI level minus one.
const botOdds = [
  [55, 30, 12, 3],
  [30, 40, 24, 6],
  [0, 45, 43, 12],
];
export function botTier(level: number, random = Math.random) {
  const odds = botOdds[level - 1] ?? botOdds[0];
  let roll = random() * 100;
  for (let i = 0; i < odds.length - 1; i++) {
    if (roll < odds[i]) return i;
    roll -= odds[i];
  }
  return odds.length - 1;
}
export function botOddsLabel(level: number) {
  const odds = botOdds[level - 1] ?? botOdds[0];
  return (
    "Victoire IA · 1 coffre　" +
    odds.map((chance, i) => tiers[i].name + " " + chance + " %").join(" · ")
  );
}
export function rollTier(boss = false) {
  const r = Math.random();
  if (boss) return r < 0.8 ? 2 : 3;
  return r < 0.55 ? 0 : r < 0.85 ? 1 : r < 0.97 ? 2 : 3;
}
export function claim(v: Loot, i: number) {
  daily(v);
  const q = quests[i];
  if (!q || v.claimed[i] || v.counts[i] < q.goal) return "";
  v.claimed[i] = true;
  v.chests[q.tier]++;
  return "+1 coffre " + tiers[q.tier].name;
}
export function recruit(v: Loot, i: number) {
  const h = recruits[i];
  if (!h || v.owned[i] || v.coins < h.cost) return "";
  v.coins -= h.cost;
  return fragments(v, i, h.goal - v.shards[i])[0].label;
}
export type Reward = {
  label: string;
  hero?: string;
  detail?: string;
  unlock?: boolean;
};
function fragments(v: Loot, i: number, n: number): Reward[] {
  const h = recruits[i];
  const used = v.owned[i] ? 0 : Math.min(n, h.goal - v.shards[i]);
  v.shards[i] += used;
  const extra = (n - used) * 10;
  v.coins += extra;
  const rewards: Reward[] = [];
  if (v.shards[i] === h.goal) {
    v.owned[i] = true;
    v.shards[i] = 0;
    rewards.push({ hero: h.id, label: h.id + " débloqué !", unlock: true });
  } else if (used)
    rewards.push({
      hero: h.id,
      label: "+" + used + " fragments",
      detail: v.shards[i] + " / " + h.goal,
    });
  if (extra)
    rewards.push({
      label: "+" + extra + " pièces",
      detail: "Doublons · " + h.id,
    });
  return rewards;
}
export function openChest(
  v: Loot,
  i: number,
  eligible: { id: string; profile: Profile }[],
  random = Math.random,
) {
  const tier = tiers[i];
  if (!tier || !v.chests[i]) return "";
  v.chests[i]--;
  const coins = tier.min + Math.floor(random() * (tier.max - tier.min + 1));
  v.coins += coins;
  const rewards: Reward[] = [{ label: "+" + coins + " pièces" }];
  if (tier.xp) {
    const candidates = eligible.filter(
      (h) => h.profile.xp < Number.MAX_SAFE_INTEGER,
    );
    if (candidates.length) {
      const { id, profile } =
        candidates[Math.floor(random() * candidates.length)];
      const gain = Math.min(Number.MAX_SAFE_INTEGER - profile.xp, tier.xp);
      profile.xp += gain;
      rewards.push({ label: "+" + gain + " XP", hero: id });
    } else {
      v.coins += tier.xp;
      rewards.push({ label: "+" + tier.xp + " pièces", detail: "Niveaux max" });
    }
  }
  if (tier.fragments) {
    const full = i === 3 && random() < 0.2;
    const possible = recruits
      .map((_, j) => j)
      .filter(
        (j) => (i === 3 || !recruits[j].legendary) && (!full || !v.owned[j]),
      );
    const j = possible.length
      ? possible[Math.floor(random() * possible.length)]
      : 0;
    rewards.push(
      ...fragments(
        v,
        j,
        full ? recruits[j].goal - v.shards[j] : tier.fragments,
      ),
    );
  }
  return rewards;
}
