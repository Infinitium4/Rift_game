import {
  allowance,
  challenges,
  eligible,
  connected,
  parents,
  refundable,
  talents,
  trees,
} from "./talents.ts";
import { levelOf, selected, type Profile } from "./progression.ts";
import type { Hero } from "./types.ts";

import { icon } from "./icons.ts";
const colors = ["#54efff", "#ffc766", "#ca95ff"];
const positions = [
  [0, 27],
  [-4.8, 20.2],
  [4.8, 20.2],
  [-4.8, 13.4],
  [4.8, 13.4],
  [0, 6.6],
];
function talentMap(
  h: Hero,
  ids: number[],
  level: number,
  focus: number,
  unlocked: number,
) {
  const selectedPath = new Set<number>();
  function trace(i: number) {
    selectedPath.add(i);
    for (const n of parents(i))
      if (!parents(i).some((k) => ids.includes(k)) || ids.includes(n)) trace(n);
  }
  trace(focus);
  const branches = trees[h.id]
    .map((title, j) => {
      const base = 6 * j,
        cx = 11 + 20 * j;
      const lines = positions
        .map(([x, y], k) => {
          const i = base + k;
          return (k ? parents(i) : [-1])
            .map((n) => {
              const [dx, dy] = n < 0 ? [31 - cx, 35.6] : positions[n % 6];
              const active = ids.includes(i) && (n < 0 || ids.includes(n));
              const path =
                selectedPath.has(i) && (n < 0 || selectedPath.has(n));
              return `<path class="${active ? "lit" : path ? "route" : ""}" d="M${cx + dx} ${dy} C${cx + dx} ${(dy + y) / 2} ${cx + x} ${(dy + y) / 2} ${cx + x} ${y}"/>`;
            })
            .join("");
        })
        .join("");
      const buttons = positions
        .map(([x, y], k) => {
          const i = base + k,
            learned = ids.includes(i),
            [, label, tip] = talents[h.id][i];
          return `<button style="left:${cx + x}cqw;top:${y}cqw" data-node="${i}" title="${label} · ${tip}" aria-pressed="${focus === i}" class="node ${learned ? "learned" : eligible(ids, i, level) ? "available" : ""} ${k === 5 ? "major" : ""} ${unlocked === i ? "spark" : ""}">${icon(h.id, k === 5 ? [5, 9, 10][j] : (j * 3 + k) % 9)}<span>${label}</span>${learned ? "<b>✓</b>" : k === 5 ? "<b>★</b>" : ""}</button>`;
        })
        .join("");
      return `<div class="limb" style="--hue:${colors[j]}"><strong style="left:${cx}cqw">${title} <small>${ids.filter((i) => Math.floor(i / 6) === j).length}/6</small></strong><svg class="links" viewBox="0 0 62 42">${lines}</svg>${buttons}</div>`;
    })
    .join("");
  return `<div class="branches"><div class="talentMap">${branches}<div class="origin"><div class="sprite ${h.id}"></div></div><strong class="originName">${h.id} · Niv. ${level}</strong></div><div class="tools"><button data-zoom="-1" aria-label="Dézoomer">−</button><button data-zoom="0" aria-label="Recentrer">100%</button><button data-zoom="1" aria-label="Zoomer">+</button></div><small class="guide">Glisser pour déplacer</small></div>`;
}
export function navigate(
  ui: HTMLElement,
  v: { x: number; y: number; zoom: number },
) {
  const box = ui.querySelector<HTMLElement>(".branches")!,
    map = box.querySelector<HTMLElement>(".talentMap")!;
  function draw() {
    const clamp = (n: number, size: number) =>
      Math.sign(n) * Math.min(Math.abs(n), (size * (v.zoom - 1)) / 2);
    v.x = clamp(v.x, box.clientWidth);
    v.y = clamp(v.y, box.clientHeight);
    map.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.zoom})`;
    box.querySelector('[data-zoom="0"]')!.textContent =
      Math.round(v.zoom * 100) + "%";
  }
  function zoom(step: number, x = 0, y = 0) {
    const old = v.zoom;
    v.zoom = step ? Math.min(2.5, Math.max(1, old + step * 0.25)) : 1;
    v.x = x + ((v.x - x) * v.zoom) / old;
    v.y = y + ((v.y - y) * v.zoom) / old;
    draw();
  }
  box
    .querySelectorAll<HTMLButtonElement>("[data-zoom]")
    .forEach((b) => (b.onclick = () => zoom(Number(b.dataset.zoom))));
  box.onwheel = (e) => {
    e.preventDefault();
    const r = box.getBoundingClientRect();
    zoom(
      -Math.sign(e.deltaY),
      e.clientX - r.left - r.width / 2,
      e.clientY - r.top - r.height / 2,
    );
  };
  box.onpointerdown = (e) => {
    if ((e.target as Element).closest("button") || e.button !== 0) return;
    box.setPointerCapture(e.pointerId);
    const x = v.x - e.clientX,
      y = v.y - e.clientY;
    box.onpointermove = (m) => {
      if (box.hasPointerCapture(m.pointerId)) {
        v.x = x + m.clientX;
        v.y = y + m.clientY;
        draw();
      }
    };
  };
  draw();
}
export function tree(
  h: Hero,
  p: Profile,
  player: number,
  focus: number,
  unlocked: number,
  confirmReset = false,
) {
  const level = levelOf(p),
    ids = selected(p, player).talents,
    free = allowance(level) - ids.length;
  const list = talents[h.id],
    owned = ids.includes(focus),
    allowed = eligible(ids, focus, level);
  const [, name, tip] = list[focus];
  const next = allowance(level) * 5;
  const stats = [
    ["Vie", h.hp],
    ["Vitesse", h.speed],
    ["Saut", h.jump],
    ["Contrôle aérien", h.air],
    ["Retour", h.returnSpeed],
    ["Dash", h.dashSpeed],
    ["Recharge dash", h.dashCool / 60],
    ["Dégâts léger / lourd", h.moves[0].damage + " / " + h.moves[1].damage],
  ];
  return `<div class="treePage">
 ${talentMap(h, ids, level, focus, unlocked)}
 <aside style="--accent:${colors[Math.floor(focus / 6)]}"><div class="line"><b>${free} pt disponible${free === 1 ? "" : "s"}</b><span>${ids.length} / 10 investis</span></div>
 <div class="beads">${Array.from({ length: 10 }, (_, i) => `<i class="${i < ids.length ? "spent" : i < allowance(level) ? "open" : ""}"></i>`).join("")}</div>
 <h3>${trees[h.id][Math.floor(focus / 6)]} · ${focus % 6 === 5 ? "Majeur" : "Palier " + [1, 2, 2, 3, 3][focus % 6]}</h3>
 <h2>${name}</h2><p class="tip">${tip}</p>
 ${
   owned
     ? `<button class="upgrade" data-refund ${refundable(ids, focus) ? "" : "disabled"}>${refundable(ids, focus) ? "Récupérer · 1 pt" : "Retire d’abord les talents liés"}</button>`
     : `<button class="upgrade" data-learn ${allowed ? "" : "disabled"}>${
         !connected(ids, focus)
           ? "Requiert " +
             parents(focus)
               .map((i) => list[i][1])
               .join(" ou ")
           : allowed
             ? "Apprendre · 1 pt"
             : next <= 45
               ? "Point au niveau " + next
               : "Limite atteinte"
       }</button>`
 }
 <h3>Statistiques du build</h3>
 <div class="metrics">${stats.map(([label, value]) => `<div>${label} <b>${typeof value === "number" ? +value.toFixed(2) : value}${label === "Recharge dash" ? " s" : ""}</b></div>`).join("")}</div>
 <button data-reset ${ids.length ? "" : "disabled"}>${confirmReset ? "Confirmer le remboursement" : "Réinitialiser les talents"}</button>
 </aside></div>`;
}
export function mastery(h: Hero, p: Profile) {
  const list = challenges(h.id);
  return `<div class="mastery"><section><div class="sprite ${h.id}"></div><h2>${h.id}</h2><h3>${list.filter(([, goal], i) => p.mastery[i] >= goal).length} / 5 titres</h3>
 <p>Un défi terminé rapporte 50 XP et un titre. Seuls les duels comptent.</p></section>
 <div>${list
   .map(([name, goal, title], i) => {
     const count = p.mastery[i];
     return `<section class="quest"><div class="line">${name}<b>${count} / ${goal}</b></div>
 <div class="xp"><i style="width:${(100 * count) / goal}%"></i></div>
 <div class="line"><span>${i === 2 ? "Deux coups distincts en 0,75 s" : i === 3 ? "Éviter un impact pendant le dash" : "Titre de maîtrise"}</span><b>${count >= goal ? "✓ " : ""}${title}</b></div></section>`;
   })
   .join("")}</div></div>`;
}
