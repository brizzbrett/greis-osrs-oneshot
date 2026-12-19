// The player's sheet: vitals, combat cards and each panel.
import { STANDALONE, clamp, esc, fmt } from "../util.js";
import { ARMOUR, ITEM_CAT, ITEM_LIST, KIND, PRAYERS, PRAYER_BY, RUNES, RUNE_NAME, SHOPS, SKILL_DESC, SPECIALS, SPELLS, STATS, STAT_NAME, WEAPONS, armourInfo, needsArrows, styleOf } from "../data.js";
import { state, ui } from "../state.js";
import { buffPrayers, inRoom, net, targetEnemy } from "../session.js";
import { STYLE, acTotal, armourSum, arrowItems, attackOpts, avarice, cdef, currentArrows, d20Pen, dmgMod, drainPerTurn, eff, effSum, fxSum, gearLvl, hitNet, hpMax, initBonus, isCls, isFree, itemInfo, mod, ppLess, ppMax, prayerBits, prayerCost, prayerSum, runeList, runesOf, slotsUsed, speed, speedWhy, spellCheck, staffSpellBonus, wearing, wielded } from "../derived.js";
import { btn, chip, foldTitle, logText, panel, runeDot } from "../ui.js";

function orb(key, title, color, cur, max, ctrlHtml, note) {
  const pct = max > 0 ? clamp(cur / max, 0, 1) : 0;
  return `
    <div class="orb" style="--c:var(--${color})">
      <div class="ring" style="--pct:${pct.toFixed(3)}">
        <div class="ring-in">
          <input id="f-${key}" type="number" data-field="${key}" value="${cur}" aria-label="${title} current">
          <span class="of">/ ${max}</span>
        </div>
      </div>
      <h3>${title}</h3>
      <div class="orb-ctrl">${ctrlHtml}</div>
      ${note ? `<div class="orb-note">${note}</div>` : ""}
    </div>`;
}

// The controls and notes for HP, prayer, special and exhaustion, shared by the classic and compact vitals
export function vitalParts() {
  const hpCtrl = `<input id="u-hpAmt" type="number" min="0" data-ui="hpAmt" value="${ui.hpAmt}" aria-label="HP amount">
      ${btn("hp-dmg", null, "Damage", "tiny")}${btn("hp-heal", null, "Heal", "tiny")}`;
  const ppCtrl = `<input id="u-ppAmt" type="number" min="0" data-ui="ppAmt" value="${ui.ppAmt}" aria-label="Prayer amount">
      ${btn("pp-spend", null, "Spend", "tiny")}${btn("pp-add", null, "Restore", "tiny")}`;
  const specCtrl = `${btn("spec-step", -10, "−10%", "tiny")}${btn("spec-step", 10, "+10%", "tiny")}${btn("spec-step", 100, "Full", "tiny")}`;
  const drain = drainPerTurn();
  let pips = "";
  for (let i = 0; i <= 6; i++) pips += `<button type="button" id="b-exh-${i}" class="pip${i <= state.exh && i > 0 ? " on" : ""}" data-act="exh" data-arg="${i}" aria-label="Exhaustion ${i}" aria-pressed="${i === state.exh}">${i}</button>`;
  const exhNote = state.exh >= 6
    ? `<span class="dead">Level 6: you die.</span> Long rest clears exhaustion.`
    : (state.exh ? `<strong style="color:var(--exh)">−${d20Pen()} to all d20 rolls, −${5 * state.exh} ft speed.</strong> ` : "Each level: −2 to d20 rolls, −5 ft speed. ")
      + `Level 6 is death.${isCls("wizard") ? " Surging Power adds 2." : ""} Long rest clears it.`;
  const tempHp = Math.max(0, state.hp - hpMax());
  const bloodied = !tempHp && hpMax() > 0 && state.hp <= hpMax() / 2;
  return { hpCtrl, ppCtrl, specCtrl, drain, pips, exhNote, tempHp, bloodied };
}

export function renderVitals() {
  const { hpCtrl, ppCtrl, specCtrl, drain, pips, exhNote, tempHp, bloodied } = vitalParts();
  return `<section class="vitals" aria-label="Vitals">
      ${orb("hp", "Hitpoints", "hp", state.hp, hpMax(), hpCtrl, tempHp ? `<strong style="color:var(--good)">${tempHp} temporary HP</strong>` : bloodied ? "Bloodied (half HP or less)" : "")}
      ${orb("pp", "Prayer", "pray", state.pp, ppMax(), ppCtrl, drain ? `Draining <span class="drain">${drain}</span> per turn` : "No prayers active")}
      ${orb("spec", "Special", "spec", state.spec, 100, specCtrl, "Regains 10% at end of turn. Full on short or long rest.")}
      <div class="orb" style="--c:var(--exh)">
        <div class="ring" style="--pct:${(state.exh / 6).toFixed(3)}">
          <div class="ring-in"><span class="num" style="font-size:1.9rem">${state.exh}</span><span class="of">/ 6</span></div>
        </div>
        <h3>Exhaustion</h3>
        <div class="pips" role="group" aria-label="Set exhaustion">${pips}</div>
        <div class="orb-note">${exhNote}</div>
      </div>
    </section>`;
}

