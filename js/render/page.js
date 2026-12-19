// render() redraws the whole page from state, keeping focus, text selection and scroll positions.
import { state } from "../state.js";
import { applyTheme } from "../theme.js";
import { inRoom, isDM } from "../session.js";
import { renderChooser } from "./chooser.js";
import { renderBar } from "./bar.js";
import { PANELS, renderCombat, renderDeath, renderVitals } from "./panels.js";
import { NARROW, classicVitals, sheetLayout } from "../layout.js";
import { renderHud } from "./hud.js";
import { renderTable } from "./table.js";
import { renderDM } from "./dm.js";

export function render() {
  applyTheme();
  const a = document.activeElement;
  const fid = a && a.id ? a.id : null;
  let selS = null, selE = null;
  try { if (a && "selectionStart" in a) { selS = a.selectionStart; selE = a.selectionEnd; } } catch (e) {}
  const logEl = document.querySelector(".log");
  const logScroll = logEl ? logEl.scrollTop : 0;
  const keepScroll = ["best-list", "dm-spells", "dm-prayers"].map(id => [id, (document.getElementById(id) || {}).scrollTop || 0]);
  // Keep a half-typed value in a sheet field when a live update redraws the page
  const keepVal = a && a.id && a.dataset && (a.dataset.field || a.dataset.oinit || a.dataset.padj || a.dataset.enpp) && (a.tagName === "INPUT" || a.tagName === "TEXTAREA") ? a.value : null;

  if (isDM()) {
    document.getElementById("app").innerHTML = renderDM();
  } else if (!state.cls) {
    document.getElementById("app").innerHTML = renderChooser();
  } else {
    document.getElementById("app").innerHTML =
      renderBar() +
      `<main class="wrap">
          ${classicVitals() ? renderVitals() : renderHud()}
          ${state.hp <= 0 ? renderDeath() : ""}
          ${inRoom() ? renderTable() : ""}
          ${classicVitals() ? renderCombat() : ""}
          ${renderSheetGrid()}
        </main>`;
  }

  if (fid) {
    const el = document.getElementById(fid);
    if (el) {
      el.focus({ preventScroll: true });
      if (keepVal !== null && "value" in el && el.value !== keepVal) el.value = keepVal;
      try { if (selS !== null) el.setSelectionRange(selS, selE); } catch (e) {}
    }
  }
  const nl = document.querySelector(".log");
  if (nl) nl.scrollTop = logScroll;
  for (const [id, top] of keepScroll) { const el = document.getElementById(id); if (el) el.scrollTop = top; }
}

// The class's panels, most important first: two columns on a wide screen, one on a narrow one
function renderSheetGrid() {
  const layout = sheetLayout();
  const col = c => layout.filter(p => !c || p.col === c).map(p => PANELS[p.key]()).join("");
  return matchMedia(NARROW).matches
    ? `<div class="grid"><div class="col">${col(null)}</div></div>`
    : `<div class="grid"><div class="col">${col("L")}</div><div class="col">${col("R")}</div></div>`;
}
