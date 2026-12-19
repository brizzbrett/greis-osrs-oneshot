// Live sessions (Firebase via net.js): rooms, turn order, the shared feed, enemies, priest buffs.
import { STANDALONE, clamp, toInt } from "./util.js";
import { CLASSES } from "./data.js";
import { history, log, snapshot, state, ui } from "./state.js";
import { persist } from "./save.js";
import { activePrayers, monsterDrain, monsterPp } from "./bestiary.js";
import { acTotal, hpMax, ppMax, speed } from "./derived.js";
import { toast } from "./ui.js";
import { render } from "./render/page.js";

const ROOM_KEY = "greis-room";
export const net = {
  api: null, uid: null, code: null, role: null, status: STANDALONE ? "connecting" : "off", error: "",
  meta: null, players: {}, log: [], enemies: {}, dm: {}, buffs: {},
  lastPub: "", pubT: null, renderT: null, lastTurnId: null
};
export const inRoom = () => !!(net.api && net.code);
export const isDM = () => inRoom() && net.role === "dm";
export const readRoom = () => { try { return JSON.parse(localStorage.getItem(ROOM_KEY) || "null"); } catch (e) { return null; } };
const saveRoom = () => { try { localStorage.setItem(ROOM_KEY, JSON.stringify({ code: net.code, role: net.role })); } catch (e) {} };
const clearRoom = () => { try { localStorage.removeItem(ROOM_KEY); } catch (e) {} };
const myName = () => state.name || (state.cls ? CLASSES[state.cls].name : "Someone");
function scheduleRender() { clearTimeout(net.renderT); net.renderT = setTimeout(render, 40); }
export function pushShared(text, secret) {
  if (!inRoom()) return;
  const entry = { name: isDM() ? "DM" : myName(), text: String(text).slice(0, 400) };
  (secret ? net.api.pushDmLog(entry) : net.api.pushLog(entry)).catch(() => {});
}
export const turnOrder = () => {
  const o = net.meta && net.meta.order;
  return Array.isArray(o) ? o.filter(Boolean) : o ? Object.values(o) : [];
};
export const currentEntry = () => turnOrder()[(net.meta && net.meta.turn) | 0] || null;
export const myTurn = () => { const c = currentEntry(); return !!c && c.k === "p" && c.id === net.uid; };
export const enemyPub = id => (net.enemies || {})[id] || null;
export const targetEnemy = () => (inRoom() && ui.target ? enemyPub(ui.target) : null);
export const vsTarget = () => { const t = targetEnemy(); return t ? ` vs ${t.name}` : ""; };
// Prayers a priest is keeping up on this player
export const buffPrayers = () => inRoom()
  ? Object.values(net.buffs || {}).filter(b => b && (!b.from || (net.players || {})[b.from])).flatMap(b => (b && b.prayers ? Object.values(b.prayers) : []).map(n => ({ n, from: (b && b.fromName) || "an ally" })))
  : [];
