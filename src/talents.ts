import type { Hero, Move } from "./types.ts";
export const trees: Record<string, string[]> = {
  "Charlie Kirk": ["Présence", "Éloquence", "Résilience"],
  "Albert Einstein": ["Relativité", "Paradoxe", "Éternité"],
  "Nikola Tesla": ["Haute tension", "Inventeur", "Vitesse lumière"],
  Napoléon: ["Cavalerie", "Garde", "Stratégie"],
  Kael: ["Assassin", "Chevalier", "Maître-lame"],
  "Karl Marx": ["Tribune", "Commune", "Avant-garde"],
  Blaze: ["Inferno", "Phénix", "Arcaniste"],
};
export const talents: Record<string, [string, string, string][]> = {
  Kael: [
    ["swift", "Pas léger", "Vitesse de course +5 %."],
    ["spring", "Détente", "Impulsion des deux sauts +5 %."],
    ["evade", "Éclipse", "Recharge de l’esquive réduite de 6 pas (0,10 s)."],
    [
      "keen",
      "Fil acéré",
      "Chaque quatrième coup réussi devient critique et inflige +3 dégâts. Compteur remis à zéro à la mort.",
    ],
    ["dash", "Percée", "Vitesse du dash et du Dash tranchant +2 px par pas."],
    [
      "reset",
      "Seconde chance",
      "Chaque élimination recharge immédiatement l’esquive et le Dash tranchant.",
    ],
    ["armor", "Cuirasse", "Vie maximale +6 PV."],
    [
      "anchor",
      "Ancrage",
      "Projection reçue réduite de 10 %, hors soulèvement vertical fixe.",
    ],
    [
      "guard",
      "Garde longue",
      "Parade bloque pendant 5 pas supplémentaires. Équipe Parade pour en profiter.",
    ],
    [
      "riposte",
      "Revers",
      "La riposte automatique de Parade inflige +3 dégâts.",
    ],
    [
      "fort",
      "Dernier bastion",
      "À 35 % de vie ou moins, chaque impact direct reçu inflige 1 dégât de moins (minimum 1).",
    ],
    [
      "avenge",
      "Serment d’acier",
      "Après une parade réussie, le prochain impact hors riposte dans les 3 s inflige +5 dégâts.",
    ],
    ["reach", "Allonge", "Portée des deux attaques normales +10 px."],
    [
      "tempo",
      "Cadence",
      "Fenêtre de liaison après une attaque légère réussie +6 pas.",
    ],
    ["heavy", "Brise-garde", "Frappe lourde inflige +2 dégâts."],
    [
      "flow",
      "Fluidité",
      "Récupération des deux attaques normales réduite de 3 pas.",
    ],
    [
      "blade",
      "Affûtage",
      "Dash tranchant, Lame ascendante et Lame énergétique infligent +2 dégâts.",
    ],
    [
      "fury",
      "Crescendo",
      "Un combo de deux attaques distinctes en 0,75 s donne +2 dégâts par impact pendant 2 s. Durée renouvelable, bonus non cumulable.",
    ],
  ],
  Blaze: [
    [
      "ignite",
      "Braise",
      "Les coups directs enflamment pendant 2 s. La brûlure inflige 1 dégât par seconde sans étourdir.",
    ],
    ["blast", "Souffle", "Rayon de Déflagration et Explosion solaire +14 px."],
    ["embers", "Feu tenace", "La brûlure dure 1 s de plus."],
    ["heat", "Fournaise", "Boule de feu et Dragon de feu infligent +2 dégâts."],
    [
      "nova",
      "Incandescence",
      "Déflagration et Explosion solaire infligent +2 dégâts.",
    ],
    [
      "detonate",
      "Combustion",
      "Toucher une cible enflammée consume la brûlure et déclenche une explosion de 5 dégâts supplémentaires, une fois toutes les 3 s.",
    ],
    ["wing", "Ailes vives", "Contrôle aérien +20 %."],
    ["soar", "Envol", "Vitesse du retour aérien +2 px par pas."],
    ["heart", "Cœur ardent", "Vie maximale +5 PV."],
    [
      "heal",
      "Régénération",
      "Après 3 s sans subir de dégâts, récupère 1 PV par seconde, au plus 6 PV par vie.",
    ],
    [
      "renew",
      "Renouveau",
      "À chaque élimination, récupère 5 PV sans dépasser le maximum.",
    ],
    [
      "rebirth",
      "Renaissance",
      "Une fois par duel, survis à des dégâts fatals avec 12 PV et 0,75 s de protection. Le vide reste fatal.",
    ],
    ["velocity", "Catalyse", "Vitesse des projectiles horizontaux +10 %."],
    [
      "distance",
      "Longue portée",
      "Étincelle, Boule de feu et Dragon de feu voyagent 12 pas de plus.",
    ],
    [
      "field",
      "Cercle runique",
      "Demi-largeur du Mur de feu et de la Zone de flammes +12 px.",
    ],
    [
      "link",
      "Concentration",
      "Recharge de Boule de feu et Dragon de feu réduite de 12 pas.",
    ],
    [
      "linger",
      "Rémanence",
      "Mur de feu et Zone de flammes persistent 0,5 s de plus.",
    ],
    [
      "split",
      "Prisme",
      "À l’impact, Étincelle et Boule de feu libèrent deux éclats convergents. Un seul peut toucher pour 3 dégâts, sans nouvelle division.",
    ],
  ],
};
talents.Napoléon = talents.Kael.map(([key, name, tip]) => [
  key,
  name,
  tip
    .replace("Dash tranchant", "Charge de cavalerie")
    .replace("Lame ascendante", "Envol de l’aigle")
    .replace("Lame énergétique", "Salve dorée")
    .replace("Frappe lourde", "Sabre impérial"),
]);
talents["Karl Marx"] = [
  ["velocity", "Rotatives", "Les Tracts volent 10 % plus vite."],
  ["distance", "Diffusion", "Les Tracts voyagent 12 pas supplémentaires."],
  [
    "tempo",
    "Éloquence",
    "Après un Tract réussi, la fenêtre de liaison dure 6 pas de plus.",
  ],
  ["flow", "Édition", "Les attaques normales récupèrent 3 pas plus vite."],
  ["reach", "Audience", "Rayon du Tract et du Coup de cape +10 px."],
  [
    "split",
    "Tirage spécial",
    "À l’impact, un Tract se divise en deux éclats. Ils infligent au total 3 dégâts supplémentaires au maximum.",
  ],
  ["armor", "Mutuelle", "Vie maximale +6 PV."],
  [
    "anchor",
    "Résistance",
    "Réduit de 10 % les projections, sauf le soulèvement fixe.",
  ],
  ["field", "Fortifications", "Demi-largeur de Barricade +12 px."],
  ["linger", "Occupation", "Barricade dure une demi-seconde de plus."],
  [
    "renew",
    "Entraide",
    "Récupère 5 PV par élimination, sans dépasser le maximum.",
  ],
  [
    "rebirth",
    "La Commune",
    "Survis à un coup fatal par duel avec 12 PV et 0,75 s de protection. Le vide reste fatal.",
  ],
  ["swift", "Mobilisation", "Vitesse de course +5 %."],
  ["evade", "Repli", "Recharge de l’esquive réduite de 0,1 s."],
  ["dash", "Percée", "Vitesse de l’esquive et de Grève éclair +2 px par pas."],
  ["heavy", "Coup de force", "Coup de cape gagne 2 dégâts."],
  [
    "blast",
    "Onde de choc",
    "Rayon du Coup de cape et de Crise du capital +14 px.",
  ],
  [
    "reset",
    "Grève générale",
    "Chaque élimination recharge l’esquive et Grève éclair.",
  ],
];
talents["Albert Einstein"] = [
  ["swift", "Vélocité", "Course +5 %."],
  ["spring", "Apesanteur", "Saut +5 %."],
  ["evade", "Ellipse", "Esquive rechargée 0,1 s plus tôt."],
  ["wing", "Orbite", "Contrôle aérien +20 %."],
  ["soar", "Décollage", "Vitesse de retour +2."],
  ["reset", "Temps mort", "Une élimination recharge l’esquive."],
  ["reach", "Extension", "Portée du poing et du pendule +10 px."],
  ["flow", "Réflexes", "Récupération des attaques normales réduite de 3 pas."],
  ["heavy", "Inertie", "Pendule gagne 2 dégâts."],
  ["tempo", "Synchro", "Fenêtre de combo +0,1 s."],
  [
    "keen",
    "Précision",
    "Chaque quatrième impact inflige 3 dégâts supplémentaires.",
  ],
  ["fury", "Causalité", "Un combo confère +2 dégâts pendant 2 s."],
  ["armor", "Patience", "Vie maximale +6."],
  ["anchor", "Ancrage", "Projection subie réduite de 10 %."],
  ["fort", "Bastion", "Sous 35 % de vie, dégâts reçus réduits de 1."],
  ["heart", "Vitalité", "Vie maximale +5."],
  ["renew", "Cycle", "Une élimination restaure 5 PV."],
  [
    "rebirth",
    "Seconde vie",
    "Survis une fois avec 12 PV hors chute dans le vide.",
  ],
];
talents["Charlie Kirk"] = talents["Albert Einstein"].map(([key, name, tip]) => [
  key,
  name,
  tip
    .replace("du poing et du pendule", "des attaques normales")
    .replace("Pendule", "Claque sonore"),
]);
talents["Nikola Tesla"] = [
  ["velocity", "Conducteur", "Décharge électrique accélérée de 10 %."],
  ["heavy", "Induction", "Explosion électromagnétique gagne 2 dégâts."],
  ["conduit", "Haute fréquence", "Arc électrique gagne 36 px de portée."],
  [
    "flow",
    "Alternance",
    "Récupération des attaques normales réduite de 3 pas.",
  ],
  [
    "keen",
    "Étincelle",
    "Chaque quatrième impact inflige 3 dégâts supplémentaires.",
  ],
  ["fury", "Courant continu", "Un combo confère +2 dégâts pendant 2 s."],
  ["antenna", "Antenne", "Rayon de la bobine +30 px."],
  ["battery", "Accumulateur", "Durée de la bobine +0,5 s."],
  ["flux", "Flux", "Rayon de la prison, du champ et de la singularité +15 px."],
  [
    "relay",
    "Relais",
    "Recharge de la bobine et de la prison réduite de 0,4 s.",
  ],
  ["pulse", "Oscillateur", "Pulsations de prison espacées de 6 pas de moins."],
  ["resonance", "Résonance", "La bobine frappe tous les 32 pas au lieu de 44."],
  ["swift", "Impulsion", "Course +5 %."],
  ["wing", "Lévitation", "Contrôle aérien +20 %."],
  ["spring", "Polarité", "Saut +5 %."],
  ["evade", "Amplitude", "Recharge d’esquive réduite de 0,1 s."],
  [
    "dash",
    "Accélérateur",
    "Vitesse du dash ionique et de l’esquive +2 px par pas.",
  ],
  [
    "reset",
    "Circuit fermé",
    "Chaque élimination recharge le dash ionique et l’esquive.",
  ],
];
export const allowance = (level: number) =>
  Math.min(10, 1 + Math.floor(level / 5));
