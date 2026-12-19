// Building blocks for the page: buttons, chips and the toast.
import { esc } from "./util.js";
import { ui } from "./state.js";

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
