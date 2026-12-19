// Player actions: ending a turn, rolling, resting, wielding, and editing sheet fields.
import { clamp, fmt, toInt, writePref } from "../util.js";
import { CLASSES, ITEM_LIST, PRAYERS, PRAYER_BY, RUNE_NAME, SHOPS, SPECIALS, SPELLS, STAT_NAME, armourInfo, needsArrows, styleOf, weaponInfo, wornFrom } from "../data.js";
import { freshState, history, log, migrate, mutate, setState, snapshot, state, ui } from "../state.js";
import { persist } from "../save.js";
import { advanceTurn, currentEntry, entryName, hasPrayer, inRoom, isDM, myTurn, net, pushShared, turnOrder, vsTarget } from "../session.js";
import { agilityBonus, attackOpts, avarice, currentArrows, d, d20Pen, drainPerTurn, eff, gearLvl, hasBedroll, hpMax, isCls, isFree, itemInfo, mod, ppMax, prayerCost, rollAttack, rollDice, spellCheck, staffSpellBonus, wielded } from "../derived.js";
import { toast } from "../ui.js";
import { render } from "../render/page.js";
import { isFolded, screenPanels, setAllFolded, setFolded, setVitalsStyle } from "../layout.js";

// Log an attack. Two rolls (Drums of War) get a line each: the first is logged here, the second is returned for mutate to log
function logRolls(head, res, tail) {
  if (!res.rolls) return `${head}: ${res.text}${tail}`;
  log(`${head}: ${res.rolls[0]}`);
  return `${head}: ${res.rolls[1]}${tail}`;
}

function endTurn() {
  // In a session you can only end your own turn, and only once per turn
  if (inRoom() && !isDM()) {
    if (!myTurn()) { toast(turnOrder().length ? `It's ${entryName(currentEntry())}'s turn` : "There's no turn order yet"); return; }
    const key = `${net.meta.round || 1}:${net.meta.turn | 0}`;
    if (net.endedKey === key) return;
    net.endedKey = key;
    net.lastEnded = key;
  }
  mutate(() => {
    const notes = [];
    const before = state.spec;
    state.spec = clamp(state.spec + 10, 0, 100);
    if (state.spec !== before) notes.push(`spec ${state.spec}%`);
    const drain = drainPerTurn();
    if (drain) {
      if (state.pp >= drain) { state.pp -= drain; notes.push(`−${drain} prayer`); }
      else { state.pp = 0; state.prayersOn = []; state.allyPrayers = []; notes.push("out of prayer, prayers off"); }
    }
    if (hasPrayer("Rapid Regeneration") && state.hp < hpMax()) {
      state.hp = clamp(state.hp + 5, 0, hpMax()); notes.push("+5 HP regen");
    }
    const preserve = hasPrayer("Preserve");
    const ended = new Set();
    state.effects = state.effects.filter(e => {
      if (!(e.turns > 0)) return true;
      if (e.potion && preserve) return true;
      e.turns -= 1;
      if (e.turns === 0) { ended.add(e.label); return false; }
      return true;
    });
    for (const l of ended) notes.push(`${l} ended`);
    if (preserve && state.effects.some(e => e.potion)) notes.push("Preserve held potion effects");
    state.ate = 0;
    if (state.innAdv) { state.innAdv = false; notes.push("inn advantage used"); }
    // Drums of War lasts 2 of your turns from when you tick it
    if (ui.drums) { ui.drumsLeft = (ui.drumsLeft || 2) - 1; if (ui.drumsLeft <= 0) { ui.drums = false; ui.drumsLeft = 0; notes.push("Drums of War ended"); } }
    const t = state.turn;
    state.turn += 1;
    state.log.unshift({ t, m: "End of turn" + (notes.length ? ": " + notes.join(", ") : "") });
    if (state.log.length > 80) state.log.length = 80;
    return null;
  });
  if (inRoom() && !isDM()) {
    pushShared(state.log[0] ? state.log[0].m : "Ended their turn");
    if (myTurn()) { advanceTurn(); return; }
  }
  toast(`Turn ${state.turn}`);
}

