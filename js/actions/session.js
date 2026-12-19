// Session and DM actions: rooms, turn order, players, enemies, bestiary.
import { clamp, fmt, toInt } from "../util.js";
import { PRAYERS } from "../data.js";
import { mutate, state, ui } from "../state.js";
import { advanceTurn, currentEntry, enemyEndTurn, enemyPub, entryName, hurtEnemy, isDM, leaveRoom, moveOrder, net, openRoom, pushShared, turnOrder } from "../session.js";
import { AMT_RE, STAT_KEYS, activePrayers, bestiary, bestiaryCsv, cleanActions, cleanPreset, downloadText, draftFrom, importPresets, monsterPp, monsterPrayers, monsterSpells, parseAc, readStats, rollAmt, saveBestiary, setBestiary, spawnPreset, statCards } from "../bestiary.js";
import { d, rollDice } from "../derived.js";
import { toast } from "../ui.js";
import { render } from "../render/page.js";

export const sessionHandlers = {
  "session": () => { ui.sessOpen = !ui.sessOpen; ui.restOpen = false; render(); },
  "join": () => openRoom(ui.joinCode, "player"),
  "dm-start": async () => {
    if (!net.api) { toast("Still connecting to the session server"); return; }
    try { const code = await net.api.createRoom(); await openRoom(code, "dm"); }
    catch (e) { toast("Couldn't start a session. Check your connection."); }
  },
  "leave": () => leaveRoom(),
  "new-code": async () => {
    if (!isDM() || ui.moving) return;
    if (!ui.newCodeArm) { ui.newCodeArm = true; render(); setTimeout(() => { if (ui.newCodeArm) { ui.newCodeArm = false; render(); } }, 4000); return; }
    ui.newCodeArm = false; ui.moving = true; render();
    const kicked = net.kicked || {};
    const playerIds = Object.keys(net.players || {}).filter(id => !kicked[id] && id !== net.uid);
    const log = Object.fromEntries((net.log || []).map(e => { const { id, ...rest } = e; return [id, rest]; }));
    const old = net.code;
    try {
      const next = await net.api.moveRoom({ meta: net.meta, log, enemies: net.enemies, dm: net.dm, kicked }, playerIds);
      await openRoom(next, "dm", true);
      pushShared(`The DM moved the session from ${old} to a new code`, false);
      toast(`New code ${next}. Everyone still here was moved; ${old} no longer works.`);
    } catch (e) {
      toast("Couldn't change the code. The database rules need the update that allows moving rooms");
    }
    ui.moving = false; render();
  },
  "copy-link": () => {
    const link = `${location.origin}${location.pathname}?room=${net.code}`;
    try { navigator.clipboard.writeText(link).then(() => toast("Invite link copied"), () => toast(link)); }
    catch (e) { toast(link); }
  },
  "dm-next": () => {
    if (!isDM()) return;
    const c = currentEntry();
    if (c && c.k === "e") enemyEndTurn(c.id);
    advanceTurn();
  },
  "dm-prev": () => {
    const o = turnOrder();
    if (!isDM() || !o.length || !net.meta) return;
    let t = (net.meta.turn | 0) - 1, round = net.meta.round || 1;
    if (t < 0) {
      if (round <= 1) { toast("Already at the start of round 1"); return; }
      t = o.length - 1; round -= 1;
    }
    net.api.setMeta({ turn: t, round, turnId: o[t].id })
      .then(() => pushShared(`moved the turn back to ${entryName(o[t])} (round ${round})`))
      .catch(() => toast("Couldn't move the turn back"));
  },
  "dm-build": () => {
    if (!isDM()) return;
    const kicked = net.kicked || {}, seen = new Set(), list = [];
    const initOf = (k, id) => { const x = k === "p" ? net.players[id] : net.enemies[id]; return x && x.init !== null && x.init !== undefined ? x.init : null; };
    const add = (k, id) => { if (seen.has(k + id)) return; seen.add(k + id); list.push({ k, id, init: initOf(k, id), pl: k === "p" ? 1 : 0, at: list.length }); };
    for (const e of turnOrder()) if (e.k === "p" ? net.players[e.id] && !kicked[e.id] : net.enemies[e.id] && !net.enemies[e.id].down) add(e.k, e.id);
    for (const [id, p] of Object.entries(net.players)) if (p && p.cls && !kicked[id] && initOf("p", id) !== null) add("p", id);
    for (const [id, en] of Object.entries(net.enemies)) if (en && !en.down && initOf("e", id) !== null) add("e", id);
    if (!list.length) { toast("Nobody has an initiative yet. Roll or type one first"); return; }
    // Highest first; ties go to players; anyone without a number stays at the bottom in the order they were
    list.sort((a, b) => (a.init === null) - (b.init === null) || (b.init || 0) - (a.init || 0) || b.pl - a.pl || a.at - b.at);
    const o = list.map(({ k, id }) => ({ k, id }));
    net.api.setMeta({ order: o, turn: 0, round: 1, turnId: o[0].id }).then(() => pushShared(`Turn order: ${o.map(entryName).join(", ")}`));
  },
  "dm-end-combat": () => { if (isDM()) net.api.setMeta({ order: null, turn: 0, round: 1, turnId: null }); },
  "ord-add": arg => {
    if (!isDM()) return;
    const [k, id] = String(arg).split(":");
    const o = turnOrder().concat([{ k, id }]);
    net.api.setMeta({ order: o, turnId: (o[(net.meta && net.meta.turn) | 0] || {}).id || null });
  },
  "ord-add-all": () => {
    if (!isDM()) return;
    const o = turnOrder().slice(), inO = new Set(o.map(e => e.k + ":" + e.id));
    for (const [id, p] of Object.entries(net.players)) if (p && p.cls && !(net.kicked || {})[id] && !inO.has("p:" + id)) o.push({ k: "p", id });
    for (const [id, en] of Object.entries(net.enemies)) if (en && !en.down && !inO.has("e:" + id)) o.push({ k: "e", id });
    net.api.setMeta({ order: o, turnId: (o[(net.meta && net.meta.turn) | 0] || {}).id || null });
  },
  "ord-up": arg => moveOrder(toInt(arg), -1),
  "ord-down": arg => moveOrder(toInt(arg), 1),
  "kick": id => {
    if (!isDM() || !id || id === net.uid) return;
    if (ui.kickArm !== id) { ui.kickArm = id; render(); setTimeout(() => { if (ui.kickArm === id) { ui.kickArm = null; render(); } }, 4000); return; }
    ui.kickArm = null;
    const name = ((net.players || {})[id] || {}).name || "Unnamed";
    // Take them out of the turn order first, keeping the current turn where it is
    const o = turnOrder().slice(), i = o.findIndex(e => e.k === "p" && e.id === id);
    if (i >= 0) {
      let t = (net.meta && net.meta.turn) | 0;
      o.splice(i, 1);
      if (i < t) t -= 1;
      if (t >= o.length) t = 0;
      net.api.setMeta({ order: o.length ? o : null, turn: t, turnId: o[t] ? o[t].id : null });
    }
    net.api.kick(id, name)
      .then(() => { pushShared(`Removed ${name} from the session`, true); toast(`Removed ${name}`); })
      .catch(() => toast("Couldn't remove them. The database rules need the update that allows removing players"));
    render();
  },
  "unkick": id => {
    if (!isDM()) return;
    const name = ((net.kicked || {})[id] || {}).name || "They";
    net.api.unkick(id).then(() => toast(`${name} can join again with the room code`)).catch(() => toast("Couldn't do that. Check the database rules"));
  },
  "p-adj": id => {
    const p = (net.players || {})[id];
    if (!isDM() || !p) return;
    const d0 = { init: p.init === null || p.init === undefined ? "" : String(p.init), hp: String(p.hp | 0), pp: String(p.pp | 0), spec: String(p.spec | 0), exh: String(p.exh | 0), ds: String((p.death || {}).s | 0), df: String((p.death || {}).f | 0) };
    ui.pAdj = id; ui.pDraft = Object.assign({ amt: ui.pDraft && ui.pDraft.amt || "" }, d0, { orig: d0 });
    render();
  },
  "p-adj-cancel": () => { ui.pAdj = null; ui.pDraft = null; render(); },
  "p-hp": arg => {
    const [id, how] = String(arg).split("~"), dr = ui.pDraft, p = (net.players || {})[id];
    if (!isDM() || !dr || !p) return;
    const n = toInt(dr.amt);
    if (!(n > 0)) { toast("Type an amount first"); return; }
    net.api.adjustPlayer(id, { hpDelta: how === "dmg" ? -n : n }).then(() => toast(`${how === "dmg" ? `${n} damage` : `Healed ${n}`} sent to ${p.name || "them"}`)).catch(() => toast("Couldn't send that. The database rules need the update for DM adjustments"));
    const hp = how === "dmg" ? Math.max(0, toInt(dr.hp) - n) : Math.min(Math.max(p.hpMax | 0, toInt(dr.hp)), toInt(dr.hp) + n);
    dr.hp = dr.orig.hp = String(hp);
    render();
  },
  "p-adj-save": id => {
    const dr = ui.pDraft, p = (net.players || {})[id];
    if (!isDM() || !dr || !p) return;
    const set = {}, o = dr.orig, bad = [];
    const whole = (k, label) => { const v = String(dr[k]).trim(); if (v === o[k]) return undefined; if (!/^-?\d+$/.test(v)) { bad.push(`${label} should be a whole number`); return undefined; } return parseInt(v, 10); };
    const initV = String(dr.init).trim();
    if (initV !== o.init) { if (initV === "") set.init = null; else if (/^-?\d+$/.test(initV)) set.init = parseInt(initV, 10); else bad.push("Initiative should be a whole number"); }
    for (const [k, label] of [["hp", "HP"], ["pp", "Prayer"], ["spec", "Special"], ["exh", "Exhaustion"]]) { const v = whole(k, label); if (v !== undefined) set[k] = v; }
    if (String(dr.ds).trim() !== o.ds || String(dr.df).trim() !== o.df) set.death = { s: toInt(dr.ds), f: toInt(dr.df) };
    if (bad.length) { toast(bad[0]); return; }
    if (!Object.keys(set).length) { toast("Nothing changed"); ui.pAdj = null; ui.pDraft = null; render(); return; }
    net.api.adjustPlayer(id, set).then(() => toast(`Sent to ${p.name || "them"}`)).catch(() => toast("Couldn't send that. The database rules need the update for DM adjustments"));
    ui.pAdj = null; ui.pDraft = null;
    render();
  },
  "init-set": () => {
    const v = String(ui.initIn || "").trim();
    if (!/^-?\d+$/.test(v)) { toast("Type the number you rolled, with your bonus added"); return; }
    const n = clamp(parseInt(v, 10), -20, 99);
    mutate(() => { state.init = n; state.lastRoll = { label: "Initiative", detail: "rolled at the table =", total: n }; return `Initiative ${n} (rolled at the table)`; });
    ui.initIn = "";
    toast(`Initiative: ${n}`);
  },
  "ord-del": arg => {
    if (!isDM()) return;
    const i = toInt(arg), o = turnOrder().slice();
    let t = (net.meta && net.meta.turn) | 0;
    o.splice(i, 1);
    if (i < t) t -= 1;
    if (t >= o.length) t = 0;
    net.api.setMeta({ order: o.length ? o : null, turn: t, turnId: o[t] ? o[t].id : null });
  },
  "en-add": () => {
    if (!isDM()) return;
    const name = ui.enName.trim();
    if (!name) { toast("Name the enemy first"); return; }
    const hp = Math.max(1, ui.enHp | 0), n = clamp(ui.enCount | 0 || 1, 1, 12);
    const ac = parseAc(ui.enAc);
    if (ac === undefined) { toast("AC needs to be a number, or melee/ranged/magic like 12/12/9"); return; }
    for (let i = 1; i <= n; i++) {
      net.api.setEnemy(net.api.newId(), { name: n > 1 ? `${name} ${i}` : name, bloodied: false, down: false },
        { hp, hpMax: hp, ac, initBonus: ui.enInit | 0 });
    }
    ui.enName = "";
    render();
  },
  "en-dmg": arg => hurtEnemy(arg, -Math.max(0, ui.eAmt | 0)),
  "en-heal": arg => hurtEnemy(arg, Math.max(0, ui.eAmt | 0)),
  "en-bloody": arg => {
    const en = enemyPub(arg);
    if (!isDM() || !en) return;
    net.api.patchEnemy(arg, { bloodied: !en.bloodied }, null);
    if (!en.bloodied) pushShared(`${en.name} is bloodied`);
  },
  "en-init": arg => {
    const en = enemyPub(arg), pv = ((net.dm && net.dm.enemies) || {})[arg] || {};
    if (!isDM() || !en) return;
    const r = d(20), total = r + (pv.initBonus | 0);
    net.api.patchEnemy(arg, { init: total }, null);
    pushShared(`${en.name} initiative ${total} (d20 ${r}${fmt(pv.initBonus | 0)})`, true);
  },
  "en-del": arg => {
    if (!isDM()) return;
    const i = turnOrder().findIndex(e => e.k === "e" && e.id === arg);
    if (i >= 0) sessionHandlers["ord-del"](i);
    net.api.removeEnemy(arg);
  },
  "dm-dice": arg => {
    const s = toInt(arg), n = clamp(ui.dmN | 0 || 1, 1, 20), m = ui.dmMod | 0;
    const rolls = Array.from({ length: n }, () => d(s)), total = rolls.reduce((a, b) => a + b, 0) + m;
    const expr = `${n}d${s}${m ? fmt(m) : ""}`;
    ui.dmLast = { label: `${ui.dmSecret ? "Secret " : ""}${expr}`, detail: rolls.join(" + ") + (m ? " " + fmt(m) : "") + " =", total };
    pushShared(`rolled ${expr}: ${total} [${rolls.join(", ")}]`, ui.dmSecret);
    render();
  },
  "dm-clear-feed": () => { if (isDM()) net.api.clearLog().catch(() => {}); },
  "en-atk": arg => {
    const en = enemyPub(arg), pv = ((net.dm && net.dm.enemies) || {})[arg] || {};
    if (!isDM() || !en || pv.atk === null || pv.atk === undefined) return;
    const r = d(20), hit = r + (pv.atk | 0);
    const dmg = pv.dmg ? rollDice(pv.dmg, r === 20) : null;
    const nat = r === 20 ? " (nat 20! damage dice doubled)" : r === 1 ? " (nat 1)" : "";
    const dmgTxt = dmg ? `, ${dmg.total} damage [${dmg.expr}: ${dmg.rolls.join("+")}${dmg.flat ? fmt(dmg.flat) : ""}]` : "";
    ui.dmLast = { label: `${en.name} attacks`, detail: `${hit} to hit${nat} [d20 ${r}${fmt(pv.atk | 0)}]${dmg ? " · damage" : ""} =`, total: dmg ? dmg.total : hit };
    pushShared(`${en.name} attacks: ${hit} to hit${nat} [d20 ${r}${fmt(pv.atk | 0)}]${dmgTxt}`, ui.dmSecret);
    render();
  },
  "statblock": name => {
    const url = statCards[name];
    if (!url) { toast("No stat block picture for that one. Load Grei's monsters again to get them"); return; }
    let dlg = document.getElementById("sb-dialog");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "sb-dialog";
      dlg.className = "sb-dialog";
      dlg.innerHTML = `<div class="sb-head"><b id="sb-title"></b><button type="button" class="btn tiny" id="sb-close">Close</button></div><p class="sb-note">D&amp;D reference only. HP, AC, stats, to-hit and damage bonuses come from Grei's sheets, and saves use his stats: DEX is AGI, CON is Attack, WIS is Magic, CHA is Prayer.</p><div class="sb-body"><img id="sb-img" alt=""></div>`;
      document.body.appendChild(dlg);
      dlg.querySelector("#sb-close").addEventListener("click", () => dlg.close());
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    }
    dlg.querySelector("#sb-title").textContent = name === "Delrith" ? "Delrith (Greater Demon)" : name;
    const img = dlg.querySelector("#sb-img");
    img.src = url; img.alt = `D&D stat block for ${name}`;
    dlg.showModal();
  },
  "en-edit": id => {
    const pv = ((net.dm && net.dm.enemies) || {})[id] || {}, en = enemyPub(id) || {};
    ui.enEdit = id;
    ui.enDraft = draftFrom({ name: en.name, hp: pv.hpMax, ac: pv.ac, init: pv.initBonus, magic: pv.magic, stats: pv.stats, actions: pv.actions, multi: pv.multi, atk: pv.atk, dmg: pv.dmg });
    render();
  },
  "best-edit": arg => {
    const p = bestiary[toInt(arg)];
    if (!p) return;
    ui.enEdit = "b:" + toInt(arg);
    ui.enDraft = draftFrom(p);
    render();
  },
  "en-edit-cancel": () => { ui.enEdit = null; ui.enDraft = null; render(); },
  "en-draft-add": () => { if (!ui.enDraft) return; ui.enDraft.actions.push({ n: "", k: "attack", hit: "+0", dmg: "1d6" }); render(); },
  "en-draft-del": arg => { if (!ui.enDraft) return; ui.enDraft.actions.splice(toInt(arg), 1); render(); },
  "en-edit-save": key => {
    const dr = ui.enDraft;
    if (!isDM() || !dr) return;
    const bad = [];
    const name = String(dr.name || "").trim().slice(0, 40);
    const hpMax = parseInt(dr.hpMax, 10), ac = parseAc(dr.ac);
    const stats = readStats(dr);
    let init = parseInt(String(dr.init || "0").replace("+", ""), 10);
    if (String(dr.init || "").trim() === "" && stats.agi !== undefined) init = Math.floor(stats.agi / 10);
    for (const [k, U] of STAT_KEYS) if (String(dr[k] || "").trim() !== "" && stats[k] === undefined) bad.push(`${U} should be a number like 20`);
    if (!name) bad.push("It needs a name");
    if (!(hpMax > 0)) bad.push("Max HP needs to be a number above 0");
    if (ac === undefined) bad.push("AC needs to be a number, or melee/ranged/magic like 12/12/9");
    if (!Number.isFinite(init)) bad.push("Init should look like +2");
    const magic = stats.mgc !== undefined ? stats.mgc : 0;
    dr.actions.forEach((a, i) => {
      const label = (a.n || "").trim() || `Action ${i + 1}`;
      if (!(a.n || "").trim()) bad.push(`${label} needs a name`);
      if (a.k === "attack" && !Number.isFinite(parseInt(String(a.hit || "").replace("+", ""), 10))) bad.push(`${label}: to hit should look like +5`);
      for (const k of ["dmg", "plus"]) {
        const v = String(a[k] || "").replace(/\s/g, "");
        if (v && !AMT_RE.test(v)) bad.push(`${label}: "${a[k]}" isn't dice like 1d8+3 or a number`);
      }
    });
    if (bad.length) { toast(bad[0]); return; }
    const actions = cleanActions(dr.actions.map(a => Object.assign({}, a, { hit: a.k === "attack" ? a.hit : null })));
    const multi = String(dr.multi || "").trim().slice(0, 200);
    if (String(key).startsWith("b:")) {
      const i = toInt(String(key).slice(2)), p = bestiary[i];
      if (!p) return;
      const clash = bestiary.findIndex((b, j) => j !== i && b.name.toLowerCase() === name.toLowerCase());
      if (clash >= 0) { toast(`There's already a ${bestiary[clash].name} in the bestiary`); return; }
      bestiary[i] = Object.assign({}, p, { name, hp: hpMax, ac, init, magic: magic || undefined, stats: Object.keys(stats).length ? stats : undefined, actions: actions.length ? actions : undefined, multi: multi || undefined, atk: null, dmg: "" });
      saveBestiary();
      toast(`Saved ${name}`);
    } else {
      const id = key, en = enemyPub(id), pv = ((net.dm && net.dm.enemies) || {})[id] || {};
      if (!en) return;
      // A full-health enemy stays at full health when its max HP changes
      const hp = (pv.hp | 0) >= (pv.hpMax | 0) ? hpMax : Math.min(pv.hp | 0, hpMax);
      const bloodied = hp > 0 && hp <= hpMax / 2, down = hp <= 0;
      net.api.patchEnemy(id, { name, bloodied, down }, { hp, hpMax, ac, initBonus: init, magic, stats: Object.keys(stats).length ? stats : null, actions: actions.length ? actions : null, multi, atk: null, dmg: "" });
      pushShared(`Changed ${name}${name !== en.name ? ` (was ${en.name})` : ""}`, true);
      toast("Saved");
    }
    ui.enEdit = null; ui.enDraft = null;
    render();
  },
  "en-cast": id => {
    const en = enemyPub(id), pv = ((net.dm && net.dm.enemies) || {})[id] || {};
    const list = monsterSpells(pv.magic);
    if (!isDM() || !en || !list.length) return;
    const sp = list.find(s => s.n === ui.enSpell[id]) || list.filter(s => s.d).pop() || list[list.length - 1];
    const m = Math.floor((pv.magic | 0) / 10), parts = [];
    let total = "", detail = "cast, see the feed";
    if (sp.d) {
      const adv = sp.n === "Magic Dart";
      const a = d(20), b = adv ? d(20) : null, r = adv ? Math.max(a, b) : a, hit = r + m;
      const dm = rollDice(sp.d, r === 20), dmg = dm.total + m;
      const nat = r === 20 ? " (nat 20! damage dice doubled)" : r === 1 ? " (nat 1)" : "";
      parts.push(`${hit} to hit${nat} [d20 ${adv ? `adv ${a}/${b}` : r}${fmt(m)}]`, `${dmg} damage [${dm.expr}: ${dm.rolls.join("+")}${fmt(m)}]`);
      detail = `${hit} to hit${nat} · damage =`; total = dmg;
    }
    if (sp.fx && sp.fx !== "Damage only") parts.push(sp.fx);
    ui.dmLast = { label: `${en.name}: ${sp.n}`, detail, total };
    pushShared(`${en.name} casts ${sp.n}${parts.length ? ": " + parts.join(" · ") : ""}`, ui.dmSecret);
    render();
  },
  "en-pray": id => {
    const en = enemyPub(id), pv = ((net.dm && net.dm.enemies) || {})[id] || {};
    const on = activePrayers(pv), list = monsterPrayers(pv).filter(p => !on.includes(p.n));
    if (!isDM() || !en || !list.length) return;
    const p = list.find(x => x.n === ui.enPray[id]) || list[list.length - 1];
    if (monsterPp(pv) <= 0) { toast(`${en.name} has no prayer points left`); return; }
    const priv = { prayers: on.concat(p.n) };
    if (p.n === "Redemption") priv.pp = 0;
    net.api.patchEnemy(id, null, priv);
    delete ui.enPray[id];
    pushShared(`${en.name} activates ${p.n}`, ui.dmSecret);   // players see the name only; what it does stays on the DM's card
    render();
  },
  "en-pray-off": arg => {
    const [id, ix] = String(arg).split("~");
    const en = enemyPub(id), pv = ((net.dm && net.dm.enemies) || {})[id] || {};
    const p = PRAYERS[toInt(ix)], on = activePrayers(pv);
    if (!isDM() || !en || !p || !on.includes(p.n)) return;
    const left = on.filter(n => n !== p.n);
    net.api.patchEnemy(id, null, { prayers: left.length ? left : null });
    pushShared(`${en.name} stops praying ${p.n}`, ui.dmSecret);
    render();
  },
  "en-act": arg => {
    const [id, ix] = String(arg).split("~");
    const en = enemyPub(id), pv = ((net.dm && net.dm.enemies) || {})[id] || {};
    const a = Array.isArray(pv.actions) ? pv.actions[toInt(ix)] : null;
    if (!isDM() || !en || !a) return;
    const parts = [];
    let total = null, detail = "", crit = false;
    if (a.k === "attack") {
      const r = d(20), hit = r + (a.hit | 0);
      crit = r === 20;
      const nat = crit ? " (nat 20! damage dice doubled)" : r === 1 ? " (nat 1)" : "";
      parts.push(`${hit} to hit${nat} [d20 ${r}${fmt(a.hit | 0)}]`);
      detail = `${hit} to hit${nat}`;
      total = hit;
    }
    const main = a.dmg ? rollAmt(a.dmg, crit) : null, plus = a.plus ? rollAmt(a.plus, crit) : null;
    if (main) parts.push(`${main.total} ${a.type || "damage"} [${main.text}]`);
    if (plus) parts.push(`+ ${plus.total} ${a.plusType || ""} [${plus.text}]`.trim());
    if (main) { const sum = main.total + (plus ? plus.total : 0); detail += `${detail ? " · " : ""}damage${plus ? " (both parts)" : ""}`; total = sum; }
    if (a.note) parts.push(a.note);
    ui.dmLast = { label: `${en.name}: ${a.n}`, detail: (detail || "used, see the feed") + (total !== null ? " =" : ""), total: total === null ? "" : total };
    pushShared(`${en.name} uses ${a.n}${parts.length ? ": " + parts.join(" · ") : ""}`, ui.dmSecret);
    render();
  },
  "best-tool": arg => { ui.bestTool = ui.bestTool === arg ? "" : arg; ui.importMsg = null; render(); },
  "best-import": () => importPresets(ui.bestText, "Pasted list"),
  "best-grei": async () => {
    try {
      const res = await fetch("monsters.json", { cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      importPresets(await res.text(), "Grei's monsters");
    } catch (e) {
      toast("monsters.json isn't on this site. Pick your copy of it instead");
      sessionHandlers["best-file"]();
    }
  },
  "best-file": () => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = ".csv,.txt,.tsv,.json,text/plain,text/csv,application/json";
    inp.addEventListener("change", () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => importPresets(String(r.result || ""), f.name);
      r.readAsText(f);
    });
    inp.click();
  },
  "best-template": () => downloadText("bestiary-template.csv", [
    "# Bestiary template for Grei's One-Shot Sheet. One enemy per line.",
    "# Columns: name, HP, AC, initiative bonus, attack bonus, damage, then Grei's stats (ATT, STR, RNG, MGC, PRA, AGI), then notes",
    "# Only name, HP and AC are needed. Leave init blank to work it out from AGI. Lines starting with # are ignored.",
    "# You can also paste lines straight from Grei's monster pages, like: GOBLIN MINION: HP: 10, ATT: 10, STR: 10, RNG: 1, MGC: 1, PRA: 30, AGI: 20",
    "# AC is one number, or melee/ranged/magic like 12/12/9. Write immune for one it can't be hurt by, like 12/immune/15.",
    "# The rows below are examples; replace them with your own enemies.",
    "name,hp,ac,init,attack,damage,att,str,rng,mgc,pra,agi,notes",
    "Example goblin,8,11,,+1,1d6+1,10,10,1,1,10,10,weak to air spells",
    "Example guard,22,15,+0,+2,1d8+2,20,20,10,1,1,5,carries the cell key",
    "Example goblin minion,10,12/12/9,,+1,1d4+1,10,10,1,1,30,20,separate melee/ranged/magic AC",
    "Example wraith,20,12/immune/15,,+2,1d8,20,10,1,30,20,25,immune to ranged attacks"
  ].join("\n") + "\n", "text/csv"),
  "best-export-json": () => {
    if (!bestiary.length) return;
    const names = new Set(bestiary.map(p => p.name));
    const cards = {};
    for (const [k, v] of Object.entries(statCards)) if (names.has(k)) cards[k] = v;
    downloadText("bestiary.json", JSON.stringify({ enemies: bestiary, cards }, null, 1), "application/json");
    toast(`Downloaded ${bestiary.length} enemies with all their attacks`);
  },
  "best-export": () => { if (bestiary.length) { downloadText("bestiary.csv", bestiaryCsv(), "text/csv"); toast(`Downloaded ${bestiary.length} enemies`); } },
  "best-add": () => {
    const [p, err] = cleanPreset(Object.assign({ name: ui.bName, hp: ui.bHp, ac: ui.bAc, init: ui.bInit, attack: ui.bAtk, damage: ui.bDmg, notes: ui.bNotes },
      Object.fromEntries(STAT_KEYS.map(([k, U]) => [k, ui["b" + U] || ""]))), "This enemy");
    if (!p) { toast(err); return; }
    const i = bestiary.findIndex(b => b.name.toLowerCase() === p.name.toLowerCase());
    if (i >= 0) bestiary[i] = p; else bestiary.push(p);
    saveBestiary();
    Object.assign(ui, { bName: "", bAtk: "", bDmg: "", bNotes: "", bInit: "", importMsg: null }, Object.fromEntries(STAT_KEYS.map(([, U]) => ["b" + U, ""])));
    toast(`${p.name} ${i >= 0 ? "updated" : "saved"} in the bestiary`);
    render();
  },
  "best-spawn": arg => {
    const p = bestiary[toInt(arg)];
    if (!isDM() || !p) return;
    const n = clamp(ui.bQty | 0 || 1, 1, 12);
    spawnPreset(p, n);
    toast(`Added ${n > 1 ? n + " × " : ""}${p.name} to the fight`);
  },
  "best-del": arg => {
    const i = toInt(arg), p = bestiary[i];
    if (!p) return;
    bestiary.splice(i, 1); saveBestiary();
    if (String(ui.enEdit || "").startsWith("b:")) { ui.enEdit = null; ui.enDraft = null; }   // positions shift, so close any bestiary editor
    toast(`Deleted ${p.name} from the bestiary`);
    render();
  },
  "best-clear": () => {
    if (!ui.bestClearArm) { ui.bestClearArm = true; render(); setTimeout(() => { ui.bestClearArm = false; render(); }, 4000); return; }
    ui.bestClearArm = false;
    const n = bestiary.length;
    setBestiary([]); saveBestiary();
    toast(`Deleted all ${n} prepared enemies`);
    render();
  },
};
