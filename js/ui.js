// Building blocks for the page: buttons, chips, foldable panels and the toast.
import { esc } from "./util.js";
import { ui } from "./state.js";
import { isFolded } from "./layout.js";

let toastT = null;
export function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove("show"), 2800);
}
export function btn(act, arg, label, cls, disabled, extra) {
  const id = "b-" + act + (arg !== undefined && arg !== null ? "-" + String(arg).replace(/[^a-z0-9]/gi, "") : "");
  return `<button type="button" id="${id}" class="btn ${cls || ""}" data-act="${act}"${arg !== undefined && arg !== null ? ` data-arg="${esc(arg)}"` : ""}${disabled ? " disabled" : ""}${extra || ""}>${label}</button>`;
}
export const chip = (key, label) => `<label class="chip" for="u-${key}"><input type="checkbox" id="u-${key}" data-ui="${key}"${ui[key] ? " checked" : ""}>${label}</label>`;
export const runeDot = r => `<i class="rd" style="--r:var(--rune-${r})" aria-hidden="true"></i>`;

// A panel that folds down to its heading. head holds the heading (from foldTitle) plus any summary or controls,
// which stay visible while it's folded; body is only drawn while it's open.
export function panel(key, head, body, cls) {
  const folded = isFolded(key);
  return `<section class="panel${cls ? " " + cls : ""}${folded ? " folded" : ""}" aria-labelledby="h-${key}">
      <div class="panel-head">${head}</div>
      <div class="panel-body" id="p-${key}"${folded ? " hidden" : ""}>${folded ? "" : body}</div>
    </section>`;
}
// The panel's heading, as a button that folds and opens it
export const foldTitle = (key, title) => `<h2 id="h-${key}"><button type="button" class="fold" id="b-fold-${key.replace(/[^a-z0-9]/gi, "")}" data-act="fold" data-arg="${key}" aria-expanded="${!isFolded(key)}" aria-controls="p-${key}">${title}</button></h2>`;

// Log text, with ADVANTAGE shown as a badge so advantage rolls stand out
export const logText = m => esc(m).replace(/\bADVANTAGE\b/g, `<span class="adv-tag">Advantage</span>`);
