# Greis OSRS One-Shot: character sheet

A character sheet for Grei's homebrew tabletop one-shot, set in a world inspired by Old School RuneScape.

**Play it:** https://brizzbrett.github.io/greis-osrs-oneshot/

## Using it

1. Open the link, type your character's name and pick a class: Warrior, Ranger, Wizard or Priest.
2. You start with that class's stats, armour, weapon, pack and coins.
3. During play, use **End turn** to tick special energy back up, drain active prayers and count down boosts.
4. **Dice** in the top bar opens a dice tray that stays in view while you scroll, for manual rolls and to see your last attack, spell or initiative roll. On a phone it sits at the bottom of the screen. It remembers whether you left it open.
5. The top bar keeps only what you need during play: your name, the turn and **End turn**, **Undo**, **Dice** and your room. Short and long rests, Pray at altar, the Rulebook, themes and the save status are under **More**.
6. HP, prayer, special and exhaustion sit in one compact strip of small orbs with their controls beside them, and armour class, to hit, damage and speed in a row of chips below (hover a chip or a name for the details). If you prefer the big orbs and cards, pick **Classic** under **More**, then **Vitals**; it's remembered in this browser.
7. Panels fold: click a panel's heading to fold it down to one line (its summary, like your pack slots or gold, stays in view). Each class starts with its most-used panels at the top and the rest folded: a Wizard sees the spellbook and rune pouch first, a Priest their prayers, a Warrior or Ranger their weapon. The spellbook and rune pouch open by themselves once you have runes, and Stats while a boost is running. Whatever you fold or open is remembered for your class, and **More** has **Fold all**, **Open all** and **Reset**. Locked spells and prayers past the next one you'll unlock sit behind a **Show more** button.
8. **Advantage** rolls the d20 twice and keeps the higher; the log marks it with an ADVANTAGE badge and shows both dice. When a warrior uses Drums of War on you, tick **Drums of War** on your Weapon panel: your attacks and spells get advantage on the hit and the damage, each roll gets its own log line with a ✓ on the to-hit and damage that count, and it switches off after 2 of your turns.

The sheet covers:

- HP, prayer points, special energy and exhaustion, plus death saves when you're down
- AC from your worn armour, and to-hit and damage bonuses
- Weapon attacks and specials, the spellbook with rune costs, and prayers
- Potions, food, shops, life skills, and saves and checks
- A searchable rulebook with the text of all of Grei's rule PDFs, plus an FAQ for questions the PDFs don't answer
- God themes: each class follows its god (Warrior Bandos, Ranger Armadyl, Wizard Zaros, Priest Saradomin), with the god's colours and symbol on the page. Pick another god (Zamorak, Guthix, Seren and the rest) from the theme menu under **More**, plus light or dark

## Playing together

1. The DM opens the site and clicks **Start a session as DM**. That opens the DM screen with a room code like `GREI-4821`, and **Invite** copies a link that joins straight in. The DM's top bar keeps the round, **Undo turn**, **Next turn**, **Dice** and **Invite**; the Rulebook, New room code, Leave session, panel folding and themes are under **More**.
2. Players open the invite link, or click **Play together** and type the code.
3. Everyone's sheet then syncs live:
   - **Party:** each player's HP, prayer, special energy, AC and status
   - **Table feed:** every roll and action, with names
   - **Turn order:** built from initiative rolls. End turn passes to the next player and the round counter goes up. The DM can type anyone's initiative into the turn order, and **Add everyone** puts the whole table in it.
   - **Real dice:** players can type an initiative they rolled themselves. The DM's **Adjust** button on each player changes their initiative, HP (or applies damage and healing), prayer, special energy, exhaustion and death saves, for rolls made at the table or to fix mistakes. Changes show in the feed, and reach players who are offline when they come back.
   - **Enemies:** players see names and whether an enemy is bloodied or down. Only the DM sees HP and AC. Picking a bloodied enemy as your target turns on Blood for Bandos.
   - **Priest prayers on allies:** they apply to the ally's own AC and damage.
   - **DM dice:** **Dice** in the DM's top bar opens a tray for public or secret rolls; public ones go to the table feed.
   - **Removing a player:** the DM clicks **Remove from session** on a player (twice, to confirm). They leave the party and turn order, and the database stops them rejoining, posting or reading the session until the DM clicks **Let back in**. Sign-in is anonymous, so someone who clears their browser data comes back as a new player.
   - **New room code** (under More): the DM can move the session to a fresh code at any time (two clicks). Turn order, enemies, the feed and the removed list come along, everyone still in the session is moved automatically (players who were offline follow the next time they open the site), and the old code stops working. Remove anyone unwanted first, then change the code, and they can't find the new one.
   - **Bestiary:** the DM's prepared enemies, saved on the DM's own computer. Import a list (CSV, pasted spreadsheet rows or JSON, one enemy per line: name, HP, AC, then optional initiative bonus, attack bonus, damage and notes), or add them one at a time. Nothing joins the fight until the DM clicks **Add to fight**, which can add several at once (Goblin 1, Goblin 2…). Enemies with an attack get an **Attack** button that rolls to hit and damage. **Download as CSV** keeps a copy or moves the list to another computer.
   - **Grei's monsters:** **Load Grei's monsters** adds the 21 monsters from Grei's monster stat sheets, with separate melee, ranged and magic AC, their attacks (rolled with Grei's stats), spells up to their Magic level, prayers up to their Prayer level, and a picture of each original stat block. The file (`monsters.json`) is DM-only and isn't published with the site, so the DM picks their own copy when asked.
   - **Editing:** **Edit** on a bestiary entry or an enemy in the fight changes its name, HP, AC, initiative, Magic level, multiattack and every attack (dice, modifiers, to-hit, extra damage, notes). **Download everything** saves the whole bestiary with all of that; the CSV keeps one attack per enemy.

