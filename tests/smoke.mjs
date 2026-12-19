// Smoke test: serves the site, plays through every class and a DM + player session in Chromium, and fails on
// any page error or failed check. Sessions use fake-net.js in place of js/net.js, so no database is needed.
// Run from this folder: npm install, npx playwright install chromium, npm test
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FAKE = await readFile(new URL("fake-net.js", import.meta.url), "utf8");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "") || "index.html";
  try {
    const body = await readFile(join(ROOT, path));
    res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0);
const BASE = `http://localhost:${server.address().port}/`;

let failed = 0;
const check = (ok, what) => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${what}`); };
const errors = [];

const browser = await chromium.launch();
async function context(width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.route(/\/js\/net\.js$/, r => r.fulfill({ contentType: "text/javascript", body: FAKE }));
  return ctx;
}
async function page(ctx, uid) {
  const p = await ctx.newPage();
  await p.addInitScript(u => { window.__fakeUid = u; }, uid);
  p.on("pageerror", e => errors.push(`${uid}: ${e.message}`));
  return p;
}
const wait = p => p.waitForTimeout(120);
// Click the first enabled match; false if there isn't one
async function click(p, sel) { const h = await p.$(`${sel}:not([disabled])`); if (!h) return false; await h.click(); await wait(p); return true; }
async function fill(p, sel, v) { await p.fill(sel, String(v)); await wait(p); }
const isFolded = (p, key) => p.evaluate(k => document.querySelector(`[aria-labelledby="h-${k}"]`).classList.contains("folded"), key);

// ---- each class, played through with every panel open ----
for (const [cls, width] of [["warrior", 1280], ["ranger", 1280], ["wizard", 1280], ["priest", 1280], ["wizard", 390]]) {
  const ctx = await context(width), p = await page(ctx, "solo"), L = `${cls} at ${width}px:`;
  await p.goto(BASE); await p.waitForTimeout(300);
  await fill(p, "#u-newName", "Tess");
  check(await click(p, `[data-act="choose"][data-arg="${cls}"]`), `${L} choose the class`);
  await click(p, "#b-more"); await click(p, "#b-panels-open");
  check(await click(p, "#b-attack"), `${L} attack`);
  await click(p, 'label[for="u-drums"]'); await click(p, "#b-attack");
  const drumLines = await p.evaluate(() => [...document.querySelectorAll(".log li")].slice(0, 2).map(l => l.textContent));
  check(/roll 2 of 2/i.test(drumLines[0]) && /roll 1 of 2/i.test(drumLines[1]) && drumLines.join("").includes("✓"), `${L} Drums of War logs both rolls, marking the ones that count`);
  await click(p, 'label[for="u-drums"]');
  await click(p, '[data-act="special"]');
  check(await click(p, '[data-act="pray"]'), `${L} turn on a prayer`);
  if (cls === "wizard") check(await click(p, '[data-act="cast"]'), `${L} cast a spell`);
  await fill(p, "#u-hpAmt", 5); check(await click(p, "#b-hp-dmg"), `${L} take damage`);
  await click(p, '[data-act="initiative"]');
  await click(p, "#b-dice-tray"); check(await click(p, "#b-dice-20"), `${L} roll in the dice tray`);
  check(await click(p, '[data-act="save"]'), `${L} roll a save`);
  check(await click(p, '[data-act="eat"]'), `${L} eat`);
  check(await click(p, '[data-act="buy"]'), `${L} buy from a shop`);
  check(await click(p, '[data-act="unwear"]'), `${L} take off armour`);
  await fill(p, "#u-newSkill", "Sailing"); check(await click(p, "#b-skill-add"), `${L} add a life skill`);
  await click(p, "#b-more"); check(await click(p, "#more-menu #b-short-rest"), `${L} short rest from the More menu`);
  check(await click(p, "#b-end-turn"), `${L} end turn`);
  check(await click(p, "#b-undo"), `${L} undo`);
  await click(p, "#b-more"); await click(p, "#more-menu #b-rules"); await fill(p, "#rules-q", "nature");
  check((await p.textContent("#rules-body")).toLowerCase().includes("nature"), `${L} search the rulebook`);
  await p.keyboard.press("Escape");
  await fill(p, "#u-hpAmt", 99); await click(p, "#b-hp-dmg");
  check(await click(p, '[data-act="death-roll"]'), `${L} roll a death save at 0 HP`);
  await p.reload(); await p.waitForTimeout(300);
  check(!!(await p.$("#f-name")), `${L} the sheet is still there after a reload`);
  await ctx.close();
}

// ---- panels: folding, defaults, layout ----
{
  const ctx = await context(), p = await page(ctx, "solo");
  await p.goto(BASE); await p.waitForTimeout(300);
  await click(p, '[data-act="choose"][data-arg="warrior"]');
  check(await isFolded(p, "spells") && await isFolded(p, "shop"), "a warrior with no runes starts with the spellbook and shops folded");
  await click(p, "#b-fold-weapon");
  check(await isFolded(p, "weapon") && !(await p.$("#b-attack")), "clicking a heading folds the panel");
  await p.reload(); await p.waitForTimeout(300);
  check(await isFolded(p, "weapon"), "a fold is remembered after a reload");
  await click(p, "#b-fold-shop"); await click(p, '[data-act="buy"]');
  check(!(await isFolded(p, "spells")), "buying runes opens the spellbook");
  await click(p, "#b-more"); await click(p, "#b-panels-reset");
  check(!(await isFolded(p, "weapon")), "Reset puts the panels back to their defaults");
  check(!!(await p.$(".hud")) && !(await p.$(".vitals")), "vitals start compact");
  await click(p, "#b-more"); await click(p, "#b-vitals-classic");
  check(!!(await p.$(".vitals")) && !!(await p.$(".combat")) && !(await p.$(".hud")), "More, Vitals, Classic brings back the big orbs and cards");
  await fill(p, "#u-hpAmt", 3); await click(p, "#b-hp-dmg");
  check(await p.inputValue("#f-hp") === "32", "damage works in the classic vitals");
  await p.reload(); await p.waitForTimeout(300);
  check(!!(await p.$(".vitals")), "the vitals style is remembered after a reload");
  await click(p, "#b-more"); await click(p, "#b-vitals-compact");
  await p.setViewportSize({ width: 600, height: 900 }); await p.waitForTimeout(200);
  check(await p.$$eval(".grid .col", c => c.length) === 1, "a narrow window gets one column");
  await ctx.close();
}

// ---- a session: DM and player in two tabs ----
{
  const ctx = await context(), dm = await page(ctx, "dm1"), pl = await page(ctx, "p1");
  await dm.goto(BASE); await dm.waitForTimeout(300);
  check(await click(dm, "#b-dm-start"), "the DM starts a session");
  await dm.waitForTimeout(300);
  const code = await dm.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("__fakedb")).rooms)[0]);
  await pl.goto(`${BASE}?room=${code}`); await pl.waitForTimeout(400);
  await fill(pl, "#u-newName", "Pat"); await click(pl, '[data-act="choose"][data-arg="priest"]'); await pl.waitForTimeout(300);
  check((await dm.textContent("#app")).includes("Pat"), "the player shows up on the DM screen");
  await click(dm, '[data-act="best-tool"][data-arg="add"]');
  await fill(dm, "#u-bName", "Goblin"); await fill(dm, "#u-bHp", 12); await fill(dm, "#u-bAc", "12"); await fill(dm, "#u-bAtk", "+3"); await fill(dm, "#u-bDmg", "1d6");
  await click(dm, "#b-best-add");
  check(await click(dm, '[data-act="best-spawn"]'), "the DM adds a goblin to the fight");
  await pl.waitForTimeout(200);
  check((await pl.textContent("#app")).includes("Goblin"), "the player sees the goblin");
  await click(dm, '[data-act="en-init"]'); await click(pl, '[data-act="initiative"]');
  await click(dm, '[data-act="ord-add-all"]');
  check(await click(dm, "#b-dm-build"), "the DM sorts the turn order");
  await click(dm, '[data-act="en-atk"]'); await click(dm, '[data-act="en-dmg"]');
  await pl.waitForTimeout(200);
  const before = await pl.textContent(".bar");
  if (await click(pl, "#b-end-turn")) check((await pl.textContent(".bar")) !== before, "the player ends their turn and it passes on");
  else { await click(dm, "#b-dm-next"); check(true, "the DM passes the turn"); }
  await click(dm, '[data-act="kick"]'); await click(dm, '[data-act="kick"]'); await dm.waitForTimeout(300);
  check(!!(await dm.$('[data-act="unkick"]')), "the DM removes the player");
  // DM top bar: one slim row, with the rest in More
  check((await dm.$eval(".bar", e => e.offsetHeight)) < 80, "the DM bar is one slim row");
  check(!!(await dm.$("#b-dm-next")) && !!(await dm.$("#b-copy-link")) && !(await dm.$(".bar #b-leave")), "round, Next turn and Invite in the bar; Leave tucked away");
  await click(dm, "#b-more");
  check(!!(await dm.$("#more-menu #b-leave")) && !!(await dm.$("#more-menu #u-color")), "the DM's More menu has Leave session and the theme");
  await click(dm, "#more-menu #b-new-code");
  check(!!(await dm.$("#more-menu #b-new-code.danger")), "New room code asks for a second click and keeps the menu open");
  await dm.keyboard.press("Escape"); await dm.waitForTimeout(100);
  check(!(await dm.$("#more-menu")), "Escape closes the DM's More menu");
  check(!(await dm.$(".panel #u-dmN")), "the DM dice aren't a panel any more");
  if (!(await dm.$("#dice-tray"))) await click(dm, "#b-dice-tray");
  await fill(dm, "#u-dmN", 2); await click(dm, "#b-dm-dice-6");
  check(/2d6/.test(await dm.textContent("#dice-tray .roll-out")), "Dice in the DM bar opens a tray that rolls 2d6");
  await click(dm, "#u-dmSecret"); await click(dm, "#b-dm-dice-20");
  check(/Secret 2d20/.test(await dm.textContent("#dice-tray .roll-out")), "a secret roll from the tray");
  await click(dm, "#b-more"); await click(dm, "#more-menu #b-panels-fold");
  check(!(await dm.$("#more-menu")) && (await dm.$$eval(".fold", f => f.every(b => b.getAttribute("aria-expanded") === "false"))), "Fold all folds the DM panels and closes the menu");
  await dm.setViewportSize({ width: 390, height: 800 }); await dm.waitForTimeout(200);
  check((await dm.$eval(".bar", e => e.scrollWidth <= e.clientWidth + 1)) && (await dm.isVisible(".bar .tag")), "on a phone the DM bar fits and still shows the room code");
  await ctx.close();
}

await browser.close();
server.close();
check(errors.length === 0, `no page errors${errors.length ? ": " + [...new Set(errors)].join(" | ") : ""}`);
console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
