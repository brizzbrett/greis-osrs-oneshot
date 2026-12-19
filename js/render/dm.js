// The DM screen: enemies, DM dice, bestiary, spell and prayer references.
import { clamp, esc, fmt } from "../util.js";
import { PRAYERS, PRAYER_BY, RUNE_NAME, SPELLS } from "../data.js";
import { ui } from "../state.js";
import { themePicker } from "../theme.js";
import { net, turnOrder } from "../session.js";
import { STAT_KEYS, acLabel, actionDetails, activePrayers, bestiary, dmgLabel, monsterDrain, monsterFx, monsterPp, monsterPrayers, monsterSpells, praOf, statsLine } from "../bestiary.js";
import { btn, chip, foldTitle, panel } from "../ui.js";
import { mbar, renderFeedBlock, renderOrderBlock, renderPartyBlock } from "./table.js";

// DM editor for one enemy's attacks and abilities: every number and die can change, and actions can be added or removed
function renderEnemyEditor(key) {
  const dr = ui.enDraft || { actions: [], multi: "" };
  const top = (k, ph, w, label) => `<label class="small">${label} <input type="text" id="ed-${k}" data-edraft="${k}" value="${esc(dr[k] === undefined || dr[k] === null ? "" : dr[k])}" placeholder="${ph}" aria-label="${label}" style="width:${w}"></label>`;
  const f = (i, k, ph, w, label) => `<input type="text" id="ed-${i}-${k}" data-edraft="${i}:${k}" value="${esc(dr.actions[i][k] === undefined || dr.actions[i][k] === null ? "" : dr.actions[i][k])}" placeholder="${ph}" aria-label="${label}" style="width:${w}">`;
  const rows = dr.actions.map((a, i) => `<div class="act-edit">
        <div class="act-row">${f(i, "n", "Name", "100%", "Action name")}</div>
        ${a.dnd ? `<div class="small muted">Original ${esc(a.dnd)}</div>` : ""}
        <div class="act-row">
          <select id="ed-${i}-k" data-edraft="${i}:k" aria-label="Kind of action">${[["attack", "Attack roll"], ["save", "Saving throw"], ["other", "Other"]].map(([v, l]) => `<option value="${v}"${a.k === v ? " selected" : ""}>${l}</option>`).join("")}</select>
          ${a.k === "attack" ? `<label class="small">To hit ${f(i, "hit", "+5", "3.5em", "To-hit bonus")}</label>` : ""}
          ${f(i, "reach", "reach 5 ft / range 80/320 ft", "11em", "Reach or range")}
        </div>
        <div class="act-row">
          <label class="small">Damage ${f(i, "dmg", "1d8+3", "5.5em", "Damage dice")}</label>${f(i, "type", "type", "6.5em", "Damage type")}
          <label class="small">Extra ${f(i, "plus", "2d6", "4.5em", "Extra damage dice")}</label>${f(i, "plusType", "type", "6.5em", "Extra damage type")}
        </div>
        <textarea id="ed-${i}-note" data-edraft="${i}:note" placeholder="Note: save DC, conditions, when extra damage applies" aria-label="Note" rows="2">${esc(a.note || "")}</textarea>
        <div class="act-row">${btn("en-draft-del", i, "Remove this action", "tiny danger")}</div>
      </div>`).join("");
  return `<div class="en-editor">
      <div class="act-row">${top("name", "Name", "11em", "Name")}${top("hpMax", "20", "3.5em", "Max HP")}${top("ac", "12 or 12/12/9", "8em", "AC")}${top("init", "+2", "3.5em", "Init")}</div>
      <div class="act-row">${STAT_KEYS.map(([k, U]) => top(k, "", "3.2em", U)).join("")}</div>
      <p class="small muted" style="margin:0">AC is one number, or melee/ranged/magic like <code>12/12/9</code>, with <code>immune</code> for any it can't be hurt by. MGC above 1 lets it cast any spell up to that level, and PRA gives it that many prayer points and any prayer up to that level. Leave Init blank to work it out from AGI.</p>
      <label class="small" for="ed-multi">Multiattack</label>
      <input type="text" id="ed-multi" data-edraft="multi" value="${esc(dr.multi || "")}" placeholder="e.g. Two Claw attacks (leave blank for none)">
      ${rows || `<p class="empty">No actions. Add one below.</p>`}
      <p class="small muted" style="margin:0">Dice look like <code>1d8+3</code>, <code>2d6-1</code> or a flat <code>4</code>. Extra damage is rolled on every hit; put conditional extras in the note.</p>
      <div class="actions">${btn("en-draft-add", null, "Add an action", "tiny")}${btn("en-edit-save", key, "Save changes", "tiny primary")}${btn("en-edit-cancel", null, "Cancel", "tiny")}</div>
    </div>`;
}

