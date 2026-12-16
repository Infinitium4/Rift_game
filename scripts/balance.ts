import { Match } from "../src/sim.ts";
import { bot } from "../src/bot.ts";
import { kael } from "../src/kael.ts";
import { blaze } from "../src/blaze.ts";
for (const l of [1, 2, 3]) {
  const scores = { Kael: 0, Blaze: 0, tie: 0 };
  for (let n = 0; n < 40; n++) {
    const m = n % 2 ? new Match(kael, blaze) : new Match(blaze, kael);
    m.players[0].x += Math.floor(n / 2) * 8;
    m.ticks = n >> 1;
    for (let t = 0; t < 7200 && !m.winner; t++)
      m.step([bot(m, l, 0), bot(m, l, 1)]);
    scores[m.winner?.hero.id ?? "tie"]++;
  }
  console.log(l, scores);
}
