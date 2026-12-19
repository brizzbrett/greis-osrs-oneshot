// Entry point: wires up events, loads the saved sheet and connects to sessions.
import { STANDALONE } from "./util.js";
import { KEY, OLD_KEY, migrate, setConnecting, setState, state } from "./state.js";
import { connect, readLocal } from "./save.js";
import { net, openRoom, readRoom } from "./session.js";
import { render } from "./render/page.js";
import { bindEvents } from "./events.js";
import { bindRulebook } from "./rulebook.js";

bindEvents();
bindRulebook();

// net.js calls this once it has signed in to Firebase
window.GreisApp = {
  attach(api) {
    net.api = api; net.uid = api.uid; net.status = "ready";
    render(); // show "Play together" straight away; rejoining a saved room redraws again when it's done
    const q = (new URLSearchParams(location.search).get("room") || "").trim().toUpperCase();
    const saved = readRoom();
    if (q && (!saved || saved.code !== q)) openRoom(q, "player", false);
    else if (saved && saved.code) openRoom(saved.code, saved.role === "dm" ? "dm" : "player", true);
    else render();
  },
  failed(err) { net.status = "error"; net.error = (err && (err.code || err.message)) || "unknown error"; render(); }
};

function start(data) {
  const local = readLocal(KEY) || readLocal(OLD_KEY);
  if (data && data.state) setState(migrate(data.state));
  else if (local) setState(migrate(local));
  if (state.cls) setConnecting(false); // a sheet is already showing; the account copy can replace it if newer
  render();
  connect();
  // If net.js never reports in (blocked or offline), say so instead of "Connecting…" forever
  if (STANDALONE) setTimeout(() => {
    if (!net.api && net.status === "connecting") { net.status = "error"; net.error = "no answer after 15 seconds"; render(); }
  }, 15000);
}
if (window.claude && window.claude.hot && typeof window.claude.hot.snapshot === "function") {
  window.claude.hot.snapshot(() => ({ state }));
}
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
else start((window.claude && window.claude.hot && window.claude.hot.data) || {});

// Load the session code with a dynamic import so any failure (blocked by an ad/tracker blocker,
// offline, opened as a file) is caught and shown, instead of leaving "Connecting…" on screen.
import("./net.js").catch(err => {
  if (window.GreisApp) window.GreisApp.failed({ message: "blocked or offline: " + ((err && err.message) || "couldn't load") });
});