function renderEnemiesDM() {
  const priv = (net.dm && net.dm.enemies) || {};
  const inO = new Set(turnOrder().filter(e => e.k === "e").map(e => e.id));
  const rows = Object.entries(net.enemies).map(([id, en]) => {
    const pv = priv[id] || {};
    return `<div class="enemy${ui.enEdit === id ? " editing" : ""}">
        <div class="pc-head"><b>${esc(en.name)}</b><span class="small muted">AC ${acLabel(pv.ac, true)} · init ${en.init === undefined || en.init === null ? "–" : en.init}</span>${en.down ? `<span class="otag down">down</span>` : en.bloodied ? `<span class="otag bloodied">bloodied</span>` : ""}</div>
        ${statsLine(pv) ? `<div class="small muted en-stats">${esc(statsLine(pv))}</div>` : ""}
        ${mbar("HP", pv.hp | 0, pv.hpMax | 0, "hp")}
        ${ui.enEdit === id ? renderEnemyEditor(id) : `
        ${pv.multi ? `<div class="small"><b>Multiattack:</b> ${esc(pv.multi)}</div>` : ""}
        ${Array.isArray(pv.actions) && pv.actions.length && !en.down ? `<div class="actions">${pv.actions.map((a, i) => btn("en-act", id + "~" + i, a.k === "attack" ? `${esc(a.n)} ${fmt(a.hit)}${a.dmg ? " · " + esc(a.dmg) : ""}` : esc(a.n), a.k === "attack" ? "tiny primary" : "tiny")).join("")}</div>` : ""}
        ${monsterSpells(pv.magic).length && !en.down ? (() => {
        const list = monsterSpells(pv.magic), pick = ui.enSpell[id] || (list.filter(s => s.d).pop() || list[list.length - 1]).n, m = Math.floor((pv.magic | 0) / 10);
        return `<div class="act-row"><select id="u-enSpell-${esc(id)}" data-enspell="${esc(id)}" aria-label="Spell for ${esc(en.name)}">${list.map(s => `<option value="${esc(s.n)}"${s.n === pick ? " selected" : ""}>${esc(s.n)} (${s.l})${s.d ? ` ${s.d}${fmt(m)}` : ""}</option>`).join("")}</select>${btn("en-cast", id, "Cast", "tiny primary")}</div>`;
      })() : ""}
        ${(() => {
        const on = activePrayers(pv), list = en.down ? [] : monsterPrayers(pv).filter(p => !on.includes(p.n));
        const pick = list.some(p => p.n === ui.enPray[id]) ? ui.enPray[id] : list.length ? list[list.length - 1].n : "";
        const drain = monsterDrain(pv);
        return (monsterPrayers(pv).length ? `${mbar("Prayer", monsterPp(pv), praOf(pv), "pray")}<div class="act-row small"><label for="u-enPp-${esc(id)}">Prayer points</label><input class="num" id="u-enPp-${esc(id)}" type="number" min="0" data-enpp="${esc(id)}" value="${monsterPp(pv)}" style="width:4.5em">${drain ? `<span>Draining <span class="drain">${drain}</span> per turn</span>` : `<span class="muted">No prayers active</span>`}</div>` : "")
          + (list.length ? `<div class="act-row"><select id="u-enPray-${esc(id)}" data-enpray="${esc(id)}" aria-label="Prayer for ${esc(en.name)}" style="max-width:100%">${list.map(p => `<option value="${esc(p.n)}"${p.n === pick ? " selected" : ""}>${esc(p.n)} (${p.l}) ${p.pp} pp · ${esc(monsterFx(p))}</option>`).join("")}</select>${btn("en-pray", id, "Pray", "tiny primary", monsterPp(pv) <= 0)}</div>` : "")
          + (on.length ? `<div class="ally-list">${on.map(n => `<div class="effect"><b>${esc(n)}</b><span>${esc(monsterFx(PRAYER_BY[n]))}</span><span class="turns">${PRAYER_BY[n].pp} pp/turn ${btn("en-pray-off", id + "~" + PRAYERS.indexOf(PRAYER_BY[n]), "Turn off", "tiny")}</span></div>`).join("")}</div>` : "");
      })()}
        ${pv.actions || pv.traits || pv.magic > 1 || monsterPrayers(pv).length ? actionDetails(pv, pv.from || en.name) : ""}`}
        <div class="actions">${pv.atk !== null && pv.atk !== undefined && !en.down && ui.enEdit !== id ? btn("en-atk", id, `Attack ${fmt(pv.atk)}${pv.dmg ? " · " + esc(pv.dmg) : ""}`, "tiny primary") : ""}${ui.enEdit === id ? "" : btn("en-edit", id, "Edit", "tiny")}${btn("en-dmg", id, "Damage", "tiny")}${btn("en-heal", id, "Heal", "tiny")}${btn("en-bloody", id, en.bloodied ? "Not bloodied" : "Mark bloodied", "tiny")}${btn("en-init", id, "Roll initiative", "tiny")}${inO.has(id) ? "" : btn("ord-add", "e:" + id, "Add to turn order", "tiny")}${btn("en-del", id, "Remove", "tiny danger")}</div>
      </div>`;
  }).join("");
  return panel("enemies", `${foldTitle("enemies", `Enemies in this fight`)}<span class="sub">Players see names, bloodied and down, never HP or AC</span>`, `
      <div class="wear-row"><label class="small" for="u-eAmt">Amount</label><input id="u-eAmt" type="number" min="0" data-ui="eAmt" value="${ui.eAmt}"><span class="small muted">for Damage and Heal</span></div>
      <div class="party">${rows || `<p class="empty">No enemies yet.</p>`}</div>
      <div class="custom-armour">
        <input id="u-enName" type="text" data-ui="enName" value="${esc(ui.enName)}" placeholder="Enemy name" aria-label="Enemy name">
        HP <input id="u-enHp" type="number" min="1" data-ui="enHp" value="${ui.enHp}" aria-label="Enemy HP">
        AC <input id="u-enAc" type="text" data-ui="enAc" value="${esc(ui.enAc)}" placeholder="12 or 12/12/9" aria-label="Enemy AC, one number or melee/ranged/magic" style="width:7em;flex:none">
        Init + <input id="u-enInit" type="number" data-ui="enInit" value="${ui.enInit}" aria-label="Enemy initiative bonus">
        × <input id="u-enCount" type="number" min="1" max="12" data-ui="enCount" value="${ui.enCount}" aria-label="How many">
        ${btn("en-add", null, "Add", "tiny primary")}
      </div>
    `);
}

