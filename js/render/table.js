// Session views shared by players and the DM: turn order, party, table feed.
import { STANDALONE, clamp, esc } from "../util.js";
import { CLASSES } from "../data.js";
import { ui } from "../state.js";
import { enemyPub, entryName, inRoom, isDM, myTurn, net, turnOrder } from "../session.js";
import { btn, logText } from "../ui.js";

export function mbar(label, v, max, c) {
  const pct = max > 0 ? clamp(Math.round((100 * v) / max), 0, 100) : 0;
  return `<div class="mbar" style="--c:var(--${c})"><span class="mlabel">${label}</span><span class="mtrack"><i style="width:${pct}%"></i></span><span class="num">${v}/${max}</span></div>`;
}

export function renderTogether() {
  if (!STANDALONE) return "";
  if (!net.api) return net.status === "error"
    ? `<div class="together"><h2>Play together</h2><p class="small">Couldn't reach the session server (${esc(net.error)}). Check your internet connection. Ad and tracker blockers often cause this, including the ones built into Opera GX and Brave: turn them off for this site (the shield icon in the address bar), then reload. Your sheet still works on its own.</p></div>`
    : `<p class="small muted">Connecting to the session server…</p>`;
  if (inRoom()) return `<div class="together"><h2>Session <span class="num">${esc(net.code)}</span></h2><p class="small">You're in. Pick a class below and you'll appear at the table.</p><div class="actions">${btn("leave", null, "Leave session", "tiny")}</div></div>`;
  return `<div class="together">
      <h2>Play together</h2>
      <div class="wear-row"><input id="u-joinCode" type="text" data-ui="joinCode" value="${esc(ui.joinCode)}" placeholder="Room code, e.g. GREI-4821" aria-label="Room code">${btn("join", null, "Join session", "primary tiny")}</div>
      <p class="small muted">Running the game? ${btn("dm-start", null, "Start a session as DM", "tiny")}</p>
    </div>`;
}

export function renderSessionPanel() {
  if (inRoom()) {
    const n = Object.values(net.players).filter(p => p && p.online).length;
    return `<div class="rest-panel" role="group" aria-label="Session">
        <div class="rest-opt"><b>Session <span class="num">${esc(net.code)}</span></b>
          <p>${n} player${n === 1 ? "" : "s"} online. Your HP, prayer, AC and rolls are shared with the table.</p>
          <div class="row">${btn("copy-link", null, "Copy invite link", "tiny")}${btn("leave", null, "Leave session", "tiny danger")}</div></div>
      </div>`;
  }
  return `<div class="rest-panel" role="group" aria-label="Join a session">
      <div class="rest-opt"><b>Join a session</b><p>Ask the DM for the room code.</p>
        <div class="row"><input id="u-joinCode" type="text" data-ui="joinCode" value="${esc(ui.joinCode)}" placeholder="GREI-4821" aria-label="Room code" style="width:9em">${btn("join", null, "Join", "primary tiny")}</div></div>
      <div class="rest-opt"><b>Running the game?</b><p>Open the DM screen and get a room code to share. Your own sheet stays saved here.</p>
        <div class="row">${btn("dm-start", null, "Start a session as DM", "tiny")}</div></div>
    </div>`;
}