**Stuck on "Couldn't reach the session server"?** Ad and tracker blockers often block the sign-in and database the sessions need, including the ones built into Opera GX and Brave. Click the shield icon in the address bar and turn blocking off for this site, then reload.

Sessions run on Firebase Realtime Database with anonymous sign-in, so nobody needs an account. The Firebase config in `js/net.js` is meant to be public. The database's security rules decide who can read and change what; the current rules are in `database.rules.json` (paste them into the Firebase console under Realtime Database, then Rules).

**Owlbear Rodeo:** add `https://brizzbrett.github.io/greis-osrs-oneshot/manifest.json` as a custom extension and the sheet opens in a panel next to the map.

## Saving

Your sheet saves in your browser automatically. A different browser, another device or clearing site data starts you fresh.
To keep your character safe or move it, use **Download backup** (under Notes), then **Load backup** on the other device.

## Credits

Game and rules by Grei. Sheet built for the playtest.

God symbols from the [Old School RuneScape Wiki](https://oldschool.runescape.wiki/), © Jagex.

Fan-made and not affiliated with Jagex or RuneScape.

## Working on the code

There's no build step: GitHub Pages serves the files as they are. The page uses JavaScript modules, which browsers won't run from a `file://` address, so to try changes locally run `python3 -m http.server 8000` in this folder and open http://localhost:8000.

| File | What's in it |
|---|---|
| `index.html` | The page shell: fonts, stylesheets, the rulebook drawer and the toast |
| `css/theme.css` | Light and dark colours, and each god's theme and symbol |
| `css/base.css` | Page basics, type, the top bar and buttons |
| `css/sheet.css` | The character sheet: orbs, combat cards, panels, the dice tray |
| `css/rulebook.css`, `css/session.css` | The rulebook drawer; the class picker, sessions and the DM screen |
| `js/main.js` | Entry point: wires up events, loads the saved sheet, connects to sessions |
| `js/data.js`, `js/data/rulebook.js` | Game data from Grei's PDFs; the rulebook and FAQ text |
| `js/state.js`, `js/save.js` | The sheet state, undo and the log; saving it |
| `js/derived.js` | Values worked out from the sheet: max HP, AC, modifiers, rolls |
| `js/layout.js` | Each class's panel order, which panels start folded, and remembering folds |
| `js/render/` | Building the page: `page.js` redraws it, the rest build its parts (`hud.js` is the compact vitals) |
| `js/actions/` | What each button does (`sheet.js` for players, `session.js` for sessions and the DM) |
| `js/events.js` | Page-wide listeners: clicks on `data-act` buttons, typing, keyboard shortcuts |
| `js/session.js`, `js/bestiary.js`, `js/net.js` | Live sessions, the DM's bestiary, and the Firebase connection |
| `js/theme.js`, `js/rulebook.js`, `js/ui.js`, `js/util.js` | Theme picker, rulebook drawer, small UI and general helpers |

Every button has `data-act="<name>"`; `js/events.js` looks the name up in `js/actions/` and runs it. Actions change the sheet through `mutate()` (in `js/state.js`), which saves an undo step, logs what happened, saves and redraws.

**Testing:** `tests/smoke.mjs` plays through every class (on a wide and a phone-sized screen) and a DM and player session in Chromium, and fails on any page error or broken step. Sessions run against `tests/fake-net.js`, a stand-in for Firebase, so it needs no database. Run it from `tests/` with `npm install`, `npx playwright install chromium`, then `npm test`.
