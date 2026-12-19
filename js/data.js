// Game data from Grei's rule PDFs and rulings relayed in chat: runes, spells, prayers, weapons, armour, items, shops, classes.

export const RUNES = [
  ["air", "Air"], ["water", "Water"], ["earth", "Earth"], ["fire", "Fire"], ["mind", "Mind"],
  ["body", "Body"], ["nature", "Nature"], ["law", "Law"], ["chaos", "Chaos"], ["death", "Death"]
];
export const RUNE_NAME = Object.fromEntries(RUNES);
export const emptyRunes = () => Object.fromEntries(RUNES.map(([k]) => [k, 0]));

// Grei: damage spells take your action, any non-damaging spell is a bonus action
export const KIND = { Action: "Action", Utility: "Bonus action" };
export const SPELLS = [
  { n: "Wind Strike", l: 1, d: "1d6", k: "Action", fx: "5 ft knockback", r: { mind: 1, air: 1 } },
  { n: "Water Strike", l: 4, d: "1d6", k: "Action", fx: "Halves movement for 2 turns", r: { mind: 1, water: 1 } },
  { n: "Earth Strike", l: 7, d: "1d8", k: "Action", fx: "Damage only", r: { mind: 1, earth: 1 } },
  { n: "Confuse", l: 8, k: "Utility", fx: "Prayer 10 save · charmed for 2 turns", r: { body: 2, mind: 2 } },
  { n: "Barrier", l: 10, k: "Utility", fx: "Reduce the next instance of damage by 1d8", r: { law: 1, mind: 3, body: 2 } },
  { n: "Fire Strike", l: 10, d: "1d6", k: "Action", fx: "AGI 10 save or 1d4 extra fire", r: { mind: 1, fire: 1 } },
  { n: "Curse", l: 12, k: "Utility", fx: "HP 10 save · disadvantage on attack rolls for 2 turns", r: { body: 2, nature: 1 } },
  { n: "Bind", l: 13, k: "Utility", fx: "STR 10 save · bound 3 turns, can save each turn", r: { earth: 3, nature: 1 } },
  { n: "Wind Bolt", l: 15, d: "1d10", k: "Action", fx: "10 ft knockback", r: { chaos: 1, air: 5 } },
  { n: "Identify Monster", l: 17, k: "Utility", fx: "Reveals a monster's weakness", r: { body: 3, mind: 3 } },
  { n: "Water Bolt", l: 18, d: "1d10", k: "Action", fx: "Halves movement for 3 turns", r: { chaos: 1, water: 5 } },
  { n: "Bones to Bananas", l: 20, k: "Utility", fx: "Bones become bananas (heal 5 HP each, per ITEMS). Not on living targets", r: { earth: 3, body: 1, nature: 1 } },
  { n: "Earth Bolt", l: 20, d: "1d12", k: "Action", fx: "STR 10 save or knocked prone", r: { chaos: 1, earth: 5 } },
  { n: "Telekinetic Grab", l: 22, k: "Utility", fx: "Grab an object up to 30 ft away", r: { law: 1, air: 10 } },
  { n: "Fire Bolt", l: 24, d: "1d10", k: "Action", fx: "AGI 13 save or 1d6 extra fire", r: { chaos: 1, fire: 5 } },
  { n: "Magic Dart", l: 26, d: "2d8", k: "Action", fx: "Advantage to hit", r: { chaos: 1, mind: 5 } },
  { n: "Superheat Item", l: 30, k: "Utility", fx: "Heats an item, melts metal. On an enemy, works like Heat Metal", r: { nature: 1, fire: 10 } },
  { n: "Wind Blast", l: 33, d: "2d8", k: "Action", fx: "15 ft knockback", r: { death: 1, air: 10 } },
  { n: "Greater Barrier", l: 34, k: "Utility", fx: "Reduce the next instance of damage by 2d6", r: { law: 2, chaos: 2, body: 5 } },
  { n: "Water Blast", l: 35, d: "2d8", k: "Action", fx: "Halves movement for 5 turns", r: { death: 1, water: 10 } },
  { n: "Entangle", l: 37, k: "Utility", fx: "STR 14 save · bound 5 turns, can save each turn", r: { earth: 10, nature: 3 } },
  { n: "Earth Blast", l: 38, d: "2d10", k: "Action", fx: "STR 10 save or stunned 1 turn", r: { death: 1, earth: 10 } },
  { n: "Enfeeble", l: 40, k: "Utility", fx: "HP 14 save · disadvantage on attacks for 3 turns", r: { body: 10, nature: 5 } },
  { n: "Fire Blast", l: 42, d: "2d8", k: "Action", fx: "AGI 15 save or 1d8 extra fire", r: { death: 1, fire: 10 } }
];