// The DM's dice tray: opens under the top bar like the players' one, plus a secret roll
function renderDmDice() {
  const dice = [4, 6, 8, 10, 12, 20, 100].map(n => btn("dm-dice", n, "d" + n, "tiny")).join("");
  const r = ui.dmLast;
  return `<div class="dice-tray" id="dice-tray" role="group" aria-label="DM dice">
      <span class="dice-set">
        <input id="u-dmN" type="number" min="1" max="20" data-ui="dmN" value="${ui.dmN}" aria-label="Number of dice">
        <span class="small muted">dice, mod</span>
        <input id="u-dmMod" type="number" data-ui="dmMod" value="${ui.dmMod}" aria-label="Modifier">
        ${chip("dmSecret", "Secret")}
      </span>
      <span class="dice">${dice}</span>
      <span class="roll-out" aria-live="polite">${r ? `${esc(r.label)}: ${esc(r.detail)}<b>${r.total}</b>` : `<span class="muted small" style="font-family:var(--f-body)">Public rolls go to the table feed. Secret rolls only you see.</span>`}</span>
    </div>`;
}

function renderBestiary() {
  const q = (ui.bestQ || "").trim().toLowerCase();
  const n = clamp(ui.bQty | 0 || 1, 1, 12);
  const rows = bestiary.map((p, i) => ({ p, i }))
    .filter(({ p }) => !q || `${p.name} ${p.notes || ""}`.toLowerCase().includes(q))
    .map(({ p, i }) => ui.enEdit === "b:" + i ? `<div class="enemy editing"><div class="pc-head"><b>Editing ${esc(p.name)}</b></div>${renderEnemyEditor("b:" + i)}</div>` : `<div class="enemy">
        <div class="pc-head"><b>${esc(p.name)}</b><span class="small muted">HP <span class="num">${p.hp}</span> · AC ${acLabel(p.ac, true)} · init ${fmt(p.init | 0)}${p.atk !== null && p.atk !== undefined ? ` · attack ${fmt(p.atk)}${p.dmg ? " " + esc(p.dmg) : ""}` : ""}</span></div>
        ${statsLine(p) ? `<div class="small muted en-stats">${esc(statsLine(p))}</div>` : ""}
        ${p.actions && p.actions.length ? `<div class="small">${p.actions.filter(a => a.k === "attack").map(a => `${esc(a.n)} <span class="num">${fmt(a.hit)}</span> ${esc(dmgLabel(a))}`).join(" · ") || "No attacks"}${p.multi ? ` <span class="muted">(${esc(p.multi.replace(/\.$/, ""))})</span>` : ""}</div>` : ""}
        ${monsterSpells(p.magic).length ? `<div class="small">Casts spells up to level <span class="num">${p.magic | 0}</span></div>` : ""}
        ${monsterPrayers(p).length ? `<div class="small">Uses prayers up to level <span class="num">${p.stats.pra | 0}</span></div>` : ""}
        ${p.actions || p.traits ? actionDetails(p, p.name) : ""}
        <div class="actions">${btn("best-spawn", i, n > 1 ? `Add ${n} to fight` : "Add to fight", "tiny primary")}${btn("best-edit", i, "Edit", "tiny")}${btn("best-del", i, "Delete", "tiny danger")}</div>
      </div>`).join("");
  const msg = ui.importMsg;
  let tool = "";
  if (ui.bestTool === "import") {
    tool = `<div class="rest-opt">
        <b>Import a list</b>
        <p>One enemy per line: <b>name, HP, AC</b>, then optionally initiative bonus, attack bonus, damage and notes. For example: <code>Goblin, 8, 11, +1, +3, 1d6, weak to air</code>. You can paste rows from a spreadsheet, or load a .csv, .txt or .json file. An enemy with the same name as one you have replaces it.</p>
        <p class="small" style="margin:0">To add Grei's stats, start with a header row naming the columns, like <code>name, hp, ac, att, str, rng, mgc, pra, agi</code> (Download template has one). You can also paste lines straight from Grei's monster pages, like <code>GOBLIN MINION: HP: 10, ATT: 10, STR: 10, RNG: 1, MGC: 1, PRA: 30, AGI: 20</code> together with its <code>MELEE AC 12, RANGED AC 12, MAGIC AC 9</code> line. Initiative, spells and prayers work themselves out from AGI, MGC and PRA.</p>
        <p class="small muted" style="margin:0">A CSV line holds one attack. For more attacks, saves and multiattacks, click Edit on the enemy after importing, or load a file made with Download everything.</p>
        <p>For separate melee, ranged and magic AC, write all three in that order with slashes, and <code>immune</code> for any it can't be hurt by:</p>
        <ul class="small" style="margin:0;padding-left:1.2em">
          <li><code>Goblin minion, 10, 12/12/9, +2, +1</code> is melee AC 12, ranged AC 12, magic AC 9</li>
          <li><code>Armoured wraith, 20, 12/immune/15, +2, +3, 1d8</code> is melee AC 12, immune to ranged, magic AC 15</li>
        </ul>
        <textarea id="u-bestText" data-ui="bestText" style="min-height:120px" placeholder="Goblin, 8, 11, +1, +3, 1d6, weak to air&#10;Goblin minion, 10, 12/12/9, +2, +1&#10;Armoured wraith, 20, 12/immune/15, +2, +3, 1d8" aria-label="Enemies to import">${esc(ui.bestText)}</textarea>
        <div class="row">${btn("best-import", null, "Import", "primary tiny")}${btn("best-file", null, "Load a file", "tiny")}${btn("best-template", null, "Download template", "tiny")}</div>
      </div>`;
  } else if (ui.bestTool === "add") {
    tool = `<div class="rest-opt">
        <b>Add one enemy</b>
        <div class="custom-armour">
          <input id="u-bName" type="text" data-ui="bName" value="${esc(ui.bName)}" placeholder="Name" aria-label="Name">
          HP <input id="u-bHp" type="number" min="1" data-ui="bHp" value="${ui.bHp}" aria-label="HP">
          AC <input id="u-bAc" type="text" data-ui="bAc" value="${esc(ui.bAc)}" placeholder="12 or 12/12/9" aria-label="AC, one number or melee/ranged/magic" style="width:7em;flex:none">
          Init + <input id="u-bInit" type="text" data-ui="bInit" value="${esc(ui.bInit)}" placeholder="from AGI" aria-label="Initiative bonus, blank to use AGI" style="width:5.5em;flex:none">
        </div>
        <div class="custom-armour stat-boxes">${STAT_KEYS.map(([k, U]) => `<label class="small">${U} <input id="u-b${U}" type="text" inputmode="numeric" data-ui="b${U}" value="${esc(ui["b" + U] || "")}" aria-label="${U}" style="width:3.2em;flex:none"></label>`).join("")}</div>
        <div class="custom-armour">
          Attack <input id="u-bAtk" type="text" data-ui="bAtk" value="${esc(ui.bAtk)}" placeholder="+3" aria-label="Attack bonus" style="width:4em;flex:none">
          Damage <input id="u-bDmg" type="text" data-ui="bDmg" value="${esc(ui.bDmg)}" placeholder="1d6" aria-label="Damage dice" style="width:5em;flex:none">
          <input id="u-bNotes" type="text" data-ui="bNotes" value="${esc(ui.bNotes)}" placeholder="Notes, e.g. weak to air" aria-label="Notes">
        </div>
        <div class="row">${btn("best-add", null, "Save to bestiary", "primary tiny")}<span class="small muted">To give it more attacks, saves or a multiattack, save it and then click Edit on its card.</span></div>
      </div>`;
  }
  return panel("best", `${foldTitle("best", `Bestiary`)}<span class="sub">${bestiary.length} prepared · saved on this device · none join the fight until you add them</span>`, `
      <div class="actions">
        ${btn("best-tool", "import", "Import a list", ui.bestTool === "import" ? "tiny primary" : "tiny")}
        ${btn("best-tool", "add", "Add one", ui.bestTool === "add" ? "tiny primary" : "tiny")}
        ${btn("best-grei", null, "Load Grei's monsters", "tiny")}
        ${btn("best-export", null, "Download as CSV", "tiny", !bestiary.length)}
        ${btn("best-export-json", null, "Download everything", "tiny", !bestiary.length)}
        ${bestiary.length ? btn("best-clear", null, ui.bestClearArm ? "Click again to delete all" : "Delete all", "tiny danger") : ""}
      </div>
      ${tool ? `<div class="rest-panel">${tool}</div>` : ""}
      ${msg ? `<div class="small" style="color:${msg.ok ? "var(--good)" : "var(--bad)"}">${esc(msg.text)}${msg.errors.length ? `<ul style="margin:4px 0 0;padding-left:18px;color:var(--bad)">${msg.errors.slice(0, 8).map(e => `<li>${esc(e)}</li>`).join("")}${msg.errors.length > 8 ? `<li>…and ${msg.errors.length - 8} more</li>` : ""}</ul>` : ""}</div>` : ""}
      ${bestiary.length ? `<div class="wear-row">
        ${bestiary.length > 6 ? `<input id="u-bestQ" type="text" data-ui="bestQ" value="${esc(ui.bestQ)}" placeholder="Search the bestiary" aria-label="Search the bestiary" style="flex:1;min-width:8em">` : ""}
        <label class="small" for="u-bQty">Add</label><input id="u-bQty" type="number" min="1" max="12" data-ui="bQty" value="${n}"><span class="small muted">at a time</span>
      </div>` : ""}
      <div class="party best-list" id="best-list" tabindex="0" aria-label="Prepared enemies">${rows || `<p class="empty">${bestiary.length ? "No matches." : "Nothing prepared yet. Import a list or add enemies one at a time."}</p>`}</div>
    `);
}

