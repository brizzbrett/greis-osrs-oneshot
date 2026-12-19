// The rulebook drawer: tabs, search and highlighting.
import { esc } from "./util.js";
import { state } from "./state.js";
import { handlers } from "./actions/index.js";
import { RULEBOOK } from "./data/rulebook.js";

let rulesTab = "general";
export const rulesEl = document.getElementById("rules");
const rulesBody = document.getElementById("rules-body");
const rulesTabs = document.getElementById("rules-tabs");
const rulesQ = document.getElementById("rules-q");

function hl(text, q) {
  const s = esc(text);
  if (!q) return s;
  const re = new RegExp("(" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
  return s.replace(re, "<mark>$1</mark>");
}
const rowText = r => (Array.isArray(r) ? r.join(" ") : r);

function renderSection(sec, q) {
  const ql = q.toLowerCase();
  const match = t => !q || t.toLowerCase().includes(ql);
  let inner = "";
  if (sec.rows) {
    const rows = sec.rows.filter(r => match(rowText(r)));
    if (!rows.length) return "";
    inner = `<ul class="rlist">${rows.map(r => Array.isArray(r)
      ? `<li><b>${hl(r[0], q)}</b> – ${hl(r[1], q)}${r[2] ? `<span class="rcost">Runes: ${hl(r[2], q)}</span>` : ""}</li>`
      : `<li>${hl(r, q)}</li>`).join("")}</ul>`;
  } else if (sec.faq) {
    const rows = sec.faq.filter(([qq, a]) => match(qq + " " + a));
    if (!rows.length) return "";
    inner = `<dl class="faq">${rows.map(([qq, a]) => `<div><dt>${hl(qq, q)}</dt><dd>${hl(a, q)}</dd></div>`).join("")}</dl>`;
  } else if (sec.levels) {
    const rows = sec.levels.filter(([l, n]) => match(n + " level " + l));
    if (!rows.length) return "";
    inner = `<ul class="rlist">${rows.map(([l, n]) => `<li><span class="rlvl">${l}</span>${hl(n, q)}</li>`).join("")}</ul>`;
  } else if (sec.classes) {
    const cls = sec.classes.filter(c => match([c.n, c.equip, c.prof, c.ab.map(a => a.join(" ")).join(" ")].join(" ")));
    if (!cls.length) return "";
    inner = cls.map(c => {
      const mine = c.k === state.cls;
      return `<div class="cls${mine ? " mine" : ""}">
          <h4>${hl(c.n, q)}${mine ? ` <span class="src">your class</span>` : ""}</h4>
          <div class="cls-stats">${c.stats.map(([k, v]) => `<span>${k}<span class="num">${v}</span></span>`).join("")}</div>
          <p><span class="label">Starting equipment</span><br>${hl(c.equip, q)}</p>
          ${c.note ? `<p class="small muted"><em>${hl(c.note, q)}</em></p>` : ""}
          <p>${hl(c.prof, q)}</p>
          ${c.ab.map(([a, t]) => `<p><b>${hl(a, q)}:</b> ${hl(t, q)}</p>`).join("")}
        </div>`;
    }).join("");
  }
  return `<section class="rsec"><h3>${esc(sec.h)}<span class="src">${esc(sec.src)}</span></h3>${sec.intro ? `<p class="rintro">${esc(sec.intro)}</p>` : ""}${inner}</section>`;
}

function renderRules() {
  const q = rulesQ.value.trim();
  rulesTabs.innerHTML = RULEBOOK.map(dd => `<button type="button" role="tab" id="rt-${dd.id}" data-rtab="${dd.id}" aria-selected="${!q && dd.id === rulesTab}">${dd.tab}</button>`).join("");
  const docs = q ? RULEBOOK : RULEBOOK.filter(dd => dd.id === rulesTab);
  const html = docs.map(dd => dd.sections.map(s => renderSection(s, q)).join("")).join("");
  rulesBody.innerHTML = html || `<p class="empty">Nothing in the rules mentions “${esc(q)}”.</p>`;
}

function openRules() { rulesEl.hidden = false; renderRules(); rulesQ.focus(); }
export function closeRules() { rulesEl.hidden = true; const b = document.getElementById("b-rules"); if (b) b.focus(); }

export function bindRulebook() {
  handlers.rules = () => (rulesEl.hidden ? openRules() : closeRules());
  document.getElementById("rules-close").addEventListener("click", closeRules);
  rulesTabs.addEventListener("click", e => {
    const b = e.target.closest("[data-rtab]");
    if (!b) return;
    rulesTab = b.dataset.rtab; rulesQ.value = ""; renderRules(); rulesBody.scrollTop = 0;
  });
  rulesQ.addEventListener("input", renderRules);
}
