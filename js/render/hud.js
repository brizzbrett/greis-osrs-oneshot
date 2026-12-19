// The compact vitals: small orbs, like the ones by the OSRS minimap, with their controls on the same line, then
// armour class, to hit, damage and speed as one strip of chips. Help text moves into tooltips.
// The classic look (big orbs and cards, in panels.js) is an option under More.
import { clamp, esc, fmt } from "../util.js";
import { STAT_NAME } from "../data.js";
import { state } from "../state.js";
import { STYLE, acTotal, armourSum, d20Pen, dmgMod, fxSum, hitNet, hpMax, mod, ppMax, prayerBits, prayerSum, speed, speedWhy } from "../derived.js";
import { vitalParts } from "./panels.js";

function miniOrb(key, title, color, cur, max, ctrl, note, help) {
  const pct = max > 0 ? clamp(cur / max, 0, 1) : 0;
  const value = key === "exh"
    ? `<span class="num" aria-label="Exhaustion ${cur} of ${max}">${cur}</span>`
    : `<input id="f-${key}" type="number" data-field="${key}" value="${cur}" aria-label="${title} current, out of ${max}">`;
  return `<div class="meter" style="--c:var(--${color})">
      <div class="mini-ring" style="--pct:${pct.toFixed(3)}">${value}</div>
      <div class="meter-name"><h3 title="${esc(help)}">${title}</h3><span class="of">/ ${max}</span>${note ? `<span class="meter-note">${note}</span>` : ""}</div>
      <div class="meter-ctrl">${ctrl}</div>
    </div>`;
}

function acChip(s, st) {
  const ac = acTotal(s);
  const pray = prayerBits("ac", s);
  const prayAc = pray.reduce((n, x) => n + x.b.v, 0);
  const src = st.hit === st.dmg ? STAT_NAME[st.hit] : STAT_NAME[st.hit] + " / " + STAT_NAME[st.dmg];
  const extras = `${fxSum("hit", s) || fxSum("dmg", s) ? " + amulet" : ""}${prayerSum("dmg", s) ? " + prayer" : ""}${d20Pen() ? `, −${d20Pen()} exhaustion` : ""}`;
  const why = `${st.name} AC ${ac}: ${armourSum(s)} armour, ${fmt(mod("defense"))} Defense${pray.map(x => `, ${fmt(x.b.v)} ${x.n}`).join("")}. To hit and damage from ${src}${extras}.`;
  return `<div class="ac-chip" title="${esc(why)}">
      <span class="mini-shield" aria-label="${st.name} armour class ${ac}"><span class="num">${ac}</span></span>
      <span class="label">${st.name}${prayAc ? ` <span class="pray-bit">${fmt(prayAc)}</span>` : ""}</span>
      <span class="ac-mods">hit <b>${fmt(hitNet(s))}</b> · dmg <b>${fmt(dmgMod(s))}</b></span>
    </div>`;
}

export function renderHud() {
  const { hpCtrl, ppCtrl, specCtrl, drain, pips, exhNote, tempHp, bloodied } = vitalParts();
  const hpNote = tempHp ? `<b style="color:var(--good)">+${tempHp} temp</b>` : bloodied ? "Bloodied" : "";
  const exhShort = state.exh >= 6 ? `<span class="dead">Dead</span>` : state.exh ? `<b style="color:var(--exh)">−${d20Pen()} d20, −${5 * state.exh} ft</b>` : "";
  const spd = speed();
  return `<section class="panel hud" aria-label="Vitals, armour class and speed">
      <div class="hud-vitals">
        ${miniOrb("hp", "Hitpoints", "hp", state.hp, hpMax(), hpCtrl, hpNote, "Bloodied at half HP or less. Healing above your max shows as temporary HP.")}
        ${miniOrb("pp", "Prayer", "pray", state.pp, ppMax(), ppCtrl, drain ? `−<span class="drain">${drain}</span>/turn` : "", drain ? `Active prayers drain ${drain} per turn` : "No prayers active")}
        ${miniOrb("spec", "Special", "spec", state.spec, 100, specCtrl, "", "Regains 10% at end of turn. Full on short or long rest.")}
        ${miniOrb("exh", "Exhaustion", "exh", state.exh, 6, `<div class="pips" role="group" aria-label="Set exhaustion">${pips}</div>`, exhShort, exhNote.replace(/<[^>]+>/g, ""))}
      </div>
      <div class="hud-combat">
        ${Object.entries(STYLE).map(([s, st]) => acChip(s, st)).join("")}
        <div class="ac-chip" title="${esc(speedWhy())}">
          <span class="mini-shield speed${spd < 30 ? " slow" : ""}" aria-label="Speed ${spd} feet"><span class="num">${spd}</span></span>
          <span class="label">Speed</span>
          <span class="ac-mods">feet per turn</span>
        </div>
      </div>
    </section>`;
}
