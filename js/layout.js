// Which panels each class sees first, and which start folded.
// Each class lists its panels most important first. On a wide screen they fill two columns (L for the actions you
// take in a fight, R for gear and reference) in that order; on a narrow one they make a single column in that order.
// A folded panel shows only its heading and summary. Defaults follow the character (the spellbook stays open once
// you can cast); whatever a player folds or opens themselves is remembered per class, in this browser.
import { readPref, writePref } from "./util.js";
import { state } from "./state.js";
import { isDM } from "./session.js";
import { isCls, runesOf, wielded } from "./derived.js";

export const LAYOUTS = {
  warrior: ["weapon L", "abil L", "items R", "prayers L", "saves L", "armour R", "stats R", "skills R", "shop R", "spells L", "runes R", "log R", "notes R"],
  ranger: ["weapon L", "abil L", "items R", "prayers L", "saves L", "skills R", "armour R", "stats R", "shop R", "spells L", "runes R", "log R", "notes R"],
  wizard: ["spells L", "runes R", "abil L", "weapon L", "items R", "prayers R", "saves R", "shop R", "armour R", "stats R", "skills R", "log R", "notes R"],
  priest: ["prayers L", "abil L", "weapon L", "items R", "saves R", "armour R", "stats R", "skills R", "shop R", "spells L", "runes R", "log R", "notes R"]
};

// Narrow screens get one column. Matches the CSS breakpoint where .grid drops to one column.
export const NARROW = "(max-width: 900px)";

// The DM screen's foldable panels
export const DM_PANELS = ["enemies", "dmdice", "best", "dm-spells", "dm-prayers"];

// [{ key, col }] for the current class, most important first
export function sheetLayout() {
  return (LAYOUTS[state.cls] || LAYOUTS.warrior).map(s => { const [key, col] = s.split(" "); return { key, col }; });
}

// Every foldable panel on the screen that's showing
export const screenPanels = () => (isDM() ? DM_PANELS : sheetLayout().map(p => p.key));

// Compact vitals (small orbs and chips) unless the player picked the classic big orbs, remembered in this browser
const VITALS_KEY = "greis-vitals";
export const classicVitals = () => readPref(VITALS_KEY) === "classic";
export const setVitalsStyle = style => writePref(VITALS_KEY, style === "classic" ? "classic" : "");

// Spells need runes: from the pouch, or free from a staff
const hasRunes = () => Object.values(state.runes || {}).some(n => n > 0) || runesOf(wielded()).length > 0;

// Folded unless the player opens them. Each returns true to start folded.
const FOLDED_BY_DEFAULT = {
  spells: () => !isCls("wizard") && !hasRunes(),
  runes: () => !isCls("wizard") && !hasRunes(),
  stats: () => !(state.effects || []).length, // open while a potion or boost is counting down
  armour: () => true,
  skills: () => true,
  shop: () => true,
  log: () => true,
  // DM screen: the spell and prayer lists are for looking things up
  "dm-spells": () => true,
  "dm-prayers": () => true
};

const FOLD_KEY = "greis-folds";
let folds = (() => { try { const v = JSON.parse(readPref(FOLD_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } })();
const scope = () => (isDM() ? "dm" : state.cls || "none");
const saveFolds = () => writePref(FOLD_KEY, Object.keys(folds).length ? JSON.stringify(folds) : "");

export function isFolded(key) {
  const mine = folds[scope()] || {};
  if (key in mine) return mine[key];
  const byDefault = FOLDED_BY_DEFAULT[key];
  return byDefault ? byDefault() : false;
}

export function setFolded(key, folded) {
  (folds[scope()] = folds[scope()] || {})[key] = folded;
  saveFolds();
}

// Fold or open every panel on this screen at once; null goes back to the defaults
export function setAllFolded(keys, folded) {
  if (folded === null) delete folds[scope()];
  else for (const k of keys) (folds[scope()] = folds[scope()] || {})[k] = folded;
  saveFolds();
}