export function renderCombat() {
  const cards = Object.entries(STYLE).map(([s, st]) => {
    const prayAc = prayerBits("ac", s).map(x => `<span class="pray-bit">${fmt(x.b.v)} ${esc(x.n)}</span>`).join("");
    const prayDmg = prayerSum("dmg", s);
    const gearBits = fxSum("hit", s) || fxSum("dmg", s);
    const src = STYLE[s].hit === STYLE[s].dmg ? STAT_NAME[STYLE[s].hit] : STAT_NAME[STYLE[s].hit] + " / " + STAT_NAME[STYLE[s].dmg];
    return `<div class="style-card">
        <div class="label">${st.name}</div>
        <div class="shield" aria-label="${st.name} armour class ${acTotal(s)}"><span class="num">${acTotal(s)}</span></div>
        <div class="ac-break">
          <span>${armourSum(s)} armour</span>
          <span>${fmt(mod("defense"))} Defense</span>${prayAc}
        </div>
        <div class="mods">
          <span>To hit<b>${fmt(hitNet(s))}</b></span>
          <span>Damage<b>${fmt(dmgMod(s))}</b></span>
          <span class="src-note">${src}${gearBits ? " + amulet" : ""}${prayDmg ? " + prayer" : ""}${d20Pen() ? `, −${d20Pen()} exhaustion` : ""}</span>
        </div>
      </div>`;
  }).join("");
  const spd = speed();
  const speedCard = `<div class="style-card">
        <div class="label">Speed</div>
        <div class="shield speed${spd < 30 ? " slow" : ""}" aria-label="Speed ${spd} feet"><span class="num">${spd}</span></div>
        <div class="ac-break"><span>feet per turn</span></div>
        <div class="mods"><span class="src-note">${esc(speedWhy())}</span></div>
      </div>`;
  return `<section class="combat" aria-label="Armour class, modifiers and speed">${cards}${speedCard}</section>`;
}

export function renderWeapon() {
  const w = wielded();
  const style = styleOf(w);
  const sp = w ? SPECIALS[w.type] : null;
  const bow = needsArrows(w);
  const arrows = currentArrows();
  const packWeapons = state.items.filter(it => itemInfo(it).kind === "weapon" && (it.qty | 0) > 0 && (!w || it.name.toLowerCase() !== w.n.toLowerCase()));
  const opts = (w ? `<option value="${esc(w.n)}" selected>${esc(w.n)}</option>` : "")
    + packWeapons.map(it => `<option value="${esc(it.name)}">${esc(it.name)}</option>`).join("")
    + `<option value=""${w ? "" : " selected"}>Nothing</option>`;
  const o = attackOpts(style);
  const arrowDmg = bow && arrows ? itemInfo(arrows).ammo.dmg : 0;
  const dmgTxt = w ? `${w.dmg}${fmt(dmgMod(style) + arrowDmg)}${o.extra.map(x => " +" + x.dice).join("")}` : "—";
  const hitTxt = fmt(hitNet(style) + o.hitBonus.reduce((a, b) => a + b.v, 0));
  const toggles = [chip("adv", "Advantage"), chip("drums", ui.drums ? `Drums of War (${ui.drumsLeft === 1 ? "last turn" : "2 turns"})` : "Drums of War")];
  if (state.innAdv) toggles.push(btn("inn-adv-done", null, "Inn rest: advantage this round · Done", "tiny primary"));
  if (isCls("warrior")) toggles.push(chip("bloodied", "Target is bloodied"));
  if (isCls("ranger")) toggles.push(chip("far", "Target 15+ ft away"), chip("beast", "Target is a beast"));
  const hits = (sp && sp.hits) || 1;
  const canAttack = !!w && (!bow || !!arrows);
  const canSpec = !!sp && state.spec >= (sp.cost || 0) && (!bow || (!!arrows && arrows.qty >= hits));
  const arrowOpts = arrowItems().map(it => `<option value="${esc(it.name)}"${arrows && it.name === arrows.name ? " selected" : ""}>${esc(it.name)} (${it.qty})</option>`).join("");
  return panel("weapon", `${foldTitle("weapon", `Weapon`)}<span class="sub">Swapping weapons is a bonus action</span>`, `
      <div class="weapon">
        <div class="weapon-top">
          <div>
            <div class="label">Wielding</div>
            <select id="f-weapon" data-field="weapon" class="btn" aria-label="Wielded weapon">${opts}</select>
          </div>
          <div style="text-align:right">
            <div class="label">${STYLE[style].name} · to hit ${hitTxt}</div>
            <span class="num" style="font-size:1.25rem">${dmgTxt}</span>
          </div>
        </div>
        ${w && w.note ? `<div class="small muted">${esc(w.note)}</div>` : ""}
        ${runesOf(w).length ? `<div class="small muted">Unlimited ${runeList(runesOf(w))} runes while wielded.</div>` : ""}
        ${bow ? `<div class="wear-row"><span class="label">Arrows</span>${arrowOpts ? `<select id="u-ammo" data-ui="ammo" class="btn tiny" aria-label="Arrows">${arrowOpts}</select>` : `<span class="small" style="color:var(--bad)">No arrows. Buy some at Lowe's Archery Emporium.</span>`}</div>` : ""}
        ${inRoom() && Object.keys(net.enemies).length ? `<div class="wear-row"><span class="label">Target</span><select id="u-target" data-ui="target" class="btn tiny" aria-label="Target"><option value="">No target</option>${Object.entries(net.enemies).filter(([, en]) => !en.down).map(([id, en]) => `<option value="${esc(id)}"${ui.target === id ? " selected" : ""}>${esc(en.name)}${en.bloodied ? " (bloodied)" : ""}</option>`).join("")}</select>${isCls("warrior") && targetEnemy() && targetEnemy().bloodied ? `<span class="small">Bloodied, so Blood for Bandos applies</span>` : ""}</div>` : ""}
        <div class="toggles" role="group" aria-label="Situation">${toggles.join("")}</div>
        <div class="actions">
          ${btn("attack", null, "Attack", canAttack ? "primary" : "", !canAttack)}
          ${sp ? btn("special", null, `${sp.n} (${sp.cost != null ? sp.cost + "%" : "no cost listed"})`, "", !canSpec) : ""}
        </div>
        ${sp ? `<p class="small muted" style="margin:0"><b>${sp.n}:</b> ${sp.desc}. ${sp.kind === "attack" ? "Takes your action." : "Bonus action."}</p>` : ""}
        <p class="small muted" style="margin:0">${isCls("ranger") ? "Advantage and Target is a beast also apply to spells. Precision is for ranged weapons only." : "Advantage also applies to spells."} Tick Drums of War when a warrior drums for you: advantage on hit and damage, for spells too, and it turns off after 2 of your turns.</p>
      </div>
    `);
}

