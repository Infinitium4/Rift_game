import type { Match, Input } from "./sim.ts";
export const levels = ["Immobile", "Facile", "Normal", "Difficile"];
export function bot(m: Match, level = 2, index = 1): Input {
  const p = m.players[index];
  if (!level || p.dead) return { axis: 0 };
  const floor = m.stage[0],
    left = floor.x - floor.w / 2,
    right = floor.x + floor.w / 2;
  const nearest = m.target(p);
  // Prefer separate opponents in 2v2 when both are reachable.
  const partner = m.players[index ^ 1];
  const q =
    m.players.length === 4 &&
    nearest &&
    !partner.dead &&
    !partner.shield &&
    Math.abs(partner.x - p.x) <= Math.abs(nearest.x - p.x) + 145
      ? partner
      : nearest;
  const inward = Math.sign(floor.x - p.x);
  const dx = (q?.x ?? floor.x) - p.x,
    dy = (q?.y ?? floor.y) - p.y,
    d = Math.abs(dx),
    dir = Math.sign(dx),
    mage = p.hero.id === "Blaze";
  const t = m.ticks,
    react = [0, 22, 12, 5][level],
    think = (t + (index === 3 ? Math.ceil(react / 2) : 0)) % react === 0;
  if (p.x < left || p.x > right || p.y > floor.y + 5) {
    const falling = p.vy >= 0 && p.y > floor.y - 108;
    return {
      axis: inward,
      jump: falling && !!p.jumps,
      rescue: falling && !p.jumps && p.rescueReady,
      attack: falling && !p.jumps && !p.rescueReady && !p.cd[3] ? 3 : undefined,
    };
  }
  if (!q) return { axis: inward * (Math.abs(p.x - floor.x) > 110 ? 1 : 0) };
  const close = Math.abs(dy) < 76;
  const danger = p.x < left + 80 || p.x > right - 80;
  const reach = mage
    ? 295
    : p.hero.id === "Nikola Tesla"
      ? 205
      : p.hero.id === "Charlie Kirk"
        ? 155
        : 88;
  let axis = d > (close ? reach : 70) || dir * p.dir < 0 ? dir : 0;
  if (close && d < reach + 30 && (p.action || p.lag) && !danger) axis = 0;
  if (
    mage &&
    close &&
    d < 155 &&
    !danger &&
    level > 1 &&
    p.dir === dir &&
    p.cd[1]
  )
    axis = -dir;
  const jump = think && q.ground && dy < -94 && p.vy >= 0 && !!p.jumps;
  const drop = p.ground && p.y < floor.y && dy > 95;
  const command: Input = { axis, jump, drop };
  if (!think || p.stun || p.action || p.dash || drop || (p.lag && !p.combo))
    return command;
  const a = q.action;
  if (level > 1 && !p.recover && !p.lag) {
    const incoming = m.shots.some(
      (s) =>
        s.life &&
        s.owner === q &&
        Math.abs(s.x - p.x + s.vx * 5) < s.move.range + 55 &&
        Math.abs(s.y - p.y + 40 + s.vy * 5) < s.move.range + 42,
    );
    if (
      incoming ||
      (a && a.t + 9 >= a.move.wind && d < a.move.range + 48 && close)
    ) {
      return { axis: danger ? inward : incoming ? 0 : -dir, dash: true };
    }
  }
  if (!close || q.shield || (level < 3 && (q.stun || q.hitGuard)))
    return command;
  const ready = (k: number) => !p.cd[k];
  const turn = Math.floor(t / react);
  if (p.hero.id === "Charlie Kirk") {
    command.attack = (
      p.meter === 100 && d < 270
        ? [5, 2]
        : d < 100
          ? [2, 4, 1, 0]
          : d < 180
            ? [2, 3, 4]
            : d < 255
              ? [2]
              : []
    ).find(ready);
    return command;
  }
  if (p.hero.id === "Albert Einstein") {
    const plan =
      p.pastHp - p.hp >= 12 && ready(4)
        ? [4]
        : p.meter === 100 && d < 285
          ? [5]
          : d < 100
            ? p.hp < 30 && !q.stopped
              ? [3, 1, 0]
              : [1, 0, 2]
            : d < 204
              ? [2]
              : [];
    command.attack = plan.find(ready);
    return command;
  }
  if (p.hero.id === "Nikola Tesla") {
    if (level === 1 && turn % 4 === 0) return command;
    const safe = p.x + dir * 255 > left && p.x + dir * 255 < right;
    const plan =
      p.meter === 100 && d < 180
        ? [5]
        : d < 100
          ? [1, 4, 0, 2]
          : d < 245
            ? [4, 2, 0]
            : d < 315
              ? [0]
              : safe && d < 480
                ? [3]
                : [];
    command.attack = plan.find(ready);
    if (command.attack !== undefined) command.axis = dir === p.dir ? 0 : dir;
    return command;
  }
  if (p.hero.id === "Karl Marx") {
    if (level === 1 && turn % 4 === 0) return command;
    const plan =
      p.meter === 100 && d < 160
        ? [5]
        : d < 100
          ? p.solidarity
            ? [3, 1, 0]
            : turn % 3
              ? [0, 3, 1]
              : [1, 0, 3]
          : d < 245
            ? [2, 4, 0]
            : d < 395
              ? [0]
              : [];
    command.attack = plan.find(ready);
    if (command.attack !== undefined) command.axis = dir === p.dir ? 0 : dir;
    return command;
  }
  const choices =
    p.meter === 100 && (mage || d < 170)
      ? [5]
      : mage
        ? d < 112
          ? [1, 3, 0]
          : d < 270
            ? [4, 2, 0]
            : d < 475
              ? [2, 0]
              : [2]
        : d < 105
          ? p.combo || turn % 3 === 0
            ? [1, 3, 0]
            : [0, 1, 3]
          : d < 290
            ? [2, 4]
            : d < 500
              ? [4]
              : [];
  if (level === 1 && turn % 4 === 0) return command;
  command.attack = choices.find(ready);
  if (command.attack !== undefined) command.axis = dir === p.dir ? 0 : dir;
  return command;
}