const runeText = r => Object.entries(r || {}).map(([k, n]) => `${n > 1 ? n + " " : ""}${RUNE_NAME[k] || k}`).join(" + ");
function renderDmSpellbook() {
  const rows = SPELLS.map(s => `<li><span class="rlvl">${s.l}</span><div><b>${esc(s.n)}</b>${s.d ? ` <span class="num">${s.d}</span> + magic bonus` : ""} <span class="muted small">· ${s.k === "Action" ? "action" : "bonus action"}</span>
        <div class="small">${esc(s.fx)}</div><div class="small muted">Runes: ${esc(runeText(s.r))}</div></div></li>`).join("");
  return panel("dm-spells", `${foldTitle("dm-spells", `Spellbook`)}<span class="sub">${SPELLS.length} spells · magic bonus is +1 per 10 Magic</span>`, `
      <ul class="ref-list" id="dm-spells" tabindex="0" aria-label="All spells by level">${rows}</ul>
    `);
}
function renderDmPrayers() {
  const rows = PRAYERS.map(p => `<li><span class="rlvl">${p.l}</span><div><b>${esc(p.n)}</b> <span class="muted small">· drains <span class="num">${p.pp}</span> pp per turn</span>
        <div class="small">${esc(p.fx)}</div></div></li>`).join("");
  return panel("dm-prayers", `${foldTitle("dm-prayers", `Prayers`)}<span class="sub">Activating is a bonus action, up to 3 at once · priests pay half on themselves, 75% on allies</span>`, `
      <ul class="ref-list" id="dm-prayers" tabindex="0" aria-label="All prayers by level">${rows}</ul>
    `);
}

