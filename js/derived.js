// Values worked out from the sheet: max HP and prayer, armour class, modifiers, speed, rolls.
import { fmt } from "./util.js";
import { CLASSES, ITEM_CAT, PLATE, PRAYER_BONUS, PRAYER_BY, RUNES, RUNE_NAME, SPECIALS, WEAPON_MAP, armourInfo, weaponInfo } from "./data.js";
import { state, ui } from "./state.js";
import { buffPrayers, targetEnemy } from "./session.js";

export const cdef = () => CLASSES[state.cls];
export const isCls = c => state.cls === c;
export const d = s => 1 + Math.floor(Math.random() * s);

const wornFx = () => state.worn.map(w => armourInfo(w.n)).filter(a => a && a.fx).map(a => a.fx);
export const fxSum = (field, key) => wornFx().reduce((a, fx) => a + ((fx[field] && fx[field][key]) || 0), 0);
export const gearLvl = k => fxSum("lvl", k);
export const ppLess = () => wornFx().reduce((a, fx) => a + (fx.ppLess || 0), 0);
export const avarice = () => state.worn.filter(w => (armourInfo(w.n) || {}).avarice).length;
export const wearing = n => state.worn.some(w => w.n.toLowerCase() === n.toLowerCase());
export const effSum = k => state.effects.filter(e => e.stat === k).reduce((a, e) => a + (e.amt | 0), 0);
export const eff = k => (state.stats[k].base | 0) + gearLvl(k) + effSum(k);
export const hpMax = () => Math.max(0, state.stats.hitpoints.base | 0);
export const ppMax = () => Math.max(0, state.stats.prayer.base | 0);
export const armourSum = s => state.worn.reduce((a, w) => a + (w[s] | 0), 0);
export const wielded = () => state.weapon ? (weaponInfo(state.weapon) || { n: state.weapon, dmg: "1d4", type: "other" }) : null;
export const runesOf = w => (w ? w.runes || (w.rune ? [w.rune] : []) : []);
const freeRunes = () => runesOf(wielded());
export const isFree = r => freeRunes().includes(r);
export const runeList = rs => rs.map(r => RUNE_NAME[r].toLowerCase()).join(" and ");
// Wind/Water/Earth/Fire spells are air/water/earth/fire; a matching battlestaff adds its bonus to their damage
const SPELL_EL = { Wind: "air", Water: "water", Earth: "earth", Fire: "fire" };
const spellEl = sp => SPELL_EL[sp.n.split(" ")[0]] || null;
export const staffSpellBonus = sp => { const w = wielded(), el = spellEl(sp); return (w && w.spellBonus && el && w.spellBonus[el]) || 0; };

// Every 10 levels in a stat = +1 to its modifiers
export const mod = k => Math.floor(Math.max(0, eff(k)) / 10);
export const prayerBits = (field, style) => state.prayersOn.map(n => ({ n, b: PRAYER_BONUS[n] }))
  .concat(buffPrayers().map(x => ({ n: `${x.n} (${x.from})`, b: PRAYER_BONUS[x.n] })))
  .filter(x => x.b && x.b[field] === style);
export const prayerSum = (field, style) => prayerBits(field, style).reduce((a, x) => a + x.b.v, 0);
export const STYLE = {
  melee: { name: "Melee", hit: "attack", dmg: "strength" },
  ranged: { name: "Ranged", hit: "ranged", dmg: "ranged" },
  magic: { name: "Magic", hit: "magic", dmg: "magic" }
};
const hitMod = s => mod(STYLE[s].hit) + fxSum("hit", s);
export const dmgMod = s => mod(STYLE[s].dmg) + prayerSum("dmg", s) + fxSum("dmg", s);
export const acTotal = s => armourSum(s) + mod("defense") + prayerSum("ac", s);
// Exhaustion (D&D 2024): -2 to every d20 roll and -5 ft speed per level; level 6 is death
export const d20Pen = () => 2 * (state.exh | 0);
// Base speed 30 ft; each plate piece and each exhaustion level takes 5 ft off
const platePieces = () => state.worn.filter(w => (armourInfo(w.n) || {}).note === PLATE).length;
export const speed = () => Math.max(0, 30 - 5 * platePieces() - 5 * (state.exh | 0));
export const speedWhy = () => ["30 base", platePieces() ? `−${5 * platePieces()} plate` : "", state.exh ? `−${5 * state.exh} exhaustion` : ""].filter(Boolean).join(", ");
export const hitNet = s => hitMod(s) - d20Pen();

// Holy symbol makes each prayer 1 cheaper; a priest then pays half on themself, 75% on an ally (rounded up)
export function prayerCost(p, ally) {
  const b = Math.max(0, p.pp - ppLess());
  if (!isCls("priest")) return b;
  return Math.ceil(b * (ally ? 0.75 : 0.5));
}
export function drainPerTurn() {
  let sum = 0;
  for (const n of state.prayersOn) if (PRAYER_BY[n]) sum += prayerCost(PRAYER_BY[n], false);
  for (const a of state.allyPrayers) if (PRAYER_BY[a.n]) sum += prayerCost(PRAYER_BY[a.n], true);
  return sum;
}

