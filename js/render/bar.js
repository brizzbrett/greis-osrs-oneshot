// The sticky top bar, the More menu and the long rest options.
import { esc } from "../util.js";
import { history, state, ui } from "../state.js";
import { status } from "../save.js";
import { themePicker } from "../theme.js";
import { currentEntry, entryName, inRoom, myTurn, net, turnOrder } from "../session.js";
import { cdef, hasBedroll, speed, speedWhy } from "../derived.js";
import { btn } from "../ui.js";
import { renderDice } from "./panels.js";
import { renderSessionPanel } from "./table.js";
import { classicVitals } from "../layout.js";

function renderRest() {
  const bed = hasBedroll();
  return `<div class="rest-panel" role="group" aria-label="Long rest options">
      <div class="rest-head"><b>Long rest</b>${btn("rest-menu", null, "Close", "tiny")}</div>
      <div class="rest-opt">
        <b>Bedroll</b>
        <p>Fully restores everything: HP, prayer, special, exhaustion.</p>
        <div class="row">${btn("rest-bedroll", null, "Rest with bedroll", bed ? "primary tiny" : "tiny", !bed)}${bed ? "" : `<span class="small" style="color:var(--bad)">No bedroll in your pack</span>`}</div>
      </div>
      <div class="rest-opt">
        <b>Inn</b>
        <p>Fully restores everything, plus 10 temporary HP and advantage on hit rolls for the first round of your next fight. Once a day.</p>
        <div class="row">${btn("rest-inn", null, "Rest at inn", "primary tiny")}</div>
      </div>
      <div class="rest-opt">
        <b>Rough</b>
        <p>No bedroll or inn. Prayer and special refill and exhaustion clears, but no healing.</p>
        <div class="row">${btn("rest-rough", null, "Rest anyway", "tiny")}</div>
      </div>
    </div>`;
}

export function renderBar() {
  return `
    <header class="bar"><div class="bar-inner play">
      <div class="who">
        <input id="f-name" type="text" data-field="name" value="${esc(state.name)}" placeholder="Your name" aria-label="Character name">
        <span class="tag">Human ${cdef().name} · <span class="num" title="${speedWhy()}">${speed()}</span> ft speed${speed() < 30 ? ` <span class="small">(${speedWhy()})</span>` : ""}</span>
      </div>
      <div class="turn">
        <span class="label">Turn</span><span class="turn-count">${state.turn}</span>
        ${btn("end-turn", null, "End turn", "primary", inRoom() && !myTurn())}
        ${!inRoom() ? "" : myTurn() ? `<span class="otag you">Your turn</span>`
        : `<span class="small muted turn-who">${turnOrder().length ? `${esc(entryName(currentEntry()))}'s turn` : "No turn order yet"}</span>`}
      </div>
      <div class="actions">
        ${btn("undo", null, "Undo", "", history.length === 0)}
        ${btn("dice-tray", null, "Dice", ui.diceOpen ? "primary" : "", false, ` aria-expanded="${ui.diceOpen}" aria-controls="dice-tray"`)}
        ${net.api && inRoom() ? btn("session", null, `<span class="room-word">Room </span>${esc(net.code)}`, "primary", false, ` aria-expanded="${ui.sessOpen}"`) : ""}
        ${btn("more", null, "More", ui.menuOpen ? "primary" : "", false, ` aria-expanded="${ui.menuOpen}" aria-controls="more-menu" aria-haspopup="true"`)}
        <span class="status" id="status" data-s="${status.s}" title="${esc(status.text)}">${esc(status.text)}</span>
      </div>
      ${ui.menuOpen ? renderMoreMenu() : ""}
      ${ui.diceOpen ? renderDice() : ""}
      ${ui.restOpen ? renderRest() : ""}
      ${ui.sessOpen ? renderSessionPanel() : ""}
    </div></header>`;
}

// Things you need now and then, kept out of the top bar so it stays slim
function renderMoreMenu() {
  return `<div class="more-menu" id="more-menu" role="group" aria-label="More actions">
      <div class="more-btns">
        ${btn("short-rest", null, "Short rest")}
        ${btn("rest-menu", null, "Long rest…")}
        ${btn("refill-pp", null, "Pray at altar")}
        ${btn("rules", null, "Rulebook")}
        ${net.api && !inRoom() ? btn("session", null, "Play together") : ""}
      </div>
      <div class="more-panels"><span class="small muted">Vitals</span><div class="seg" role="group" aria-label="Vitals style">
        <button type="button" id="b-vitals-compact" data-act="vitals-style" data-arg="compact" aria-pressed="${!classicVitals()}">Compact</button>
        <button type="button" id="b-vitals-classic" data-act="vitals-style" data-arg="classic" aria-pressed="${classicVitals()}">Classic</button>
      </div></div>
      <div class="more-panels"><span class="small muted">Panels</span>${btn("panels-fold", null, "Fold all", "tiny")}${btn("panels-open", null, "Open all", "tiny")}${btn("panels-reset", null, "Reset", "tiny", false, ` title="Fold and open panels as they start for your class"`)}</div>
      <div class="more-theme">${themePicker()}</div>
      <p class="small muted more-status">${esc(status.text)}</p>
    </div>`;
}