export const hasPrayer = n => state.prayersOn.includes(n) || buffPrayers().some(x => x.n === n);
export function entryName(e) {
  if (!e) return "";
  if (e.k === "p") { const p = net.players[e.id]; return p ? (p.name || (CLASSES[p.cls] || {}).name || "Player") : "(left)"; }
  const en = enemyPub(e.id);
  return en ? en.name : "(removed)";
}
export function advanceTurn() {
  const o = turnOrder();
  if (!o.length || !net.meta) return;
  let t = net.meta.turn | 0, round = net.meta.round || 1;
  for (let i = 0; i < o.length; i++) {
    t += 1;
    if (t >= o.length) { t = 0; round += 1; }
    const en = o[t].k === "e" ? enemyPub(o[t].id) : null;
    if (!(en && en.down)) break;
  }
  net.api.setTurn(t, round, o[t].id).catch(() => toast("Couldn't update the turn"));
}
function summary() {
  return {
    name: state.name || "", cls: state.cls, hp: state.hp, hpMax: hpMax(), pp: state.pp, ppMax: ppMax(),
    spec: state.spec, exh: state.exh | 0,
    ac: { melee: acTotal("melee"), ranged: acTotal("ranged"), magic: acTotal("magic") }, speed: speed(),
    death: state.death || { s: 0, f: 0 }, init: state.init === undefined ? null : state.init,
    prayers: state.prayersOn.slice(), weapon: state.weapon || ""
  };
}
function buffMap() {
  const m = {};
  for (const a of state.allyPrayers || []) if (a.uid) (m[a.uid] = m[a.uid] || []).push(a.n);
  return m;
}
export function schedulePublish() { clearTimeout(net.pubT); net.pubT = setTimeout(publishNow, 300); }
function publishNow() {
  if (!inRoom() || isDM()) return;
  if (!state.cls) {
    if (net.lastPub !== "none") { net.lastPub = "none"; net.api.removePlayer().catch(() => {}); }
    return;
  }
  const key = JSON.stringify(summary());
  if (key !== net.lastPub) {
    net.lastPub = key;
    net.api.publishPlayer(JSON.parse(key)).catch(() => toast("Couldn't reach the session"));
  }
  net.api.syncBuffs(buffMap(), myName()).catch(() => {});
}
export async function openRoom(raw, role, quiet) {
  if (!net.api) { toast("Still connecting to the session server"); return; }
  let code = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
  if (/^\d{4}$/.test(code)) code = "GREI-" + code;
  // Every way out redraws the page, and a saved room that no longer works is forgotten
  if (!/^GREI-\d{4}$/.test(code)) {
    if (quiet) clearRoom(); else toast("Room codes look like GREI-4821");
    render(); return;
  }
  let ok = false;
  try { ok = await net.api.exists(code); } catch (e) { toast("Couldn't reach the session server"); render(); return; }
  if (!ok) { toast(`There's no session called ${code}`); if (quiet) clearRoom(); render(); return; }
  if (role !== "dm" && await net.api.isKicked(code)) { toast(`The DM removed you from ${code}`); clearRoom(); render(); return; }
  let roomMeta = null;
  try { roomMeta = await net.api.roomMeta(code); } catch (e) {}
  if (roomMeta && roomMeta.closed) {
    const next = await net.api.forwardFor(code);
    if (next && next !== code) { toast(`The DM moved the session to ${next}`); return openRoom(next, role === "dm" ? "player" : role, true); }
    toast(`${code} has moved to a new code. Ask the DM for it.`); clearRoom(); render(); return;
  }
  Object.assign(net, { code, role, meta: null, players: {}, log: [], enemies: {}, dm: {}, buffs: {}, kicked: {}, lastPub: "", lastTurnId: null });
  saveRoom();
  net.api.open(code, {
    meta: v => {
      net.meta = v || {};
      if (net.role === "dm" && v && v.dm !== net.uid) { net.role = "player"; saveRoom(); publishNow(); }
      const c = currentEntry(), id = c ? c.k + c.id : null;
      if (id !== net.lastTurnId) {
        // If the DM hands a turn back that you already ended, say so and let you end it again
        const key = `${net.meta.round || 1}:${net.meta.turn | 0}`;
        const handedBack = myTurn() && net.lastEnded === key;
        net.lastTurnId = id;
        net.endedKey = null;
        if (myTurn()) toast(handedBack ? "The DM gave you your turn back. Use Undo if your End turn needs reversing." : "It's your turn");
      }
      scheduleRender();
    },
    players: v => { net.players = v || {}; scheduleRender(); },
    log: v => { net.log = Object.entries(v || {}).map(([id, e]) => Object.assign({ id }, e)); scheduleRender(); },
    enemies: v => { net.enemies = v || {}; if (ui.target && !net.enemies[ui.target]) ui.target = ""; scheduleRender(); },
    buffs: v => { net.buffs = v || {}; scheduleRender(); },
    dm: role === "dm" ? v => { net.dm = v || {}; scheduleRender(); } : null,
    kickedList: role === "dm" ? v => { net.kicked = v || {}; scheduleRender(); } : null,
    kicked: role !== "dm" ? gone => { if (gone && net.code === code) kickedOut(); } : null,
    adjust: role !== "dm" ? v => { if (net.code === code) applyAdjust(v); } : null,
    adjustAll: role === "dm" ? v => { net.adjPending = v || {}; scheduleRender(); } : null,
    forward: role !== "dm" ? next => {
      if (net.code !== code || next === code) return;
      net.api.dropPresence();
      toast(`The DM moved the session to ${next}`);
      openRoom(next, "player", true);
    } : null,
    error: () => {}
  });
  if (role === "player") publishNow();
  if (!quiet) toast(role === "dm" ? `Session ${code} is open. Share the code with your players.` : `Joined ${code}`);
  ui.sessOpen = false;
  render();
}
// A change the DM made to this player's sheet. Logged to the table feed so everyone can see what changed.
function applyAdjust(v) {
  if (!v || !state.cls) return;
  net.adjDone = net.adjDone || new Set();
  const list = Object.entries(v).filter(([id]) => !net.adjDone.has(id)).sort((a, b) => ((a[1] || {}).ts || 0) - ((b[1] || {}).ts || 0));
  if (!list.length) return;
  snapshot();
  const msgs = [], num = (x, lo, hi) => clamp(toInt(x), lo, hi);
  for (const [aid, a] of list) {
    net.adjDone.add(aid);
    const s = (a && a.set) || {};
    if ("init" in s) {
      const before = state.init;
      state.init = s.init === null || s.init === "" ? null : num(s.init, -20, 99);
      msgs.push(`initiative ${before === null || before === undefined ? "–" : before} → ${state.init === null ? "–" : state.init}`);
    }
    if ("hp" in s) { const b = state.hp; state.hp = num(s.hp, 0, 999); msgs.push(`HP ${b} → ${state.hp}`); }
    if ("hpDelta" in s) {
      const b = state.hp, dl = toInt(s.hpDelta);
      state.hp = dl < 0 ? Math.max(0, b + dl) : clamp(b + dl, 0, Math.max(hpMax(), b));
      msgs.push(`${dl < 0 ? `${-dl} damage` : `healed ${dl}`} (HP ${b} → ${state.hp})`);
    }
    if ("pp" in s) { const b = state.pp; state.pp = num(s.pp, 0, 999); msgs.push(`prayer ${b} → ${state.pp}`); }
    if ("spec" in s) { const b = state.spec; state.spec = num(s.spec, 0, 100); msgs.push(`special ${b}% → ${state.spec}%`); }
    if ("exh" in s) { const b = state.exh | 0; state.exh = num(s.exh, 0, 6); msgs.push(`exhaustion ${b} → ${state.exh}`); }
    if (s.death && typeof s.death === "object") {
      state.death = { s: num(s.death.s, 0, 3), f: num(s.death.f, 0, 3) };
      msgs.push(`death saves ${state.death.s} passed, ${state.death.f} failed`);
    }
    net.api.clearAdjust(aid).catch(() => {});
  }
  if (!msgs.length) { history.pop(); return; }
  log(`DM adjustment: ${msgs.join(", ")}`);
  persist();
  render();
  toast(`The DM updated your sheet: ${msgs.join(", ")}`);
}

