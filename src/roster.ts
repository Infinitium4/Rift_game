import { tree, mastery, navigate } from "./treeView.ts";
import { modify, allowance, refundable } from "./talents.ts";
import { equipUltimate, learn, selected } from "./progression.ts";
import "./tree.css";
import {
  frames,
  kirkFrames,
  kirkCells,
  empireFrames,
  empireCells,
  einsteinFrames,
  einsteinCells,
  teslaCells,
  teslaFrames,
  marxCells,
  marxFrames,
} from "./frames.ts";
import {
  catalog,
  heroes,
  passives,
  ranked,
  rankSlot,
  unlocks,
} from "./powers.ts";
import {
  basicAttack,
  rebirth,
  rebirthPreview,
  rebirthLevel,
  multiplier,
  scaledMove,
  type Profile,
  Progress,
  build,
  equip,
  levelOf,
  points,
  upgrade,
} from "./progression.ts";
import { icon } from "./icons.ts";
import type { Hero, Move } from "./types.ts";
import { labels } from "./input.ts";
import "./roster.css";
let storage: Storage | undefined;
try {
  storage = window.localStorage;
} catch {}
export let progress = new Progress(storage);
export function setProgress(p: Progress) {
  progress = p;
}
export const prepared = (h: Hero, i: number) =>
  build(h, progress.profiles[h.id], i);
const xpBar = (xp: number, promoted = false) =>
  `<div class="xp ${promoted ? "newLevel" : ""}"><i style="width:${xp % 100}%"></i></div>`;
export const warning = () =>
  progress.error
    ? '<div class="warning">Sauvegarde locale indisponible</div>'
    : "";