export const PRAYERS = [
  { n: "Rock Skin", l: 1, pp: 4, fx: "+6 melee AC" },
  { n: "Quick Reflexes", l: 3, pp: 4, fx: "+6 ranged AC" },
  { n: "Mystic Hide", l: 5, pp: 4, fx: "+6 magic AC" },
  { n: "Burst of Strength", l: 6, pp: 4, fx: "+3 melee damage" },
  { n: "Sharp Eye", l: 8, pp: 4, fx: "+3 ranged damage" },
  { n: "Learned Mind", l: 10, pp: 4, fx: "+3 magic damage" },
  { n: "Preserve", l: 12, pp: 6, fx: "Potion effects don't count down while active" },
  { n: "Steel Skin", l: 13, pp: 6, fx: "+10 melee AC" },
  { n: "Lightning Reflexes", l: 15, pp: 6, fx: "+10 ranged AC" },
  { n: "Mystic Barrier", l: 17, pp: 6, fx: "+10 magic AC" },
  { n: "Rapid Regeneration", l: 20, pp: 8, fx: "Regenerate 5 HP per turn" },
  { n: "Superhuman Strength", l: 23, pp: 8, fx: "+6 melee damage" },
  { n: "Eagle Eye", l: 26, pp: 8, fx: "+6 ranged damage" },
  { n: "Arcane Mind", l: 29, pp: 8, fx: "+6 magic damage" },
  { n: "Retribution", l: 33, pp: 8, fx: "On death, explode for 8d6 fire in 15 ft, losing one death save" },
  { n: "Protect from Melee", l: 35, pp: 10, fx: "Enemy has disadvantage on melee attacks, resistance to melee" },
  { n: "Protect from Ranged", l: 37, pp: 10, fx: "Enemy has disadvantage on ranged attacks, resistance to ranged" },
  { n: "Protect from Magic", l: 39, pp: 10, fx: "Enemy has disadvantage on magic attacks, resistance to magic" },
  { n: "Redemption", l: 41, pp: 6, fx: "Drains all points on activation. Heals 50% HP when you fall below 20%" }
];
export const PRAYER_BY = Object.fromEntries(PRAYERS.map(p => [p.n, p]));
export const PRAYER_BONUS = {
  "Rock Skin": { ac: "melee", v: 6 }, "Steel Skin": { ac: "melee", v: 10 },
  "Quick Reflexes": { ac: "ranged", v: 6 }, "Lightning Reflexes": { ac: "ranged", v: 10 },
  "Mystic Hide": { ac: "magic", v: 6 }, "Mystic Barrier": { ac: "magic", v: 10 },
  "Burst of Strength": { dmg: "melee", v: 3 }, "Superhuman Strength": { dmg: "melee", v: 6 },
  "Sharp Eye": { dmg: "ranged", v: 3 }, "Eagle Eye": { dmg: "ranged", v: 6 },
  "Learned Mind": { dmg: "magic", v: 3 }, "Arcane Mind": { dmg: "magic", v: 6 }
};