export function renderAbilities() {
  const k = state.cls, rows = [];
  const row = (name, text, button) => `<div class="ability"><b>${name}</b><p>${text}</p>${button || ""}</div>`;
  if (k === "wizard") {
    rows.push(row("Gaze of Zaros", "Heal 5 HP when anyone in your line of sight fails a magic saving throw.", btn("gaze", null, "+5 HP", "tiny", state.hp >= hpMax())));
    rows.push(row("Surging Power", "Cast three spells in one turn. You gain 2 levels of exhaustion.", btn("surge", null, "Use", "tiny", state.exh >= 6)));
  }
  if (k === "warrior") {
    rows.push(row("Blood for Bandos", "+1d6 melee damage against a bloodied enemy (half HP or less, or whenever the DM says so). Tick \"Target is bloodied\" on your weapon and it's added to your rolls."));
    rows.push(row("Drums of War", "Your allies get advantage on attack and damage rolls for 2 turns. Once a day; a long rest resets it.", btn("drums", null, state.daily.drums ? "Used today" : "Use", "tiny", !!state.daily.drums)));
  }
  if (k === "ranger") {
    rows.push(row("Armadyl's Precision", "+5 to hit with ranged weapon attacks when the enemy is at least 15 ft away (not spells). Tick \"Target 15+ ft away\" to add it. Recovering arrows after a fight is up to the DM."));
    rows.push(row("Woodsman", "Advantage against beasts (tick \"Target is a beast\") and on Hunting checks, and +3 to initiative."));
  }
  if (k === "priest") {
    rows.push(row("Saradomin's Favoured", "Your prayers cost half (rounded up). The costs on your prayer list already include it."));
    rows.push(row("Selfless", "Pray for allies at 75% of the cost. Only priests can buff others. Add them under Prayers."));
  }
  if (wearing("Holy book")) {
    rows.push(row("Holy book", "Fully restore your prayer points once a day.", btn("holybook", null, state.daily.holybook ? "Used today" : "Restore prayer", "tiny", !!state.daily.holybook)));
  }
  return panel("abil", `${foldTitle("abil", `${cdef().name} abilities`)}<span class="init-row">${btn("initiative", null, `Roll initiative (${fmt(initBonus())})`, "tiny")}<input id="u-initIn" type="text" inputmode="numeric" data-ui="initIn" value="${esc(ui.initIn || "")}" placeholder="or type" aria-label="Initiative you rolled yourself, bonus included" style="width:4.5em">${btn("init-set", null, "Set", "tiny")}</span>`, `
      <div class="weapon">${rows.join("")}</div>
    `);
}

// Beyond the next one you'll unlock, locked spells and prayers stay out of the way until asked for
function moreLocked(kind, n, noun) {
  if (n < 1) return "";
  const open = kind === "spells" ? ui.moreSpells : ui.morePrayers;
  return `<div>${btn("more-locked", kind, open ? `Hide ${n} locked ${noun}s` : `Show ${n} more locked ${noun}${n > 1 ? "s" : ""}`, "tiny", false, ` aria-expanded="${open}"`)}</div>`;
}