// Two routes converge on the major talent. A single completed route suffices.
const routes = [[], [0], [0], [1], [2], [3, 4]];
export function parents(i: number) {
  return routes[i % 6].map((k) => i - (i % 6) + k);
}
export function connected(ids: number[], i: number) {
  return i % 6 === 0 || parents(i).some((n) => ids.includes(n));
}
export function refundable(ids: number[], i: number) {
  const rest = ids.filter((n) => n !== i);
  return ids.includes(i) && rest.every((n) => connected(rest, n));
}
export function eligible(ids: number[], i: number, level: number) {
  return (
    Number.isInteger(i) &&
    i >= 0 &&
    i < 18 &&
    !ids.includes(i) &&
    ids.length < allowance(level) &&
    connected(ids, i)
  );
}
export function specialize(h: Hero, ids: number[]) {
  const keys = ids.map((i) => talents[h.id][i][0]);
  const has = (k: string) => keys.includes(k);
  const stats = { ...h, talents: keys };
  if (has("swift")) stats.speed *= 1.05;
  if (has("spring")) stats.jump *= 1.05;
  if (has("evade")) stats.dashCool -= 6;
  if (has("dash")) stats.dashSpeed += 2;
  if (has("armor")) stats.hp += 6;
  if (has("wing")) stats.air *= 1.2;
  if (has("soar")) stats.returnSpeed += 2;
  if (has("heart")) stats.hp += 5;
  if (keys.length)
    stats.moves = h.moves.map((m, i) => modify(m, keys, i < 2 ? i : undefined));
  return stats;
}
export function modify(base: Move, keys: string[], normal?: number) {
  const m = { ...base },
    k = m.kind,
    has = (v: string) => keys.includes(v);
  if (k === "parry") {
    if (has("guard")) m.time += 5;
    if (has("riposte")) m.damage += 3;
  }
  if (k === "arc" && has("conduit")) m.range += 36;
  if (k === "coil") {
    if (has("antenna")) m.range += 30;
    if (has("battery")) m.time += 30;
    if (has("resonance")) m.interval = 32;
  }
  if (["cage", "magnet", "vortex"].includes(k) && has("flux")) m.range += 15;
  if ((k === "coil" || k === "cage") && has("relay")) m.cool -= 24;
  if (k === "cage" && has("pulse")) m.interval = m.interval! - 6;
  if ((k === "rush" || k === "ion") && has("dash")) m.speed = m.speed! + 2;
  if (normal !== undefined) {
    if (has("reach")) m.range += 10;
    if (has("flow")) m.recovery -= 3;
    if (has("heavy") && normal === 1) m.damage += 2;
  }
  if (has("blade") && ["rush", "rise", "shot"].includes(k)) m.damage += 2;
  if (k === "blast" || k === "solar") {
    if (has("blast")) m.range += 14;
    if (has("nova")) m.damage += 2;
  }
  if (k === "shot" || k === "dragon") {
    if (has("velocity")) m.speed = +(m.speed! * 1.1).toFixed(2);
    if (has("distance")) m.time += 12;
    if (normal === undefined) {
      if (has("heat")) m.damage += 2;
      if (has("link")) m.cool -= 12;
    }
  }
  if (k === "fire" || k === "wall") {
    if (has("field")) m.range += 12;
    if (has("linger")) m.time += 30;
  }
  return m;
}
export function challenges(id: string) {
  if (id === "Charlie Kirk")
    return [
      ["Remporter des duels", 3, "Orateur"],
      ["Dégâts · Parler", 100, "Voix de choc"],
      ["Combos de deux attaques", 8, "Improvisateur"],
      ["Esquives réussies", 10, "Insaisissable"],
      ["Éliminations", 15, "Tête d’affiche"],
    ] as const;
  if (id === "Albert Einstein")
    return [
      ["Remporter des duels", 3, "Horloger"],
      ["Dégâts · Dilatation", 100, "Relativiste"],
      ["Combos de deux attaques", 8, "Synchrone"],
      ["Esquives réussies", 10, "Intemporel"],
      ["Éliminations", 15, "Maître du temps"],
    ] as const;
  if (id === "Nikola Tesla")
    return [
      ["Remporter des duels", 3, "Inventeur"],
      ["Dégâts · Arc électrique", 100, "Conducteur"],
      ["Combos de deux attaques", 8, "Alternateur"],
      ["Esquives réussies", 10, "Insaisissable"],
      ["Éliminations", 15, "Maître du tonnerre"],
    ] as const;
  if (id === "Karl Marx")
    return [
      ["Remporter des duels", 3, "Tribun"],
      ["Dégâts · Grève éclair", 100, "Meneur"],
      ["Combos de deux attaques", 8, "Dialecticien"],
      ["Esquives réussies", 10, "Clandestin"],
      ["Éliminations", 15, "Révolutionnaire"],
    ] as const;
  const sword = id === "Kael" || id === "Napoléon";
  return [
    ["Remporter des duels", 3, sword ? "Duelliste" : "Flamme vive"],
    [
      "Dégâts · " +
        (id === "Napoléon"
          ? "Charge de cavalerie"
          : sword
            ? "Dash tranchant"
            : "Boule de feu"),
      100,
      sword ? "Éclair azur" : "Artificière",
    ],
    ["Combos de deux attaques", 8, sword ? "Virtuose" : "Étincelle"],
    ["Esquives réussies", 10, sword ? "Insaisissable" : "Mirage"],
    ["Éliminations", 15, sword ? "Lame céleste" : "Reine des cendres"],
  ] as const;
}
