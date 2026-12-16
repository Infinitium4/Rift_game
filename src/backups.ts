import { Progress, levelOf } from "./progression.ts";
import { heroes } from "./powers.ts";
export function backups(ui: HTMLElement, progress: Progress) {
  const summary = (data: Pick<Progress, "profiles" | "completed">) =>
    heroes
      .map((h) => h.id + " · Niv. " + levelOf(data.profiles[h.id]))
      .join("   /   ") +
    "   ·   Missions terminées " +
    data.completed.length;
  ui.innerHTML = `<section class="shade net"><h1>Sauvegarde</h1>
 <h2>Progression sur ce navigateur</h2><p>${summary(progress)}</p>
 <p>Exporte une copie après chaque session pour changer de PC ou d’adresse.</p>
 <button class="gold" data-export>Exporter</button>
 <input hidden type="file" accept=".json,application/json">
 <div class="row"><button data-import>Importer un fichier</button><button data-previous ${progress.previous() ? "" : "disabled"}>Version précédente</button></div>
 <output>${progress.error ? "Stockage indisponible · Exporte ta progression maintenant." : "Les fichiers restent sur ton appareil."}</output><button id="menu">‹ Retour</button></section>`;
  const input = ui.querySelector("input")!,
    output = ui.querySelector("output")!;
  ui.querySelector<HTMLButtonElement>("[data-export]")!.onclick = () => {
    const link = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([progress.snapshot()], { type: "application/json" }),
    );
    link.href = url;
    link.download =
      "RIFT-" + new Date().toISOString().replaceAll(":", "-") + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  function restore(raw: string) {
    if (!output.isConnected) return;
    let data;
    try {
      data = Progress.parseSnapshot(raw);
    } catch {
      output.textContent =
        "Fichier invalide ou incompatible. Aucun changement.";
      return;
    }
    if (
      !confirm(
        "Remplacer ta progression par cette sauvegarde ?\n\n" + summary(data),
      )
    )
      return;
    try {
      progress.restore(raw);
      backups(ui, progress);
      ui.querySelector("output")!.textContent = "Progression restaurée.";
    } catch {
      output.textContent =
        "Échec de la restauration. Vérifie le stockage du navigateur.";
    }
  }
  ui.querySelector<HTMLButtonElement>("[data-previous]")!.onclick = () =>
    restore(progress.previous() ?? "");
  ui.querySelector<HTMLButtonElement>("[data-import]")!.onclick = () =>
    input.click();
  input.onchange = async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      restore(file.size > 1024 * 1024 ? "" : await file.text());
    } catch {
      output.textContent = "Lecture impossible.";
    }
  };
}
