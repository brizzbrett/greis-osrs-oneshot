// Saving the sheet: in this browser, or to the Claude account when the page runs as an artifact.
import { KEY, clearHistory, connecting, migrate, setConnecting, setState, state } from "./state.js";
import { inRoom, isDM, schedulePublish } from "./session.js";
import { render } from "./render/page.js";

export function readLocal(key) {
  try { const raw = localStorage.getItem(key); if (raw) return JSON.parse(raw); } catch (e) {}
  return null;
}

let docRef = null, saveTimer = null, writing = false, dirty = false;
export let status = { s: "local", text: "Saved in this browser" };

function setStatus(s, text) {
  status = { s, text };
  const el = document.getElementById("status");
  if (el) { el.dataset.s = s; el.textContent = text; el.title = text; }
}

export function persist() {
  // Any healing above 0 HP clears death saves
  if (state.cls && state.hp > 0 && state.death && (state.death.s || state.death.f)) state.death = { s: 0, f: 0 };
  state.savedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  if (inRoom() && !isDM()) schedulePublish();
  if (!docRef) return;
  setStatus("saving", "Saving…");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 700);
}

async function flush() {
  if (!docRef) return;
  if (writing) { dirty = true; return; }
  writing = true;
  try {
    await docRef.set({ json: JSON.stringify(state), savedAt: state.savedAt });
    setStatus("saved", "Saved to your account");
  } catch (e) {
    const code = e && e.code;
    if (code === "unavailable") dirty = true;
    else if (code === "invalid_argument" || code === "not_granted" || code === "revoked") {
      // This viewer can't write here (for example view-only access): keep the browser copy
      docRef = null;
      setStatus("local", "Saved in this browser");
    } else setStatus("error", "Couldn't save to your account. Saved in this browser.");
  }
  writing = false;
  if (dirty && docRef) { dirty = false; setTimeout(flush, 600 + Math.random() * 600); }
}

function doneConnecting() { if (connecting) { setConnecting(false); if (!state.cls) render(); } }

export async function connect() {
  const giveUp = setTimeout(doneConnecting, 10000);
  const local = () => { clearTimeout(giveUp); setStatus("local", "Saved in this browser"); doneConnecting(); };
  if (!window.claude || typeof window.claude.use !== "function") return local();
  let dbNs = null, userNs = null;
  try { [dbNs, userNs] = await Promise.all([window.claude.use("db"), window.claude.use("user")]); } catch (e) {}
  if (!dbNs || !userNs) return local();
  const uid = await userNs.id();
  if (!uid) return local();
  const ref = dbNs.doc("data/users/" + uid + "/character");
  const slow = setTimeout(() => setStatus("saving", "Can't reach your account yet. Saved in this browser."), 10000);
  try {
    const snap = await ref.get();
    let body = snap.exists ? snap.data() : null;
    if (!body) {
      // the sheet used to be wizard-only and saved under another name
      const old = await dbNs.doc("data/users/" + uid + "/wizard").get();
      if (old.exists) body = old.data();
    }
    clearTimeout(slow); clearTimeout(giveUp);
    docRef = ref;
    if (body && body.json && (body.savedAt || 0) > (state.savedAt || 0)) {
      setState(migrate(JSON.parse(body.json)));
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
      clearHistory();
      setConnecting(false);
      render();
      setStatus("saved", "Saved to your account");
      flush();
    } else if (state.savedAt) {
      setStatus("saving", "Saving…");
      flush();
    } else {
      setStatus("saved", "Changes save to your account");
    }
  } catch (e) {
    clearTimeout(slow);
    setStatus("local", "Saved in this browser");
  }
  clearTimeout(giveUp);
  doneConnecting();
}
