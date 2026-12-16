import { account, badge, refreshBadge, resumeAccount } from "./account.ts";
import {botOddsLabel} from "./loot.ts";
import { vault } from "./vault.ts";
import { backups } from "./backups.ts";
import { online } from "./online.ts";
import { Story } from "./story.ts";
import { levels as missions } from "./levels.ts";
import { chapter, status, storyHUD, report, available } from "./storyUI.ts";
import { prepared, progress, roster, results, warning } from "./roster.ts";
import { heroes } from "./powers.ts";
import { selected, levelOf } from "./progression.ts";
import { levels } from "./bot.ts";
import { icon } from "./icons.ts";
import { unlock, tone } from "./sound.ts";
import Phaser from "phaser";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "./style.css";
import { Arena } from "./render.ts";
import { Match } from "./sim.ts";
import { kael } from "./kael.ts";
import { blaze } from "./blaze.ts";
import { clear, labels, read } from "./input.ts";
const arena = new Arena();
const game = document.querySelector<HTMLElement>("#game")!,
  ui = document.querySelector<HTMLElement>("#ui")!;
new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 1280,
  height: 720,
  scene: arena,
  audio: { noAudio: true },
  banner: false,
});
let storyHero = kael,
  missionIndex = 0;
let cpu = true,
  choice = [kael, blaze],
  screen = "menu";
let training = false,
  level = 2,
  practiceLevel = 0;
const difficulty = () => (training ? practiceLevel : level);
const mode = () =>
  training ? "Entraînement libre" : cpu ? "1vBot · Duel IA" : "1v1 local";
const button = (id: string, title: string, gold = false) =>
  `<button id="${id}" class="${gold ? "gold" : ""}">${title}</button>`;