export const STATS = [
  ["hitpoints", "Hitpoints"], ["attack", "Attack"], ["strength", "Strength"], ["defense", "Defense"],
  ["ranged", "Ranged"], ["magic", "Magic"], ["prayer", "Prayer"]
];
export const STAT_NAME = Object.fromEntries(STATS);

/* ---------- Weapons (RUNE WEAPONSTATS.pdf) ---------- */
export const SPECIALS = {
  dagger: { n: "Double Hit", cost: 25, kind: "attack", hits: 2, desc: "Hits twice" },
  longsword: { n: "Cleave", cost: 40, kind: "attack", extra: "1d8", desc: "Deals 1d8 extra damage" },
  mace: { n: "Shatter", cost: 30, kind: "attack", note: "Enemy melee AC lowered by 50% for 2 turns", desc: "Lowers the enemy's melee AC by 50% for 2 turns" },
  battleaxe: { n: "Warcry", cost: 100, kind: "buff", desc: "Doubles your Strength for 2 turns" },
  "2h": { n: "Sweep", cost: 50, kind: "attack", note: "Hits everything in a cone in front of you", desc: "Deals damage in a cone in front of you" },
  spear: { n: "Shove", cost: 30, kind: "utility", desc: "STR 10 saving throw to push the enemy 20 feet" },
  shortbow: { n: "Triple Knock", cost: 50, kind: "attack", hits: 3, desc: "Shoots 3 arrows, each rolls to hit and damage" },
  longbow: { n: "Power Shot", cost: 60, kind: "attack", extra: "1d12", desc: "Deals 1d12 extra damage" },
  crossbow: { n: "Pierce", cost: 50, kind: "attack", extra: "1d6", note: "Pierces up to two enemies", desc: "Pierces up to two enemies, deals 1d6 extra damage" },
  staff: { n: "Boost", cost: 50, kind: "buff", desc: "Raises your Magic level by 15 for 2 turns" }
};
const W = (n, dmg, type, extra) => Object.assign({ n, dmg, type }, extra || {});
export const WEAPONS = [
  W("Iron dagger", "1d4", "dagger"), W("Iron longsword", "1d6", "longsword"), W("Steel longsword", "1d8", "longsword"),
  W("Steel mace", "2d4", "mace"), W("Steel battleaxe", "1d10", "battleaxe"), W("Steel 2H sword", "2d6", "2h"),
  W("Mithril 2H sword", "2d6+3", "2h"), W("Mithril hasta", "1d10", "spear", { note: "Extra reach" }),
  W("Oak shortbow", "1d6", "shortbow"), W("Willow shortbow", "1d8", "shortbow"), W("Maple longbow", "1d12", "longbow"),
  W("Steel crossbow", "2d6", "crossbow"),
  W("Staff of air", "1d4", "staff", { rune: "air" }), W("Staff of water", "1d4", "staff", { rune: "water" }),
  W("Staff of earth", "1d4", "staff", { rune: "earth" }), W("Staff of fire", "1d4", "staff", { rune: "fire" }),
  W("Air battlestaff", "1d6", "staff", { rune: "air", note: "+4 damage on air spells", spellBonus: { air: 4 } }), W("Water battlestaff", "1d6", "staff", { rune: "water", note: "+4 damage on water spells", spellBonus: { water: 4 } }),
  W("Earth battlestaff", "1d6", "staff", { rune: "earth", note: "+4 damage on earth spells", spellBonus: { earth: 4 } }), W("Fire battlestaff", "1d6", "staff", { rune: "fire", note: "+4 damage on fire spells", spellBonus: { fire: 4 } }),
  W("Dust battlestaff", "1d8", "staff", { runes: ["air", "earth"], note: "+4 damage on air and earth spells", spellBonus: { air: 4, earth: 4 } })
];
export const WEAPON_MAP = Object.fromEntries(WEAPONS.map(w => [w.n.toLowerCase(), w]));
export const weaponInfo = n => n ? WEAPON_MAP[String(n).trim().toLowerCase()] || null : null;
const isRangedType = t => t === "shortbow" || t === "longbow" || t === "crossbow";
export const needsArrows = w => !!w && (w.type === "shortbow" || w.type === "longbow");
export const styleOf = w => (w && isRangedType(w.type) ? "ranged" : "melee");

