// The character sheet state, UI state, undo history and the log. mutate() is how every action changes the sheet.
import { readPref } from "./util.js";
import { CLASSES, ITEM_CAT, LIFE_SKILLS, NOTES_DEFAULT, PRAYER_BY, STATS, WEAPON_MAP, emptyRunes, wornFrom } from "./data.js";
import { persist } from "./save.js";
import { inRoom, isDM, pushShared } from "./session.js";
import { render } from "./render/page.js";

export function freshState(cls) {
  const c = CLASSES[cls];
  if (!c) return { v: 3, cls: null, name: "", log: [], savedAt: 0 };
  const stats = {};
  for (const [k] of STATS) stats[k] = { base: c.stats[k] };
  return {
    v: 3, cls, name: "", turn: 1,
    hp: c.stats.hitpoints, pp: c.stats.prayer, spec: 100, exh: 0, ate: 0, gp: c.gp,
    weapon: c.weapon, worn: c.worn.map(wornFrom), stats, effects: [],
    runes: Object.assign(emptyRunes(), c.runes), prayersOn: [], allyPrayers: [],
    items: c.items.map(([name, qty]) => ({ name, qty })),
    skills: LIFE_SKILLS.map(([name]) => ({ name, pts: 0 })),
    daily: {}, death: { s: 0, f: 0 }, notes: NOTES_DEFAULT,
    log: [{ t: 1, m: `Character created: Human ${c.name}` }],
    lastRoll: null, savedAt: 0
  };
}

// Older saves were all wizards (v1: one boost per stat, v2: armour list + effects, both with a "staff" field)
export function migrate(s) {
  if (!s || typeof s !== "object") return freshState(null);
  const oldV = s.v | 0;
  let cls = s.cls;
  if (!cls && oldV <= 2 && s.stats) cls = "wizard";
  if (!CLASSES[cls]) return Object.assign(freshState(null), { name: s.name || "", log: Array.isArray(s.log) ? s.log : [], savedAt: s.savedAt || 0 });
  const base = freshState(cls);
  const out = Object.assign({}, base, s, { cls });
  out.effects = Array.isArray(s.effects) ? s.effects.slice() : [];
  out.stats = {};
  for (const [k] of STATS) {
    const st = Object.assign({ base: base.stats[k].base }, (s.stats || {})[k] || {});
    if (st.boost) out.effects.push({ label: "Boost", stat: k, amt: st.boost | 0, turns: st.turns | 0 });
    out.stats[k] = { base: st.base | 0 };
  }
  out.runes = Object.assign(emptyRunes(), s.runes || base.runes);
  if (!Array.isArray(s.worn)) out.worn = oldV <= 2 ? CLASSES.wizard.worn.map(wornFrom) : base.worn;
  if (s.staff !== undefined && s.weapon === undefined) out.weapon = s.staff && s.staff !== "none" ? "Staff of " + s.staff : null;
  delete out.staff; delete out.ac; delete out.gear;
  const items = Array.isArray(s.items) ? s.items : base.items;
  out.items = items.map(it => {
    const o = { name: String(it.name || ""), qty: it.qty | 0 };
    const key = o.name.trim().toLowerCase();
    if (it.heal !== null && it.heal !== undefined && !ITEM_CAT[key] && !WEAPON_MAP[key]) o.heal = it.heal;
    return o;
  });
  if (oldV < 2) {
    if (!out.items.some(it => /^staff of/i.test(it.name))) out.items.splice(0, 0, { name: "Staff of earth", qty: 1 });
    if (!Array.isArray(s.skills) || !s.skills.length) out.skills = base.skills;
  }
  if (!Array.isArray(out.skills)) out.skills = base.skills;
  out.allyPrayers = Array.isArray(s.allyPrayers) ? s.allyPrayers : [];
  out.daily = s.daily && typeof s.daily === "object" ? s.daily : {};
  out.death = s.death && typeof s.death === "object" ? { s: s.death.s | 0, f: s.death.f | 0 } : { s: 0, f: 0 };
  if (typeof out.notes === "string") {
    out.notes = out.notes
      .replace("- Do I start with prayer points equal to my Prayer level (15)?\n", "")
      .replace("- Does Boost (+15 Magic) let me cast spells above level 37 while it lasts?\n", "")
      .replace("- Which life skills can I put my 80 points into?\n", "")
      .replace("- How much HP does a bread roll heal?\n", "")
      .replace("- ITEMS.pdf says a bedroll doesn't heal HP, but a long rest with a bedroll fully heals. Which is right?\n", "");
  } else out.notes = NOTES_DEFAULT;
  if (!Array.isArray(out.log)) out.log = [];
  if (!Array.isArray(out.prayersOn)) out.prayersOn = [];
  out.prayersOn = out.prayersOn.filter(n => PRAYER_BY[n]);
  out.v = 3;
  return out;
}

export const KEY = "busty-oneshot-sheet-v3", OLD_KEY = "busty-wizard-sheet-v1";
export let state = freshState(null);
export let history = [];
export let connecting = true;
// Other files can't reassign these, so they change them through these setters
export function setState(s) { state = s; }
export function clearHistory() { history = []; }
export function setConnecting(v) { connecting = v; }

export const ui = {
  hpAmt: 1, ppAmt: 1, filter: "all", diceN: 1, diceMod: 0, newItem: "", newSkill: "", newName: "",
  resetArm: false, drums: false, drumsLeft: 0, moreSpells: false, morePrayers: false, restOpen: false, menuOpen: false, diceOpen: readPref("greis-dice-open") === "1",
  wearPick: "", effStat: "magic", effAmt: 5, effTurns: 2, shop: 0, buyQty: 1, caName: "", caM: 0, caR: 0, caG: 0,
  adv: false, bloodied: false, far: false, beast: false, ammo: "", allyPick: "", allyWho: "",
  dc: 10, saveAdv: false, saveDis: false,
  joinCode: "", sessOpen: false, target: "", allyTo: "",
  enSpell: {}, enPray: {}, eAmt: 5, enName: "", enHp: 10, enAc: "12", enInit: 0, enCount: 1, dmN: 1, dmMod: 0, dmSecret: false, dmLast: null,
  bestQ: "", bQty: 1, bestTool: "", bestText: "", importMsg: null, bestClearArm: false,
  bName: "", bHp: 10, bAc: "12", bInit: "", bAtk: "", bDmg: "", bNotes: ""
};

export function snapshot() { history.push(JSON.stringify(state)); if (history.length > 60) history.shift(); }
export function log(m) {
  state.log.unshift({ t: state.turn || 1, m });
  if (state.log.length > 80) state.log.length = 80;
  if (inRoom() && !isDM() && state.cls) pushShared(m);
}
export function mutate(fn) {
  snapshot();
  const msg = fn();
  if (msg) log(msg);
  persist();
  render();
}
