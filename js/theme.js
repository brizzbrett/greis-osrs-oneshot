// Page colours: each player picks a god's theme; by default it follows their class.
import { STANDALONE, readPref } from "./util.js";
import { state } from "./state.js";
import { net } from "./session.js";

const COLOR_KEY = "greis-color", MODE_KEY = "greis-mode";
export const CLASS_COLOR = { warrior: "bandos", ranger: "armadyl", wizard: "zaros", priest: "saradomin" };
export const COLOR_OPTS = [["saradomin", "Saradomin"], ["zamorak", "Zamorak"], ["guthix", "Guthix"], ["armadyl", "Armadyl"], ["bandos", "Bandos"], ["zaros", "Zaros"], ["seren", "Seren"]];
const OLD_COLORS = { blue: "armadyl", green: "guthix", red: "zamorak", gold: "saradomin", purple: "zaros", slate: "" };
// The DM gets Guthix, god of balance; players get their class's god
const classColor = () => (typeof net !== "undefined" && net.role === "dm" ? "guthix" : CLASS_COLOR[(typeof state !== "undefined" && state && state.cls) || ""] || "guthix");
const savedColor = () => { const v = readPref(COLOR_KEY); return v in OLD_COLORS ? OLD_COLORS[v] : v; };
export function applyTheme() {
  const pick = savedColor(), c = pick && pick !== "class" ? pick : classColor();
  document.documentElement.dataset.color = c;
  const root = document.documentElement;
  // Light or dark: only off Claude, where nothing else sets it
  if (STANDALONE) { const m = readPref(MODE_KEY); if (m === "light" || m === "dark") root.dataset.theme = m; else delete root.dataset.theme; }
}
export function themePicker() {
  const pick = savedColor() || "class", cc = classColor();
  const ccName = (COLOR_OPTS.find(o => o[0] === cc) || ["", "Guthix"])[1];
  const colour = `<select id="u-color" data-pref="${COLOR_KEY}" class="btn tiny" aria-label="Page colours and symbol">
      <option value="class"${pick === "class" ? " selected" : ""}>Theme: ${ccName} (${typeof net !== "undefined" && net.role === "dm" ? "DM" : "class"} god)</option>
      ${COLOR_OPTS.map(([v, l]) => `<option value="${v}"${pick === v ? " selected" : ""}>Theme: ${l}</option>`).join("")}</select>`;
  if (!STANDALONE) return colour;
  const m = readPref(MODE_KEY) || "auto";
  return colour + `<select id="u-mode" data-pref="${MODE_KEY}" class="btn tiny" aria-label="Light or dark">
      ${[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]].map(([v, l]) => `<option value="${v}"${m === v ? " selected" : ""}>${v === "auto" ? "Light/dark: auto" : l}</option>`).join("")}</select>`;
}
