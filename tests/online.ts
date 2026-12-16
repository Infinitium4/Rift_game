import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { io, type Socket } from "socket.io-client";
import { rooms } from "../server/rooms.ts";
import { Versus, encode, decode } from "../src/versus.ts";
const idle = { axis: 0 };
test("2v2 · allies, team healing, elimination and last survivor", () => {
  const m = new Versus([4, 1, 0, 3]);
  const [p, q, a, b] = m.players;
  p.y = q.y = a.y = b.y = 541;
  a.x = p.x + 45;
  q.x = a.x + 10;
  m.step([{ axis: 0, attack: 2 }, idle, idle, idle]);
  for (let i = 0; i < 32; i++) m.step([idle, idle, idle, idle]);
  assert.equal(a.hp, a.hero.hp);
  assert.ok(q.hp < q.hero.hp);
  a.hp = 35;
  m.step([{ axis: 0, attack: 4 }, idle, idle, idle]);
  for (let i = 0; i < 20; i++) m.step([idle, idle, idle, idle]);
  assert.equal(a.hp, a.hero.hp);
  assert.ok(q.hp < q.hero.hp);
  q.hp = 0;
  q.lives = 1;
  m.step([idle, idle, idle, idle]);
  assert.equal(q.dead, Infinity);
  assert.equal(m.winner, undefined);
  b.hp = 0;
  b.lives = 1;
  m.step([idle, idle, idle, idle]);
  assert.equal(m.winner!.index % 2, 0);
});
function next(s: Socket, event: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(Error(event + " timed out")), 14000);
    s.once(event, (v) => {
      clearTimeout(t);
      resolve(v);
    });
  });
}
for (const mode of [2, 4, "bots"])
  test(
    mode === "bots" ? "2 players vs server bots" : mode === 2 ? "1v1" : "2v2",
    async () => {
      const coop = mode === "bots",
        size = mode === 4 ? 4 : 2;
      const http = createServer();
      const server = rooms(http);
      await new Promise<void>((resolve) =>
        http.listen(0, "127.0.0.1", resolve),
      );
      const address = http.address();
      assert.ok(address && typeof address !== "string");
      const url = "http://127.0.0.1:" + address.port;
      const clients: Socket[] = [];
      function connect() {
        const s = io(url, {
          forceNew: true,
          transports: ["websocket"],
          reconnection: false,
        });
        clients.push(s);
        return s;
      }
      try {
        const first = connect();
        first.emit("enter", { size: mode, level: 3 });
        const auth = await next(first, "joined");
        for (let i = 1; i < size; i++) {
          const c = connect();
          c.emit("enter", {
            code: auth.code,
            owned: [false, false, false, i === 2],
            completed: i === 1 ? ["faubourgs", "revolution"] : [],
          });
          await next(c, "joined");
        }
        const spare = connect();
        spare.emit("enter", { code: auth.code });
        assert.equal(await next(spare, "notice"), "Salon complet");
        const active = clients.slice(0, size);
        const begins = active.map((c) => next(c, "begin"));
        first.emit("pick", 1000);
        first.emit("pick", 4);
        assert.match(await next(first, "notice"), /verrouillé/);
        first.emit("pick", 2);
        assert.match(await next(first, "notice"), /verrouillé/);
        first.emit("pick", 6);
        assert.match(await next(first, "notice"), /verrouillé/);
        active[1].emit("pick", 2);
        if (size === 4) active[2].emit("pick", 6);
        for (const c of active) c.emit("ready");
        const records = await Promise.all(begins);
        assert.deepEqual(
          records[0].ids,
          coop ? [0, 0, 2, 1] : size === 2 ? [0, 2] : [0, 2, 6, 1],
        );
        const local = new Versus(records[0].ids);
        const replay = (frame: number[]) => local.step(frame.map(decode));
        active[1].on("tick", replay);
        const frame = await next(first, "tick");
        if (coop) {
          assert.equal(frame.length, 4);
          assert.ok(frame[1] !== 1 && frame[3] !== 1);
        }
        const pause = next(active[1], "pause");
        first.disconnect();
        assert.equal(await pause, true);
        const back = (active[0] = connect());
        back.emit("enter", auth);
        const state = await next(back, "begin");
        assert.ok(state.history.length);
        const results = active.map((c) => next(c, "result"));
        const timer = setInterval(
          () =>
            active.forEach((s, i) =>
              s.emit("input", encode({ axis: coop ? -1 : i % 2 ? 1 : 0 })),
            ),
          65,
        );
        try {
          for (const result of await Promise.all(results)) {
            assert.equal(result.winner, coop ? 1 : 0);
            if (coop) assert.ok(result.tier >= 1 && result.tier <= 3);
          }
          assert.equal(local.winner!.index % 2, coop ? 1 : 0);
          back.emit("again");
          const lobby = await next(back, "lobby");
          assert.ok(
            lobby.seats.every((p: any, i: number) =>
              coop && i % 2 ? p.bot === 3 && p.ready : !p.ready,
            ),
          );
        } finally {
          clearInterval(timer);
        }
      } finally {
        clients.forEach((s) => s.disconnect());
        await server.close();
      }
    },
  );
test("Four idle fighters separate after landing together", () => {
  const m = new Versus([0, 1, 1, 0]);
  for (const p of m.players) {
    p.x = 640;
    p.y = 540;
  }
  for (let i = 0; i < 80; i++) m.step([idle, idle, idle, idle]);
  const xs = m.players.map((p) => p.x).sort((a, b) => a - b);
  for (let i = 1; i < 4; i++) assert.ok(xs[i] - xs[i - 1] > 52, xs.join(","));
});
test("2v2 · both teams running into melee maintain distinct positions", () => {
  const m = new Versus([0, 1, 1, 0]);
  const commands = [1, -1, 1, -1].map((axis) => ({ axis }));
  for (let i = 0; i < 120; i++) m.step(commands);
  const [a, b, c, d] = m.players;
  assert.ok(
    b.x - a.x > 68 && a.x - c.x > 50 && d.x - b.x > 50,
    m.players.map((p) => p.x).join(","),
  );
});
