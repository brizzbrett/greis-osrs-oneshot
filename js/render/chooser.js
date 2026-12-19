// The class picker shown before a character exists.
import { STANDALONE, esc } from "../util.js";
import { ABILITIES, CLASSES, CLASS_ORDER, SPECIALS, STATS, armourInfo, weaponInfo } from "../data.js";
import { connecting, history, ui } from "../state.js";
import { status } from "../save.js";
import { CLASS_COLOR, COLOR_OPTS } from "../theme.js";
import { btn } from "../ui.js";
import { renderTogether } from "./table.js";

export function renderChooser() {
  const cards = CLASS_ORDER.map(k => {
    const c = CLASSES[k];
    const st = STATS.map(([s, n]) => `<span>${n}<span class="num">${c.stats[s]}</span></span>`).join("");
    const defMod = Math.floor(c.stats.defense / 10);
    const ac = ["melee", "ranged", "magic"].map(s => c.worn.reduce((a, n) => a + ((armourInfo(n) || {})[s] | 0), 0) + defMod);
    const w = weaponInfo(c.weapon), sp = SPECIALS[w.type];
    return `<article class="pick">
        <h2>${c.name}</h2>
        <p class="small muted"><span class="god-sym sym-${CLASS_COLOR[k]}" aria-hidden="true"></span> Follows ${(COLOR_OPTS.find(o => o[0] === CLASS_COLOR[k]) || ["", ""])[1]}</p>
        <p class="muted">${c.blurb}</p>
        <div class="cls-stats">${st}</div>
        <p class="small"><b>AC</b> <span class="num">${ac.join(" / ")}</span> <span class="muted">melee / ranged / magic</span></p>
        <p class="small"><b>${esc(w.n)}</b> <span class="num">${w.dmg}</span> · ${sp.n} (${sp.cost}%): ${sp.desc}</p>
        ${ABILITIES[k].map(([a, t]) => `<p class="small"><b>${a}:</b> ${t}</p>`).join("")}
        ${btn("choose", k, `Play as ${c.name}`, "primary", connecting)}
      </article>`;
  }).join("");
  return `<header class="bar"><div class="bar-inner">
        <div class="who"><h1 style="font-size:1.5rem">Choose your class</h1></div>
        <div class="actions">${history.length ? btn("undo", null, "Back to my character") : ""}${STANDALONE ? btn("backup-load", null, "Load backup") : ""}${btn("rules", null, "Rulebook")}</div>
        <span class="status" id="status" data-s="${status.s}">${esc(status.text)}</span>
      </div></header>
      <main class="wrap">
        <div class="pick-intro">
          <label class="label" for="u-newName">Character name</label>
          <input id="u-newName" type="text" data-ui="newName" value="${esc(ui.newName)}" placeholder="Your name">
          <p class="muted small">Everyone plays a human for now. ${STANDALONE ? "Your sheet saves in this browser, and Download backup (under Notes) keeps a copy." : "Your sheet saves to your own account, so every player gets their own."}</p>
          ${connecting ? `<p class="small">Looking for a character you've already saved…</p>` : ""}
        </div>
        ${renderTogether()}
        <div class="picks">${cards}</div>
      </main>`;
}