function renderSpells() {
  const base = state.stats.magic.base | 0;
  let locked = 0;
  const rows = SPELLS.map((sp, i) => {
    const c = spellCheck(sp);
    if (ui.filter === "castable" && !c.ok) return "";
    if (!c.levelOk && ++locked > 1 && !ui.moreSpells) return "";
    const costs = Object.entries(sp.r).map(([r, q]) => {
      if (isFree(r)) return `<span class="rc free" title="Covered by your staff">${runeDot(r)}${q} ${RUNE_NAME[r]} · staff</span>`;
      const isShort = c.short.includes(r);
      return `<span class="rc${isShort ? " short" : ""}" title="${isShort ? "You have " + (state.runes[r] | 0) : ""}">${runeDot(r)}${q} ${RUNE_NAME[r]}</span>`;
    }).join("");
    let why = "";
    if (!c.levelOk) why = `Needs Magic ${sp.l}`;
    else if (c.short.length) why = "Missing " + c.short.map(r => RUNE_NAME[r].toLowerCase()).join(", ");
    const boosted = c.levelOk && sp.l > base;
    return `<div class="spell${c.levelOk ? "" : " locked"}">
        <span class="lvl">${sp.l}</span>
        <div class="spell-name">${esc(sp.n)}${sp.d ? `<span class="dmg">${sp.d}${fmt(dmgMod("magic") + staffSpellBonus(sp))}</span>` : ""}<span class="kind">${KIND[sp.k]}</span>${boosted ? `<span class="badge-boost">Boosted</span>` : ""}</div>
        <div class="spell-cast">${btn("cast", i, "Cast", c.ok ? "primary tiny" : "tiny", !c.ok)}${why ? `<span class="why">${why}</span>` : ""}</div>
        <div class="spell-fx">${esc(sp.fx)}</div>
        <div class="costs">${costs}</div>
      </div>`;
  }).join("");
  const castable = SPELLS.filter(sp => spellCheck(sp).ok).length;
  return panel("spells", `
        <div>${foldTitle("spells", `Spellbook`)}<div class="sub">Magic ${eff("magic")} · to hit ${fmt(hitNet("magic"))}${d20Pen() ? ` (incl. −${d20Pen()} exhaustion)` : ""}, damage ${fmt(dmgMod("magic"))} · ${castable} of ${SPELLS.length} castable now</div></div>
        <div class="seg" role="group" aria-label="Filter spells">
          <button type="button" id="b-filter-all" data-act="filter" data-arg="all" aria-pressed="${ui.filter === "all"}">All</button>
          <button type="button" id="b-filter-castable" data-act="filter" data-arg="castable" aria-pressed="${ui.filter === "castable"}">Castable</button>
        </div>
      `, `
      <div class="spells">${rows || `<p class="empty">Nothing castable right now. Check your runes${isCls("wizard") ? " and staff" : ""}.</p>`}</div>
      ${moreLocked("spells", locked - 1, "spell")}
      <p class="small muted" style="margin:0">Damage spells take your action and roll to hit and damage. Every non-damaging spell is a bonus action.</p>
    `);
}