/* ---------- Armour (ARMORIT PDFs) ---------- */
const A = (n, c, melee, ranged, magic, extra) => Object.assign({ n, c, melee, ranged, magic }, extra || {});
export const PLATE = "Disad. on stealth, reduces movement speed by 5 feet";
const AVARICE = "Lesser Avarice: food heals 1 less HP";
const ZAM = "Zamorak's Wrath: Zamorakian followers hate you";
export const ARMOUR = [
  A("Blue wizard hat", "Wizard", 4, 2, 4), A("Blue wizard robe top", "Wizard", 4, 3, 5), A("Blue wizard skirt", "Wizard", 4, 3, 5),
  A("Black wizard hat", "Wizard", 4, 2, 4), A("Black wizard robe top", "Wizard", 5, 4, 6), A("Black wizard skirt", "Wizard", 5, 4, 6),
  A("Mystic hat", "Wizard", 4, 4, 6), A("Mystic robe top", "Wizard", 6, 4, 6), A("Mystic skirt", "Wizard", 6, 4, 6),
  A("Amulet of magic", "Wizard", 0, 0, 0, { note: "+2 to magic attack and damage rolls, +5 Magic level", fx: { hit: { magic: 2 }, dmg: { magic: 2 }, lvl: { magic: 5 } } }),
  A("Iron platebody", "Warrior", 6, 4, 3, { note: PLATE }), A("Iron platelegs", "Warrior", 6, 4, 3, { note: PLATE }),
  A("Iron full helm", "Warrior", 4, 3, 3), A("Iron kiteshield", "Warrior", 2, 2, 1),
  A("Steel platebody", "Warrior", 7, 5, 3, { note: PLATE }), A("Steel platelegs", "Warrior", 7, 5, 3, { note: PLATE }),
  A("Steel full helm", "Warrior", 4, 4, 3), A("Steel kiteshield", "Warrior", 3, 3, 1),
  A("Mithril platebody", "Warrior", 8, 6, 4, { note: PLATE }), A("Mithril platelegs", "Warrior", 8, 6, 4, { note: PLATE }),
  A("Mithril full helm", "Warrior", 5, 4, 4), A("Mithril kiteshield", "Warrior", 4, 4, 2),
  A("Amulet of strength", "Warrior", 0, 0, 0, { note: "+4 to melee damage rolls, +5 Strength level", fx: { dmg: { melee: 4 }, lvl: { strength: 5 } } }),
  A("Frog-leather tunic", "Ranger", 5, 4, 6), A("Frog-leather chaps", "Ranger", 5, 4, 6), A("Coif", "Ranger", 4, 3, 5),
  A("Ranger tunic", "Ranger", 6, 5, 7), A("Ranger chaps", "Ranger", 6, 5, 7), A("Ranger hat", "Ranger", 4, 4, 6),
  A("Green d'hide tunic", "Ranger", 7, 6, 9, { note: AVARICE, avarice: true }), A("Green d'hide chaps", "Ranger", 7, 6, 9, { note: AVARICE, avarice: true }),
  A("Green d'hide vambraces", "Ranger", 1, 1, 3, { note: AVARICE, avarice: true }),
  A("Amulet of accuracy", "Ranger", 0, 0, 0, { note: "+4 to ranged attack rolls, +5 to Ranged level", fx: { hit: { ranged: 4 }, lvl: { ranged: 5 } } }),
  A("Monk robe top", "Priest", 5, 5, 5), A("Monk robe skirt", "Priest", 5, 5, 5),
  A("Holy symbol", "Priest", 0, 0, 0, { note: "Each active prayer costs 1 less prayer point per turn, " + ZAM + ", +5 Prayer level", fx: { ppLess: 1, lvl: { prayer: 5 } } }),
  A("Holy book", "Priest", 0, 0, 0, { note: "Fully restore spent prayer points once a day, " + ZAM + ", +5 Prayer level", fx: { lvl: { prayer: 5 } } }),
  A("Leather gloves", "General", 0, 0, 0, { note: "Protects hands" }), A("Leather boots", "General", 0, 0, 0, { note: "Protects feet" }),
  A("Red cape", "General", 0, 0, 0, { note: "Very fashion, wow" }), A("Black cape", "General", 0, 0, 0, { note: "Used by certain individuals, \"Stand and deliver!\"" })
];
export const ARMOUR_SRC = { Wizard: "WIZARD ARMORIT.pdf", Warrior: "WARRIOR ARMORIT.pdf", Ranger: "RANGER ARMORIT.pdf", Priest: "PRIEST ARMORIT.pdf", General: "PRIEST ARMORIT.pdf" };
export const armourInfo = n => ARMOUR.find(a => a.n.toLowerCase() === String(n).trim().toLowerCase()) || null;
export const wornFrom = n => { const a = armourInfo(n); return { n: a ? a.n : n, melee: a ? a.melee : 0, ranged: a ? a.ranged : 0, magic: a ? a.magic : 0 }; };

