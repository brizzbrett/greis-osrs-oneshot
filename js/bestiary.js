// The DM's prepared enemies, kept on the DM's own device, plus Grei's monster stat sheets.
import { clamp, esc, fmt } from "./util.js";
import { PRAYERS, PRAYER_BY, SPELLS } from "./data.js";
import { ui } from "./state.js";
import { net } from "./session.js";
import { rollDice } from "./derived.js";
import { btn } from "./ui.js";
import { render } from "./render/page.js";

const BEST_KEY = "greis-bestiary";
const DICE_RE = /^\d+d\d+([+-]\d+)?$/i;
export let bestiary = (() => { try { const v = JSON.parse(localStorage.getItem(BEST_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } })();
export function setBestiary(list) { bestiary = list; }
export const saveBestiary = () => { try { localStorage.setItem(BEST_KEY, JSON.stringify(bestiary)); } catch (e) {} };
const CARD_KEY = "greis-statblocks";
export let statCards = (() => { try { const v = JSON.parse(localStorage.getItem(CARD_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } })();
function saveCards(add) {
  const next = Object.assign({}, statCards);
  for (const [k, v] of Object.entries(add || {})) if (typeof v === "string" && /^data:image\/(webp|png|jpeg);base64,/.test(v)) next[String(k).slice(0, 40)] = v;
  try { localStorage.setItem(CARD_KEY, JSON.stringify(next)); statCards = next; return true; }
  catch (e) { statCards = next; return false; }   // too big to keep: still usable until the page reloads
}
// "Goblin Minion 2" in a fight uses the "Goblin Minion" picture
const cardFor = name => { const n = String(name || ""); return statCards[n] ? n : (m => m && statCards[m[1]] ? m[1] : null)(/^(.*) \d+$/.exec(n)); };
const unquote = s => String(s == null ? "" : s).trim().replace(/^"(.*)"$/, "$1").trim();

const AC_KINDS = ["melee", "ranged", "magic"];
export function parseAc(v) {
  const one = x => { const s = unquote(x).toLowerCase(); if (/^(immune|imm|-|–|none)$/.test(s)) return null; const n = parseInt(s, 10); return Number.isFinite(n) ? n : undefined; };
  if (v && typeof v === "object") {
    const o = {}; for (const k of AC_KINDS) { o[k] = v[k] === null ? null : one(v[k]); if (o[k] === undefined) return undefined; }
    return o;
  }
  const s = unquote(v);
  if (s.includes("/")) {
    const parts = s.split("/").map(one);
    if (parts.length !== 3 || parts.some(p => p === undefined)) return undefined;
    return { melee: parts[0], ranged: parts[1], magic: parts[2] };
  }
  const n = one(s);
  return n === null ? undefined : n;
}
// "12" for one AC, "12 melee · 12 ranged · 9 magic" for three
export const acLabel = (ac, html) => {
  const num = v => (html ? `<span class="num">${v}</span>` : String(v));
  if (ac === undefined || ac === null) return "?";
  if (typeof ac !== "object") return num(ac);
  return AC_KINDS.map(k => `${ac[k] === null || ac[k] === undefined ? "immune" : num(ac[k])} ${k}`).join(" · ");
};
const acCsv = ac => (ac && typeof ac === "object" ? AC_KINDS.map(k => (ac[k] === null || ac[k] === undefined ? "immune" : ac[k])).join("/") : ac);

// Grei's monster stats (HP is separate). Initiative comes from AGI and spells from MGC, +1 per 10.
export const STAT_KEYS = [["att", "ATT"], ["str", "STR"], ["rng", "RNG"], ["mgc", "MGC"], ["pra", "PRA"], ["agi", "AGI"]];
export function readStats(o) {
  const from = o && typeof o.stats === "object" && o.stats ? o.stats : (o || {});
  const st = {};
  for (const [k, U] of STAT_KEYS) {
    const raw = from[k] !== undefined ? from[k] : from[U];
    const v = parseInt(unquote(raw), 10);
    if (raw !== undefined && unquote(raw) !== "" && Number.isFinite(v) && v >= 0) st[k] = Math.min(99, v);
  }
  return st;
}
const statsText = st => STAT_KEYS.filter(([k]) => st && st[k] !== undefined).map(([k, U]) => `${U} ${st[k]}`).join(" · ");
export const statsLine = p => [p.notes || "", statsText(p.stats)].filter(Boolean).join(" ");

export function cleanPreset(o, where) {
  const name = unquote(o.name).slice(0, 40);
  const hp = parseInt(unquote(o.hp), 10), ac = parseAc(o.ac);
  const stats = readStats(o);
  const initRaw = unquote(o.init !== undefined ? o.init : o.initBonus);
  const init = initRaw === "" && stats.agi !== undefined ? Math.floor(stats.agi / 10) : parseInt(initRaw.replace("+", ""), 10) || 0;
  const atkRaw = unquote(o.attack !== undefined && o.attack !== null ? o.attack : o.atk).replace(/\s/g, "");
  const atk = atkRaw === "" ? null : parseInt(atkRaw.replace("+", ""), 10);
  const dmg = unquote(o.damage !== undefined ? o.damage : o.dmg).replace(/\s/g, "");
  if (!name) return [null, `${where}: there's no name`];
  if (!(hp > 0)) return [null, `${where} (${name}): HP needs to be a number above 0`];
  if (ac === undefined) return [null, `${where} (${name}): AC needs to be a number, or melee/ranged/magic like 12/12/9`];
  if (atkRaw && !Number.isFinite(atk)) return [null, `${where} (${name}): the attack bonus should look like +4`];
  if (dmg && !DICE_RE.test(dmg)) return [null, `${where} (${name}): damage should look like 1d6+2`];
  const p = { name, hp, ac, init, atk: atkRaw ? atk : null, dmg: dmg.toLowerCase(), notes: unquote(o.notes).slice(0, 300) };
  const acts = cleanActions(o.actions);
  if (acts.length) p.actions = acts;
  if (o.multi) p.multi = unquote(o.multi).slice(0, 200);
  if (o.traits) p.traits = unquote(o.traits).slice(0, 600);
  if (/^https:\/\/www\.dndbeyond\.com\//.test(String(o.source || ""))) p.source = String(o.source).slice(0, 200);
  if (Object.keys(stats).length) p.stats = stats;
  const magic = stats.mgc !== undefined ? stats.mgc : parseInt(o.magic, 10);
  if (magic > 0) p.magic = Math.min(99, magic);
  return [p, null];
}

// Each action: name, kind (attack / save / other), to-hit, reach or range, damage dice and type, extra damage, and a note
export const AMT_RE = /^(\d+d\d+([+-]\d+)?|\d+)$/i;
export function cleanActions(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 12).map(a => {
    if (!a || typeof a !== "object") return null;
    const n = unquote(a.n || a.name).slice(0, 60);
    if (!n) return null;
    const k = ["attack", "save", "other"].includes(a.k) ? a.k : a.hit !== undefined && a.hit !== null ? "attack" : "other";
    const amt = v => { const s = unquote(v).replace(/\s/g, "").toLowerCase(); return AMT_RE.test(s) ? s : ""; };
    const hit = parseInt(String(a.hit === undefined || a.hit === null ? "" : a.hit).replace("+", ""), 10);
    const out = { n, k };
    if (k === "attack") { if (!Number.isFinite(hit)) return null; out.hit = hit; }
    if (a.reach) out.reach = unquote(a.reach).slice(0, 40);
    if (amt(a.dmg)) { out.dmg = amt(a.dmg); out.type = unquote(a.type).slice(0, 20); }
    if (amt(a.plus)) { out.plus = amt(a.plus); out.plusType = unquote(a.plusType).slice(0, 20); }
    if (a.note) out.note = unquote(a.note).slice(0, 400);
    if (a.dnd) out.dnd = unquote(a.dnd).slice(0, 80);
    return out;
  }).filter(Boolean);
}
// Rolls dice like 1d8+3, or a flat amount like 1
export const rollAmt = (expr, crit) => (/^\d+$/.test(expr) ? { total: +expr, text: expr } : (r => r && { total: r.total, text: `${r.expr}: ${r.rolls.join("+")}${r.flat ? fmt(r.flat) : ""}` })(rollDice(expr, crit)));
export const dmgLabel = a => [a.dmg ? `${a.dmg}${a.type ? " " + a.type : ""}` : "", a.plus ? `+ ${a.plus}${a.plusType ? " " + a.plusType : ""}` : ""].filter(Boolean).join(" ");
// Text for the details list on a card
const actionText = a => a.k === "attack"
  ? `${fmt(a.hit)} to hit${a.reach ? ", " + a.reach : ""}. Hit: ${dmgLabel(a)}${a.note ? ". " + a.note : ""}${a.dnd ? ` (${a.dnd})` : ""}`
  : (a.note || dmgLabel(a));
// Editable copy of an enemy or bestiary entry. A single attack bonus becomes the first action.
export function draftFrom(p) {
  let actions = Array.isArray(p.actions) ? JSON.parse(JSON.stringify(p.actions)) : [];
  if (!actions.length && p.atk !== null && p.atk !== undefined) actions = [{ n: "Attack", k: "attack", hit: p.atk, dmg: p.dmg || "" }];
  actions.forEach(a => { if (a.k === "attack" && a.hit !== undefined && a.hit !== null) a.hit = fmt(a.hit | 0).replace("−", "-"); });
  return { name: p.name || "", hpMax: p.hp || "", ac: acCsv(p.ac === undefined ? "" : p.ac), init: fmt(p.init | 0).replace("−", "-"), ...Object.fromEntries(STAT_KEYS.map(([k]) => [k, p.stats && p.stats[k] !== undefined ? String(p.stats[k]) : k === "mgc" && p.magic ? String(p.magic) : ""])), multi: p.multi || "", actions };
}
export const monsterSpells = magic => ((magic | 0) > 1 ? SPELLS.filter(s => s.l <= (magic | 0)) : []);
// Monsters pray like players: any prayer up to their PRA level, paid for each turn from prayer points equal to that level
export const praOf = p => ((p && p.stats && p.stats.pra) | 0);
export const monsterPrayers = p => PRAYERS.filter(x => x.l <= praOf(p));
export const monsterPp = pv => (pv.pp === undefined || pv.pp === null ? praOf(pv) : clamp(pv.pp | 0, 0, 999));
export const monsterDrain = pv => activePrayers(pv).reduce((a, n) => a + PRAYER_BY[n].pp, 0);
export const activePrayers = pv => Object.values((pv && pv.prayers) || {}).filter(n => PRAYER_BY[n]);
export const monsterFx = p => p.fx.replace(/^Enemy has/, "Attackers have");
function statBlockBits(name, source) {
  const c = cardFor(name);
  return (c ? btn("statblock", c, "Stat block", "tiny") : "")
    + (source ? ` <a class="small" href="${esc(source)}" target="_blank" rel="noopener">D&amp;D Beyond</a>` : "");
}
export function actionDetails(p, name) {
  const items = [];
  const bits = statBlockBits(name || p.from || p.name, p.source);
  if (bits) items.push(`<li class="sb-row">${bits}</li>`);
  if (p.multi) items.push(`<li><b>Multiattack:</b> ${esc(p.multi)}</li>`);
  (p.actions || []).forEach(a => items.push(`<li><b>${esc(a.n)}:</b> ${esc(actionText(a))}</li>`));
  if (p.traits) items.push(`<li><b>Traits:</b> ${esc(p.traits)}</li>`);
  if (monsterSpells(p.magic).length) items.push(`<li><b>Spells:</b> Magic ${p.magic | 0}, so it can cast any spell up to level ${p.magic | 0} with ${fmt(Math.floor((p.magic | 0) / 10))} to hit and damage: ${esc(monsterSpells(p.magic).map(s => s.n).join(", "))}</li>`);
  if (monsterPrayers(p).length) items.push(`<li><b>Prayers:</b> Prayer ${p.stats.pra | 0}, so it has ${p.stats.pra | 0} prayer points and can use any prayer up to level ${p.stats.pra | 0}: ${esc(monsterPrayers(p).map(x => x.n).join(", "))}</li>`);
  return items.length ? `<details class="en-more"><summary>Actions and traits</summary><ul>${items.join("")}</ul></details>` : "";
}

// Column names a header row can use
const HEADER_ALIAS = { name: "name", hp: "hp", hitpoints: "hp", ac: "ac", init: "init", initiative: "init", attack: "attack", tohit: "attack", damage: "damage", dmg: "damage", notes: "notes",
  att: "att", str: "str", strength: "str", rng: "rng", ranged: "rng", mgc: "mgc", magic: "mgc", pra: "pra", prayer: "pra", agi: "agi", agility: "agi" };
// A line copied from Grei's MONSTER STATS or MONSTER AC pages, like "GOBLIN MINION: HP: 10, ATT: 10, ..." or "IMP: MELEE AC 12, RANGED AC 12, MAGIC AC 16, HP: 10"
function parseGreiLine(raw) {
  const m = /^([^:,]{2,40}):\s*(.+)$/.exec(raw);
  if (!m) return null;
  const rest = m[2].replace(/\bMCG\b/gi, "MGC").replace(/(AC)\s*,\s*(\d)/gi, "$1 $2");
  if (!/\b(HP|ATT|STR|RNG|MGC|PRA|AGI)\s*:\s*\d|\b(MELEE|RANGED|MAGIC)\s+AC\b|IMMUNE TO NONMAGICAL/i.test(rest)) return null;
  const num = re => { const x = re.exec(rest); return x ? parseInt(x[1], 10) : undefined; };
  const nm = m[1].trim();
  const g = { name: nm === nm.toUpperCase() ? nm.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()) : nm, stats: {}, ac: {}, immune: /IMMUNE TO NONMAGICAL/i.test(rest) };
  g.hp = num(/\bHP\s*:\s*(\d+)/i);
  for (const [k, U] of STAT_KEYS) { const v = num(new RegExp("\\b" + U + "\\s*:\\s*(\\d+)", "i")); if (v !== undefined) g.stats[k] = v; }
  for (const k of AC_KINDS) { const v = num(new RegExp("\\b" + k + "\\s+AC\\s*(\\d+)", "i")); if (v !== undefined) g.ac[k] = v; }
  return g;
}
const mergeGrei = (a, b) => !a ? b : { name: a.name, hp: b.hp !== undefined ? b.hp : a.hp, stats: Object.assign({}, a.stats, b.stats), ac: Object.assign({}, a.ac, b.ac), immune: a.immune || b.immune };

// Accepts JSON, CSV or a paste from a spreadsheet: name, HP, AC, initiative, attack, damage, notes
function parsePresets(text) {
  const t = String(text || "").trim(), list = [], errors = [];
  let cards = null;
  if (!t) return { list, errors: ["There was nothing to import."] };
  if (t[0] === "[" || t[0] === "{") {
    try {
      let data = JSON.parse(t);
      if (!Array.isArray(data)) { if (data.cards && typeof data.cards === "object") cards = data.cards; data = data.enemies || data.bestiary || [data]; }
      data.forEach((o, i) => { const [p, e] = cleanPreset(o || {}, `Entry ${i + 1}`); if (p) list.push(p); else errors.push(e); });
    } catch (e) { errors.push("That looks like JSON but it couldn't be read. Check for a missing comma or bracket."); }
    return { list, errors, cards };
  }
  let header = null;
  const grei = new Map();
  t.split(/\r?\n/).forEach((line, i) => {
    const raw = line.trim();
    if (!raw || raw.startsWith("#")) return;
    const g = parseGreiLine(raw);
    if (g) { const k = g.name.toLowerCase(); grei.set(k, mergeGrei(grei.get(k), g)); return; }
    const cells = (raw.includes("\t") ? raw.split("\t") : raw.split(",")).map(unquote);
    if (/^name$/i.test(cells[0])) { header = cells.map(c => HEADER_ALIAS[c.toLowerCase().replace(/[^a-z]/g, "")] || null); return; }
    let o;
    if (header) {
      o = {};
      header.forEach((k, j) => { if (k && cells[j] !== undefined && cells[j] !== "") o[k] = cells[j]; });
      const ni = header.indexOf("notes");
      if (ni === header.length - 1) o.notes = cells.slice(ni).filter(Boolean).join(", ");   // notes can hold commas
    } else {
      const [name, hp, ac, init, attack, damage, ...rest] = cells;
      o = { name, hp, ac, init, attack, damage, notes: rest.join(", ") };
    }
    const [p, e] = cleanPreset(o, `Line ${i + 1}`);
    if (p) list.push(p); else errors.push(e);
  });
  // Grei's lines fill in or update a monster by name, keeping its attacks and anything else already set
  for (const g of grei.values()) {
    const base = bestiary.find(b => b.name.toLowerCase() === g.name.toLowerCase()) || list.find(b => b.name.toLowerCase() === g.name.toLowerCase());
    const o = base ? JSON.parse(JSON.stringify(base)) : { name: g.name };
    o.stats = Object.assign({}, base && base.stats, g.stats);
    if (g.hp !== undefined) o.hp = g.hp;
    if (Object.keys(g.ac).length || g.immune) {
      const prev = base && base.ac && typeof base.ac === "object" ? base.ac : {};
      o.ac = {};
      for (const k of AC_KINDS) o.ac[k] = g.ac[k] !== undefined ? g.ac[k] : g.immune && k !== "magic" ? null : prev[k] !== undefined ? prev[k] : null;
    }
    if (g.immune && !/immune to nonmagical/i.test(o.notes || "")) o.notes = ("Immune to nonmagical damage. " + (o.notes || "")).trim();
    if (o.stats.agi !== undefined) o.init = Math.floor(o.stats.agi / 10);
    if (o.ac === undefined) { errors.push(`${g.name}: no AC yet. Paste its line from MONSTER AC too`); continue; }
    if (!(o.hp > 0)) { errors.push(`${g.name}: no HP yet`); continue; }
    const [p, e] = cleanPreset(o, g.name);
    if (!p) { errors.push(e); continue; }
    const li = list.findIndex(b => b.name.toLowerCase() === p.name.toLowerCase());
    if (li >= 0) list[li] = p; else list.push(p);
  }
  if (!list.length && !errors.length) errors.push("No enemies found in that text.");
  return { list, errors };
}

export function importPresets(text, source) {
  const { list, errors, cards } = parsePresets(text);
  let cardNote = "";
  if (cards) cardNote = saveCards(cards) ? `, ${Object.keys(cards).length} stat block pictures` : ", but the stat block pictures are too big to keep after a reload";
  let added = 0, updated = 0;
  for (const p of list) {
    const i = bestiary.findIndex(b => b.name.toLowerCase() === p.name.toLowerCase());
    if (i >= 0) { bestiary[i] = p; updated++; } else { bestiary.push(p); added++; }
  }
  saveBestiary();
  const parts = [];
  if (added) parts.push(`added ${added}`);
  if (updated) parts.push(`updated ${updated} with the same name`);
  ui.importMsg = { ok: !!(added || updated), text: `${source}: ${parts.join(", ") || "nothing imported"}${cardNote}.`, errors };
  if (added || updated) ui.bestText = "";
  render();
}

export function bestiaryCsv() {
  const sgn = n => (n >= 0 ? "+" + n : String(n));
  return ["name,hp,ac,init,attack,damage,att,str,rng,mgc,pra,agi,notes"].concat(bestiary.map(p => [
    p.name.replace(/,/g, " "), p.hp, acCsv(p.ac), sgn(p.init | 0), p.atk === null || p.atk === undefined ? "" : sgn(p.atk), p.dmg || "",
    ...STAT_KEYS.map(([k]) => (p.stats && p.stats[k] !== undefined ? p.stats[k] : "")), String(p.notes || "").replace(/\r?\n/g, " ")
  ].join(","))).join("\n") + "\n";
}

export function downloadText(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function spawnPreset(p, n) {
  const taken = Object.values(net.enemies).filter(en => en && (en.name === p.name || en.name.startsWith(p.name + " "))).length;
  for (let i = 1; i <= n; i++) {
    const label = n === 1 && taken === 0 ? p.name : `${p.name} ${taken + i}`;
    net.api.setEnemy(net.api.newId(), { name: label, bloodied: false, down: false },
      { hp: p.hp, hpMax: p.hp, ac: p.ac, initBonus: p.init | 0, atk: p.atk === undefined ? null : p.atk, dmg: p.dmg || "", notes: p.notes || "",
        actions: p.actions || null, multi: p.multi || "", traits: p.traits || "", from: p.name, source: p.source || "", magic: p.magic | 0, stats: p.stats || null });
  }
}