function renderPrayers() {
  const lvl = eff("prayer");
  const priest = isCls("priest");
  let lockedCount = 0;
  const items = PRAYERS.map((p, i) => {
    const on = state.prayersOn.includes(p.n);
    const locked = lvl < p.l;
    if (locked && !on && ++lockedCount > 1 && !ui.morePrayers) return "";
    return `<button type="button" id="b-pray-${i}" class="pr" data-act="pray" data-arg="${i}" aria-pressed="${on}"${locked && !on ? " disabled" : ""}>
        <span class="pr-dot" aria-hidden="true"></span>
        <span class="pr-name"><span>${esc(p.n)}</span><span class="num">${locked ? "Lvl " + p.l : prayerCost(p, false) + " pp"}</span></span>
        <span class="pr-fx">${esc(p.fx)}</span>
      </button>`;
  }).join("");
  let ally = "";
  if (priest) {
    const list = state.allyPrayers.map((a, i) => `<div class="effect">
          <b>${esc(a.n)}</b><span>on ${esc(a.who || "an ally")}</span>
          <span class="turns">${PRAYER_BY[a.n] ? prayerCost(PRAYER_BY[a.n], true) : 0} pp/turn</span>
          ${btn("ally-remove", i, "×", "icon tiny danger", false, ` aria-label="Stop ${esc(a.n)} on ${esc(a.who || "ally")}"`)}
        </div>`).join("");
    const opts = PRAYERS.filter(p => lvl >= p.l).map(p => `<option value="${esc(p.n)}"${ui.allyPick === p.n ? " selected" : ""}>${esc(p.n)} (${prayerCost(p, true)} pp)</option>`).join("");
    ally = `<div class="label">Prayers on allies</div>
        <div class="ally-list">${list || `<p class="empty">None. Their effects go on the ally's own sheet; the cost comes off your prayer points.</p>`}</div>
        <div class="custom-armour">
          <select id="u-allyPick" data-ui="allyPick" class="btn tiny" aria-label="Prayer for an ally"><option value="">Choose a prayer…</option>${opts}</select>
          ${inRoom()
          ? `<select id="u-allyTo" data-ui="allyTo" class="btn tiny" aria-label="Ally"><option value="">Choose an ally…</option>${Object.entries(net.players).filter(([id]) => id !== net.uid).map(([id, pl]) => `<option value="${esc(id)}"${ui.allyTo === id ? " selected" : ""}>${esc(pl.name || "Player")}</option>`).join("")}</select>`
          : `<input id="u-allyWho" type="text" data-ui="allyWho" value="${esc(ui.allyWho)}" placeholder="Ally's name" aria-label="Ally's name">`}
          ${btn("ally-add", null, "Pray for ally", "tiny")}
        </div>`;
  }
  const drain = drainPerTurn();
  const less = ppLess();
  return panel("prayers", `
        <div>${foldTitle("prayers", `Prayers`)}<div class="sub">Prayer ${lvl} · turning on up to 3 is one bonus action, turning off is free${less ? ` · Holy symbol: −${less} per prayer` : ""}${priest ? " · costs halved (Saradomin's Favoured)" : ""}</div></div>
        <div class="small">Drain <span class="drain">${drain}</span>/turn ${state.prayersOn.length || state.allyPrayers.length ? btn("pray-off", null, "All off", "tiny") : ""}</div>
      `, `
      <div class="prayers">${items}</div>
      ${moreLocked("prayers", lockedCount - 1, "prayer")}
      ${ally}
      ${buffPrayers().length ? `<div class="label">From allies</div><div class="ally-list">${buffPrayers().map(x => `<div class="effect"><b>${esc(x.n)}</b><span>from ${esc(x.from)}</span><span class="turns">${esc((PRAYER_BY[x.n] || {}).fx || "")}</span></div>`).join("")}</div>` : ""}
    `);
}

export function renderArmour() {
  const rows = state.worn.map((w, i) => {
    const a = armourInfo(w.n);
    const ac = w.melee || w.ranged || w.magic;
    return `<div class="item">
        <span class="worn-name">${esc(w.n)}</span>
        <div class="item-ctrl">
          ${ac ? `<span class="triple" title="Melee / ranged / magic AC">${w.melee} / ${w.ranged} / ${w.magic}</span>` : ""}
          ${btn("unwear", i, "Take off", "tiny")}
        </div>
        ${a && a.note ? `<div class="item-sub">${esc(a.note)}</div>` : ""}
      </div>`;
  }).join("");
  const mine = cdef().name;
  const groups = [mine, "General"].concat(["Warrior", "Ranger", "Wizard", "Priest"].filter(c => c !== mine)).map(c => `<optgroup label="${c}">${ARMOUR.filter(a => a.c === c && !state.worn.some(w => w.n === a.n))
    .map(a => `<option value="${esc(a.n)}"${ui.wearPick === a.n ? " selected" : ""}>${esc(a.n)}${a.melee || a.ranged || a.magic ? ` (${a.melee}/${a.ranged}/${a.magic})` : ""}</option>`).join("")}</optgroup>`).join("");
  return panel("armour", `${foldTitle("armour", `Armour`)}<span class="sub">From gear: <span class="num">${armourSum("melee")} / ${armourSum("ranged")} / ${armourSum("magic")}</span> melee / ranged / magic</span>`, `
      <div class="items">${rows || `<p class="empty">You're not wearing anything.</p>`}</div>
      <div class="wear-row">
        <select id="u-wearPick" data-ui="wearPick" class="btn tiny" aria-label="Armour to wear"><option value="">Choose armour to wear…</option>${groups}</select>
        ${btn("wear", null, "Wear", "tiny")}
      </div>
      <div class="custom-armour">
        <input id="u-caName" type="text" data-ui="caName" value="${esc(ui.caName)}" placeholder="Other armour" aria-label="Custom armour name">
        <input id="u-caM" type="number" data-ui="caM" value="${ui.caM}" aria-label="Melee AC" title="Melee AC">
        <input id="u-caR" type="number" data-ui="caR" value="${ui.caR}" aria-label="Ranged AC" title="Ranged AC">
        <input id="u-caG" type="number" data-ui="caG" value="${ui.caG}" aria-label="Magic AC" title="Magic AC">
        ${btn("wear-custom", null, "Wear", "tiny")}
      </div>
      <p class="small muted" style="margin:0">${esc(cdef().prof)}. Swapping one piece is a bonus action, two is a bonus action and an action.</p>
    `);
}

export function renderRunes() {
  const cells = RUNES.map(([k, n]) => {
    const inf = isFree(k);
    return `<div class="rune${inf ? " inf" : ""}">
        ${runeDot(k)}<span class="rune-name">${n}${inf ? " <span class='muted small'>∞</span>" : ""}</span>
        ${btn("rune", k + "-dec", "−", "icon tiny", (state.runes[k] | 0) <= 0, ` aria-label="Remove one ${n} rune"`)}
        <input id="f-rune-${k}" type="number" min="0" data-field="rune:${k}" value="${state.runes[k] | 0}" aria-label="${n} runes">
        ${btn("rune", k + "-inc", "+", "icon tiny", false, ` aria-label="Add one ${n} rune"`)}
      </div>`;
  }).join("");
  return panel("runes", `${foldTitle("runes", `Rune pouch`)}<span class="sub">Each rune type takes 1 inventory slot</span>`, `
      <div class="runes">${cells}</div>
    `);
}

export function renderStats() {
  const rows = STATS.map(([k, n]) => {
    const s = state.stats[k], e = eff(k), g = gearLvl(k), x = effSum(k);
    const cls = g + x > 0 ? " up" : g + x < 0 ? " down" : "";
    return `<tr>
        <td>${n}</td>
        <td><input id="f-sb-${k}" type="number" data-field="stat-base:${k}" value="${s.base}" aria-label="${n} base"></td>
        <td class="mod">${g ? fmt(g) : "·"}</td>
        <td class="mod">${x ? fmt(x) : "·"}</td>
        <td class="eff${cls}">${e}</td>
        <td class="mod">${k === "hitpoints" || k === "prayer" ? "" : fmt(mod(k))}</td>
      </tr>`;
  }).join("");
  const effs = state.effects.map((e, i) => `<div class="effect">
        <b>${esc(e.label)}</b><span>${STAT_NAME[e.stat] || esc(e.stat)} <span class="amt ${e.amt >= 0 ? "up" : "down"}">${fmt(e.amt | 0)}</span></span>
        <span class="turns">${e.turns > 0 ? `${e.turns} turn${e.turns === 1 ? "" : "s"} left` : "until removed"}</span>
        ${btn("effect-remove", i, "×", "icon tiny danger", false, ` aria-label="End ${esc(e.label)}"`)}
      </div>`).join("");
  const statOpts = STATS.map(([k, n]) => `<option value="${k}"${ui.effStat === k ? " selected" : ""}>${n}</option>`).join("");
  return panel("stats", `${foldTitle("stats", `Stats`)}<span class="sub">Mod = +1 per 10 levels</span>`, `
      <div class="table-wrap"><table class="stats">
        <thead><tr><th>Skill</th><th>Base</th><th style="text-align:right">Gear</th><th style="text-align:right">Effects</th><th style="text-align:right">Now</th><th style="text-align:right">Mod</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <div class="label">Active effects</div>
      <div class="effects">${effs || `<p class="empty">No boosts or drains. Specials, potions and brews show here and count down each turn.</p>`}</div>
      <div class="custom-armour">
        <select id="u-effStat" data-ui="effStat" class="btn tiny" aria-label="Effect stat">${statOpts}</select>
        <input id="u-effAmt" type="number" data-ui="effAmt" value="${ui.effAmt}" aria-label="Effect amount">
        for <input id="u-effTurns" type="number" min="0" data-ui="effTurns" value="${ui.effTurns}" aria-label="Effect turns"> turns
        ${btn("effect-add", null, "Add effect", "tiny")}
      </div>
    `);
}

export function renderItems() {
  const av = avarice();
  const rows = state.items.map((it, i) => {
    const info = itemInfo(it);
    const food = info.kind === "food", pot = info.kind === "potion", weap = info.kind === "weapon";
    const known = !!ITEM_CAT[String(it.name).trim().toLowerCase()] || weap;
    const canEat = food && it.qty > 0 && state.ate < 2;
    let sub;
    if (food && !known) sub = `Heals <input id="f-ih-${i}" type="number" min="0" data-field="item-heal:${i}" value="${esc(it.heal)}" placeholder="?" aria-label="${esc(it.name)} heals"> HP`;
    else if (food) sub = `Heals ${info.heal} HP${av ? ` <span style="color:var(--bad)">(−${av} Avarice = ${Math.max(0, info.heal - av)})</span>` : ""}${info.desc ? " · " + esc(info.desc) : ""}`;
    else if (pot) sub = `<span class="num">${it.qty}</span> dose${it.qty === 1 ? "" : "s"} · ${esc(info.desc || "")}`;
    else sub = `${info.desc ? esc(info.desc) + " " : ""}${known ? "" : btn("item-food", i, "Make food", "tiny")}`;
    return `<div class="item">
        <input id="f-in-${i}" type="text" data-field="item-name:${i}" value="${esc(it.name)}" aria-label="Item name">
        <div class="item-ctrl">
          ${btn("item", i + "-dec", "−", "icon tiny", it.qty <= 0, ` aria-label="One fewer ${esc(it.name)}"`)}
          <input id="f-iq-${i}" type="number" min="0" data-field="item-qty:${i}" value="${it.qty}" aria-label="${esc(it.name)} ${pot ? "doses" : "quantity"}">
          ${btn("item", i + "-inc", "+", "icon tiny", false, ` aria-label="One more ${esc(it.name)}"`)}
          ${food ? btn("eat", i, "Eat", canEat ? "primary tiny" : "tiny", !canEat) : ""}
          ${pot ? btn("drink", i, "Drink", it.qty > 0 ? "primary tiny" : "tiny", it.qty <= 0) : ""}
          ${weap ? btn("wield", i, "Wield", "tiny", it.qty <= 0) : ""}
        </div>
        <div class="item-sub">${sub}<span style="margin-left:auto">${btn("item-remove", i, "Remove", "tiny danger")}</span></div>
      </div>`;
  }).join("");
  const slots = slotsUsed();
  const dl = ITEM_LIST.map(i => i.n).concat(WEAPONS.map(w => w.n)).map(n => `<option value="${esc(n)}"></option>`).join("");
  return panel("items", `${foldTitle("items", `Pack`)}<span class="sub"><span class="num" style="color:${slots > 28 ? "var(--bad)" : "var(--ink)"}">${slots}</span>/28 slots · eat up to 2 per turn (${state.ate}/2)</span>`, `
      <div class="gp"><span class="label">Coins</span><input id="f-gp" type="number" min="0" data-field="gp" value="${state.gp}" aria-label="Gold pieces"><span class="num muted">gp</span></div>
      <div class="items">${rows || `<p class="empty">Your pack is empty.</p>`}</div>
      <div class="add-row">
        <input id="u-newItem" type="text" list="item-cat" data-ui="newItem" value="${esc(ui.newItem)}" placeholder="Add item, e.g. Magic potion" aria-label="New item name">
        <datalist id="item-cat">${dl}</datalist>
        ${btn("item-add", null, "Add", "tiny")}
      </div>
      <p class="small muted" style="margin:0">Like OSRS: one slot per item, and runes, arrows and coins take one slot per type. A potion is one slot per 2 doses. Worn gear and your wielded weapon don't count.</p>
    `);
}

export function renderShop() {
  const shop = SHOPS[clamp(ui.shop | 0, 0, SHOPS.length - 1)];
  const q = Math.max(1, ui.buyQty | 0);
  const opts = SHOPS.map((s, i) => `<option value="${i}"${(ui.shop | 0) === i ? " selected" : ""}>${esc(s.n)}</option>`).join("");
  const rows = shop.items.map((it, i) => {
    const cost = it.p * q;
    return `<div class="shop-row">
        <span>${it.rune ? runeDot(it.rune) + " " : ""}${esc(it.n)}${it.desc ? `<span class="small muted"> · ${esc(it.desc)}</span>` : ""}</span>
        <span class="price">${it.p}gp</span>
        ${btn("buy", i, q > 1 ? `Buy ${q} (${cost})` : "Buy", "tiny", state.gp < cost)}
      </div>`;
  }).join("");
  return panel("shop", `${foldTitle("shop", `Shops`)}<span class="sub">You have <span class="num">${state.gp}</span>gp</span>`, `
      <div class="wear-row">
        <select id="u-shop" data-ui="shop" class="btn tiny" aria-label="Shop">${opts}</select>
        <label class="small" for="u-buyQty">Qty</label>
        <input id="u-buyQty" type="number" min="1" data-ui="buyQty" value="${q}">
      </div>
      <div>${rows}</div>
      <p class="small muted" style="margin:0">Buying takes the coins and adds runes to your pouch or items to your pack.</p>
    `);
}

export function renderSkills() {
  const used = state.skills.reduce((a, s) => a + (s.pts | 0), 0);
  const left = 80 - used;
  const rows = state.skills.map((s, i) => {
    const dsc = SKILL_DESC[String(s.name).trim().toLowerCase()];
    return `<div class="item">
        <input id="f-kn-${i}" type="text" data-field="skill-name:${i}" value="${esc(s.name)}" aria-label="Skill name">
        <div class="item-ctrl">
          <span class="triple" title="Check and save bonus">${fmt(Math.floor((s.pts | 0) / 10))}</span>
          <input id="f-kp-${i}" type="number" min="0" max="99" data-field="skill-pts:${i}" value="${s.pts}" aria-label="${esc(s.name)} points">
          ${btn("skill-remove", i, "×", "icon tiny danger", false, ` aria-label="Remove ${esc(s.name)}"`)}
        </div>
        ${dsc ? `<div class="item-sub">${esc(dsc)}</div>` : ""}
      </div>`;
  }).join("");
  return panel("skills", `${foldTitle("skills", `Life skills`)}<span class="sub">${left >= 0 ? `<span class="num" style="color:var(--ink)">${left}</span> of 80 starting points left` : `<span class="num" style="color:var(--ink)">${used}</span> points, ${-left} past the starting 80`} · you start with max 30 each, levels from the DM can go higher · +1 per 10 points</span>`, `
      <div class="items">${rows || `<p class="empty">No skills listed.</p>`}</div>
      <div class="add-row">
        <input id="u-newSkill" type="text" data-ui="newSkill" value="${esc(ui.newSkill)}" placeholder="Another skill" aria-label="New skill name">
        ${btn("skill-add", null, "Add", "tiny")}
      </div>
    `);
}

export function renderDice() {
  const lr = state.lastRoll;
  const dice = [4, 6, 8, 10, 12, 20, 100].map(n => btn("dice", n, "d" + n, "tiny")).join("");
  return `<div class="dice-tray" id="dice-tray" role="group" aria-label="Dice">
      <span class="dice-set">
        <input id="u-diceN" type="number" min="1" max="20" data-ui="diceN" value="${ui.diceN}" aria-label="Number of dice">
        <span class="small muted">dice, mod</span>
        <input id="u-diceMod" type="number" data-ui="diceMod" value="${ui.diceMod}" aria-label="Modifier">
      </span>
      <span class="dice">${dice}</span>
      <span class="roll-out" aria-live="polite">${lr ? `${esc(lr.label)}: ${logText(lr.detail)}<b>${lr.total}</b>` : `<span class="muted small" style="font-family:var(--f-body)">Attack, spell and initiative rolls show here too.</span>`}</span>
    </div>`;
}

export function renderSaves() {
  const statBtns = STATS.map(([k, n]) => btn("save", "s-" + k, `${n}<b>${fmt(mod(k))}</b>`, "tiny save-btn")).join("");
  const skillBtns = state.skills.map((s, i) => btn("save", "k-" + i, `${esc(s.name)}<b>${fmt(Math.floor((s.pts | 0) / 10))}</b>`, "tiny save-btn")).join("");
  return panel("saves", `${foldTitle("saves", `Saves &amp; checks`)}<span class="sub">d20 + 1 per 10 levels${d20Pen() ? `, −${d20Pen()} exhaustion` : ""}</span>`, `
      <div class="wear-row">
        <label class="small" for="u-dc">DC</label>
        <input id="u-dc" type="number" min="0" data-ui="dc" value="${ui.dc}" aria-label="Difficulty to beat">
        ${chip("saveAdv", "Advantage")}${chip("saveDis", "Disadvantage")}
      </div>
      <div class="label">Stats</div>
      <div class="save-grid">${statBtns}</div>
      <div class="label">Life skills</div>
      <div class="save-grid">${skillBtns || `<p class="empty">No life skills listed.</p>`}</div>
      <p class="small muted" style="margin:0">Saves work like the enemies' do: a STR 10 save is d20 + your Strength bonus against 10, an AGI save uses your Agility points. Set DC to 0 to just roll.</p>
    `);
}

export function renderDeath() {
  const ds = state.death || { s: 0, f: 0 };
  const dots = (on, cls) => [0, 1, 2].map(i => `<span class="ds ${cls}${i < on ? " on" : ""}" aria-hidden="true"></span>`).join("");
  const dead = ds.f >= 3, stable = ds.s >= 3;
  return `<section class="panel dying" aria-labelledby="h-dying">
      <div class="panel-head"><h2 id="h-dying">${dead ? "Dead" : stable ? "Stable at 0 HP" : "Down: make death saves"}</h2>
        <span class="sub">d20${d20Pen() ? ` −${d20Pen()} exhaustion` : ""}: 10 or more succeeds. A natural 1 is two failures, a natural 20 brings you back with 1 HP. Damage at 0 HP is a failure, two on a critical hit. Any healing ends it.</span></div>
      <div class="ds-row" aria-label="${ds.s} successes, ${ds.f} failures"><span class="label">Successes</span>${dots(ds.s, "ok")}<span class="label">Failures</span>${dots(ds.f, "bad")}</div>
      <div class="actions">
        ${btn("death-roll", null, "Roll death save", "primary", dead || stable)}
        ${btn("death-fail", 1, "Hit while down (+1 failure)", "", dead)}
        ${btn("death-fail", 2, "Critical hit (+2)", "", dead)}
        ${btn("death-reset", null, "Clear saves", "")}
      </div>
    </section>`;
}

export function renderLog() {
  const items = state.log.slice(0, 40).map(e => `<li><span class="t">T${e.t}</span><span>${logText(e.m)}</span></li>`).join("");
  return panel("log", `${foldTitle("log", `Turn log`)}<span class="sub">Useful for playtest feedback</span>`, `
      <ul class="log">${items || `<li class="empty">Nothing yet.</li>`}</ul>
    `);
}

export function renderNotes() {
  return panel("notes", `${foldTitle("notes", "Notes")}`, `
      <textarea id="f-notes" data-field="notes" aria-label="Notes">${esc(state.notes)}</textarea>
      ${STANDALONE ? `<p class="small muted" style="margin:0">This sheet saves in this browser only. Download a backup to keep it safe or move it to another device.</p>` : ""}
      <div class="foot">${STANDALONE ? btn("backup-save", null, "Download backup", "tiny") + btn("backup-load", null, "Load backup", "tiny") : ""}${btn("reset", null, ui.resetArm ? "Click again to start a new character" : "Start a new character", "tiny danger")}</div>
    `);
}

// Every foldable sheet panel by key, as js/layout.js names them
export const PANELS = {
  weapon: renderWeapon, abil: renderAbilities, spells: renderSpells, prayers: renderPrayers, armour: renderArmour,
  runes: renderRunes, stats: renderStats, items: renderItems, shop: renderShop, skills: renderSkills,
  saves: renderSaves, log: renderLog, notes: renderNotes
};
