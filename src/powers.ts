import { kirk, speechExtras, speechTips } from "./kirk.ts";
import { emperor } from "./empire.ts";
import { einstein, extraTime, timeTips } from "./einstein.ts";
import { tesla, teslaExtras, teslaTips } from "./tesla.ts";
import { marx, marxExtras, marxTips } from "./marx.ts";
import { kael } from "./kael.ts";
import { blaze } from "./blaze.ts";
import type { Hero, Move } from "./types.ts";
export const heroes = [kael, blaze, marx, tesla, einstein, emperor, kirk];
export const unlocks = [1, 1, 1, 5, 10, 20, 30, 40, 1, 45];
// Both ultimate variants share the original rank in existing saves.
export const rankSlot = (i: number) => (i === 9 ? 8 : i);
export const passives = [
  ["Élan", "Vitesse de déplacement +5 %"],
  ["Endurance", "Vie maximale +5 PV"],
  ["Ferveur", "Charge ultime infligée +10 %"],
];
export const catalog: Record<string, { moves: Move[]; tips: string[] }> = {};
function register(hero: Hero, extra: Move[], tips: string[]) {
  const moves = [...hero.moves.slice(2, 5), ...extra, hero.moves[5]];
  catalog[hero.id] = {
    moves: moves.map((m, i) => ({
      ...m,
      pose: i < 3 ? i + 2 : i === 8 ? 5 : i + 3,
    })),
    tips,
  };
}
register(
  kael,
  [
    {
      name: "Parade",
      kind: "parry",
      damage: 12,
      power: 9,
      cool: 180,
      wind: 2,
      time: 19,
      recovery: 15,
      range: 128,
    },
    {
      name: "Frappe plongeante",
      kind: "dive",
      damage: 16,
      power: 11,
      cool: 165,
      wind: 6,
      time: 31,
      recovery: 14,
      range: 98,
      speed: 21,
    },
    {
      name: "Lames fantômes",
      kind: "ghost",
      damage: 7,
      power: 4,
      cool: 240,
      wind: 9,
      time: 52,
      duration: 29,
      interval: 14,
      recovery: 12,
      range: 18,
      speed: 13,
      offset: 36,
    },
    {
      name: "Exécution",
      kind: "execute",
      damage: 15,
      power: 13,
      cool: 295,
      wind: 19,
      time: 7,
      recovery: 21,
      range: 136,
    },
    {
      name: "Danse des lames",
      kind: "dance",
      damage: 6,
      power: 3,
      cool: 315,
      wind: 7,
      time: 42,
      interval: 13,
      recovery: 18,
      range: 108,
      speed: 3,
    },
  ],
  [
    "Traverse la garde adverse avec une ruée horizontale. Touche une fois sur le trajet.",
    "Élève la lame et projette la cible vers le haut. Permet de revenir sur une plateforme.",
    "Projette un croissant d’énergie devant toi. Vise à hauteur du torse.",
    "Bloque le premier coup pendant la garde. Déclenche une riposte automatique si la cible est à portée.",
    "En l’air uniquement. Fonce vers le sol et déclenche une onde de choc à la réception.",
    "Lance trois lames successives à des hauteurs décalées. Chaque lame peut toucher séparément.",
    "Après une longue préparation, frappe devant toi. Dégâts doublés si la cible a au plus 30 % de vie.",
    "Avance en frappant autour de toi quatre fois. Les frappes rapprochées laissent une fenêtre d’esquive.",
    "Déchaîne des lames autour de toi. Déplace-toi pendant la tempête pour poursuivre la cible.",
  ],
);
register(
  blaze,
  [
    {
      name: "Mur de feu",
      kind: "wall",
      damage: 6,
      power: 5,
      cool: 285,
      wind: 12,
      time: 150,
      duration: 9,
      interval: 28,
      recovery: 14,
      range: 26,
      offset: 118,
    },
    {
      name: "Téléportation ardente",
      kind: "blink",
      damage: 13,
      power: 9,
      cool: 250,
      wind: 8,
      time: 9,
      recovery: 17,
      range: 84,
      offset: 202,
    },
    {
      name: "Dragon de feu",
      kind: "dragon",
      damage: 19,
      power: 12,
      cool: 310,
      wind: 21,
      time: 125,
      duration: 12,
      recovery: 21,
      range: 36,
      speed: 12,
      offset: 52,
    },
    {
      name: "Explosion solaire",
      kind: "solar",
      damage: 23,
      power: 14,
      cool: 350,
      wind: 32,
      time: 14,
      recovery: 23,
      range: 178,
    },
    {
      name: "Phénix",
      kind: "phoenix",
      damage: 10,
      power: 8,
      cool: 600,
      wind: 13,
      time: 13,
      recovery: 12,
      range: 92,
      buff: 240,
    },
  ],
  [
    "Lance un projectile de feu rapide. Sa grande portée permet de contrôler les approches.",
    "Décolle dans un jet de flammes qui repousse les adversaires proches.",
    "Enflamme une zone devant toi. Les flammes persistent et peuvent toucher plusieurs fois.",
    "Dresse un rempart vertical qui intercepte les projectiles ordinaires et brûle la cible à intervalles réguliers.",
    "Traverse instantanément 202 pixels vers l’avant et explose à l’arrivée. Attention au vide.",
    "Invoque un dragon qui traverse l’arène et les murs de feu. Il ne touche chaque cible qu’une fois.",
    "Charge un soleil pendant une demi-seconde, puis libère une explosion circulaire. La charge peut être interrompue.",
    "Déploie des ailes de feu. L’envol frappe autour de toi et tes autres coups infligent 15 % de dégâts supplémentaires pendant 4 s.",
    "Fais tomber une salve de météores autour de la position de l’adversaire.",
  ],
);
register(
  emperor,
  catalog.Kael.moves.slice(3, 8).map((m, i) => ({
    ...m,
    name: [
      "Parade",
      "Aigle plongeant",
      "Feu de peloton",
      "Coup de grâce",
      "Garde impériale",
    ][i],
  })),
  [
    "Charge en avant et traverse les ennemis.",
    "Remonte vers les plateformes en projetant les ennemis.",
    "Projette une onde dorée à hauteur du torse.",
    ...catalog.Kael.tips.slice(3, 8),
    "Pendant 12 s, le ciel s’assombrit et deux soldats attaquent chaque ennemi à tour de rôle. Dégâts personnels +25 %. Les dégâts indiqués sont ceux d’un coup de soldat.",
  ],
);
register(marx, marxExtras, marxTips);
register(kirk, speechExtras, speechTips);
register(einstein, extraTime, timeTips);
register(tesla, teslaExtras, teslaTips);
catalog.Blaze.moves.push({
  name: "Explosion titanesque",
  kind: "titan",
  pose: 5,
  damage: 34,
  power: 17,
  range: 470,
  wind: 42,
  time: 26,
  recovery: 32,
  cool: 360,
});
catalog.Blaze.tips.push(
  "Charge 0,7 s puis pulvérise les projectiles et projette tous les ennemis proches. Esquive au moment du souffle pour y échapper.",
);
catalog.Kael.moves.push({
  name: "Faille céleste",
  kind: "rift",
  pose: 5,
  damage: 18,
  power: 7,
  range: 610,
  wind: 24,
  interval: 24,
  time: 36,
  recovery: 24,
  cool: 300,
});
catalog.Kael.tips.push(
  "Tranche devant toi deux fois à 0,4 s d’intervalle. La deuxième lame projette deux fois plus fort. Passe derrière Kael pour l’éviter.",
);
export const ranks = [0, 0.03, 0.06, 0.09, 0.12, 0.15];
export function ranked(id: string, index: number, rank: number): Move {
  const m = catalog[id].moves[index],
    bonus = ranks[Math.min(rank, ranks.length - 1)];
  return {
    ...m,
    damage: m.damage ? m.damage + rank : 0,
    ...(!m.damage ? { nextHit: rank } : {}),
    cool: Math.round(m.cool * (1 - bonus)),
    power: +(m.power * (1 + bonus * 0.6)).toFixed(2),
    range: Math.round(m.range * (1 + bonus * 0.5)),
    ...(m.speed && ["ghost", "dragon", "shot"].includes(m.kind)
      ? { speed: +(m.speed * (1 + bonus)).toFixed(2) }
      : {}),
    ...(["fire", "wall", "parry", "coil", "cage"].includes(m.kind)
      ? { time: Math.round(m.time * (1 + bonus)) }
      : {}),
  };
}