function rebirthPanel(h: Hero, p: Profile, player: number, current: Hero) {
  const reset = rebirthPreview(p),
    after = build(h, reset, player),
    level = levelOf(p);
  const factor = (profile: Profile) =>
    "×" + multiplier(profile).toLocaleString("fr-FR");
  const stats = [
    ["Niveau", level, 1],
    ["Multiplicateur", factor(p), factor(reset)],
    ["PV", current.hp, after.hp],
    ["Attaque légère", current.moves[0].damage, after.moves[0].damage],
    ["Attaque lourde", current.moves[1].damage, after.moves[1].damage],
  ];
  return `<div class="columns rebirth">
 <article><h2>${h.id}</h2><div class="stage"><div class="sprite ${h.id}"></div></div>
 <h3>Renaissance ${p.rebirths}</h3>
 <div class="xp"><i style="width:${Math.min(100, p.xp / (rebirthLevel - 1))}%"></i></div>
 <b>Niveau ${level} · ${level>=rebirthLevel?"Renaissance disponible":"Dès le niveau "+rebirthLevel}</b>
 <p>Tu peux continuer à monter de niveau sans renaître.</p></article>
 <article><h2>Renaissance ${reset.rebirths}</h2><p>Chaque renaissance ajoute 50 % aux PV et aux dégâts de ce combattant, après les améliorations. Hors parties en ligne.</p>
 <div class="compare titles"><span>Statistiques</span>Avant<b>Après</b></div>
 ${stats.map(([label, old, next]) => `<div class="compare"><span>${label}</span><strong>${old}</strong><b>${next}</b></div>`).join("")}
 <button class="upgrade" data-rebirth ${level < rebirthLevel ? "disabled" : ""}>${level < rebirthLevel ? "Encore " + ((rebirthLevel - 1) * 100 - p.xp) + " XP" : "Renaître au niveau 1"}</button></article>
 <article><h3>Retour au niveau 1</h3><p>Tu perds toute l’XP de ce cycle, les points de pouvoir et les rangs de tes attaques. Les trois builds reprennent les pouvoirs de départ et l’ultime de base. Les talents sont réinitialisés.</p>
 <h3>Conservé</h3><p>Personnages, statistiques, maîtrise, titres, inventaire et progression en Histoire. Les noms et les passifs de tes builds restent en place.</p>
 <h3>Après la renaissance</h3><p>Les pouvoirs avancés se débloquent de nouveau en montant de niveau. Le bonus permanent s’applique aux trois builds.</p></article></div>`;
}
function comparison(m: Move, n: Move) {
  const rows: [string, keyof Move, string][] = [
    ["Dégâts", "damage", ""],
    ["Bonus prochain coup", "nextHit", ""],
    ["Recharge", "cool", " s"],
    ["Portée / rayon", "range", " px"],
    ["Projection", "power", ""],
    [
      m.buff ? "Durée de l’effet" : m.duration ? "Persistance" : "Durée",
      m.buff ? "buff" : "time",
      " s",
    ],
    ["Vitesse", "speed", " px/pas"],
  ];
  return rows
    .filter(([, key]) => m[key] != null && (key === "nextHit" || m[key] !== 0))
    .map(([label, key, unit]) => {
      const fmt = (v: Move) =>
        unit === " s" ? (Number(v[key]) / 60).toFixed(2) : String(v[key]);
      return `<div class="compare"><span>${label}</span><strong>${fmt(m)}${unit}</strong><b>${m[key] === n[key] ? "—" : fmt(n) + unit}</b></div>`;
    })
    .join("");
}
function preview(id: string, pose: number) {
  const marx = id === "Karl Marx";
  const imperial = id === "Napoléon";
  const voice = id === "Charlie Kirk";
  const special = !voice && !imperial && (marx || pose >= 6);
  const tesla = id === "Nikola Tesla";
  const clock = id === "Albert Einstein";
  const rect = voice
    ? kirkFrames[kirkCells[pose + 10]]
    : imperial
      ? empireFrames[empireCells[pose + 10]]
      : clock
        ? einsteinFrames[einsteinCells[pose + 10]]
        : tesla
          ? teslaFrames[teslaCells[pose + 10]]
          : marx
            ? marxFrames[marxCells[pose + 10]]
            : special
              ? [(pose - 6) * 396.6, id === "Kael" ? 0 : 396, 396, 396]
              : frames[id as keyof typeof frames][10 + pose];
  return `<svg class="pose" style="width:${(17 * rect[2]) / Math.max(rect[2], rect[3])}cqw;height:${(17 * rect[3]) / Math.max(rect[2], rect[3])}cqw" viewBox="${rect.join(" ")}"><image href="/${voice ? "kirk" : imperial ? "empire" : clock ? "einstein" : tesla ? "tesla-poses" : marx ? "marx" : special ? "powers" : id.toLowerCase()}.png" width="${!clock && !tesla && special ? 1983 : 1254}" height="${!clock && !tesla && special ? 793 : 1254}"/></svg>`;
}
export function roster(
  ui: HTMLElement,
  h: Hero,
  player: number,
  back: (selected: Hero) => void,
  show: (hero: Hero, m: Move, close: () => void) => void,
  choices = heroes,
) {
  const view = { x: 0, y: 0, zoom: 1 };
  let confirmReset = false;
  choices = choices.filter((v) => progress.unlocked(v.id));
  if (!choices.includes(h)) h = choices[0];
  const BASIC = -1,
    HEAVY = -2;
  let index = 0,
    tab = 0,
    focus = 0,
    unlocked = -1;
  function paint() {
    const id = h.id,
      p = progress.profiles[id],
      b = selected(p, player),
      level = levelOf(p),
      basic = index === BASIC || index === HEAVY,
      normal = index === HEAVY ? 1 : 0,
      rank = basic
        ? normal
          ? p.heavyRank
          : p.basicRank
        : p.ranks[rankSlot(index)],
      list = catalog[id];
    const active = basic || level >= unlocks[index],
      current = prepared(h, player),
      m = basic
        ? { ...current.moves[normal], pose: normal }
        : scaledMove(modify(ranked(id, index, rank), current.talents ?? []), p),
      next = scaledMove(
        basic
          ? modify(
              basicAttack(h, rank + 1, normal),
              current.talents ?? [],
              normal,
            )
          : modify(ranked(id, index, rank + 1), current.talents ?? []),
        p,
      );
    const key = (slot: number) => labels[player][slot + 6];
    ui.innerHTML = `<section class="shade arsenal ${id.toLowerCase()}">
 <header><button data-back>‹ Retour</button><h2>Collection</h2>${choices.map((v, i) => `<button data-hero="${i}" class="${h === v ? "on" : ""}" aria-label="${v.id}"><span class="sprite ${v.id}"></span><span>${v.id.split(" ").at(-1)}<small>Niv. ${levelOf(progress.profiles[v.id])}</small></span></button>`).join("")}<b>Joueur ${player + 1}</b></header>
 <nav><div>${["Pouvoirs", "Talents", "Maîtrise", "Renaissance"].map((title, i) => `<button data-tab="${i}" class="${tab === i ? "on" : ""}">${title}</button>`).join("")}</div>
 <div>Build ${p.builds.map((_, i) => `<button data-build="${i}" class="${p.active[player] === i ? "on" : ""}">${i + 1}</button>`).join("")}<input maxlength="22" aria-label="Nom du build" title="Nom du build · sauvegarde automatique"></div></nav>
 ${
   tab === 3
     ? rebirthPanel(h, p, player, current)
     : tab === 1
       ? tree(current, p, player, focus, unlocked, confirmReset)
       : tab === 2
         ? mastery(h, p)
         : `<div class="columns">
 <article><div class="line"><h2>${id}</h2><b>${p.rebirths ? "R" + p.rebirths + " · " : ""}Niv. ${level}</b></div>
 <div class="stage"><div class="sprite ${id}"></div>${preview(id, m.pose!)}<button data-demo>▶ Aperçu</button></div>
 ${xpBar(p.xp)}<div class="line"><span>${(p.xp % 100) + " / 100 XP"}</span><b>${points(p)} pts disponibles</b></div>
 <div class="line"><span>Vie · Vitesse</span>${current.hp} PV · ${+current.speed.toFixed(2)}</div>
 <div class="line"><span>Victoires / Duels</span>${p.wins} / ${p.games}</div>
 <div class="line"><span>Dégâts · K.O.</span>${p.damage} · ${p.kos}</div>
 <h3>Compétence passive</h3>
 <button data-passive>‹　${passives[b.passive][0]}　›</button>
 <p>${passives[b.passive][1]}</p></article>
 <article><h3>Pouvoirs　·　${b.skills.length} équipés</h3>
 <button class="ability ${index === BASIC ? "on" : ""}" data-power="-1">${icon(id, 0)}<span>${h.moves[0].name} · Base</span><b>R. ${p.basicRank}　${labels[player][4]}</b></button>
 <button class="ability ${index === HEAVY ? "on" : ""}" data-power="-2">${icon(id, 1)}<span>${h.moves[1].name}</span><b>R. ${p.heavyRank}　${labels[player][5]}</b></button>
 ${list.moves
   .map((v, i) => {
     const slot = b.skills.indexOf(i);
     return `<button class="ability ${i === index ? "on" : ""} ${level < unlocks[i] ? "locked" : ""}" data-power="${i}">${icon(id, v.pose!)}<span>${v.name}</span><b>${level < unlocks[i] ? "Niv. " + unlocks[i] : i >= 8 ? (b.ultimate === i ? "✓ Ultime" : "Ultime") : slot >= 0 ? key(slot) : "R. " + p.ranks[i]}</b></button>`;
   })
   .join("")}</article>
 <article><div class="line"><h3>${basic ? (normal ? "Attaque lourde" : "Attaque de base") : index >= 8 ? (list.moves.length > 9 ? "Ultimes · rang partagé" : "Ultime") : "Spécial"}</h3><b>Rang ${rank}</b></div>
 <h2>${m.name}</h2><p class="tip">${basic ? "Chaque niveau rapporte 1 point de pouvoir. Chaque rang ajoute 1 dégât avant le bonus de renaissance, sur tes trois builds." : list.tips[index]}</p>
 <div class="compare titles"><span>Statistiques</span>Actuel<b>Suivant</b></div>
 ${comparison(m, next)}
 <button class="upgrade" data-up ${!active || !points(p) ? "disabled" : ""}>${!active ? "Requiert le niveau " + unlocks[index] : "Améliorer · 1 pt"}</button>
 ${basic ? "<h3>Toujours équipée · " + labels[player][4 + normal] + "</h3>" : index >= 8 ? (b.ultimate === index ? "<h3>Ultime équipé · " + key(3) + "</h3>" : active ? `<button data-ultimate>Équiper · ${key(3)}</button>` : "") : active ? `<h3>Équiper sur</h3><div class="slots">${b.skills.map((v, i) => `<button data-slot="${i}" class="${v === index ? "on" : ""}">${key(i)}</button>`).join("")}</div>` : ""}
 </article></div>`
 }${warning()}</section>`;
    unlocked = -1;
    if (tab === 1) navigate(ui, view);
    const input = ui.querySelector("input")!;
    input.value = b.name;
    input.oninput = () => {
      b.name = input.value.trim() || "Build " + (p.active[player] + 1);
      progress.save();
    };
    input.onblur = () => (input.value = b.name);
    input.onkeydown = (e) => {
      if (e.key === "Enter") input.blur();
      e.stopPropagation();
    };
    ui.querySelector<HTMLElement>(".arsenal")!.onclick = (e) => {
      const el = (e.target as Element).closest("button");
      if (!el) return;
      const d = el.dataset;
      if (d.zoom !== undefined) return;
      const reset = confirmReset && d.reset !== undefined;
      confirmReset = !confirmReset && d.reset !== undefined;
      if (d.rebirth !== undefined) {
        if (
          levelOf(p) < rebirthLevel ||
          !confirm(
            "Faire renaître " +
              id +
              " au niveau 1 ? Les rangs, pouvoirs équipés et talents des trois builds seront réinitialisés. Cette action est définitive.",
          )
        )
          return;
        if (rebirth(p)) {
          progress.save();
          index = focus = 0;
          paint();
          ui.querySelector(".rebirth")?.classList.add("reborn");
        }
        return;
      }
      if (d.demo !== undefined) {
        show(current, m, paint);
        return;
      }
      if (d.back !== undefined) {
        back(h);
        return;
      }
      if (d.hero !== undefined) {
        h = choices[+d.hero];
        index = 0;
        focus = 0;
      } else if (d.tab !== undefined) tab = +d.tab;
      else if (d.node !== undefined) focus = +d.node;
      else if (d.power !== undefined) index = +d.power;
      else {
        if (d.build !== undefined) p.active[player] = +d.build;
        if (d.learn !== undefined && learn(p, player, focus)) unlocked = focus;
        if (d.refund !== undefined && refundable(b.talents, focus))
          b.talents = b.talents.filter((i) => i !== focus);
        if (reset) b.talents = [];
        if (d.passive !== undefined)
          b.passive = (b.passive + 1) % passives.length;
        if (d.slot !== undefined) equip(p, player, +d.slot, index);
        if (d.ultimate !== undefined) equipUltimate(id, p, player, index);
        if (d.up !== undefined && active)
          upgrade(p, basic ? (normal ? "heavy" : "basic") : rankSlot(index));
        progress.save();
      }
      paint();
    };
  }
  paint();
}
export function results(rows: ReturnType<Progress["reward"]>) {
  return (
    rows
      .map(
        (r) => `<article class="result ${r.level > r.old ? "promoted" : ""}">
 <h2>J${r.index + 1} · ${r.id} · ${r.won ? "Victoire" : "Défaite"}</h2>
 <div class="sprite ${r.id}"></div>
 <div class="line">${r.damage} dégâts <span>${r.kos} élimination${r.kos === 1 ? "" : "s"}</span></div>
 <div class="line"><b>Niv. ${r.old}${r.old === r.level ? "" : " → " + r.level}</b><strong>+${r.xp} XP</strong></div>
 ${xpBar(r.total, r.level > r.old)}
 <div class="line"><span>${(r.total % 100) + " / 100 XP"}</span><b>+${r.level - r.old} pt pouvoir</b></div>
 ${r.level > r.old ? `<h3>Niveau ${r.level} atteint !</h3>` : ""}
 ${allowance(r.level) > allowance(r.old) ? "<b>+1 pt de talent</b>" : ""}
 ${r.titles.length ? `<p class="titlesWon">Titre · ${r.titles.join(" · ")}</p>` : ""}
 ${r.unlocked.map((v) => "<b>Nouveau · " + v + "</b>").join("")}
 </article>`,
      )
      .join("") + warning()
  );
}