// The DM's top bar: the round and turn buttons, dice, the invite link, and a More menu for the rest
function renderDmBar() {
  const m = net.meta || {};
  return `<header class="bar"><div class="bar-inner play dm">
        <div class="who"><h1>DM screen</h1><span class="tag">Room <span class="num">${esc(net.code)}</span></span></div>
        <div class="turn"><span class="label">Round</span><span class="turn-count">${m.round || 1}</span>${btn("dm-prev", null, "Undo turn", "", !turnOrder().length || ((m.round || 1) <= 1 && !(m.turn | 0)), ` title="Move the turn back one step"`)}${btn("dm-next", null, "Next turn", "primary", !turnOrder().length)}</div>
        <div class="actions">
          ${btn("dice-tray", null, "Dice", ui.diceOpen ? "primary" : "", false, ` aria-expanded="${ui.diceOpen}" aria-controls="dice-tray"`)}
          ${btn("copy-link", null, "Invite", "", false, ` title="Copy the invite link for room ${esc(net.code)}"`)}
          ${btn("more", null, "More", ui.menuOpen ? "primary" : "", false, ` aria-expanded="${ui.menuOpen}" aria-controls="more-menu" aria-haspopup="true"`)}
          <span class="status" id="status" data-s="saved" title="Players join with ${esc(net.code)}">Players join with ${esc(net.code)}</span>
        </div>
        ${ui.menuOpen ? renderDmMenu() : ""}
        ${ui.diceOpen ? renderDmDice() : ""}
      </div></header>`;
}

