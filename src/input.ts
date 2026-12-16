import type { Input } from "./sim.ts";
export const bindings = [
  "KeyA KeyD KeyW KeyS KeyF KeyG KeyR KeyT KeyY KeyH",
  "ArrowLeft ArrowRight ArrowUp ArrowDown KeyJ KeyK KeyU KeyI KeyO KeyL",
].map((x) => x.split(" "));
export const labels = ["Q D Z S F G R T Y H", "← → ↑ ↓ J K U I O L"].map((x) =>
  x.split(" "),
);
const down = new Set<string>(),
  pressed = new Set<string>();
export function clear() {
  down.clear();
  pressed.clear();
}
window.addEventListener("keydown", (e) => {
  if (!e.repeat) {
    down.add(e.code);
    pressed.add(e.code);
  }
});
window.addEventListener("keyup", (e) => down.delete(e.code));
export function read(n: number): Input {
  const [l, r, j, d, ...keys] = bindings[n];
  let a = keys.findIndex((k) => pressed.has(k));
  if (a < 0 && down.has(keys[0])) a = 0;
  const input = {
    axis: +down.has(r) - +down.has(l),
    jump: pressed.has(j),
    drop: pressed.has(n ? "KeyN" : "KeyC"),
    rescue: pressed.has(n ? "KeyP" : "KeyE"),
    dash: pressed.has(d),
    attack: a < 0 ? undefined : a,
  };
  pressed.delete(n ? "KeyN" : "KeyC");
  pressed.delete(n ? "KeyP" : "KeyE");
  bindings[n].forEach((k) => pressed.delete(k));
  return input;
}
