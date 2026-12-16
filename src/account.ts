import { backups } from "./backups.ts";
import { Progress, storageKey } from "./progression.ts";
import { progress, setProgress } from "./roster.ts";
import "./account.css";

type User = { id: string; name: string; revision: number; save: string };
const guest = progress;
let baseRevision = 0;
let user: User | undefined;
let status = "",
  busy = false,
  pending = "",
  conflict = false;
async function request(action: string, data: object = {}) {
  const response = await fetch("/api/account/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Rift": "1" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
    keepalive: action === "save",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Serveur indisponible");
  return result;
}
function show(message: string) {
  status = message;
  for (const el of document.querySelectorAll<HTMLElement>("[data-sync]"))
    el.textContent = message;
}
export function badge() {
  return `<button id="account">${user ? user.name : "Mon compte"}<small data-sync></small></button>`;
}
export function refreshBadge() {
  show(status);
}
function cache() {
  if (!user) return;
  try {
    const key = "rift.pending." + user.id;
    if (pending)
      localStorage.setItem(
        key,
        JSON.stringify({ save: pending, revision: baseRevision }),
      );
    else localStorage.removeItem(key);
  } catch {}
}
async function sync() {
  if (!user || busy || !pending || conflict) return;
  busy = true;
  show("Synchronisation…");
  try {
    while (pending) {
      const save = pending;
      const result = await request("save", {
        id: user.id,
        revision: user.revision,
        save,
      });
      baseRevision = user.revision = result.revision;
      user.save = save;
      if (pending === save) pending = "";
      cache();
    }
    issue = "";
    show("Sauvegardé");
  } catch (e) {
    conflict = e instanceof Error && e.message.startsWith("Une autre");
    show(conflict ? "Conflit · Voir compte" : "En attente · Voir compte");
    issue = e instanceof Error ? e.message : "Connexion impossible";
  } finally {
    busy = false;
  }
}
let issue = "";
function activate(data: User) {
  Progress.parseSnapshot(data.save);
  user = data;
  baseRevision = data.revision;
  pending = issue = "";
  conflict = false;
  let previous: string | null = null;
  try {
    const key = "rift.pending." + data.id;
    const copy = JSON.parse(localStorage.getItem(key) ?? "null");
    if (copy && copy.save !== data.save) {
      Progress.parseSnapshot(copy.save);
      pending = copy.save;
      if (copy.revision !== data.revision) {
        baseRevision = copy.revision;
        conflict = true;
        previous = data.save;
        issue =
          "Copie locale différente. Exporte-la ou garde la version serveur.";
      }
    }
  } catch {}
  const current = new Progress({
    getItem(key) {
      return key === storageKey ? pending || data.save : previous;
    },
    setItem(key, raw) {
      if (key !== storageKey) {
        previous = raw;
        return;
      }
      pending = raw;
      cache();
      if (!conflict) void sync();
    },
  });
  setProgress(current);
  show(conflict ? "Conflit · Voir compte" : "Sauvegardé");
  void sync();
}
export async function resumeAccount() {
  try {
    const data = await request("session");
    if (data.id) activate(data);
  } catch {
    show("Hors ligne · Invité");
  }
}
window.addEventListener("online", () => void sync());
window.addEventListener("beforeunload", (e) => {
  if (pending) {
    e.preventDefault();
    e.returnValue = true;
  }
});
export function account(ui: HTMLElement, menu: () => void, register = false) {
  const title = user ? user.name : register ? "Créer un compte" : "Connexion";
  ui.innerHTML = `<section class="shade net identity">
 <h1>${title}</h1>
 ${
   user
     ? `<h2 data-sync></h2><p>${progress.loot.coins} pièces · ${progress.completed.length} missions terminées</p>
 <button data-backup>Sauvegarde et export</button>
 ${conflict ? "<button data-keep>Garder la version serveur</button>" : pending ? "<button data-sync-now>Réessayer la synchronisation</button>" : ""}
 <button data-logout>Se déconnecter</button>`
     : `
 <form><label>Pseudo<input name="name" autocomplete="username" required pattern="[A-Za-z0-9_\\-]{3,20}" maxlength="20" placeholder="3 à 20 caractères"></label>
 <label>Mot de passe<input name="password" type="password" required minlength="10" maxlength="128" autocomplete="${register ? "new-password" : "current-password"}" placeholder="10 caractères minimum"></label>
 ${register ? '<label class="copy"><input type="checkbox" checked name="copy"> Reprendre ma progression invitée</label>' : ""}
 <button class="gold">${register ? "Créer mon compte" : "Se connecter"}</button></form>
 <button data-switch>${register ? "Déjà inscrit ? Connexion" : "Créer un compte"}</button>
 <p>${register ? "Garde ton mot de passe. Il n’y a pas de récupération par e-mail." : "Ton compte reste lié à ce serveur. La partie invitée est conservée."}</p>`
 }
 <output></output><button id="menu">‹ Retour</button></section>`;
  const out = ui.querySelector("output")!;
  out.textContent = issue;
  refreshBadge();
  function bind(selector: string, fn: () => void) {
    const button = ui.querySelector<HTMLButtonElement>(selector);
    if (button) button.onclick = fn;
  }
  bind("[data-switch]", () => account(ui, menu, !register));
  bind("[data-backup]", () => {
    backups(ui, progress);
  });
  bind("[data-sync-now]", async () => {
    await sync();
    if (out.isConnected) account(ui, menu);
  });
  bind("[data-keep]", () => {
    if (
      !user ||
      !confirm(
        "Effacer la copie locale en conflit et reprendre la sauvegarde du serveur ?",
      )
    )
      return;
    pending = "";
    cache();
    location.reload();
  });
  bind("[data-logout]", async () => {
    if (busy) {
      out.textContent = "Synchronisation en cours. Réessaie dans un instant.";
      return;
    }
    if (
      (pending || conflict) &&
      !confirm("Progression non synchronisée. As-tu exporté une copie ?")
    )
      return;
    try {
      await request("logout");
      user = undefined;
      pending = issue = "";
      conflict = false;
      setProgress(guest);
      show("");
      menu();
    } catch {
      out.textContent = "Déconnexion impossible. Vérifie ta connexion.";
    }
  });
  const form = ui.querySelector("form");
  if (form)
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fields = new FormData(form);
      if (form.querySelector("button")!.disabled) return;
      ui.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        const data = await request(register ? "register" : "login", {
          name: fields.get("name"),
          password: fields.get("password"),
          save: register
            ? (fields.has("copy") ? guest : new Progress()).snapshot()
            : undefined,
        });
        activate(data);
        menu();
      } catch (err) {
        out.textContent =
          err instanceof Error ? err.message : "Connexion impossible.";
        ui.querySelectorAll("button").forEach((b) => (b.disabled = false));
      }
    };
}
