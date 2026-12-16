import { einstein, extraTime } from "./einstein.ts";
import type { Hero } from "./types.ts";
export const kirk: Hero = {
  ...einstein,
  id: "Charlie Kirk",
  color: 0x55ffbf,
  hp: 102,
  moves: [
    { ...einstein.moves[0], name: "Coup de micro", damage: 5, range: 86 },
    { ...einstein.moves[1], name: "Claque sonore", damage: 9, range: 116 },
    {
      name: "Parler",
      kind: "speech",
      damage: 4,
      power: 3,
      range: 265,
      wind: 18,
      time: 15,
      cool: 570,
      recovery: 12,
      buff: 180,
    },
    { ...einstein.moves[2], name: "Silence", range: 185, damage: 5 },
    { ...extraTime[0], name: "Réplique", range: 175 },
    {
      name: "Ovation",
      kind: "rally",
      damage: 10,
      power: 10,
      range: 280,
      wind: 22,
      time: 18,
      cool: 720,
      recovery: 14,
      buff: 180,
    },
  ],
};
export const speechExtras = [
  extraTime[1],
  extraTime[3],
  extraTime[4],
  { ...extraTime[0], range: 225, interval: 16, time: 19, cool: 270 },
  { ...einstein.moves[1], range: 195, damage: 14, cool: 310, wind: 14 },
].map((m, i) => ({
  ...m,
  name: ["Débit rapide", "Objection", "Mot de la fin", "Double voix", "Larsen"][
    i
  ],
}));
export const speechTips = [
  "Inverse gauche et droite, attaques légère et lourde, pouvoirs 1 et 3 des ennemis proches pendant 3 s. Esquivable.",
  "Ralentit de 55 % les ennemis proches pendant 1,6 s.",
  "Deux ondes à 0,4 s d’intervalle suivent tes déplacements.",
  "Course +30 % et recharge des pouvoirs doublée pendant 3 s.",
  "Un impact recharge ton esquive et retire 1 s aux autres pouvoirs.",
  "Inflige 3 dégâts supplémentaires aux cibles ralenties ou figées.",
  "Deux pulsations à longue portée espacées de 0,27 s.",
  "Après une préparation, repousse les adversaires proches.",
  "Repousse les ennemis proches. Toute ton équipe récupère jusqu’à 12 PV et gagne 30 % de vitesse et une recharge spéciale doublée pendant 3 s.",
];
