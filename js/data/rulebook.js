// The text of Grei's rule PDFs and the FAQ, shown in the rulebook drawer.
import { ABILITIES, ARMOUR, ARMOUR_SRC, LIFE_SKILLS, PRAYERS, SHOPS, SPELLS } from "../data.js";

// Answers from the playtest chat for things the PDFs don't say. The PDFs win wherever they do say.
const FAQ = [
  ["How do my stat levels turn into bonuses?", "Every 10 levels in a stat gives +1 to its modifiers. Magic 37 gives +3 to hit and damage with spells, and Defense 10 gives +1 to all three ACs."],
  ["Which stats do melee attacks use?", "To-hit comes from Attack and damage from Strength. Spells use Magic for both."],
  ["How do saving throws work?", "The same for players as for enemies: d20 + the stat's bonus against the DC. A STR 10 save is d20 + your Strength bonus, and an AGI save uses your Agility life skill."],
  ["What if a save names a D&D stat like DEX, CON, WIS or CHA?", "Use Grei's stat in its place: DEX is an AGI save, CON is an Attack save, WIS is a Magic save and CHA is a Prayer save."],
  ["Do life skills give a bonus?", "Yes, +1 per 10 points, like stats. 20 points in Thieving gives +2."],
  ["How much does Agility add to initiative?", "LIFE SKILLS says Agility affects initiative but not by how much. The sheet uses the usual +1 per 10 Agility points, plus +3 for a Ranger's Woodsman. Nothing else adds to initiative. Grei hasn't confirmed the Agility amount yet."],
  ["Which spells are bonus actions?", "Any spell that doesn't deal damage, including Curse, Confuse, Bind, Barrier and Bones to Bananas."],
  ["How does exhaustion work?", "Like D&D 2024: each level gives −2 to every d20 roll and −5 ft speed, and level 6 is death. It doesn't affect AC. A long rest clears it."],
  ["What's my speed?", "30 ft. Each platebody or platelegs piece takes off 5 ft (both together is −10 ft), and so does each level of exhaustion."],
  ["What happens at 0 HP?", "You make D&D death saves."],
  ["What happens on a natural 20?", "It's a critical hit: roll double the damage dice and add your modifiers once, so 1d6+3 becomes 2d6+3. Extra dice like Blood for Bandos, Cleave or poison are doubled too. The sheet does this for you, and it works the same for enemies."],
  ["What does bloodied mean?", "An enemy at half HP or less, or whenever the DM says so. It matters for Blood for Bandos."],
  ["What do I start with?", "Prayer points equal to your Prayer level, and 100% special attack energy."],
  ["Do level boosts unlock higher spells?", "Yes. Boost, potions and amulets unlock spells while they last, and they stack: Boost + a magic potion is +30 Magic."],
  ["What does a long rest do without a bedroll or inn?", "It restores prayer, special energy and exhaustion, but you don't heal."],
  ["Does a bedroll heal?", "Yes. GENERAL RULES says a long rest on a bedroll fully restores everything, which is the newer rule. ITEMS still has the old line saying it doesn't heal HP."],
  ["How do the inn's temporary hitpoints work?", "They sit on top of your max HP and go first when you take damage. The advantage on hit rolls lasts your first round of combat. On the sheet, ending your turn uses it up."],
  ["How many slots do things take?", "Like OSRS: each item takes a slot, and stackables (runes, arrows, gp) take one slot per type however many you have."],
  ["How much does a banana heal?", "5 HP. ITEMS was updated to 5, but the Bones to Bananas spell text still says 3."],
  ["Does a prayer potion round up?", "Yes. 25% of 15 prayer points restores 4."],
  ["How does the holy symbol work with several prayers?", "Each active prayer costs 1 less per turn, so two prayers save 2 points a turn."],
  ["How do the priest's discounts add up?", "Prayers on yourself cost 50%, and prayers on allies cost 75%. They don't stack into a bigger discount. The sheet rounds halves up, which Grei hasn't confirmed yet."],
  ["Can life skills go above 30, or past 80 points in total?", "Yes. The 80 points and the cap of 30 per skill are only for building your character. When the DM gives you levels, type the new number in; the sheet takes up to 99."],
  ["Who can put prayers on other players?", "Only priests, and they can put any prayer they know on an ally."],
  ["What do battlestaffs do?", "A battlestaff's +4 is added to spells of its element, and it gives unlimited runes of that element like a basic staff. The dust battlestaff counts as both air and earth."],
  ["What does Warcry double?", "Your Strength level, for 2 turns."],
  ["Does Armadyl's Precision work with spells?", "No, only ranged weapon attacks. With Triple Knock each arrow gets it, and each one uses up an arrow."],
  ["Do I get my arrows back?", "That's up to the DM."],
  ["How often can I use Surging Power?", "As often as you like. The 2 levels of exhaustion each time are the limit."],
  ["Which races can I play?", "Humans only for now."]
];
const acText = a => [a.melee || a.ranged || a.magic ? `${a.melee} melee AC, ${a.ranged} ranged AC, ${a.magic} magic AC` : "", a.note || ""].filter(Boolean).join(", ");
export const RULEBOOK = [
  { id: "general", tab: "General", sections: [
    { h: "General rules", src: "GENERAL RULES.pdf", rows: [
      "Activating a prayer is a bonus action, free to deactivate",
      "You can activate up to 3 prayers at once with a bonus action",
      "Damaging special attacks are actions",
      "Utility special attacks are bonus actions",
      "You can eat up to 2 pieces of food as a bonus action in a turn",
      "Using a potion is a bonus action",
      "You can switch a piece of gear for a bonus action or two pieces of gear for a bonus action and an action",
      "Short rest fully recovers special attack energy",
      "Special attack energy charges at a pace of 10% per turn",
      "Long rest or praying at an altar fully recovers prayer points",
      "Players get 80 skill points to allocate freely on lifeskills with a cap of 30 per skill",
      "Inventory limit of 28 items",
      "Runes, arrows and gp stack infinitely",
      "Charm rolls a d10 with 1-6 making the enemy change targets and 7-10 makes it confused and attack its own for a turn",
      "Utility spells are bonus actions",
      "Potions have 2 doses in them to drink",
      "Long rest on a bedroll fully restores everything",
      "Long rest in an inn fully restores everything and adds +10 temporary hitpoints and an advantage on hit rolls for the first round of combat once per day"
    ] }
  ] },
  { id: "faq", tab: "FAQ", sections: [
    { h: "Questions the PDFs don't answer", src: "Grei's answers from the playtest", intro: "If you can't find a rule in the PDFs or this FAQ, it most likely works the way it does in D&D.", faq: FAQ }
  ] },
  { id: "classes", tab: "Classes", sections: [
    { h: "Classes", src: "CLASSES.pdf · CLASSES 2.pdf", classes: [
      { k: "warrior", n: "Warrior",
        stats: [["Hitpoints", 35], ["Attack", 30], ["Strength", 36], ["Defense", 29], ["Ranged", 10], ["Magic", 5], ["Prayer", 18]],
        equip: "Leather boots, leather gloves, iron platebody, iron platelegs, iron kiteshield, iron full helm, steel longsword, steel mace, steel pickaxe, 10 trout, hammer, bedroll, 50gp",
        prof: "Proficient in medium and heavy armor, martial and simple weapons and shields",
        ab: ABILITIES.warrior },
      { k: "ranger", n: "Ranger",
        stats: [["Hitpoints", 28], ["Attack", 16], ["Strength", 20], ["Defense", 20], ["Ranged", 34], ["Magic", 14], ["Prayer", 20]],
        equip: "Leather boots, leather gloves, frog-leather tunic, frog-leather chaps, coif, willow shortbow, 30 iron arrows, steel axe, iron longsword, lantern, 10 trout, rope, needle and thread, tinderbox, knife, fishing rod, bedroll, 20gp",
        prof: "Proficient in medium armor, martial and simple weapons and shields",
        ab: ABILITIES.ranger },
      { k: "wizard", n: "Wizard",
        stats: [["Hitpoints", 20], ["Attack", 10], ["Strength", 5], ["Defense", 10], ["Ranged", 8], ["Magic", 37], ["Prayer", 15]],
        equip: "Leather boots, blue wizard hat, blue wizard robe top, blue wizard skirt, staff of air, staff of earth, 10 breadrolls, 20 mind runes, 10 of each elemental rune, 5 body runes, 2 nature runes, chisel, bedroll, 75gp",
        prof: "Proficient in light armour, simple and magical weapons",
        ab: ABILITIES.wizard },
      { k: "priest", n: "Priest",
        stats: [["Hitpoints", 23], ["Attack", 20], ["Strength", 23], ["Defense", 25], ["Ranged", 10], ["Magic", 9], ["Prayer", 34]],
        equip: "Leather gloves, monk robe top, monk robe skirt, holy symbol, holy book, steel mace, rope, bedroll, 10 breadrolls, beer, pestle and mortar, lantern, 100gp",
        prof: "Proficient in light/medium armour, simple and martial weapons and shields",
        ab: ABILITIES.priest }
    ] }
  ] },
  { id: "armour", tab: "Armour", sections: [
    { h: "Starting AC", src: "STARTING STATS.pdf", rows: [
      ["Warrior", "18 melee AC, 13 ranged AC, 10 magic AC (+2 to all from Defense)"],
      ["Ranger", "14 melee AC, 11 ranged AC, 17 magic AC (+2 to all from Defense)"],
      ["Wizard", "12 melee AC, 8 ranged AC, 14 magic AC (+1 to all from Defense)"],
      ["Priest", "10 melee AC, 10 ranged AC, 10 magic AC (+2 to all from Defense)"]
    ] }
  ].concat(["Wizard", "Warrior", "Ranger", "Priest", "General"].map(c => ({
    h: c === "General" ? "General gear" : c + " armour", src: ARMOUR_SRC[c],
    rows: ARMOUR.filter(a => a.c === c).map(a => [a.n, acText(a)])
  }))) },
  { id: "equipment", tab: "Weapons", sections: [
    { h: "Weapon special attacks", src: "RUNE WEAPONSTATS.pdf", rows: [
      ["Daggers", "Double Hit – 25%: hits twice"],
      ["Longswords", "Cleave – 40%: deals 1d8 extra dmg"],
      ["Maces", "Shatter – 30%: lowers enemy melee AC by 50% for 2 turns"],
      ["Battleaxes", "Warcry – 100%: doubles player strength for 2 turns"],
      ["2H swords", "Sweep – 50%: deals damage in a cone in front of you"],
      ["Spears", "Shove – 30%: STR 10 saving throw to push enemy 20 feet"],
      ["Shortbows", "Triple Knock – 50%: shoots 3 arrows, each roll to hit and dmg"],
      ["Longbows", "Power Shot – 60%: deals 1d12 extra damage"],
      ["Crossbows", "Pierce – 50%: pierces up to two enemies, deals extra 1d6 dmg"],
      ["Staves", "Boost – 50%: raises magic level by 15 for 2 turns"]
    ] },
    { h: "Weapons", src: "RUNE WEAPONSTATS.pdf", rows: [
      ["Iron dagger", "1d4"], ["Iron longsword", "1d6"], ["Steel longsword", "1d8"], ["Steel mace", "2d4"],
      ["Steel battleaxe", "1d10"], ["Steel 2H sword", "2d6"], ["Mithril 2H sword", "2d6 + 3"], ["Mithril hasta", "1d10, extra reach"],
      ["Oak shortbow", "1d6"], ["Willow shortbow", "1d8"], ["Maple longbow", "1d12"], ["Steel crossbow", "2d6"],
      ["Staff of air", "1d4 (inf. air runes)"], ["Staff of water", "1d4 (inf. water runes)"], ["Staff of earth", "1d4 (inf. earth runes)"], ["Staff of fire", "1d4 (inf. fire runes)"],
      ["Air battlestaff", "1d6 +4 air dmg"], ["Water battlestaff", "1d6 +4 water dmg"], ["Earth battlestaff", "1d6 +4 earth dmg"], ["Fire battlestaff", "1d6 +4 fire dmg"],
      ["Dust battlestaff", "1d8 (air/earth)"]
    ] }
  ] },
  { id: "items", tab: "Items", sections: [
    { h: "Items", src: "ITEMS.pdf", rows: [
      ["Bread roll", "Heals 6 HP"], ["Trout", "Heals 10 HP"], ["Banana", "Heals 5 HP"], ["Tuna", "Heals 15 HP"],
      ["Strength potion", "Boosts strength by 15 for 2 turns"], ["Ranged potion", "Boosts ranged by 15 for 2 turns"],
      ["Magic potion", "Boosts magic by 15 for 2 turns"], ["Defense potion", "Boosts defense by 15 for 2 turns"],
      ["Prayer potion", "Restores 25% of your prayer points"],
      ["Saradomin brew", "Heals 20HP but drains all combat stats by 20 for 2 turns"],
      ["Imp repellent", "Imps hate it"],
      ["General tools", "Chisel, hammer, spade, pestle and mortar, bucket, knife, lockpick, needle and thread, tinderbox, pickaxes, axes"],
      ["Bedroll", "Can be used to long rest but doesn't heal HP"]
    ] }
  ] },
  { id: "shops", tab: "Shops", sections: SHOPS.map(s => ({ h: s.n, src: "SHOPS.pdf", rows: s.items.map(it => [it.n, `${it.p}gp${it.desc ? " · " + it.desc : ""}`]) })) },
  { id: "skills", tab: "Life skills", sections: [{ h: "Life skills", src: "LIFE SKILLS.pdf", rows: LIFE_SKILLS.map(([n, dsc]) => [n, dsc]) }] },
  { id: "prayer", tab: "Prayer", sections: [
    { h: "Prayer effects", src: "PRAYER.pdf", rows: [
      ["Rock Skin", "Drains 4 pp per turn, adds 6 melee AC"],
      ["Steel Skin", "Drains 6 pp per turn, adds 10 melee AC"],
      ["Protect from Melee", "Drains 10 pp per turn, enemy has disadvantage on melee attacks and gives resistance to melee dmg"],
      ["Burst of Strength", "Drains 4 pp per turn, adds +3 melee dmg"],
      ["Superhuman Strength", "Drains 8 pp per turn, adds +6 melee dmg"],
      ["Quick Reflexes", "Drains 4 pp per turn, adds 6 ranged AC"],
      ["Lightning Reflexes", "Drains 6 pp per turn, adds 10 ranged AC"],
      ["Protect from Ranged", "Drains 10 pp per turn, enemy has disadvantage on ranged attacks and gives resistance to ranged dmg"],
      ["Sharp Eye", "Drains 4 pp per turn, adds +3 ranged dmg"],
      ["Eagle Eye", "Drains 8 pp per turn, adds +6 ranged dmg"],
      ["Mystic Hide", "Drains 4 pp per turn, adds 6 magic AC"],
      ["Mystic Barrier", "Drains 6 pp per turn, adds 10 magic AC"],
      ["Protect from Magic", "Drains 10 pp per turn, enemy has disadvantage on magic attacks and gives resistance to magic dmg"],
      ["Learned Mind", "Drains 4 pp per turn, adds +3 magic dmg"],
      ["Arcane Mind", "Drains 8 pp per turn, adds +6 magic dmg"],
      ["Redemption", "Drains 6 pp per turn and all points upon activating, heals 50% HP when player falls below 20% HP"],
      ["Retribution", "Drains 8 pp per turn, player explodes upon death dealing 8d6 fire dmg in a 15 foot radius losing one death save"],
      ["Preserve", "Drains 6 pp per turn, stops a potion's effect from draining during use"],
      ["Rapid Regeneration", "Drains 8 pp per turn, regenerates 5 HP per turn"]
    ] },
    { h: "Prayer levels", src: "PRAYER 2.pdf", levels: PRAYERS.map(p => [p.l, p.n]) }
  ] },
  { id: "spellbook", tab: "Spellbook", sections: [
    { h: "Spells", src: "SPELLBOOK.pdf", rows: [
      ["Wind Strike", "1d6 + spell mod (5 foot knockback)", "Mind + Air"],
      ["Water Strike", "1d6 + spell mod (halves movement for 2 turns)", "Mind + Water"],
      ["Earth Strike", "1d8 + spell mod", "Mind + Earth"],
      ["Fire Strike", "1d6 + spell mod (AGI 10 save 1d4 extra fire dmg)", "Mind + Fire"],
      ["Barrier", "Reduce the next instance of dmg by 1d8", "Law + 3 Mind + 2 Body"],
      ["Confuse", "Prayer 10 save (charmed for 2 turns)", "2 Body + 2 Mind"],
      ["Curse", "HP 10 save (disadvantage on attack rolls for 2 turns)", "2 Body + Nature"],
      ["Bind", "STR 10 save (bound for 3 turns, can save each turn)", "3 Earth + Nature"],
      ["Bones to Bananas", "Turns bones to bananas, cannot be used on a living target, bananas heal 3 HP", "3 Earth + Body + Nature"],
      ["Wind Bolt", "1d10 + spell mod (10 foot knockback)", "Chaos + 5 Air"],
      ["Identify Monster", "Reveals a monster's weakness", "3 Body + 3 Mind"],
      ["Water Bolt", "1d10 + spell mod (halves movement for 3 turns)", "Chaos + 5 Water"],
      ["Earth Bolt", "1d12 + spell mod (STR 10 save or knocked prone)", "Chaos + 5 Earth"],
      ["Fire Bolt", "1d10 + spell mod (AGI 13 save 1d6 extra fire dmg)", "Chaos + 5 Fire"],
      ["Telekinetic Grab", "Grabs an object up to 30 feet away", "Law + 10 Air"],
      ["Superheat Item", "Heats item, melts metal, if used on an enemy works like Heat Metal", "Nature + 10 Fire"],
      ["Magic Dart", "2d8 + spell mod (advantage to hit)", "Chaos + 5 Mind"],
      ["Greater Barrier", "Reduce the next instance of dmg by 2d6", "2 Law + 2 Chaos + 5 Body"],
      ["Wind Blast", "2d8 + spell mod (15 foot knockback)", "Death + 10 Air"],
      ["Water Blast", "2d8 + spell mod (halves movement for 5 turns)", "Death + 10 Water"],
      ["Earth Blast", "2d10 + spell mod (STR 10 save or stunned for 1 turn)", "Death + 10 Earth"],
      ["Fire Blast", "2d8 + spell mod (AGI 15 save or 1d8 extra fire dmg)", "Death + 10 Fire"],
      ["Entangle", "STR 14 save (bound for 5 turns, can save each turn)", "10 Earth + 3 Nature"],
      ["Enfeeble", "HP 14 save (disadvantage on attacks for 3 turns)", "10 Body + 5 Nature"]
    ] },
    { h: "Spell levels", src: "SPELLBOOK 2.pdf", levels: SPELLS.map(s => [s.l, s.n]) }
  ] }
];
