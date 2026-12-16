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
export const xpPerShard = 10;
export const trainingCost = 500;
export const trainingXP = 100;
export function canTrain(v: Loot) {
  return recruits.every((h, i) => h.legendary || v.owned[i]);
}
export function train(v: Loot, profile: Profile) {
  if (
    !canTrain(v) ||
    v.coins < trainingCost ||
    !Number.isSafeInteger(profile.xp + trainingXP)
  )
    return false;
  v.coins -= trainingCost;
  profile.xp += trainingXP;
  return true;
}
export function recruitPrice(v: Loot, i: number) {
  const h = recruits[i];
  if (!h || h.legendary || v.owned[i]) return Infinity;
  return Math.ceil((h.cost * (h.goal - v.shards[i])) / h.goal);
}
function unlockRecruit(v: Loot, i: number) {
  v.owned[i] = true;
  v.shards[i] = 0;
  return recruits[i].id + " débloqué !";
}
export function recruit(v: Loot, i: number) {
  const price = recruitPrice(v, i);
  if (!Number.isFinite(price) || v.coins < price) return "";
  v.coins -= price;
  return unlockRecruit(v, i);
}
export function fragmentTargets(v: Loot, tier: number) {
  return recruits.flatMap((h, i) =>
    !v.owned[i] && (!h.legendary || tier === 3) ? [i] : [],
  );
}
export function chestContents(v: Loot, i: number) {
  const t = tiers[i],
    pieces = t.min === t.max ? t.min : t.min + "–" + t.max;
  const missing = fragmentTargets(v, i).reduce(
    (sum, j) => sum + recruits[j].goal - v.shards[j],
    0,
  );
  const fragments = Math.min(t.fragments, missing);
  const xp = t.xp + (t.fragments - fragments) * xpPerShard;
  return [
    pieces + " pièces",
    xp && xp + " XP",
    fragments && fragments + (fragments === 1 ? " fragment" : " fragments"),
  ]
    .filter(Boolean)
    .join(" · ");
}
export type Reward = {
  label: string;
  hero?: string;
  detail?: string;
  unlock?: boolean;
};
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
  const targets = fragmentTargets(v, i);
  let remaining = tier.fragments;
  const full = i === 3 && targets.length > 0 && random() < 0.2;
  const drops: Reward[] = [];
  while (remaining > 0 && targets.length) {
    const [j] = targets.splice(Math.floor(random() * targets.length), 1);
    const h = recruits[j];
    const missing = h.goal - v.shards[j];
    // A direct unlock still guarantees the value of a full legendary pack.
    const used = Math.min(remaining, missing);
    remaining -= used;
    if (used === missing || (full && !drops.length)) {
      drops.push({ hero: h.id, label: unlockRecruit(v, j), unlock: true });
    } else {
      v.shards[j] += used;
      drops.push({
        hero: h.id,
        label: "+" + used + (used === 1 ? " fragment" : " fragments"),
        detail: v.shards[j] + " / " + h.goal,
      });
    }
  }
  const xp = tier.xp + remaining * xpPerShard;
  if (xp) {
    const candidates = eligible.filter(
      (h) => h.profile.xp <= Number.MAX_SAFE_INTEGER - xp,
    );
    const detail = remaining
      ? "Dont " + remaining * xpPerShard + " XP de conversion"
      : undefined;
    if (candidates.length) {
      const { id, profile } =
        candidates[Math.floor(random() * candidates.length)];
      profile.xp += xp;
      rewards.push({ label: "+" + xp + " XP", hero: id, detail });
    } else {
      v.coins += xp;
      rewards.push({ label: "+" + xp + " pièces", detail: "Conversion XP" });
    }
  }
  return [...rewards, ...drops];
}
