import { kael } from "./kael.ts";
import { blaze } from "./blaze.ts";
import { marx, marxExtras } from "./marx.ts";
import type { Hero, Move } from "./types.ts";

type Platform = { x: number; y: number; w: number; solid?: boolean };
export type Spawn = {
  x: number;
  y: number;
  hero: Hero;
  style: "brawler" | "caster" | "warden" | "boss";
  phases?: Move[][];
};
export type Level = {
  id: string;
  name: string;
  background: string;
  width: number;
  exit: number;
  start: number;
  platforms: Platform[];
  obstacles: { x: number; w: number; y: number }[];
  traps: { x: number; w: number; y: number; period: number }[];
  checkpoints: number[];
  chests: { x: number; y: number; xp: number }[];
  secrets: { x: number; y: number; toX: number; toY: number }[];
  enemies: Spawn[];
  unlock?: string;
};
const automaton = (
  id: string,
  hp: number,
  speed: number,
  attack: Move,
  heavy: Move,
): Hero => ({
  ...kael,
  id,
  hp,
  speed,
  color: 0xff9a34,
  moves: [attack, heavy, ...kael.moves.slice(2)],
});
const punch: Move = {
  ...kael.moves[0],
  name: "Piston",
  wind: 19,
  cool: 76,
  damage: 7,
  range: 74,
  power: 5,
};
const bolt: Move = {
  ...blaze.moves[0],
  name: "Arc électrique",
  wind: 26,
  cool: 103,
  damage: 7,
  speed: 6,
  time: 76,
};
const shock: Move = {
  ...blaze.moves[1],
  name: "Surchauffe",
  wind: 32,
  damage: 11,
  range: 116,
  cool: 115,
  power: 8,
};
const guards = {
  brawler: automaton("Piston", 28, 2.1, punch, shock),
  caster: automaton("Bobine", 24, 1.7, bolt, shock),
  warden: automaton(
    "Contremaître",
    82,
    2.45,
    { ...punch, range: 106, wind: 14 },
    { ...shock, range: 153, damage: 14 },
  ),
};
function guard(x: number, style: keyof typeof guards, y = 610): Spawn {
  return { x, y, style, hero: guards[style] };
}
const ground = (start: number, end: number) => ({
  x: (start + end) / 2,
  w: end - start,
  y: 610,
  solid: true,
});
const ledge = (x: number, y: number, w = 245) => ({ x, y, w });
const bossMoves = marx.moves.map((m) => ({
  ...m,
  damage: Math.ceil(m.damage * 0.8),
}));
export const levels: Level[] = [
  {
    id: "faubourgs",
    name: "Les Faubourgs industriels",
    background: "district",
    width: 6300,
    start: 135,
    exit: 6110,
    platforms: [
      ground(0, 1220),
      ground(1440, 2820),
      ground(3120, 4350),
      ground(4600, 6300),
      ledge(600, 460),
      ledge(890, 320),
      ledge(1320, 478, 170),
      ledge(1870, 450),
      ledge(2140, 315),
      ledge(2470, 452),
      ledge(2970, 498, 178),
      ledge(3380, 430),
      ledge(3650, 294),
      ledge(3970, 440),
      ledge(4470, 475, 176),
      ledge(4950, 425),
      ledge(5220, 288),
      ledge(5700, 432),
    ],
    obstacles: [
      { x: 970, w: 98, y: 516 },
      { x: 2610, w: 95, y: 510 },
      { x: 4080, w: 125, y: 489 },
    ],
    traps: [
      { x: 1640, w: 118, y: 610, period: 160 },
      { x: 2340, w: 130, y: 610, period: 120 },
      { x: 3790, w: 155, y: 610, period: 150 },
      { x: 4860, w: 115, y: 610, period: 130 },
    ],
    checkpoints: [1510, 3210, 4660],
    chests: [
      { x: 890, y: 320, xp: 25 },
      { x: 2140, y: 315, xp: 35 },
      { x: 3650, y: 294, xp: 35 },
      { x: 5220, y: 288, xp: 40 },
    ],
    secrets: [
      { x: 1990, y: 610, toX: 2140, toY: 315 },
      { x: 5070, y: 610, toX: 5220, toY: 288 },
    ],
    enemies: [
      guard(696, "brawler"),
      guard(1880, "caster"),
      guard(2450, "brawler"),
      guard(3440, "brawler"),
      guard(3950, "caster", 440),
      guard(5200, "caster"),
      guard(5650, "warden"),
    ],
  },
  {
    id: "revolution",
    name: "La Révolution rouge",
    background: "citadel",
    width: 1410,
    start: 230,
    exit: 1300,
    unlock: marx.id,
    platforms: [ground(0, 1410), ledge(340, 438, 283), ledge(1070, 438, 283)],
    obstacles: [],
    traps: [],
    checkpoints: [],
    chests: [],
    secrets: [],
    enemies: [
      {
        style: "boss",
        x: 1100,
        y: 610,
        hero: { ...marx, hp: 195, moves: bossMoves },
        phases: [
          bossMoves,
          [
            bossMoves[0],
            bossMoves[1],
            marxExtras[2],
            bossMoves[3],
            bossMoves[4],
            bossMoves[5],
          ],
          [
            bossMoves[0],
            bossMoves[1],
            marxExtras[4],
            bossMoves[3],
            marxExtras[3],
            bossMoves[5],
          ],
        ],
      },
    ],
  },
];
