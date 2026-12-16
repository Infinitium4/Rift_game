import { kael } from "./kael.ts";
import type { Hero } from "./types.ts";
export const emperor: Hero = {
  ...kael,
  id: "Napoléon",
  color: 0xffc448,
  hp: 116,
  speed: 5.25,
  dashCool: 52,
  moves: [
    { ...kael.moves[0], name: "Estoc", damage: 8, cool: 23, wind: 7 },
    { ...kael.moves[1], name: "Sabre impérial", damage: 16, range: 140 },
    {
      ...kael.moves[2],
      name: "Charge de cavalerie",
      speed: 14,
      damage: 14,
      cool: 175,
    },
    {
      ...kael.moves[3],
      name: "Envol de l’aigle",
      lift: 15,
      damage: 10,
      cool: 185,
    },
    {
      ...kael.moves[4],
      name: "Salve dorée",
      damage: 12,
      speed: 10,
      range: 32,
      time: 54,
    },
    {
      name: "L’Empire",
      kind: "empire",
      buff: 720,
      interval: 180,
      damage: 5,
      range: 76,
      power: 3,
      cool: 1200,
      wind: 20,
      time: 18,
      recovery: 9,
    },
  ],
};