function menu() {
  screen = "menu";
  arena.script = undefined;
  arena.match = undefined;
  game.hidden = true;
  ui.innerHTML = `${badge()}<div class="center"><img class="logo" src="/logo.svg" alt="RIFT">${button("play", "Jouer", true)}${button("online", "En ligne · 1v1 / 2v2 / 2vBots")}${button("story", "Mode Histoire")}<button class="mode" id="mode"><span>❮</span>${mode()}<span>❯</span></button></div><footer>${button("help", "Commandes")}${button("roster", "Combattants")}${button("vault", "Coffres · " + progress.loot.chests.reduce((a, b) => a + b, 0))}${button("backups", "Sauvegarde")}</footer>${warning()}`;
  refreshBadge();
}
function story() {
  screen = "story";
  game.hidden = true;
  arena.match = undefined;
  arena.script = undefined;
  if (!progress.unlocked(storyHero.id)) storyHero = kael;
  ui.innerHTML = chapter(storyHero);
}
function mission(i: number) {
  if (!progress.canStart(i) || !progress.unlocked(storyHero.id)) return;
  missionIndex = i;
  unlock();
  clear();
  const run = new Story(missions[i], [prepared(storyHero, 0)]);
  arena.startMatch(run, false);
  arena.script = () => [read(0)];
  resume();
  ui.insertAdjacentHTML(
    "beforeend",
    '<div class="intro" style="font-size:4cqw">' + run.map.name + "</div>",
  );
}
function team() {
  if (arena.match instanceof Story && ["fight", "pause"].includes(screen))
    return arena.match.party.map((p) => p.hero);

  return choice.map((h, i) => (i && cpu ? h : prepared(h, i)));
}
function manage(i: number) {
  if (screen !== "menu" && screen !== "select") return;
  const back = screen === "menu" ? menu : select;
  screen = "roster";
  roster(
    ui,
    choice[i],
    i,
    (h) => {
      choice[i] = h;
      back();
    },
    showDemo,
    back === select && !training ? available() : heroes,
  );
}
function showDemo(
  hero: typeof kael,
  move: (typeof kael.moves)[number],
  close: () => void,
) {
  screen = "demo";
  const slot = move.pose === 0 || move.pose===1 ? move.pose : move.pose === 5 ? 5 : 2;
  const play = () => {
    const actor = { ...hero, moves: hero.moves.slice() };
    actor.moves[slot] = move;
    const m = new Match(actor, kael, undefined, true);
    const [p, q] = m.players;
    p.x = 520;
    p.y = move.kind === "dive" ? 405 : 541;
    q.y = 541;
    q.x =
      p.x +
      ((
        {
          empire: 300,
          titan: 330,
          rift: 350,
          arc: 210,
          coil: 150,
          cage: 122,
          vortex: 190,
          thunder: 250,
          rewind: 235,
          ion: 146,
          blink: 202,
          wall: 118,
          fire: 176,
          shot: 270,
          ghost: 260,
          dragon: 320,
        } as Record<string, number>
      )[move.kind] ?? 54);
    if (move.kind === "execute") q.hp = 30;
    arena.startMatch(m, true);
    arena.script = (t) => {
      if (move.kind === "rewind" && t === 28) p.hp -= 35;
      return [
        {
          axis: 0,
          attack:
            t === (move.kind === "rewind" ? 61 : 17)
              ? slot
              : (move.kind === "phoenix" || move.kind === "charge") && t === 72
                ? 0
                : undefined,
        },
        { axis: 0, attack: move.kind === "parry" && t === 17 ? 0 : undefined },
      ];
    };
    game.hidden = false;
  };
  ui.innerHTML = `<h2 class="demoTitle">${move.name} · Aperçu</h2><footer><button data-close>‹ Retour · Échap</button><button data-repeat>Revoir</button></footer>`;
  ui.querySelector<HTMLElement>("[data-close]")!.onclick = () => {
    arena.match = undefined;
    arena.script = undefined;
    game.hidden = true;
    screen = "roster";
    clear();
    close();
  };
  ui.querySelector<HTMLElement>("[data-repeat]")!.onclick = play;
  play();
}
function select() {
  if (!training)
    choice = choice.map((h, i) =>
      (cpu && i) || progress.unlocked(h.id) ? h : available()[i],
    );
  screen = "select";
  game.hidden = true;
  ui.innerHTML = `<div class="shade selection"><div class="row"><h2>${mode()}</h2>${cpu ? button("difficulty", "‹　" + levels[difficulty()] + "　›") : ""}</div>${cpu&&!training?"<b>"+botOddsLabel(level)+"</b>":""}<h1>Choisis tes combattants</h1><div class="row">${team()
    .map(
      (h, i) =>
        `<div class="card">${i && cpu ? (difficulty() ? "Bot" : "Mannequin") : "Joueur " + (i + 1)}<div class="sprite ${h.id}"></div>${button("swap" + i, "‹　" + h.id + "　›")}<p class="small" style="margin-top:1cqw">${h.id==="Charlie Kirk"?"Soutien • Brouillage":h.id === "Napoléon" ? "Légendaire • Commandement" : h.id === "Albert Einstein" ? "Soutien • Temps" : h.id === "Nikola Tesla" ? "Inventeur • Contrôle" : h.id === "Karl Marx" ? "Tract · +1 étoile par impact" : h.id === kael.id ? "Épéiste • Corps à corps" : "Pyromancienne • Distance"} • ${h.hp} PV<br>${h.moves.map((m, k) => "<b>" + labels[i][4 + k] + "</b> " + m.name).join("　")}</p>${i && cpu ? "" : `<button class="manage" id="manage${i}">Équipement · Niv. ${levelOf(progress.profiles[h.id])} <b></b></button>`}</div>`,
    )
    .join(
      "",
    )}</div><div class="row">${button("menu", "Retour")}${button("fight", "Combattre", true)}</div></div>`;
  choice.forEach((v, i) => {
    const label = ui.querySelector("#manage" + i + " b");
    if (label)
      label.textContent = " · " + selected(progress.profiles[v.id], i).name;
  });
}
function help() {
  const paused = screen === "fight";
  const campaign = screen === "story" || arena.match instanceof Story;
  if (campaign) {
    screen = paused ? "pause" : "storyControls";
    arena.paused = true;
    const h = arena.match?.players[0].hero ?? prepared(storyHero, 0);
    ui.innerHTML = `<div class="shade"><h2>${h.id} · Histoire</h2><div class="card">${["Gauche", "Droite", "Saut / Double saut", "Esquive", ...h.moves.map((m) => m.name)].map((s, k) => `<div class="line">${s}<kbd>${labels[0][k]}</kbd></div>`).join("")}</div><p>T · Descente rapide / Passage secret　 R · Retour aérien　 F3 · Debug</p><div class="row">${button("story", "Carte")}${paused ? button("resume", "Reprendre", true) : ""}</div></div>`;
    return;
  }
  arena.paused = true;
  screen = paused ? "pause" : "help";
  ui.innerHTML = `<div class="shade"><h1>${paused ? "Pause" : "Commandes"}</h1><div class="row">${labels.map((keys, i) => `<div class="card"><h2>Joueur ${i + 1}</h2>${["Gauche", "Droite", "Saut / Double saut", "Esquive / Dash en mouvement", ...team()[i].moves.map((m) => m.name)].map((s, k) => `<div class="line">${s}<kbd>${keys[k]}</kbd></div>`).join("")}</div>`).join("")}</div><p>T / N · Descente rapide　·　R / P : Retour aérien　·　F3 : Debug</p><div class="row">${button("menu", "Menu")}${paused ? button("resume", "Reprendre", true) : ""}</div></div>`;
}
function resume() {
  screen = "fight";
  clear();
  arena.paused = false;
  game.hidden = false;
  ui.innerHTML =
    '<div class="timer"></div>' +
    team()
      .map(
        (h, i) =>
          `<div class="hud ${i ? "right" : ""}" style="--c:${i ? "#ff785f" : "#5eefff"}"><div class="sprite face ${h.id}"></div><div class="stats"><div class="line"><strong>${i ? (cpu ? "Bot" : "J2") : "J1"} · ${h.id}</strong>${h.id === "Nikola Tesla" ? "Inventeur • Contrôle" : h.id === "Karl Marx" ? '<em class="stars"></em>' : ""}<b></b><small></small></div><div class="bar"><i></i></div><div class="charge"></div><div class="line skills">${labels[
            i
          ]
            .slice(4)
            .map(
              (_, k) =>
                `<span title="${h.moves[k].name}">${icon(h.id, h.moves[k].pose ?? k)}</span>`,
            )
            .join("")}</div></div></div>`,
      )
      .join("") +
    "<footer>" +
    button("help", "Ⅱ　Échap") +
    (training ? "Espace · Réinitialiser　|　Ultime et capacités libres" : "") +
    " <div>T / N · Descente rapide　 R / P · Retour　 F3 · Debug</div></footer><pre id=debug></pre>";
  if (arena.match instanceof Story) {
    ui.querySelector(".timer")?.remove();
    ui.querySelector("footer")?.remove();
    ui.querySelector("#debug")?.remove();
    ui.insertAdjacentHTML("beforeend", storyHUD());
  }
  update(arena.match!);
}
function update(m: Match) {
  if (m.winner) {
    screen = "end";
    tone(320, 960, 0.8);
    if (m instanceof Story) {
      arena.script = undefined;
      ui.innerHTML = report(m);
      return;
    }
    const rows = progress.reward(m, cpu,arena.level);
    ui.innerHTML = `<div class="shade victory"><h1>${cpu ? (m.winner.index ? "Défaite" : "Victoire") : "Victoire · Joueur " + (1 + m.winner.index)}</h1><div class="row">${results(rows)}</div>${progress.prize ? "<b>" + progress.prize + "</b>" : ""}<div class="row">${button("menu", "Menu")}${button("fight", "Rejouer", true)}${progress.prize?button("vault","Voir les coffres"):""}${button("play", "Sélection")}</div></div>`;
    return;
  }
  const seconds = Math.floor(m.ticks / 60);
  const set = (el: Element, s: string) => {
    if (el.textContent !== s) el.textContent = s;
  };
  if (m instanceof Story) status(ui, m);
  else
    set(
      ui.querySelector(".timer")!,
      [Math.floor(seconds / 60), seconds % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":"),
    );
  ui.querySelectorAll(".stats").forEach((el, i) => {
    const p = m.players[i];
    const stars = el.querySelector(".stars");
    if (stars)
      set(stars, "★".repeat(p.solidarity) + "☆".repeat(3 - p.solidarity));
    set(el.querySelector("b")!, "◆ ".repeat(p.lives));
    set(el.querySelector("small")!, p.hp + " PV");
    el.querySelector("i")!.style.width = (p.hp / p.hero.hp) * 100 + "%";
    el.querySelector<HTMLElement>(".charge")!.style.transform =
      "scaleX(" + p.meter / 100 + ")";
    el.classList.toggle("ready", p.meter === 100);
    el.querySelectorAll("span").forEach((s, k) => {
      const key = labels[i][k + 4],
        cd = p.cd[k];
      set(
        s.querySelector("em")!,
        cd
          ? (Math.ceil(cd / 6) / 10).toFixed(1)
          : k === 5
            ? key + " " + Math.floor(p.meter) + "%"
            : key,
      );
      s.classList.toggle("cooling", !!cd);
    });
  });
}
arena.hud = (m) => {
  if (screen === "fight" && (m.winner || m.ticks % 3 === 0)) update(m);
};
function fight() {
  unlock();
  tone(190, 640, 0.42);
  arena.level = difficulty();
  const [a, b] = team();
  arena.startMatch(new Match(a, b, undefined, training), cpu);
  resume();
  ui.insertAdjacentHTML("beforeend", '<div class="intro">Combat !</div>');
}
const actions: Record<string, () => void> = {
  menu,
  story,
  storyControls: help,
  storyHero: () => {
    const list = available();
    storyHero = list[(list.indexOf(storyHero) + 1) % list.length];
    story();
  },
  storyGear: () => {
    screen = "roster";
    roster(
      ui,
      storyHero,
      0,
      (h) => {
        if (progress.unlocked(h.id)) storyHero = h;
        story();
      },
      showDemo,
      available(),
    );
  },
  mission0: () => mission(0),
  mission1: () => mission(1),
  retry: () => mission(missionIndex),
  help,
  play: select,
  vault: () => {
    screen = "vault";
    game.hidden = true;
    vault(ui, progress);
  },
  account: () => {
    screen = "account";
    clear();
    account(ui, menu);
  },
  backups: () => {
    screen = "backups";
    backups(ui, progress);
  },
  online: () => {
    screen = "online";
    clear();
    online(arena, ui, game, menu, progress);
  },
  roster: () => manage(0),
  manage0: () => manage(0),
  manage1: () => manage(1),
  difficulty: () => {
    if (training) practiceLevel = (practiceLevel + 1) % 4;
    else level = (level % 3) + 1;
    select();
  },
  mode: () => {
    if (training) {
      training = false;
    } else if (cpu) cpu = false;
    else {
      training = true;
      cpu = true;
    }
    menu();
  },
  fight,
  resume,
};
ui.onclick = (e) => {
  const id = (e.target as Element).closest("button")?.id;
  if (!id) return;
  unlock();
  tone(500, 880, 0.12);
  if (id.startsWith("swap")) {
    const i = +id.at(-1)!;
    const list = training || (i && cpu) ? heroes : available();
    choice[i] = list[(list.indexOf(choice[i]) + 1) % list.length];
    select();
  } else actions[id]?.();
};
window.onblur = () => {
  clear();
  if (screen === "fight") help();
};
window.addEventListener("keydown", (e) => {
  if (screen === "online") return;
  if (screen === "fight" && e.code === "F3") {
    e.preventDefault();
    if (!e.repeat) arena.debugOn = !arena.debugOn;
    return;
  }
  if (
    screen === "fight" &&
    !(arena.match instanceof Story) &&
    training &&
    e.code === "Space"
  ) {
    e.preventDefault();
    if (!e.repeat) fight();
    return;
  }
  if (e.repeat) return;
  if (e.code === "Escape") {
    if (screen === "demo")
      ui.querySelector<HTMLElement>("[data-close]")?.click();
    else if (screen === "fight") help();
    else if (screen === "pause") resume();
    else if (
      screen === "storyControls" ||
      (screen === "end" && arena.match instanceof Story)
    )
      story();
    else menu();
  }
  if (e.code === "Enter" && !(e.target instanceof HTMLButtonElement)) {
    if (screen === "menu") select();
    else if (screen === "end" && arena.match instanceof Story) story();
    else if (screen === "select" || screen === "end") fight();
  }
});
void resumeAccount().then(menu);