/* ---------- Items (ITEMS.pdf + shop goods). stack = one slot per type, like OSRS ---------- */
export const ITEM_LIST = [
  { n: "Bread roll", kind: "food", heal: 6 }, { n: "Trout", kind: "food", heal: 10 }, { n: "Tuna", kind: "food", heal: 15 },
  { n: "Banana", kind: "food", heal: 5, desc: "Heals 5 HP. Also made by Bones to Bananas" },
  { n: "Strength potion", kind: "potion", boost: "strength", desc: "Strength +15 for 2 turns" },
  { n: "Ranged potion", kind: "potion", boost: "ranged", desc: "Ranged +15 for 2 turns" },
  { n: "Magic potion", kind: "potion", boost: "magic", desc: "Magic +15 for 2 turns" },
  { n: "Defense potion", kind: "potion", boost: "defense", desc: "Defense +15 for 2 turns" },
  { n: "Prayer potion", kind: "potion", prayer: 0.25, desc: "Restores 25% of your prayer points" },
  { n: "Saradomin brew", kind: "potion", brew: true, desc: "Heals 20 HP, drains all combat stats by 20 for 2 turns" },
  { n: "Iron arrows", stack: true, ammo: { dmg: 1 }, desc: "+1 ranged damage" },
  { n: "Steel arrows", stack: true, ammo: { dmg: 2 }, desc: "+2 ranged damage" },
  { n: "Poisoned iron arrows", stack: true, ammo: { dmg: 1, poison: "1d4" }, desc: "+1 ranged damage, 1d4 extra poison damage" },
  { n: "Fishing bait", stack: true },
  { n: "Imp repellent", desc: "Imps hate it" }, { n: "Bedroll", desc: "A long rest on it fully restores everything" },
  { n: "Beer" }, { n: "Raw trout", desc: "Cook it first" }, { n: "Raw tuna", desc: "Cook it first" },
  { n: "Chisel" }, { n: "Hammer" }, { n: "Spade" }, { n: "Pestle and mortar" }, { n: "Bucket" }, { n: "Knife" }, { n: "Lockpick" },
  { n: "Needle and thread" }, { n: "Tinderbox" }, { n: "Steel pickaxe" }, { n: "Steel axe" }, { n: "Fishing rod" },
  { n: "Lantern" }, { n: "Rope" }
];
export const ITEM_CAT = Object.fromEntries(ITEM_LIST.map(i => [i.n.toLowerCase(), i]));