function setRoll(label, expr, m) {
  const r = rollDice(expr);
  if (!r) return "";
  const total = r.total + (m || 0);
  const detail = r.rolls.join(" + ") + (m ? (m > 0 ? " + " : " − ") + Math.abs(m) : "") + " =";
  state.lastRoll = { label: `${label} (${expr}${m ? (m > 0 ? "+" : "") + m : ""})`, detail, total };
  return `${expr}${m ? (m > 0 ? "+" : "") + m : ""} → ${total}`;
}

function longRest(kind, extra) {
  ui.restOpen = false;
  mutate(() => {
    if (kind === "bedroll") state.hp = Math.max(state.hp, hpMax());
    if (kind === "inn") state.hp = hpMax() + extra;
    state.innAdv = kind === "inn";
    state.pp = ppMax(); state.spec = 100; state.exh = 0; state.daily = {};
    return `Long rest (${kind}): HP ${state.hp}, prayer ${state.pp}, special 100%, exhaustion 0`;
  });
}

// Put the wielded weapon back in the pack and take the new one out of it
function wieldByName(name) {
  const old = state.weapon;
  if ((old || "").toLowerCase() === (name || "").toLowerCase()) return null;
  if (old) {
    const have = state.items.find(x => x.name.toLowerCase() === old.toLowerCase());
    if (have) have.qty = (have.qty | 0) + 1; else state.items.push({ name: old, qty: 1 });
  }
  if (name) {
    const i = state.items.findIndex(x => x.name.toLowerCase() === name.toLowerCase() && (x.qty | 0) > 0);
    if (i >= 0) { state.items[i].qty -= 1; if (state.items[i].qty <= 0) state.items.splice(i, 1); }
    state.weapon = (weaponInfo(name) || { n: name }).n;
  } else state.weapon = null;
  return name ? `Wielding ${state.weapon}` : "Put weapon away";
}
export const sheetHandlers = {
  "fold": key => { setFolded(key, !isFolded(key)); render(); },
  "panels-fold": () => { setAllFolded(screenPanels(), true); render(); },
  "panels-open": () => { setAllFolded(screenPanels(), false); render(); },
  "more-locked": kind => { if (kind === "spells") ui.moreSpells = !ui.moreSpells; else ui.morePrayers = !ui.morePrayers; render(); },
  "vitals-style": style => { setVitalsStyle(style); render(); },
  "panels-reset": () => { setAllFolded(screenPanels(), null); render(); toast("Panels back to their defaults"); },
  "choose": arg => {
    if (!CLASSES[arg]) return;
    snapshot();
    setState(freshState(arg));
    state.name = ui.newName.trim();
    ui.newName = "";
    persist(); render();
    toast(`${state.name || "Your"} ${CLASSES[arg].name} is ready`);
  },
  "end-turn": endTurn,
  "backup-save": () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const base = String(state.name || "character").replace(/[^a-z0-9 _-]/gi, "").trim().replace(/\s+/g, "-") || "character";
    a.href = url;
    a.download = `${base}-${state.cls || "sheet"}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast("Backup downloaded");
  },
  "backup-load": () => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = ".json,application/json";
    inp.addEventListener("change", () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const data = JSON.parse(r.result);
          if (!data || typeof data !== "object" || !(data.cls || data.stats)) throw new Error("not a sheet");
          snapshot();
          setState(migrate(data));
          persist(); render();
          toast(`Loaded ${state.name || "your character"}`);
        } catch (e) { toast("That file isn't a character backup from this sheet"); }
      };
      r.readAsText(f);
    });
    inp.click();
  },
  "undo": () => {
    if (!history.length) return;
    setState(migrate(JSON.parse(history.pop())));
    persist(); render(); toast("Undone");
  },
  "short-rest": () => { mutate(() => { state.spec = 100; return "Short rest: special energy full"; }); toast("Special energy full"); },
  "refill-pp": () => { mutate(() => { state.pp = ppMax(); return `Prayed at altar: prayer ${state.pp}`; }); toast("Prayer points full"); },
  "rest-menu": () => { ui.restOpen = !ui.restOpen; render(); },
  "more": () => { ui.menuOpen = !ui.menuOpen; render(); },
  "dice-tray": () => { ui.diceOpen = !ui.diceOpen; writePref("greis-dice-open", ui.diceOpen ? "1" : ""); render(); },
  "rest-bedroll": () => { if (!hasBedroll()) return; longRest("bedroll", 0); toast("Rested: full HP, prayer and special, exhaustion cleared"); },
  "rest-inn": () => { longRest("inn", 10); toast(`Rested at the inn: HP ${state.hp} (10 temporary), advantage on hits for the first round`); },
  "inn-adv-done": () => mutate(() => { state.innAdv = false; return "Inn advantage used up"; }),
  "rest-rough": () => { longRest("rough", 0); toast("Rested: prayer and special full, exhaustion cleared, no healing"); },
  "hp-dmg": () => mutate(() => { const a = Math.max(0, ui.hpAmt | 0); state.hp = Math.max(0, state.hp - a); return `Took ${a} damage (HP ${state.hp})`; }),
  "hp-heal": () => mutate(() => { const a = Math.max(0, ui.hpAmt | 0); state.hp = clamp(state.hp + a, 0, Math.max(hpMax(), state.hp)); return `Healed ${a} (HP ${state.hp})`; }),
  "pp-spend": () => mutate(() => { const a = Math.max(0, ui.ppAmt | 0); state.pp = Math.max(0, state.pp - a); return `Spent ${a} prayer (${state.pp} left)`; }),
  "pp-add": () => mutate(() => { const a = Math.max(0, ui.ppAmt | 0); state.pp = clamp(state.pp + a, 0, Math.max(ppMax(), state.pp)); return `Restored ${a} prayer (${state.pp})`; }),
  "spec-step": arg => mutate(() => { const dl = toInt(arg); state.spec = dl === 100 ? 100 : clamp(state.spec + dl, 0, 100); return `Special energy ${state.spec}%`; }),
  "exh": arg => {
    mutate(() => { state.exh = clamp(toInt(arg), 0, 6); return `Exhaustion ${state.exh}${state.exh >= 6 ? " (dead)" : ""}`; });
    if (state.exh >= 6) toast("Exhaustion 6: your character dies");
  },
  "filter": arg => { ui.filter = arg; render(); },

  "attack": () => {
    const w = wielded();
    if (!w) return;
    const style = styleOf(w);
    const o = attackOpts(style);
    const arrows = needsArrows(w) ? currentArrows() : null;
    if (needsArrows(w) && !arrows) { toast("No arrows left"); return; }
    let res;
    mutate(() => {
      let dmgBonus = 0;
      if (arrows) {
        const ai = itemInfo(arrows).ammo;
        arrows.qty -= 1; dmgBonus = ai.dmg;
        if (ai.poison) o.extra.push({ label: "poison", dice: ai.poison });
      }
      res = rollAttack({ style, dice: w.dmg, adv: o.adv, dmgAdv: o.dmgAdv, hitBonus: o.hitBonus, dmgBonus, extra: o.extra });
      state.lastRoll = { label: w.n, detail: res.text + " ·", total: res.dmg };
      const left = arrows ? ` (${arrows.qty} ${arrows.name.toLowerCase()} left)` : "";
      return logRolls(`${w.n}${vsTarget()}`, res, left);
    });
    toast(`${w.n}: ${res.hit} to hit, ${res.dmg} damage${res.adv ? " (advantage)" : ""}`);
  },
  "special": () => {
    const w = wielded(), sp = w && SPECIALS[w.type];
    if (!sp) return;
    const cost = sp.cost || 0;
    if (state.spec < cost) return;
    const style = styleOf(w);
    if (w.type === "staff") {
      mutate(() => {
        state.spec -= cost;
        state.effects = state.effects.filter(e => !(e.label === "Boost" && e.stat === "magic"));
        state.effects.push({ label: "Boost", stat: "magic", amt: 15, turns: 2 });
        return `Boost: Magic ${eff("magic")} for 2 turns (spec ${state.spec}%)`;
      });
      toast(`Magic boosted to ${eff("magic")}`);
      return;
    }
    if (w.type === "battleaxe") {
      mutate(() => {
        state.spec -= cost;
        const amt = (state.stats.strength.base | 0) + gearLvl("strength");
        state.effects = state.effects.filter(e => e.label !== "Warcry");
        state.effects.push({ label: "Warcry", stat: "strength", amt, turns: 2 });
        return `Warcry: Strength ${eff("strength")} for 2 turns (spec ${state.spec}%)`;
      });
      toast(`Warcry: Strength ${eff("strength")}`);
      return;
    }
    if (sp.kind === "utility") {
      mutate(() => { state.spec -= cost; return `${sp.n}: ${sp.desc} (spec ${state.spec}%)`; });
      toast(`${sp.n}: the enemy makes a STR 10 save or is pushed 15 ft`);
      return;
    }
    const hits = sp.hits || 1;
    const arrows = needsArrows(w) ? currentArrows() : null;
    if (needsArrows(w) && (!arrows || arrows.qty < hits)) { toast(`${sp.n} needs ${hits} arrows`); return; }
    const results = [];
    mutate(() => {
      state.spec -= cost;
      for (let i = 0; i < hits; i++) {
        const o = attackOpts(style);
        let dmgBonus = 0;
        if (arrows) {
          const ai = itemInfo(arrows).ammo;
          arrows.qty -= 1; dmgBonus = ai.dmg;
          if (ai.poison) o.extra.push({ label: "poison", dice: ai.poison });
        }
        if (sp.extra) o.extra.push({ label: sp.n, dice: sp.extra });
        results.push(rollAttack({ style, dice: w.dmg, adv: o.adv, dmgAdv: o.dmgAdv, hitBonus: o.hitBonus, dmgBonus, extra: o.extra }));
      }
      const total = results.reduce((a, r) => a + r.dmg, 0);
      state.lastRoll = hits > 1
        ? { label: sp.n, detail: results.map((r, i) => `#${i + 1} ${r.hit} to hit, ${r.dmg} dmg`).join(" · ") + " · total if all hit", total }
        : { label: sp.n, detail: results[0].text + " ·", total };
      const head = `${sp.n}${vsTarget()} (${w.n}, spec ${state.spec}%)`, note = sp.note ? ` · ${sp.note}` : "";
      // With Drums of War each hit is two rolls, so each gets its own lines
      if (results.some(r => r.rolls)) {
        results.slice(0, -1).forEach((r, i) => logRolls(`${head}${hits > 1 ? ` hit ${i + 1}` : ""}`, r, ""));
        return logRolls(`${head}${hits > 1 ? ` hit ${hits}` : ""}`, results[hits - 1], note);
      }
      return `${head}: ${results.map(r => r.text).join(" | ")}${note}`;
    });
    toast(hits > 1 ? `${sp.n}: ${results.map(r => `${r.hit}/${r.dmg}`).join(", ")} (to hit/damage)` : `${sp.n}: ${results[0].hit} to hit, ${results[0].dmg} damage${sp.note ? ". " + sp.note : ""}`);
  },
  "cast": arg => {
    const sp = SPELLS[toInt(arg)];
    if (!sp || !spellCheck(sp).ok) return;
    let res = null;
    mutate(() => {
      const spent = [];
      for (const [r, q] of Object.entries(sp.r)) {
        if (isFree(r)) continue;
        state.runes[r] = (state.runes[r] | 0) - q;
        spent.push(`−${q} ${RUNE_NAME[r].toLowerCase()}`);
      }
      if (sp.d) {
        const o = attackOpts("magic");
        res = rollAttack({ style: "magic", dice: sp.d, adv: o.adv || sp.n === "Magic Dart", dmgAdv: o.dmgAdv, hitBonus: o.hitBonus, dmgBonus: staffSpellBonus(sp), extra: [] });
        state.lastRoll = { label: sp.n, detail: res.text + " ·", total: res.dmg };
      }
      const head = `Cast ${sp.n}${sp.d ? vsTarget() : ""} (${spent.join(", ") || "free"})`;
      return res ? logRolls(head, res, "") : head;
    });
    toast(res ? `${sp.n}: ${res.hit} to hit, ${res.dmg} damage` : `Cast ${sp.n}`);
  },
  "initiative": () => {
    const agi = agilityBonus(), wood = isCls("ranger") ? 3 : 0, pen = d20Pen();
    const r = d(20), total = r + agi + wood - pen;
    mutate(() => {
      state.lastRoll = { label: "Initiative", detail: `d20 ${r}${agi ? ` ${fmt(agi)} Agility` : ""}${wood ? " +3 Woodsman" : ""}${pen ? ` −${pen} exh` : ""} =`, total };
      state.init = total;
      return `Initiative ${total}`;
    });
    toast(`Initiative: ${total}`);
  },
  "save": arg => {
    const [t, key] = [String(arg).slice(0, 1), String(arg).slice(2)];
    let name, bonus;
    if (t === "s" && state.stats[key]) { name = STAT_NAME[key]; bonus = mod(key); }
    else if (t === "k" && state.skills[toInt(key)]) { const sk = state.skills[toInt(key)]; name = sk.name; bonus = Math.floor((sk.pts | 0) / 10); }
    else return;
    const wood = t === "k" && isCls("ranger") && /^hunting$/i.test(String(name).trim());
    const pen = d20Pen(), adv = (ui.saveAdv || wood) && !ui.saveDis, dis = ui.saveDis && !ui.saveAdv && !wood;
    const a = d(20), b = adv || dis ? d(20) : null;
    const nat = adv ? Math.max(a, b) : dis ? Math.min(a, b) : a;
    const total = nat + bonus - pen;
    const dc = Math.max(0, ui.dc | 0);
    const verdict = dc ? (total >= dc ? "pass" : "fail") : "";
    mutate(() => {
      state.lastRoll = { label: `${name}${dc ? " vs " + dc : ""}`, detail: `d20 ${b !== null ? `${adv ? "adv" : "dis"} ${a}/${b}` : a}${fmt(bonus)}${pen ? ` −${pen} exh` : ""}${verdict ? " · " + verdict : ""} =`, total };
      return `${name} ${dc ? "save/check vs " + dc : "roll"}: ${total}${verdict ? " (" + verdict + ")" : ""}${nat === 20 ? " nat 20" : nat === 1 ? " nat 1" : ""}`;
    });
    toast(`${name}: ${total}${verdict ? (verdict === "pass" ? ", passed" : ", failed") : ""}`);
  },
  "death-roll": () => {
    const ds = state.death || { s: 0, f: 0 };
    if (state.hp > 0 || ds.f >= 3 || ds.s >= 3) return;
    const r = d(20), pen = d20Pen(), total = r - pen;
    let msg;
    mutate(() => {
      if (r === 20) { state.hp = 1; state.death = { s: 0, f: 0 }; msg = "Natural 20: back up with 1 HP"; }
      else if (r === 1) { state.death = { s: ds.s, f: Math.min(3, ds.f + 2) }; msg = "Natural 1: two failures"; }
      else if (total >= 10) { state.death = { s: ds.s + 1, f: ds.f }; msg = `Success (${total})`; }
      else { state.death = { s: ds.s, f: ds.f + 1 }; msg = `Failure (${total})`; }
      if (state.death.f >= 3) msg += ". Three failures: dead";
      else if (state.death.s >= 3) msg += ". Three successes: stable";
      state.lastRoll = { label: "Death save", detail: `d20 ${r}${pen ? ` −${pen} exh` : ""} =`, total };
      return `Death save: ${msg}`;
    });
    toast(`Death save: ${msg}`);
  },
  "death-fail": arg => {
    const ds = state.death || { s: 0, f: 0 };
    if (ds.f >= 3) return;
    const n = toInt(arg) || 1;
    mutate(() => { state.death = { s: ds.s, f: Math.min(3, ds.f + n) }; return `Hit while down: ${n} death save failure${n > 1 ? "s" : ""}${state.death.f >= 3 ? ". Dead" : ""}`; });
  },
  "death-reset": () => mutate(() => { state.death = { s: 0, f: 0 }; return "Death saves cleared"; }),
  "pray": arg => {
    const p = PRAYERS[toInt(arg)];
    if (!p) return;
    mutate(() => {
      const on = state.prayersOn.includes(p.n);
      if (on) { state.prayersOn = state.prayersOn.filter(n => n !== p.n); return `${p.n} off`; }
      if (eff("prayer") < p.l) return null;
      if (state.pp <= 0) { toast("No prayer points left"); return null; }
      state.prayersOn.push(p.n);
      if (p.n === "Redemption") state.pp = 0;
      return `${p.n} on (${prayerCost(p, false)} pp/turn)`;
    });
  },
  "pray-off": () => mutate(() => { state.prayersOn = []; state.allyPrayers = []; return "All prayers off"; }),
  "ally-add": () => {
    const p = PRAYER_BY[ui.allyPick];
    if (!p) { toast("Choose a prayer first"); return; }
    if (state.pp <= 0) { toast("No prayer points left"); return; }
    let who = ui.allyWho.trim(), uid = null;
    if (inRoom()) {
      if (!ui.allyTo || !net.players[ui.allyTo]) { toast("Choose an ally first"); return; }
      uid = ui.allyTo; who = net.players[uid].name || "an ally";
    }
    ui.allyPick = "";
    mutate(() => { state.allyPrayers.push(uid ? { n: p.n, who, uid } : { n: p.n, who }); return `${p.n} on ${who || "an ally"} (${prayerCost(p, true)} pp/turn)`; });
  },
  "ally-remove": arg => {
    const i = toInt(arg), a = state.allyPrayers[i];
    if (!a) return;
    mutate(() => { state.allyPrayers.splice(i, 1); return `${a.n} off ${a.who || "ally"}`; });
  },
  "gaze": () => mutate(() => { const b = state.hp; state.hp = clamp(state.hp + 5, 0, Math.max(hpMax(), state.hp)); return `Gaze of Zaros: +${state.hp - b} HP (HP ${state.hp})`; }),
  "surge": () => {
    mutate(() => { state.exh = clamp(state.exh + 2, 0, 6); return `Surging Power: exhaustion ${state.exh}${state.exh >= 6 ? " (dead)" : ""}`; });
    toast(state.exh >= 6 ? "Exhaustion 6: your character dies" : `Surging Power: exhaustion ${state.exh}`);
  },
  "drums": () => { if (state.daily.drums) return; mutate(() => { state.daily.drums = true; return "Drums of War: allies have advantage on attack and damage rolls for 2 turns (tick Drums of War on your Weapon panel)"; }); toast("Drums of War: allies get advantage for 2 turns"); },
  "holybook": () => { if (state.daily.holybook) return; mutate(() => { state.daily.holybook = true; state.pp = ppMax(); return `Holy book: prayer restored to ${state.pp}`; }); toast("Prayer points restored"); },
  "rune": arg => {
    const [k, dir] = String(arg).split("-");
    if (!(k in state.runes)) return;
    mutate(() => { state.runes[k] = Math.max(0, (state.runes[k] | 0) + (dir === "inc" ? 1 : -1)); return null; });
  },
  "item": arg => {
    const [i, dir] = String(arg).split("-");
    const it = state.items[toInt(i)];
    if (!it) return;
    mutate(() => { it.qty = Math.max(0, (it.qty | 0) + (dir === "inc" ? 1 : -1)); return null; });
  },
  "eat": arg => {
    const it = state.items[toInt(arg)];
    if (!it || it.qty <= 0 || state.ate >= 2) return;
    mutate(() => {
      it.qty -= 1; state.ate += 1;
      const h = Math.max(0, toInt(itemInfo(it).heal) - avarice());
      const b = state.hp;
      if (h > 0) state.hp = clamp(state.hp + h, 0, Math.max(hpMax(), state.hp));
      return `Ate ${it.name}${h ? ` (+${state.hp - b} HP)` : ""}, ${it.qty} left`;
    });
  },
  "drink": arg => {
    const it = state.items[toInt(arg)];
    const info = it && itemInfo(it);
    if (!it || it.qty <= 0 || !info || info.kind !== "potion") return;
    let msg = "";
    mutate(() => {
      it.qty -= 1;
      if (info.boost) {
        state.effects = state.effects.filter(e => e.label !== it.name);
        state.effects.push({ label: it.name, stat: info.boost, amt: 15, turns: 2, potion: true });
        msg = `${STAT_NAME[info.boost]} ${eff(info.boost)} for 2 turns`;
      } else if (info.prayer) {
        const b = state.pp;
        state.pp = clamp(state.pp + Math.ceil(ppMax() * info.prayer), 0, Math.max(ppMax(), state.pp));
        msg = `+${state.pp - b} prayer (${state.pp})`;
      } else if (info.brew) {
        const b = state.hp;
        state.hp = clamp(state.hp + 20, 0, Math.max(hpMax(), state.hp));
        state.effects = state.effects.filter(e => e.label !== "Saradomin brew");
        for (const k of ["attack", "strength", "defense", "ranged", "magic"]) state.effects.push({ label: "Saradomin brew", stat: k, amt: -20, turns: 2, potion: true });
        msg = `+${state.hp - b} HP, combat stats −20 for 2 turns`;
      }
      return `Drank ${it.name}: ${msg} · ${it.qty} dose${it.qty === 1 ? "" : "s"} left`;
    });
    toast(`${it.name}: ${msg}`);
  },
  "wield": arg => {
    const it = state.items[toInt(arg)];
    if (!it || itemInfo(it).kind !== "weapon") return;
    const name = it.name;
    mutate(() => wieldByName(name));
  },
  "wear": () => {
    const a = armourInfo(ui.wearPick);
    if (!a) { toast("Choose a piece of armour first"); return; }
    ui.wearPick = "";
    mutate(() => { state.worn.push(wornFrom(a.n)); return `Put on ${a.n}`; });
  },
  "wear-custom": () => {
    const n = ui.caName.trim();
    if (!n) { toast("Name the armour first"); return; }
    const piece = { n, melee: ui.caM | 0, ranged: ui.caR | 0, magic: ui.caG | 0 };
    ui.caName = ""; ui.caM = 0; ui.caR = 0; ui.caG = 0;
    mutate(() => { state.worn.push(piece); return `Put on ${n}`; });
  },
  "unwear": arg => {
    const i = toInt(arg), w = state.worn[i];
    if (!w) return;
    mutate(() => { state.worn.splice(i, 1); return `Took off ${w.n}`; });
  },
  "effect-add": () => {
    const k = ui.effStat, amt = ui.effAmt | 0;
    if (!state.stats[k] || !amt) { toast("Set an amount first"); return; }
    mutate(() => { state.effects.push({ label: "Custom", stat: k, amt, turns: Math.max(0, ui.effTurns | 0) }); return `Custom effect: ${STAT_NAME[k]} ${fmt(amt)}`; });
  },
  "effect-remove": arg => {
    const i = toInt(arg), e = state.effects[i];
    if (!e) return;
    mutate(() => { state.effects.splice(i, 1); return `${e.label} removed`; });
  },
  "buy": arg => {
    const shop = SHOPS[clamp(ui.shop | 0, 0, SHOPS.length - 1)];
    const it = shop.items[toInt(arg)];
    if (!it) return;
    const q = Math.max(1, ui.buyQty | 0), cost = it.p * q;
    if (state.gp < cost) { toast(`That costs ${cost}gp. You have ${state.gp}gp.`); return; }
    mutate(() => {
      state.gp -= cost;
      if (it.rune) state.runes[it.rune] = (state.runes[it.rune] | 0) + q;
      else {
        const have = state.items.find(x => x.name.toLowerCase() === it.n.toLowerCase());
        if (have) have.qty = (have.qty | 0) + q; else state.items.push({ name: it.n, qty: q });
      }
      return `Bought ${q} ${it.n} at ${shop.n} for ${cost}gp (${state.gp}gp left)`;
    });
    toast(`Bought ${q} ${it.n} for ${cost}gp`);
  },
  "item-food": arg => { const it = state.items[toInt(arg)]; if (it) mutate(() => { it.heal = ""; return null; }); },
  "item-remove": arg => {
    const i = toInt(arg), it = state.items[i];
    if (!it) return;
    mutate(() => { state.items.splice(i, 1); return `Removed ${it.name}`; });
  },
  "item-add": () => {
    const name = ui.newItem.trim();
    if (!name) { toast("Type an item name first"); return; }
    ui.newItem = "";
    const known = ITEM_LIST.find(i => i.n.toLowerCase() === name.toLowerCase()) || weaponInfo(name);
    const nm = known ? known.n : name;
    const q = known && known.kind === "potion" ? 2 : 1;
    mutate(() => {
      const have = state.items.find(x => x.name.toLowerCase() === nm.toLowerCase());
      if (have) have.qty = (have.qty | 0) + q; else state.items.push({ name: nm, qty: q });
      return `Added ${nm}${q > 1 ? ` (${q} doses)` : ""}`;
    });
  },
  "skill-add": () => {
    const name = ui.newSkill.trim();
    if (!name) { toast("Type a skill name first"); return; }
    ui.newSkill = "";
    mutate(() => { state.skills.push({ name, pts: 0 }); return null; });
  },
  "skill-remove": arg => { const i = toInt(arg); if (state.skills[i]) mutate(() => { state.skills.splice(i, 1); return null; }); },
  "dice": arg => {
    const s = toInt(arg), n = clamp(ui.diceN | 0 || 1, 1, 20), m = ui.diceMod | 0;
    const pen = s === 20 ? d20Pen() * n : 0;
    state.lastRoll = null;
    const r = setRoll("Roll", n + "d" + s, m - pen);
    if (pen && state.lastRoll) state.lastRoll.label += ` incl. −${pen} exhaustion`;
    log(`Rolled ${r}${pen ? ` (incl. −${pen} exhaustion)` : ""}`);
    persist(); render();
  },
  "reset": () => {
    if (!ui.resetArm) {
      ui.resetArm = true; render();
      setTimeout(() => { if (ui.resetArm) { ui.resetArm = false; render(); } }, 4000);
      return;
    }
    ui.resetArm = false;
    ui.newName = state.name || "";
    snapshot();
    setState(freshState(null));
    persist(); render(); toast("Pick a class. \"Back to my character\" undoes this.");
  },
};

