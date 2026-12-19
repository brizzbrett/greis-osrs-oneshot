// Page-wide event listeners: clicks on data-act buttons, typing in fields, keyboard shortcuts.
import { toInt, writePref } from "./util.js";
import { state, ui } from "./state.js";
import { persist } from "./save.js";
import { setEnemyPp, setOrderInit } from "./session.js";
import { render } from "./render/page.js";
import { onField } from "./actions/sheet.js";
import { handlers } from "./actions/index.js";
import { closeRules, rulesEl } from "./rulebook.js";
import { NARROW } from "./layout.js";

const TEXT_UI = new Set(["newItem", "newSkill", "newName", "wearPick", "effStat", "caName", "ammo", "allyPick", "allyWho", "joinCode", "target", "allyTo", "enName",
  "bestQ", "bestText", "bName", "bAtk", "bDmg", "bNotes", "bAc", "enAc", "initIn", "bInit", "bATT", "bSTR", "bRNG", "bMGC", "bPRA", "bAGI"]);
let textT = null;

export function bindEvents() {
  // Wide screens show the sheet in two columns and narrow ones in one, so redraw when the width crosses over
  matchMedia(NARROW).addEventListener("change", () => render());

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    // The More menu closes once you pick something in it or click anywhere else (a button marked data-stay keeps it open)
    if (ui.menuOpen && !e.target.closest("#b-more") && (!e.target.closest("#more-menu") || (b && !b.disabled && !b.dataset.stay))) {
      ui.menuOpen = false;
      render();   // some actions (like the rulebook) don't redraw the page themselves
    }
    if (!b || b.disabled) return;
    const fn = handlers[b.dataset.act];
    if (fn) fn(b.dataset.arg);
  });

  document.addEventListener("change", e => {
    const el = e.target;
    if (el.dataset && el.dataset.field && el.dataset.field !== "notes") onField(el.dataset.field, el.value);
    if (el.dataset && el.dataset.oinit) setOrderInit(el.dataset.oinit, el.value);
    if (el.dataset && el.dataset.enpp) setEnemyPp(el.dataset.enpp, el.value);
  });
  document.addEventListener("input", e => {
    const el = e.target;
    if (el.dataset && el.dataset.pref) { writePref(el.dataset.pref, el.value === "class" || el.value === "auto" ? "" : el.value); setTimeout(render, 0); return; }
    if (el.dataset && el.dataset.enspell) { ui.enSpell[el.dataset.enspell] = el.value; return; }
    if (el.dataset && el.dataset.enpray) { ui.enPray[el.dataset.enpray] = el.value; return; }
    if (el.dataset && el.dataset.padj && ui.pDraft) { ui.pDraft[el.dataset.padj] = el.value; return; }
    if (el.dataset && (el.dataset.oinit || el.dataset.enpp)) return;
    if (el.dataset && el.dataset.edraft && ui.enDraft) {
      const key = el.dataset.edraft;
      if (!key.includes(":")) { ui.enDraft[key] = el.value; return; }
      const [i, k] = key.split(":"), a = ui.enDraft.actions[toInt(i)];
      if (!a) return;
      a[k] = el.value;
      if (k === "k") { if (a.k === "attack" && (a.hit === undefined || a.hit === null || a.hit === "")) a.hit = "+0"; setTimeout(render, 0); }
      return;
    }
    if (el.dataset && el.dataset.ui) {
      const k = el.dataset.ui;
      ui[k] = el.type === "checkbox" ? el.checked : TEXT_UI.has(k) ? el.value : toInt(el.value);
      if (el.tagName === "SELECT" || el.type === "checkbox" || k === "buyQty" || k === "bQty" || k === "bestQ") setTimeout(render, 0);
      return;
    }
    if (el.dataset && el.dataset.field === "notes") {
      state.notes = el.value;
      clearTimeout(textT);
      textT = setTimeout(persist, 500);
    }
  });

  document.addEventListener("keydown", e => {
    const el = e.target;
    if (e.key !== "Enter" || !el.dataset) return;
    if (el.dataset.ui === "newItem") { e.preventDefault(); handlers["item-add"](); }
    if (el.dataset.ui === "newSkill") { e.preventDefault(); handlers["skill-add"](); }
    if (el.dataset.ui === "allyWho") { e.preventDefault(); handlers["ally-add"](); }
    if (el.dataset.ui === "joinCode") { e.preventDefault(); handlers.join(); }
    if (el.dataset.ui === "enName") { e.preventDefault(); handlers["en-add"](); }
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (!rulesEl.hidden) closeRules();
    else if (ui.menuOpen) { ui.menuOpen = false; render(); const m = document.getElementById("b-more"); if (m) m.focus(); }
  });
}