export const LIFE_SKILLS = [
  ["Agility", "Ability to perform agile tasks and affects initiative"], ["Thieving", "Ability to perform sneaky tasks"],
  ["Crafting", "Ability to create jewellery and other intricate things"], ["Fletching", "Ability to create things out of wood"],
  ["Hunting", "Ability to track monsters and discern weaknesses"], ["Mining", "Ability to mine and recognise ores and metals"],
  ["Smithing", "Ability to create things out of metal"], ["Fishing", "Ability to catch fish and recognise fish species"],
  ["Cooking", "Ability to cook food without burning it and detect spoiled goods"], ["Woodcutting", "Ability to cut down trees"],
  ["Herblore", "Ability to identify potions and create them"]
];
export const SKILL_DESC = Object.fromEntries(LIFE_SKILLS.map(([n, d]) => [n.toLowerCase(), d]));

export const SHOPS = [
  { n: "Aubury's Rune Shop", items: [
    { n: "Air rune", p: 5, rune: "air" }, { n: "Water rune", p: 5, rune: "water" }, { n: "Earth rune", p: 5, rune: "earth" }, { n: "Fire rune", p: 5, rune: "fire" },
    { n: "Body rune", p: 6, rune: "body" }, { n: "Mind rune", p: 10, rune: "mind" }, { n: "Chaos rune", p: 30, rune: "chaos" }, { n: "Death rune", p: 100, rune: "death" }] },
  { n: "Zaff's Superior Staffs", items: [
    { n: "Staff of air", p: 100 }, { n: "Staff of water", p: 100 }, { n: "Staff of earth", p: 100 }, { n: "Staff of fire", p: 100 },
    { n: "Air battlestaff", p: 300 }, { n: "Water battlestaff", p: 300 }, { n: "Earth battlestaff", p: 300 }, { n: "Fire battlestaff", p: 300 }] },
  { n: "Blue Moon Inn", items: [{ n: "Beer", p: 3 }, { n: "Bread roll", p: 3 }, { n: "Trout", p: 8 }, { n: "Tuna", p: 15 }] },
  { n: "Varrock General Store", items: [
    { n: "Hammer", p: 5 }, { n: "Tinderbox", p: 5 }, { n: "Spade", p: 5 }, { n: "Knife", p: 5 }, { n: "Needle and thread", p: 5 },
    { n: "Steel pickaxe", p: 50 }, { n: "Steel axe", p: 50 }, { n: "Chisel", p: 5 }, { n: "Pestle and mortar", p: 10 },
    { n: "Raw trout", p: 10 }, { n: "Raw tuna", p: 20 }, { n: "Fishing bait", p: 1 }, { n: "Fishing rod", p: 20 }] },
  { n: "Horvik's Armour Shop", items: [
    { n: "Iron platebody", p: 50 }, { n: "Steel platebody", p: 100 }, { n: "Mithril platebody", p: 500 }, { n: "Iron platelegs", p: 40 }, { n: "Steel platelegs", p: 80 }] },
  { n: "Lowe's Archery Emporium", items: [
    { n: "Iron arrows", p: 5, desc: "+1 ranged damage" }, { n: "Steel arrows", p: 10, desc: "+2 ranged damage" },
    { n: "Oak shortbow", p: 40 }, { n: "Willow shortbow", p: 100 }, { n: "Maple longbow", p: 400 },
    { n: "Poisoned iron arrows", p: 15, desc: "+1 ranged damage, 1d4 extra poison damage" }] },
  { n: "Varrock Weapon Shop", items: [
    { n: "Iron dagger", p: 30 }, { n: "Iron longsword", p: 50 }, { n: "Steel longsword", p: 100 }, { n: "Steel mace", p: 90 },
    { n: "Steel battleaxe", p: 110 }, { n: "Steel 2H sword", p: 200 }, { n: "Mithril 2H sword", p: 500 }] }
];

