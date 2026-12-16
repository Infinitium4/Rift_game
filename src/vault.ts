import type { Progress } from "./progression.ts";
import { heroes } from "./powers.ts";
import {
  claim,
  daily,
  openChest,
  quests,
  recruit,
  recruits,
  tiers,
} from "./loot.ts";
import { tone } from "./sound.ts";
import "./vault.css";

function chest(i: number) {
  return `<svg viewBox="0 0 124 98" aria-hidden="true">
<ellipse cx="62" cy="88" rx="53" ry="7" fill="#060d23"/>
<g stroke="#0a1125" stroke-width="3" stroke-linejoin="round">
<path fill="#50233d" d="M12 43H112L108 85H16Z"/>
<path fill="#a14c39" d="M17 51H107V63H17ZM18 64H106V76H18Z"/>
<path fill="currentColor" d="M12 45H27L31 79H93L97 45H112L108 86H16Z"/>
<g class="lid"><path fill="currentColor" d="M8 47V33Q8 10 29 10H95Q116 10 116 33V47Z"/>
<path fill="#723342" d="M28 39V30Q28 19 34 14H90Q96 19 96 30V39Z"/>
<path fill="#d68243" d="M31 29L35 17H89L93 29Z"/>
<path stroke="white" opacity=".8" d="M14 30Q15 16 26 15M101 16L109 24"/>
<path fill="currentColor" d="M44 38H80V55L62 70 44 55Z"/>
<path fill="#fff9cd" d="M62 39L72 50 62 61 52 50Z"/></g></g>
${Array.from({ length: i + 1 }, (_, n) => `<path fill="#fff2b0" transform="translate(${62 + (n - i / 2) * 12},5)" d="M0 -5 1 -1 5 0 1 1 0 5 -1 1 -5 0 -1 -1Z"/>`).join("")}</svg>`;
}
export function vault(ui: HTMLElement, p: Progress) {
  const v = p.loot;
  function paint(message = "", opened = -1) {
    daily(v);
    ui.innerHTML = `<section class="shade vault">
 <header><button id="menu">‹ Menu</button><h2>Chambre des trésors</h2><b>●　${v.coins} pièces</b></header>
 <div class="boxes">${tiers
   .map(
     (
       t,
       i,
     ) => `<button style="--shine:${t.color}" data-open="${i}" class="${opened === i ? "burst" : ""}" ${v.chests[i] ? "" : "disabled"}>
 <strong>${t.name} × ${v.chests[i]}</strong>${chest(i)}
 <small>${t.min === t.max ? t.min : t.min + "–" + t.max} pièces${t.xp ? " · " + t.xp + " XP" : ""}${t.fragments ? " · " + t.fragments + " fragments" : ""}</small>
 <span>${v.chests[i] ? "Ouvrir" : "Vide"}</span></button>`,
   )
   .join("")}</div>
 <output>${message || "Victoire en ligne · 1 coffre　 /　 Défaite · 15 pièces　 /　 Boss · Épique ou légendaire"}</output>
 <div class="vaultBottom"><article><h3>Défis quotidiens　<small>Minuit UTC</small></h3>
 ${quests.map((q, i) => `<div class="task"><div>${q.title} · ${v.counts[i]} / ${q.goal}<progress max="${q.goal}" value="${v.counts[i]}"></progress></div><button data-claim="${i}" style="color:${tiers[q.tier].color}" ${v.claimed[i] || v.counts[i] < q.goal ? "disabled" : ""}>${v.claimed[i] ? "Reçu" : "+" + tiers[q.tier].name}</button></div>`).join("")}</article>
 <article><h3>Recrutement　<small>Fragments ou pièces</small></h3>
 ${recruits.map((h, i) => `<div class="task"><div class="sprite ${h.id}"></div><div>${h.id}<small>${h.legendary && !v.owned[i] ? "Coffres légendaires · " : ""}${v.owned[i] ? "Débloqué" : v.shards[i] + " / " + h.goal + " fragments"}</small></div><button data-buy="${i}" ${v.owned[i] || v.coins < h.cost ? "disabled" : ""}>${v.owned[i] ? "✓" : h.legendary ? "Légendaire" : "● " + h.cost}</button></div>`).join("")}</article></div>
 <small>XP aléatoire sur un combattant débloqué　·　Doublon = 10 pièces par fragment　·　Légendaire = 20 % de chance de recruter directement</small></section>`;
    ui.querySelector<HTMLElement>(".vault")!.onclick = (e) => {
      const b = (e.target as Element).closest("button");
      if (!b || b.disabled) return;
      const d = b.dataset;
      let result = "",
        i = -1;
      if (d.open !== undefined) {
        i = +d.open;
        result = openChest(
          v,
          i,
          heroes
            .filter((h) => p.unlocked(h.id))
            .map((h) => ({ id: h.id, profile: p.profiles[h.id] })),
        );
      } else if (d.claim !== undefined) result = claim(v, +d.claim);
      else if (d.buy !== undefined) {
        const n = +d.buy,
          h = recruits[n];
        if (confirm("Recruter " + h.id + " pour " + h.cost + " pièces ?"))
          result = recruit(v, n);
      }
      if (result) {
        p.save();
        tone(330, 1200, 0.4);
        paint(result + (p.error ? " · Sauvegarde indisponible" : ""), i);
      }
    };
  }
  paint();
}