function kickedOut() {
  const code = net.code;
  net.api.dropPresence();
  net.api.close();
  Object.assign(net, { code: null, role: null, meta: null, players: {}, log: [], enemies: {}, dm: {}, buffs: {}, kicked: {}, lastPub: "" });
  clearRoom();
  ui.sessOpen = false; ui.target = "";
  toast(`The DM removed you from ${code}`);
  render();
}
export function leaveRoom() {
  if (!inRoom()) return;
  const code = net.code;
  if (!isDM()) { net.api.syncBuffs({}, myName()).catch(() => {}); net.api.removePlayer().catch(() => {}); }
  net.api.close();
  Object.assign(net, { code: null, role: null, meta: null, players: {}, log: [], enemies: {}, dm: {}, buffs: {}, lastPub: "" });
  clearRoom();
  ui.sessOpen = false; ui.target = "";
  toast(`Left ${code}`);
  render();
}
export function moveOrder(i, dir) {
  if (!isDM()) return;
  const o = turnOrder().slice(), j = i + dir;
  if (j < 0 || j >= o.length) return;
  const cur = o[net.meta.turn | 0];
  [o[i], o[j]] = [o[j], o[i]];
  net.api.setMeta({ order: o, turn: Math.max(0, o.indexOf(cur)), turnId: cur ? cur.id : null });
}
// DM typed an initiative into the turn order. Enemies are the DM's to change; a player's goes to their page.
export function setOrderInit(key, raw) {
  if (!isDM()) return;
  const [k, id] = String(key).split(":"), v = String(raw).trim();
  if (v !== "" && !/^-?\d+$/.test(v)) { toast("Initiative should be a whole number"); render(); return; }
  const n = v === "" ? null : clamp(parseInt(v, 10), -20, 99);
  if (k === "e") {
    const en = enemyPub(id);
    if (!en || en.init === n) return;
    net.api.patchEnemy(id, { init: n }, null);
    pushShared(`${en.name} initiative ${n === null ? "cleared" : n} (typed by the DM)`, true);
  } else {
    const p = (net.players || {})[id];
    if (!p || p.init === n) return;
    net.api.adjustPlayer(id, { init: n }).then(() => toast(`Initiative ${n === null ? "cleared" : n} sent to ${p.name || "them"}`)).catch(() => toast("Couldn't send that. The database rules need the update for DM adjustments"));
  }
}
// DM ends an enemy's turn: its prayers drain like a player's, and they drop when it can't pay
export function enemyEndTurn(id) {
  const en = enemyPub(id), pv = ((net.dm && net.dm.enemies) || {})[id];
  if (!en || !pv || en.down) return;
  const drain = monsterDrain(pv), priv = {}, notes = [];
  if (drain) {
    const pp = monsterPp(pv);
    if (pp >= drain) { priv.pp = pp - drain; notes.push(`−${drain} prayer (${pp - drain} left)`); }
    else { priv.pp = 0; priv.prayers = null; pushShared(`${en.name} is out of prayer, prayers off`, true); }
  }
  let pub = null;
  if (activePrayers(pv).includes("Rapid Regeneration") && (pv.hp | 0) < (pv.hpMax | 0)) {
    priv.hp = clamp((pv.hp | 0) + 5, 0, pv.hpMax | 0);
    pub = { bloodied: priv.hp <= (pv.hpMax | 0) / 2 };
    notes.push(`+5 HP regen (${priv.hp}/${pv.hpMax})`);
  }
  if (!Object.keys(priv).length) return;
  net.api.patchEnemy(id, pub, priv);
  if (notes.length) pushShared(`${en.name} end of turn: ${notes.join(", ")}`, true);
}
export function setEnemyPp(id, raw) {
  const pv = ((net.dm && net.dm.enemies) || {})[id], v = parseInt(raw, 10);
  if (!isDM() || !pv || !Number.isFinite(v)) { render(); return; }
  net.api.patchEnemy(id, null, { pp: clamp(v, 0, 999) });
}
export function hurtEnemy(id, delta) {
  const en = enemyPub(id), pv = ((net.dm && net.dm.enemies) || {})[id];
  if (!isDM() || !en || !pv) return;
  const hp = clamp((pv.hp | 0) + delta, 0, pv.hpMax | 0);
  const bloodied = hp > 0 && hp <= (pv.hpMax | 0) / 2, down = hp <= 0;
  net.api.patchEnemy(id, { bloodied, down }, { hp });
  pushShared(`${en.name} ${delta < 0 ? `took ${-delta}` : `healed ${delta}`} (${hp}/${pv.hpMax})`, true);
  if (down && !en.down) pushShared(`${en.name} is down`);
  else if (bloodied && !en.bloodied) pushShared(`${en.name} is bloodied`);
}