/* ---------- Classes (CLASSES.pdf, CLASSES 2.pdf, starting kit) ---------- */
export const CLASSES = {
  warrior: { name: "Warrior", blurb: "Heavy plate and the hardest hits. Bonus damage on bloodied enemies.",
    stats: { hitpoints: 35, attack: 30, strength: 36, defense: 29, ranged: 10, magic: 5, prayer: 18 },
    worn: ["Iron full helm", "Iron platebody", "Iron platelegs", "Iron kiteshield", "Leather gloves", "Leather boots"],
    weapon: "Steel longsword",
    items: [["Steel mace", 1], ["Trout", 10], ["Steel pickaxe", 1], ["Hammer", 1], ["Bedroll", 1]],
    runes: {}, gp: 50, prof: "Proficient in medium and heavy armor, martial and simple weapons and shields", order: ["prayers", "spells"] },
  ranger: { name: "Ranger", blurb: "Shoots from range with a +5 bonus at distance. Tracks and hunts beasts.",
    stats: { hitpoints: 28, attack: 16, strength: 20, defense: 20, ranged: 34, magic: 14, prayer: 20 },
    worn: ["Coif", "Frog-leather tunic", "Frog-leather chaps", "Leather gloves", "Leather boots"],
    weapon: "Willow shortbow",
    items: [["Iron arrows", 30], ["Iron longsword", 1], ["Trout", 10], ["Steel axe", 1], ["Lantern", 1], ["Rope", 1], ["Needle and thread", 1], ["Tinderbox", 1], ["Knife", 1], ["Fishing rod", 1], ["Bedroll", 1]],
    runes: {}, gp: 20, prof: "Proficient in medium armor, martial and simple weapons and shields", order: ["prayers", "spells"] },
  wizard: { name: "Wizard", blurb: "Fragile but powerful. Runes are your ammo, and a staff makes one kind free.",
    stats: { hitpoints: 20, attack: 10, strength: 5, defense: 10, ranged: 8, magic: 37, prayer: 15 },
    worn: ["Blue wizard hat", "Blue wizard robe top", "Blue wizard skirt", "Leather boots"],
    weapon: "Staff of air",
    items: [["Staff of earth", 1], ["Bread roll", 10], ["Chisel", 1], ["Bedroll", 1]],
    runes: { air: 10, water: 10, earth: 10, fire: 10, mind: 20, body: 5, nature: 2 }, gp: 75, prof: "Proficient in light armour, simple and magical weapons", order: ["spells", "prayers"] },
  priest: { name: "Priest", blurb: "Prayers at half cost, and the only class that can pray for allies.",
    stats: { hitpoints: 23, attack: 20, strength: 23, defense: 25, ranged: 10, magic: 9, prayer: 34 },
    worn: ["Monk robe top", "Monk robe skirt", "Holy symbol", "Holy book", "Leather gloves"],
    weapon: "Steel mace",
    items: [["Bread roll", 10], ["Beer", 1], ["Rope", 1], ["Pestle and mortar", 1], ["Lantern", 1], ["Bedroll", 1]],
    runes: {}, gp: 100, prof: "Proficient in light/medium armour, simple and martial weapons and shields", order: ["prayers", "spells"] }
};
export const CLASS_ORDER = ["warrior", "ranger", "wizard", "priest"];
export const ABILITIES = {
  warrior: [["Blood for Bandos", "When hitting a bloodied enemy with melee you deal 1d6 extra damage"], ["Drums of War", "Beat your chest and give your allies advantage on damage and attack rolls for 2 turns, once a day"]],
  ranger: [["Armadyl's Precision", "+5 to hit with ranged attacks if the enemy is at least 15 feet away"], ["Woodsman", "Advantage against beasts and in hunting checks and +3 to initiative"]],
  wizard: [["Gaze of Zaros", "Heal 5 HP when anyone fails a magic saving throw in your line of sight"], ["Surging Power", "Cast three spells in one turn, gain 2 levels of exhaustion"]],
  priest: [["Saradomin's Favoured", "Your prayers cost 50% less prayer points"], ["Selfless", "You can use prayers on allies at 25% reduced cost. Priests are the only class that can buff others"]]
};

export const NOTES_DEFAULT = "Questions for Grei:\n- \n\nSession notes:\n";