export function renderOrderBlock(dm) {
  const o = turnOrder(), t = (net.meta && net.meta.turn) | 0, round = (net.meta && net.meta.round) || 1;
  const rows = o.map((e, i) => {
    const isP = e.k === "p", p = isP ? net.players[e.id] : null, en = isP ? null : enemyPub(e.id);
    const init = isP ? (p ? p.init : null) : (en ? en.init : null);
    const tags = [];
    if (isP && e.id === net.uid) tags.push(["you", "you"]);
    if (en && en.down) tags.push(["down", "down"]); else if (en && en.bloodied) tags.push(["bloodied", "bloodied"]);
    if (p && p.hp <= 0) tags.push((p.death || {}).f >= 3 ? ["dead", "dead"] : ["down", "down"]);
    if (p && !p.online) tags.push(["", "offline"]);
    return `<li class="${i === t ? "current" : ""}${isP ? "" : " enemy"}">
        ${dm ? `<input class="num oi oi-in" id="oi-${e.k}-${esc(e.id)}" type="text" inputmode="numeric" data-oinit="${e.k}:${esc(e.id)}" value="${init === null || init === undefined ? "" : init}" placeholder="–" aria-label="Initiative for ${esc(entryName(e))}" title="Type an initiative, then press Enter">` : `<span class="num oi">${init === null || init === undefined ? "–" : init}</span>`}<span class="on">${esc(entryName(e))}</span>
        ${tags.map(([c, l]) => `<span class="otag ${c}">${l}</span>`).join("")}
        ${dm ? `<span class="octl">${btn("ord-up", i, "↑", "icon tiny", i === 0, ` aria-label="Move up"`)}${btn("ord-down", i, "↓", "icon tiny", i === o.length - 1, ` aria-label="Move down"`)}${btn("ord-del", i, "×", "icon tiny danger", false, ` aria-label="Remove from turn order"`)}</span>` : ""}
      </li>`;
  }).join("");
  let extra = "";
  if (dm) {
    const inO = new Set(o.map(e => e.k + ":" + e.id));
    const missing = Object.entries(net.players).filter(([id, p]) => p && p.cls && !(net.kicked || {})[id] && !inO.has("p:" + id)).map(([id, p]) => btn("ord-add", "p:" + id, "+ " + esc(p.name || "Player"), "tiny"))
      .concat(Object.entries(net.enemies).filter(([id, en]) => en && !en.down && !inO.has("e:" + id)).map(([id, en]) => btn("ord-add", "e:" + id, "+ " + esc(en.name), "tiny")));
    extra = `<div class="actions">${btn("dm-build", null, "Sort by initiative", "tiny primary")}${btn("dm-end-combat", null, "Clear turn order", "tiny")}</div>
        ${missing.length ? `<div class="label">Not in the turn order</div><div class="save-grid">${missing.join("")}${missing.length > 1 ? btn("ord-add-all", null, "Add everyone", "tiny primary") : ""}</div>` : ""}
        ${o.length ? `<p class="small muted" style="margin:0">Type anyone's initiative in their box and press Enter, for example a roll made with real dice. Then Sort by initiative.</p>` : ""}`;
  }
  return `<div class="panel-head"><h2>Turn order</h2><span class="sub">Round <span class="num">${round}</span>${o.length ? ` · ${esc(entryName(o[t]))}'s turn` : ""}</span></div>
      ${o.length ? `<ol class="order">${rows}</ol>` : `<p class="empty">${dm ? "Have everyone roll initiative, add your enemies and roll theirs, then sort by initiative. For rolls made with real dice, add people below and type their numbers." : "No turn order yet. Roll initiative from your abilities panel when the DM asks."}</p>`}
      ${!dm && myTurn() ? `<p class="small" style="margin:0"><b>It's your turn.</b> Press End turn when you're done.</p>` : ""}
      ${extra}`;
}

export function renderPartyBlock() {
  const ps = Object.entries(net.players).filter(([id, p]) => p && p.cls && !(net.kicked || {})[id]).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name)));
  const cards = ps.map(([id, p]) => {
    const ac = p.ac || {}, dth = p.death || {};
    let st = "";
    if (p.hp <= 0) st = dth.f >= 3 ? `<span class="otag dead">dead</span>` : dth.s >= 3 ? `<span class="otag">stable</span>` : `<span class="otag down">down · ${dth.s | 0} saved · ${dth.f | 0} failed</span>`;
    return `<div class="pc${p.online ? "" : " off"}${isDM() && ui.pAdj === id ? " editing" : ""}">
        <div class="pc-head"><i class="dot${p.online ? " on" : ""}" title="${p.online ? "Online" : "Offline"}"></i><b>${esc(p.name || "Unnamed")}</b><span class="small muted">${esc((CLASSES[p.cls] || {}).name || "")}${id === net.uid ? " · you" : ""}</span>${st}</div>
        ${mbar("HP", p.hp | 0, p.hpMax | 0, "hp")}${mbar("Prayer", p.pp | 0, p.ppMax | 0, "pray")}${mbar("Special", p.spec | 0, 100, "spec")}
        <div class="small muted">AC <span class="num">${ac.melee}/${ac.ranged}/${ac.magic}</span> · ${p.speed} ft${p.exh ? ` · exhaustion ${p.exh}` : ""}${p.init !== null && p.init !== undefined ? ` · init ${p.init}` : ""}</div>
        ${p.prayers ? `<div class="small">Praying: ${esc(Object.values(p.prayers).join(", "))}</div>` : ""}
        ${isDM() && ui.pAdj === id ? renderPlayerAdjust(id, p) : ""}
        ${isDM() && net.adjPending && net.adjPending[id] ? `<div class="small" style="color:var(--spec)">${Object.keys(net.adjPending[id]).length} change waiting for ${esc(p.name || "them")} to come back online</div>` : ""}
        ${isDM() && id !== net.uid ? `<div class="actions">${ui.pAdj === id ? "" : btn("p-adj", id, "Adjust", "tiny")}${btn("kick", id, ui.kickArm === id ? "Click again to remove" : "Remove from session", "tiny danger")}</div>` : ""}
      </div>`;
  }).join("");
  const gone = isDM() ? Object.entries(net.kicked || {}) : [];
  return `<div class="panel-head"><h2>Party</h2><span class="sub">${ps.filter(([, p]) => p.online).length} online</span></div>
      <div class="party">${cards || `<p class="empty">No one has joined yet.</p>`}</div>
      ${gone.length ? `<div class="kicked-list"><span class="small muted">Removed:</span> ${gone.map(([id, k]) => `<span class="small">${esc((k && k.name) || "Unnamed")}</span> ${btn("unkick", id, "Let back in", "tiny")}`).join(" ")}</div>` : ""}`;
}

// DM editor for one player's numbers. Sends only what changed; the player's page applies it.
function renderPlayerAdjust(id, p) {
  const dr = ui.pDraft || {};
  const f = (k, label, w, extra) => `<label class="small">${label} <input type="text" inputmode="numeric" id="pa-${k}" data-padj="${k}" value="${esc(dr[k] === undefined || dr[k] === null ? "" : dr[k])}" aria-label="${label}" style="width:${w}">${extra || ""}</label>`;
  const down = (p.hp | 0) <= 0 || (p.death || {}).s || (p.death || {}).f;
  return `<div class="en-editor p-adjust">
      <div class="act-row">${f("amt", "Amount", "3.5em")}${btn("p-hp", id + "~dmg", "Damage", "tiny")}${btn("p-hp", id + "~heal", "Heal", "tiny")}<span class="small muted">applies straight away</span></div>
      <div class="act-row">${f("init", "Initiative", "3.5em")}${f("hp", "HP", "3.5em", `<span class="muted">/ ${p.hpMax | 0}</span>`)}${f("pp", "Prayer", "3.5em", `<span class="muted">/ ${p.ppMax | 0}</span>`)}${f("spec", "Special %", "3.5em")}${f("exh", "Exhaustion", "2.5em")}</div>
      ${down ? `<div class="act-row">${f("ds", "Death saves passed", "2.5em")}${f("df", "failed", "2.5em")}</div>` : ""}
      <p class="small muted" style="margin:0">For rolls made with real dice, or to fix a mistake. Leave initiative blank to clear it.</p>
      <div class="actions">${btn("p-adj-save", id, "Save changes", "tiny primary")}${btn("p-adj-cancel", null, "Close", "tiny")}</div>
    </div>`;
}

export function renderFeedBlock(dm) {
  let items = net.log.slice();
  if (dm) items = items.concat(Object.entries((net.dm && net.dm.log) || {}).map(([id, e]) => Object.assign({ id, secret: true }, e)));
  items.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const li = items.slice(0, 80).map(e => `<li class="${e.secret ? "secret" : ""}"><span class="t">${e.ts ? new Date(e.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}</span><span><b>${esc(e.name || "")}</b>${e.secret ? ` <span class="otag">only you</span>` : ""} ${logText(e.text || "")}</span></li>`).join("");
  return `<div class="panel-head"><h2>Table feed</h2>${dm ? btn("dm-clear-feed", null, "Clear feed", "tiny danger") : `<span class="sub">Everyone's rolls and actions</span>`}</div>
      <ul class="log feed">${li || `<li class="empty">Nothing yet.</li>`}</ul>`;
}

export function renderTable() {
  return `<section class="table-grid" aria-label="Session ${esc(net.code)}">
      <div class="panel">${renderOrderBlock(false)}${renderPartyBlock()}</div>
      <div class="panel">${renderFeedBlock(false)}</div>
    </section>`;
}
