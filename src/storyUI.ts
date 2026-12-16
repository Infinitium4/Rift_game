import { levels } from "./levels.ts";
import { heroes } from "./powers.ts";
import { progress, warning } from "./roster.ts";
import { levelOf } from "./progression.ts";
import type { Story } from "./story.ts";
import type { Hero } from "./types.ts";
import "./story.css";
export const available = () => heroes.filter((h) => progress.unlocked(h.id));
export function chapter(h: Hero) {
  const p = progress.profiles[h.id];
  return `<section class="atlas"><header><button id="menu">‹ Menu</button><div><b>Histoire　 /　 Chapitre I</b><h1>Les forges de l’aube</h1></div><button id="storyControls">Commandes</button></header>
 <svg class="route" viewBox="0 0 1280 720"><path d="M302 363 C 446 220 534 475 693 365 S850 262 952 303" stroke="#181931" stroke-width="16" fill="none"/><path d="M302 363 C 446 220 534 475 693 365 S850 262 952 303" stroke="#ffda66" stroke-width="6" stroke-dasharray="14 12" fill="none"/></svg>
 ${levels
   .map((l, i) => {
     const done = progress.completed.includes(l.id),
       open = progress.canStart(i);
     return `<button id="mission${i}" class="mission ${i ? "second" : ""}" ${open ? "" : "disabled"}><strong>${done ? "✓" : "0" + (i + 1)}</strong><span>${l.name}<small>${done ? "Terminée · Rejouer" : open ? (i ? "Boss · Débloquer Karl Marx" : "Explorer · Jouer") : "Terminer la mission 01"}</small></span></button>`;
   })
   .join("")}
 <div class="loadout"><div class="sprite ${h.id}"></div><div><b>Combattant · Niv. ${levelOf(p)}</b><button id="storyHero">‹　${h.id}　›</button></div><button id="storyGear">Équipement · ${p.active[0] + 1}</button><p>${progress.unlocked("Karl Marx") ? "Karl Marx disponible en Histoire" : "Vaincs Karl Marx pour le recruter."}<br>Choisis une mission sur la carte.</p></div>${warning()}</section>`;
}
export function storyHUD() {
  return `<div class="objective"><b></b><div><i></i></div><small></small></div><footer><button id="help">Ⅱ　Échap</button><div>Q D · Marcher　 Z · Saut　 S · Esquive　 C · Descendre　 E · Retour</div></footer><pre id="debug"></pre>`;
}
export function status(ui: HTMLElement, m: Story) {
  const panel = ui.querySelector<HTMLElement>(".objective")!;
  const boss = m.boss;
  panel.querySelector("b")!.textContent = m.hint;
  panel.querySelector("small")!.textContent = boss
    ? "Karl Marx　·　" + boss.hp + " PV　·　Phase " + m.phase + "/3"
    : "Relais " +
      (m.checkpoint + 1) +
      "/" +
      m.map.checkpoints.length +
      "　·　Coffres " +
      m.opened.size +
      "/" +
      m.map.chests.length +
      "　·　Secrets " +
      m.found.size +
      "/" +
      m.map.secrets.length;
  panel.querySelector("i")!.style.width =
    (boss ? boss.hp / boss.hero.hp : Math.min(1, m.leader.x / m.map.exit)) *
      100 +
    "%";
}
export function report(m: Story) {
  const h = m.party[0].hero,
    p = progress.profiles[h.id];
  const old = levelOf(p),
    before = p.xp;
  const chestXP = m.chestXP;
  const first = !progress.completed.includes(m.map.id);
  const reward = progress.finishStory(m);
  return `<div class="shade victory"><h2>${m.map.name}</h2><h1>${m.cleared ? "Mission accomplie" : "Mission échouée"}</h1>
 <div class="sprite ${m.cleared && m.map.unlock ? "Karl Marx" : h.id}"></div>
 <div>${m.kos[0]} K.O.　·　${m.damage[0]} dégâts　·　${m.opened.size} coffres</div>
 ${
   m.cleared
     ? `<b>+${p.xp - before} XP　·　${h.id} niveau ${levelOf(p)}${old < levelOf(p) ? "　·　+" + (levelOf(p) - old) + " pt pouvoir" : ""}${progress.prize ? "　·　" + progress.prize : ""}</b>
 <p>${first ? (m.map.unlock ? "Karl Marx rejoint ton équipe !" : "La Révolution rouge est disponible !") : "Mission terminée"}${reward && chestXP ? "　·　Bonus coffres inclus" : ""}</p>`
     : ""
 }
 <div class="row"><button id="story">Carte</button><button class="gold" id="retry">Rejouer</button>${m.cleared && !m.boss ? '<button id="mission1">Mission suivante ›</button>' : ""}</div>${warning()}</div>`;
}
