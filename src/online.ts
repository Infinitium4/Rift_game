import type { Progress } from "./progression.ts";
import { io } from "socket.io-client";
import type { Arena } from "./render.ts";
import { botOddsLabel } from "./loot.ts";
import { levels } from "./bot.ts";
import { heroes } from "./powers.ts";
import { clear, labels, read } from "./input.ts";
import { decode, encode, Versus, type Lobby, type Result } from "./versus.ts";
import "./online.css";

const side = (i: number) => (i % 2 ? "Rouge" : "Bleue");
export function online(
  arena: Arena,
  ui: HTMLElement,
  game: HTMLElement,
  exit: () => void,
  progress: Progress,
) {
  const completed = progress.completed,
    owned = progress.loot.owned;
  const socket = io({
    forceNew: true,
    transports: ["websocket"],
    autoConnect: false,
  });
  let auth: { code: string; token: string } | undefined;
  let match: Versus | undefined,
    seat = 0,
    paused = false,
    closed = false;
  const notice = (message: string) => {
    const n = ui.querySelector("output");
    if (n) n.textContent = message;
  };
  const wrap = (content: string) => {
    ui.innerHTML = `<section class="shade net">${content}<output></output><button data-leave>‹ Retour au menu</button></section>`;
  };
  let coop = 0,
    level = 2;
  const home = () => {
    wrap(
      `<h1>En ligne</h1><h2>Créer un salon privé</h2><div class="row"><button data-size="2">1 contre 1</button><button data-size="4">2 contre 2</button></div><div class="row"><button class="gold" data-size="bots">2 contre 2 bots</button><button data-level>‹ IA · ${levels[level]} ›</button></div><b data-odds>${botOddsLabel(level)}</b><form><input placeholder="Code du salon" aria-label="Code du salon" maxlength="6" required pattern="[a-fA-F0-9]{6}"><button>Rejoindre</button></form><p>Sky Ruins · 3 vies · Statistiques de base · Coffre en cas de victoire · 15 min max</p>`,
    );
    ui.querySelector("form")!.onsubmit = (e) => {
      e.preventDefault();
      if (socket.connected)
        socket.emit("enter", {
          completed,
          owned,
          code: ui.querySelector("input")!.value.toUpperCase(),
        });
      else notice("Connexion au serveur…");
    };
    notice("Connexion au serveur…");
  };
  const leave = () => {
    closed = true;
    clearInterval(timer);
    socket.emit("leave");
    socket.disconnect();
    ui.removeEventListener("click", click);
    window.removeEventListener("keydown", escape);
    clear();
    arena.match = undefined;
    arena.remote = undefined;
    exit();
  };
  function escape(e: KeyboardEvent) {
    if (
      e.code === "Escape" &&
      !e.repeat &&
      (!auth || confirm("Quitter le salon ?"))
    )
      leave();
  }
  function click(e: Event) {
    const button = (e.target as Element).closest("button");
    if (!button) return;
    const d = button.dataset;
    if (d.leave !== undefined) {
      if (!match || confirm("Quitter le combat ?")) leave();
      return;
    }
    if (!socket.connected) return;
    if (d.level !== undefined) {
      level = (level % 3) + 1;
      button.textContent = "‹ IA · " + levels[level] + " ›";
      ui.querySelector("[data-odds]")!.textContent = botOddsLabel(level);
      return;
    }
    if (d.size)
      socket.emit("enter", {
        size: d.size === "bots" ? "bots" : +d.size,
        level,
        completed,
        owned,
      });
    if (d.pick) socket.emit("pick", +d.pick);
    if (d.action) socket.emit(d.action);
  }
  function lobby({ code, seats, you, allowed }: Lobby) {
    seat = you;
    coop = seats[1]?.bot ?? 0;
    match = undefined;
    game.hidden = true;
    arena.match = undefined;
    arena.remote = undefined;
    const me = seats[you]!;
    const team = (i: number) =>
      `<section class="squad t${i}"><strong>${coop ? (i ? "Bots · " + levels[coop] : "Votre équipe") : "Équipe " + side(i)}</strong>${seats.map((p, j) => (j % 2 !== i ? "" : `<div>${coop ? (i ? "Bot " : "J") + (1 + Math.floor(j / 2)) : "J" + (j + 1)}${j === you ? " · Toi" : ""}　${p ? heroes[p.hero].id : "Place libre"} <b>${!p ? "" : !p.online ? "Absent" : p.ready ? "✓ Prêt" : "…"}</b></div>`)).join("")}</section>`;
    wrap(
      `<h2>${coop ? "2 contre 2 bots" : seats.length / 2 + "v" + seats.length / 2}　·　Code à partager　<mark>${code}</mark></h2><div class="row">${team(0)}${team(1)}</div>${coop ? "<b>" + botOddsLabel(coop) + "</b>" : ""}<div class="lineup">${allowed
        .map((i) => {
          const h = heroes[i];
          return `<button data-pick="${i}" class="${me.hero === i ? "picked" : ""}" ${me.ready ? "disabled" : ""}><div class="sprite ${h.id}"></div>${h.id}</button>`;
        })
        .join(
          "",
        )}</div><div class="row">${seats.length === 4 && !coop ? '<button data-action="switchTeam" ' + (me.ready || !seats.some((v, i) => !v && i % 2 !== you % 2) ? "disabled" : "") + ">Changer de camp</button>" : ""}<button class="gold" data-action="ready">${me.ready ? "Annuler" : "Prêt"}</button></div>`,
    );
    notice(
      coop
        ? "Partage le code avec ton coéquipier. Le combat démarre quand vous êtes prêts."
        : "Le combat démarre quand tous les joueurs sont prêts.",
    );
  }
  function hud(m: Versus) {
    ui.innerHTML = `<div class="netHud">${m.players.map((p, i) => `<div class="t${i % 2}" style="grid-column:${1 + (i % 2)};grid-row:${1 + Math.floor(i / 2)}">${m.label(i)} ${i === seat ? "· TOI" : ""}　${p.hero.id}<b></b><progress max="${p.hero.hp}"></progress></div>`).join("")}</div><div class="netKeys">${m.players[seat].hero.moves.map((a, i) => `<span><kbd>${labels[0][i + 4]}</kbd> ${a.name} <b></b></span>`).join("")}</div><output class="sync">Prépare-toi !</output><button class="quitNet" data-leave>Quitter</button>`;
    const bars = ui.querySelectorAll("progress"),
      info = ui.querySelectorAll(".netHud b"),
      keys = ui.querySelectorAll(".netKeys b");
    return () => {
      const local = m.players[seat];
      m.players.forEach((p, i) => {
        bars[i].value = p.lives ? p.hp : 0;
        info[i].textContent = p.lives
          ? p.hp + " PV　" + p.lives + (p.lives === 1 ? " vie" : " vies")
          : "K.O.";
      });
      local.cd.forEach(
        (cd, i) =>
          (keys[i].textContent = cd
            ? Math.ceil(cd / 6) / 10 + " s"
            : i === 5
              ? Math.floor(local.meter) + "%"
              : ""),
      );
    };
  }
  let refresh = () => {};
  socket.on("connect", () => {
    if (auth) socket.emit("enter", auth);
    else notice("Serveur connecté");
  });
  socket.on("retry", () =>
    setTimeout(() => {
      if (auth && socket.connected) socket.emit("enter", auth);
    }, 800),
  );
  socket.on("connect_error", () =>
    notice("Serveur indisponible · Nouvelle tentative…"),
  );
  socket.on("disconnect", () => {
    arena.paused = true;
    paused = true;
    notice("Connexion perdue · Reconnexion…");
  });
  socket.on("joined", (data) => (auth = data));
  socket.on("notice", (msg) => {
    if (msg === "Session expirée" || msg === "Salon introuvable") {
      auth = undefined;
      match = undefined;
      arena.match = undefined;
      game.hidden = true;
      home();
    }
    notice(msg);
  });
  socket.on("lobby", lobby);
  socket.on(
    "begin",
    ({ ids, history }: { ids: number[]; history: number[][] }) => {
      clear();
      const m = (match = new Versus(ids, !!coop));
      for (const frame of history) m.step(frame.map(decode));
      arena.startMatch(m, false);
      arena.remote = seat;
      paused = false;
      game.hidden = false;
      refresh = hud(m);
      refresh();
    },
  );
  socket.on("pause", (value) => {
    paused = value;
    arena.paused = value;
    clear();
    notice(value ? "Reconnexion d’un joueur · 20 s maximum" : "");
  });
  socket.on("tick", (frame: number[]) => {
    if (!match) return;
    if (!match.ticks) notice("");
    match.step(frame.map(decode));
    if (match.ticks % 3 === 0) refresh();
  });
  socket.on("result", ({ winner, damage, kos, receipt, tier }: Result) => {
    if (!match) return;
    const prize = progress.onlineReward(
      receipt,
      winner === seat % 2,
      tier,
      damage[seat],
    );
    match = undefined;
    arena.paused = true;
    wrap(
      `<h1>${winner === seat % 2 ? "Victoire" : "Défaite"}</h1><h2>Équipe ${side(winner)} victorieuse</h2><p>${damage[seat]} dégâts · ${kos[seat]} K.O.</p><b>${prize}</b><button data-action="again">Retour au salon</button>`,
    );
  });
  let last = -1,
    stamp = 0;
  const timer = setInterval(() => {
    if (!match || !socket.connected || paused || closed) return;
    const n = encode(read(0)),
      now = performance.now();
    if (n !== last || n > 3 || now - stamp > 100) {
      socket.emit("input", n);
      last = n;
      stamp = now;
    }
  }, 1000 / 60);
  ui.addEventListener("click", click);
  window.addEventListener("keydown", escape);
  home();
  socket.connect();
}