export function onField(field, raw) {
  const [f, arg] = field.split(":");
  const n = toInt(raw);
  snapshot();
  let msg = null;
  switch (f) {
    case "name": state.name = String(raw).slice(0, 40); break;
    case "hp": state.hp = Math.max(0, n); break;
    case "pp": state.pp = Math.max(0, n); break;
    case "spec": state.spec = clamp(n, 0, 100); break;
    case "gp": state.gp = Math.max(0, n); break;
    case "weapon": msg = wieldByName(String(raw)); break;
    case "rune": if (arg in state.runes) state.runes[arg] = Math.max(0, n); break;
    case "stat-base": if (state.stats[arg]) state.stats[arg].base = n; break;
    case "item-name": if (state.items[+arg]) state.items[+arg].name = String(raw).slice(0, 60); break;
    case "item-qty": if (state.items[+arg]) state.items[+arg].qty = Math.max(0, n); break;
    case "item-heal": if (state.items[+arg]) state.items[+arg].heal = String(raw).trim() === "" ? "" : Math.max(0, n); break;
    case "skill-name": if (state.skills[+arg]) state.skills[+arg].name = String(raw).slice(0, 40); break;
    case "skill-pts": if (state.skills[+arg]) state.skills[+arg].pts = clamp(n, 0, 99); break;   // 80 points and 30 per skill only limit the start; the DM hands out levels past both
    case "notes": state.notes = String(raw); break;
    default: history.pop(); return;
  }
  if (msg) log(msg);
  persist();
  setTimeout(render, 0);
}
