export type Move = {
  name: string;
  kind:
    | "delay"
    | "echo"
    | "midnight"
    | "warp"
    | "punch"
    | "rewind"
    | "haste"
    | "paradox"
    | "steal"
    | "collapse"
    | "titan"
    | "rift"
    | "emp"
    | "arc"
    | "ion"
    | "coil"
    | "magnet"
    | "charge"
    | "thunder"
    | "cage"
    | "vortex"
    | "tempest"
    | "slash"
    | "blast"
    | "rush"
    | "rise"
    | "shot"
    | "fire"
    | "speech"
    | "rally"
    | "empire"
    | "storm"
    | "rain"
    | "march"
    | "parry"
    | "dive"
    | "ghost"
    | "execute"
    | "dance"
    | "wall"
    | "blink"
    | "dragon"
    | "solar"
    | "phoenix";
  nextHit?: number;
  pose?: number;
  buff?: number;
  damage: number;
  cool: number;
  power: number;
  wind: number;
  time: number; // Active frames or projectile lifetime
  duration?: number; // Casting frames for projectiles
  recovery: number;
  speed?: number;
  interval?: number;
  offset?: number;
  lift?: number;
  range: number;
};
export type Hero = {
  id: string;
  passive?: number;
  talents?: string[];
  color: number;
  hp: number;
  speed: number;
  jump: number;
  gravity: number;
  accel: number;
  brake: number;
  air: number;
  dashSpeed: number;
  dashCool: number;
  returnSpeed: number;
  launchScale: number;
  body: [number, number];
  moves: Move[];
};