export function itemInfo(it) {
  const key = String(it.name).trim().toLowerCase();
  const w = WEAPON_MAP[key];
  if (w) return { kind: "weapon", weapon: w, desc: `${w.dmg} · ${SPECIALS[w.type].n}${runesOf(w).length ? " · unlimited " + runeList(runesOf(w)) + " runes" : ""}` };
  const info = Object.assign({ kind: "other" }, ITEM_CAT[key] || {});
  if (info.kind === "other" && !ITEM_CAT[key] && it.heal !== undefined && it.heal !== null) { info.kind = "food"; info.heal = it.heal; }
  return info;
}
// Like OSRS: one slot per item, stackables (runes, arrows, coins) one slot per type. Potions: one per 2 doses
export function slotsUsed() {
  let n = RUNES.filter(([k]) => (state.runes[k] | 0) > 0).length + (state.gp > 0 ? 1 : 0);
  for (const it of state.items) {
    const q = it.qty | 0, info = itemInfo(it);
    if (q <= 0) continue;
    n += info.stack ? 1 : info.kind === "potion" ? Math.ceil(q / 2) : q;
  }
  return n;
}
export const arrowItems = () => state.items.filter(it => itemInfo(it).ammo && (it.qty | 0) > 0);
export const currentArrows = () => { const l = arrowItems(); return l.find(it => it.name === ui.ammo) || l[0] || null; };

export function spellCheck(sp) {
  const magic = eff("magic");
  const short = [];
  for (const [r, q] of Object.entries(sp.r)) {
    if (isFree(r)) continue;
    if ((state.runes[r] | 0) < q) short.push(r);
  }
  return { levelOk: magic >= sp.l, short, ok: magic >= sp.l && short.length === 0 };
}

export function rollDice(expr, crit) {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/i.exec(String(expr).replace(/\s/g, ""));
  if (!m) return null;
  const n = +m[1] * (crit ? 2 : 1), s = +m[2], flat = m[3] ? parseInt(m[3], 10) : 0, rolls = [];
  for (let i = 0; i < n; i++) rolls.push(d(s));
  return { rolls, flat, total: rolls.reduce((a, b) => a + b, 0) + flat, expr: `${n}d${s}${m[3] || ""}` };
}

// Initiative: Agility affects it (+1 per 10 points, like every life skill), and Woodsman adds 3
export const agilityBonus = () => { const s = state.skills.find(k => /^agility$/i.test(String(k.name).trim())); return s ? Math.floor((s.pts | 0) / 10) : 0; };
export const initBonus = () => agilityBonus() + (isCls("ranger") ? 3 : 0);

// Situational toggles that change attack rolls
export function attackOpts(style) {
  const hitBonus = [], extra = [];
  let adv = !!ui.adv;
  // An ally's Drums of War: advantage on the hit and on damage
  const dmgAdv = !!ui.drums;
  if (dmgAdv) adv = true;
  if (isCls("ranger") && ui.far && style === "ranged") hitBonus.push({ label: "Precision", v: 5 });
  if (state.innAdv) adv = true;
  if (isCls("ranger") && ui.beast) adv = true;
  const tgt = targetEnemy();
  if (isCls("warrior") && (ui.bloodied || (tgt && tgt.bloodied)) && style === "melee") extra.push({ label: "Bandos", dice: "1d6" });
  return { hitBonus, extra, adv, dmgAdv };
}

// One attack roll. With advantage the d20 is rolled twice and the higher counts. With damage advantage
// (Drums of War) the whole attack is rolled twice, and `rolls` holds a log line for each roll,
// marking the to-hit and damage that count.
export function rollAttack(o) {
  const hm = hitMod(o.style), dm = dmgMod(o.style) + (o.dmgBonus || 0), pen = d20Pen();
  const hb = (o.hitBonus || []).reduce((a, b) => a + b.v, 0);
  const adv = o.adv || o.dmgAdv;
  const a = d(20), b = adv ? d(20) : null;
  const nat = adv ? Math.max(a, b) : a;
  const hitOf = n => n + hm + hb - pen;
  const hit = hitOf(nat);
  const crit = nat === 20;
  const mods = `${fmt(hm)}${hb ? " " + fmt(hb) : ""}${pen ? ` −${pen} exh` : ""}`;
  const natNote = n => (n === 20 ? " (nat 20! damage dice doubled)" : n === 1 ? " (nat 1)" : "");
  // All the damage dice, extras included
  const rollDmg = () => {
    const r = rollDice(o.dice, crit);
    let total = r.total;
    const parts = [`${crit ? r.expr + ": " : ""}${r.rolls.join("+")}${r.flat ? fmt(r.flat) : ""}`];
    for (const x of o.extra || []) { const e = rollDice(x.dice, crit); total += e.total; parts.push(`${e.total} ${x.label}`); }
    return { total: total + dm, txt: `${parts.join(" + ")}${dm ? " " + fmt(dm) : ""}` };
  };
  const d1 = rollDmg();
  if (o.dmgAdv) {
    const d2 = rollDmg();
    const hitKept = a >= b ? 1 : 2, dmgKept = d1.total >= d2.total ? 1 : 2;
    const dmg = dmgKept === 1 ? d1.total : d2.total;
    const line = (i, n, r) => `ADVANTAGE roll ${i} of 2: to hit ${hitOf(n)}${hitKept === i ? " ✓" : ""}${natNote(n)} [d20 ${n}${mods}], damage ${r.total}${dmgKept === i ? " ✓" : ""} [${r.txt}]`;
    return { hit, dmg, nat, adv: true, rolls: [line(1, a, d1), line(2, b, d2)], text: `to hit ${hit}, damage ${dmg} (ADVANTAGE, best of 2 rolls)` };
  }
  const hitTxt = `to hit ${hit}${natNote(nat)} [${adv ? `ADVANTAGE d20 ${a} / ${b}, kept ${nat} ` : `d20 ${a}`}${mods}]`;
  return { hit, dmg: d1.total, nat, adv, rolls: null, text: `${hitTxt}, damage ${d1.total} [${d1.txt}]` };
}
export const hasBedroll = () => state.items.some(it => /bedroll/i.test(it.name) && (it.qty | 0) > 0);
