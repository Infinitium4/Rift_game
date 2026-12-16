import { botTier, recruits, rollTier } from "../src/loot.ts";
import { levels } from "../src/levels.ts";
import { randomBytes } from "node:crypto";
import { Server, type Socket } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { heroes } from "../src/powers.ts";
import { STEP_MS } from "../src/sim.ts";
import { bot } from "../src/bot.ts";
import { encode, decode, Versus, type Seat } from "../src/versus.ts";
type Player = Seat & {
  allowed: number[];
  token: string;
  socket?: Socket;
  input: number;
  last: number;
  expiry?: ReturnType<typeof setTimeout>;
};
type Room = {
  code: string;
  seats: (Player | null)[];
  match?: Versus;
  history: number[][];
  next: number;
};
export function rooms(http: HttpServer) {
  const io = new Server(http, {
    maxHttpBufferSize: 4096,
    pingInterval: 5000,
    pingTimeout: 6000,
  });
  const all = new Map<string, Room>();
  function send(r: Room, event: string, data?: unknown) {
    for (const p of r.seats) p?.socket?.emit(event, data);
  }
  function resetReady(r: Room) {
    for (const p of r.seats) if (p && !p.bot) p.ready = false;
  }
  function lobby(r: Room) {
    const seats = r.seats.map(
      (p) =>
        p && { bot: p.bot, hero: p.hero, ready: p.ready, online: p.online },
    );
    r.seats.forEach((p, you) =>
      p?.socket?.emit("lobby", {
        code: r.code,
        seats,
        you,
        allowed: p.allowed,
      }),
    );
  }
  function finish(r: Room) {
    const m = r.match!;
    send(r, "result", {
      winner: m.winner!.index % 2,
      receipt: randomBytes(16).toString("hex"),
      tier: r.seats[1]?.bot ? botTier(r.seats[1].bot) : rollTier(),
      damage: m.damage,
      kos: m.kos,
    });
    r.match = undefined;
    r.history = [];
    resetReady(r);
  }
  function remove(r: Room, p: Player) {
    const abandoned = !!r.match;
    if (r.match) {
      r.match = undefined;
      r.history = [];
    }
    r.seats[r.seats.indexOf(p)] = null;
    resetReady(r);
    if (r.seats.every((q) => !q || q.bot)) all.delete(r.code);
    else lobby(r);
    if (abandoned)
      send(r, "notice", "Un joueur a quitté le combat. Retour au salon.");
  }
  io.on("connection", (s) => {
    let room: Room | undefined, player: Player | undefined;
    const error = (message: string) => s.emit("notice", message);
    let start = 0,
      count = 0;
    s.use((_, next) => {
      const now = Date.now();
      if (now - start >= 1000) {
        start = now;
        count = 0;
      }
      if (++count > 150) {
        s.disconnect();
        return;
      }
      next();
    });
    s.on("enter", (arg) => {
      if (room || !arg || typeof arg !== "object") return;
      let r: Room | undefined;
      if (arg.size === 2 || arg.size === 4 || arg.size === "bots") {
        if (all.size >= 200) return error("Serveur complet");
        let code: string;
        do {
          code = randomBytes(3).toString("hex").toUpperCase();
        } while (all.has(code));
        const coop = arg.size === "bots";
        r = {
          code,
          seats: Array(coop ? 4 : arg.size).fill(null),
          history: [],
          next: 0,
        };
        if (coop) {
          const level = [1, 2, 3].includes(arg.level) ? arg.level : 2;
          for (const i of [1, 3])
            r.seats[i] = {
              bot: level,
              hero: i === 1 ? 0 : 1,
              ready: true,
              online: true,
              input: 1,
              last: 0,
              allowed: [],
              token: "",
            };
        }
        all.set(code, r);
      } else r = all.get(arg.code);
      if (!r) return error("Salon introuvable");
      const old = r.seats.find((p) => p && !p.bot && p.token === arg.token);
      if (arg.token && !old) return error("Session expirée");
      if (old?.online) {
        s.emit("retry");
        return;
      }
      if (old?.expiry) clearTimeout(old.expiry);
      const i = old ? r.seats.indexOf(old) : r.seats.indexOf(null);
      if (i < 0) return error("Salon complet");
      room = r;
      // Local saves supply a chapter prefix, never hero indices or combat stats.
      const completed = Array.isArray(arg.completed) ? arg.completed : [];
      let cleared = 0;
      while (
        cleared < levels.length &&
        completed[cleared] === levels[cleared].id
      )
        cleared++;
      const locked = new Set(levels.slice(cleared).map((l) => l.unlock));
      recruits.forEach((h, i) => {
        if (!Array.isArray(arg.owned) || arg.owned[i] !== true)
          locked.add(h.id);
      });
      const allowed = heroes.flatMap((h, id) => (locked.has(h.id) ? [] : [id]));
      player = old ?? {
        allowed,
        hero: allowed[(r.seats[1]?.bot ? i / 2 : i) % allowed.length],
        token: randomBytes(18).toString("hex"),
        ready: false,
        input: 1,
        last: 0,
        online: true,
      };
      r.seats[i] = player;
      player.socket = s;
      player.online = true;
      s.emit("joined", { code: r.code, token: player.token });
      if (r.match) {
        s.emit("lobby", {
          code: r.code,
          you: i,
          allowed: player.allowed,
          seats: r.seats.map((p) => ({
            bot: p!.bot,
            hero: p!.hero,
            ready: true,
            online: p!.online,
          })),
        });
        s.emit("begin", {
          ids: r.seats.map((p) => p!.hero),
          history: r.history,
        });
        send(
          r,
          "pause",
          r.seats.some((p) => !p?.online),
        );
      } else lobby(r);
    });
    s.on("pick", (id) => {
      if (
        !room ||
        room.match ||
        !player ||
        player.ready ||
        !Number.isInteger(id) ||
        !heroes[id]
      )
        return;
      if (!player.allowed.includes(id))
        return error("Personnage verrouillé en mode Histoire");
      player.hero = id;
      lobby(room);
    });
    s.on("switchTeam", () => {
      if (!room || room.match || !player || player.ready || room.seats[1]?.bot)
        return;
      const i = room.seats.indexOf(player),
        j = room.seats.findIndex((p, k) => !p && k % 2 !== i % 2);
      if (j < 0) return;
      room.seats[i] = null;
      room.seats[j] = player;
      lobby(room);
    });
    s.on("ready", () => {
      if (!room || room.match || !player) return;
      player.ready = !player.ready;
      lobby(room);
      if (room.seats.every((p) => p?.online && p.ready)) {
        const ids = room.seats.map((p) => p!.hero);
        room.match = new Versus(ids);
        room.next = performance.now() + 1600;
        room.history = [];
        for (const p of room.seats) p!.input = 1;
        send(room, "begin", { ids, history: [] });
      }
    });
    s.on("input", (n) => {
      if (
        !player ||
        !room?.match ||
        !Number.isInteger(n) ||
        n < 0 ||
        n >= 448 ||
        (n & 3) > 2
      )
        return;
      // Preserve taps arriving between two simulation steps.
      player.input =
        (n & 3) |
        ((n | player.input) & 60) |
        ((n >= 128 || (n >= 64 && player.input < 128) ? n : player.input) &
          448);
      player.last = performance.now();
    });
    s.on("again", () => {
      if (room && !room.match) lobby(room);
    });
    s.on("leave", () => {
      if (player && room) {
        remove(room, player);
        room = player = undefined;
      }
    });
    s.on("disconnect", () => {
      if (!room || !player) return;
      const r = room,
        p = player;
      p.socket = undefined;
      p.online = false;
      p.input = 1;
      if (!r.match) {
        p.ready = false;
        lobby(r);
      } else send(r, "pause", true);
      const timer = (p.expiry = setTimeout(() => {
        if (!p.online && r.seats.includes(p)) remove(r, p);
      }, 20000));
      timer.unref();
    });
  });
  const timer = setInterval(() => {
    const now = performance.now();
    for (const r of all.values()) {
      const m = r.match;
      if (!m) continue;
      if (r.seats.some((p) => !p?.online)) {
        r.next = now + STEP_MS;
        continue;
      }
      if (now - r.next > 250) r.next = now;
      while (now >= r.next && r.match) {
        const frame = r.seats.map((p, i) => {
          if (p?.bot) return m.freeze ? 1 : encode(bot(m, p.bot, i));
          if (now - p!.last > 300) p!.input = 1;
          const n = p!.input;
          if (!m.freeze) p!.input &= 3;
          return n;
        });
        m.step(frame.map(decode));
        r.history.push(frame);
        send(r, "tick", frame);
        r.next += STEP_MS;
        if (m.winner) finish(r);
        else if (r.history.length >= 60 * 60 * 15) {
          r.match = undefined;
          r.history = [];
          resetReady(r);
          lobby(r);
          send(r, "notice", "Temps écoulé · Match nul");
        }
      }
    }
  }, 5);
  timer.unref();
  http.once("close", () => clearInterval(timer));
  return io;
}