function renderDmMenu() {
  // The first click on New room code only asks for a second, so it keeps the menu open
  return `<div class="more-menu" id="more-menu" role="group" aria-label="More actions">
      <div class="more-btns">
        ${btn("rules", null, "Rulebook")}
        ${btn("new-code", null, ui.newCodeArm ? "Click again for a new code" : "New room code", ui.newCodeArm ? "danger" : "", !!ui.moving, ` title="Move everyone still here to a new code and close this one"${ui.newCodeArm ? "" : ` data-stay="1"`}`)}
        ${btn("leave", null, "Leave session")}
      </div>
      <div class="more-panels"><span class="small muted">Panels</span>${btn("panels-fold", null, "Fold all", "tiny")}${btn("panels-open", null, "Open all", "tiny")}${btn("panels-reset", null, "Reset", "tiny", false, ` title="Fold and open panels as they start for the DM screen"`)}</div>
      <div class="more-theme">${themePicker()}</div>
      <p class="small muted more-status">Players join with <b class="num">${esc(net.code)}</b></p>
    </div>`;
}

export function renderDM() {
  return `${renderDmBar()}
      <main class="wrap">
        <div class="grid">
          <div class="col"><section class="panel">${renderOrderBlock(true)}</section>${renderEnemiesDM()}<section class="panel">${renderPartyBlock()}</section></div>
          <div class="col">${renderBestiary()}<section class="panel">${renderFeedBlock(true)}</section></div>
        </div>
        <div class="grid">
          <div class="col">${renderDmSpellbook()}</div>
          <div class="col">${renderDmPrayers()}</div>
        </div>
      </main>`;
}
