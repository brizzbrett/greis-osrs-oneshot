// Test stand-in for js/net.js: an in-memory "Firebase" kept in localStorage, so tabs in one browser share it.
// smoke.mjs serves it in place of js/net.js, so sessions can be tested without the real database.
const K = "__fakedb";
const load = () => JSON.parse(localStorage.getItem(K) || "{}");
const save = db => localStorage.setItem(K, JSON.stringify(db));
const parts = p => p.split("/").filter(Boolean);
const getAt = (db, p) => parts(p).reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), db);
function setAt(db, p, v) {
  const ks = parts(p); let o = db;
  for (let i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== "object") o[ks[i]] = {}; o = o[ks[i]]; }
  if (v === null || v === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = JSON.parse(JSON.stringify(v));
}
const TS = { ".sv": "timestamp" };
const fix = v => JSON.parse(JSON.stringify(v, (k, x) => (x === TS ? 1700000000000 : x)));
const nextKey = () => { const n = (+localStorage.getItem("__fakeseq") || 0) + 1; localStorage.setItem("__fakeseq", n); return "k" + String(n).padStart(6, "0"); };
const watchers = [];
const valOf = w => { let v = getAt(load(), w.path); if (v === undefined) v = null; if (w.last && v) { const ks = Object.keys(v).sort().slice(-w.last); v = Object.fromEntries(ks.map(k => [k, v[k]])); } return v; };
function notify() { for (const w of watchers) { const v = valOf(w), s = JSON.stringify(v); if (s !== w.prev) { w.prev = s; w.fn(v); } } }
window.addEventListener("storage", e => { if (e.key === K) notify(); });
const write = fn => { const db = load(); fn(db); save(db); setTimeout(notify, 0); return Promise.resolve(); };
const uid = window.__fakeUid || "uid-test";
let code = null;
const R = p => `rooms/${code}${p ? "/" + p : ""}`;
const watch = (path, fn, last) => { const w = { path, fn, last, prev: undefined }; watchers.push(w); setTimeout(() => { w.prev = JSON.stringify(valOf(w)); fn(valOf(w)); }, 0); };
const api = {
  get uid() { return uid; }, get code() { return code; },
  async exists(c) { return getAt(load(), `rooms/${c}/meta`) !== undefined; },
  async isKicked(c) { return getAt(load(), `rooms/${c}/kicked/${uid}`) !== undefined; },
  async roomMeta(c) { return getAt(load(), `rooms/${c}/meta`) || null; },
  async forwardFor(c) { return getAt(load(), `rooms/${c}/forward/${uid}`) || null; },
  async freeCode() { for (let i = 0; ; i++) { const c = "GREI-" + (1000 + Math.floor(Math.random() * 9000)); if (!(await api.exists(c))) return c; } },
  async moveRoom(copy, playerIds) {
    const old = code, next = await api.freeCode();
    const meta = Object.assign({}, copy.meta || {}, { dm: uid, created: 1, movedFrom: old }); delete meta.closed;
    await write(db => { setAt(db, `rooms/${next}/meta`, meta); for (const k of ["log", "enemies", "dm", "kicked"]) if (copy[k]) setAt(db, `rooms/${next}/${k}`, copy[k]);
      setAt(db, `rooms/${old}/meta/closed`, true); for (const id of playerIds) { setAt(db, `rooms/${old}/forward/${id}`, next); setAt(db, `rooms/${old}/players/${id}`, null); } });
    return next;
  },
  async createRoom() { const c = await api.freeCode(); await write(db => setAt(db, `rooms/${c}/meta`, { dm: uid, created: 1, round: 1, turn: 0 })); return c; },
  open(c, h) {
    api.close(); code = c;
    watch(R("meta"), h.meta); watch(R("players"), h.players); watch(R("log"), h.log, 80); watch(R("enemies"), h.enemies); watch(R(`buffs/${uid}`), h.buffs);
    if (h.dm) watch(R("dm"), h.dm); if (h.kickedList) watch(R("kicked"), h.kickedList);
    if (h.kicked) watch(R(`kicked/${uid}`), v => h.kicked(v !== null));
    if (h.adjust) watch(R(`adjust/${uid}`), h.adjust); if (h.adjustAll) watch(R("adjust"), h.adjustAll);
    if (h.forward) watch(R(`forward/${uid}`), v => { if (v) h.forward(v); });
  },
  kick(id, name) { return write(db => { setAt(db, R(`kicked/${id}`), { name: name || "", at: 1 }); setAt(db, R(`players/${id}`), null); setAt(db, R(`buffs/${id}`), null); setAt(db, R(`adjust/${id}`), null); }); },
  adjustPlayer(id, set) { return write(db => setAt(db, R(`adjust/${id}/${nextKey()}`), { set, by: uid, ts: 1 })); },
  clearAdjust(id) { return write(db => setAt(db, R(`adjust/${uid}/${id}`), null)); },
  unkick(id) { return write(db => setAt(db, R(`kicked/${id}`), null)); },
  dropPresence() {},
  close() { watchers.length = 0; code = null; },
  publishPlayer(s) { return write(db => setAt(db, R(`players/${uid}`), fix(Object.assign({}, s, { online: true, ts: 1 })))); },
  removePlayer() { return write(db => setAt(db, R(`players/${uid}`), null)); },
  pushLog(e) { return write(db => setAt(db, R(`log/${nextKey()}`), fix(Object.assign({}, e, { uid, ts: 1 })))); },
  pushDmLog(e) { return write(db => setAt(db, R(`dm/log/${nextKey()}`), fix(Object.assign({}, e, { uid, ts: 1 })))); },
  clearLog() { return write(db => { setAt(db, R("log"), null); setAt(db, R("dm/log"), null); }); },
  setMeta(p) { return write(db => { for (const [k, v] of Object.entries(p)) setAt(db, R(`meta/${k}`), fix(v)); }); },
  setTurn(turn, round, turnId) { return api.setMeta({ turn, round, turnId }); },
  newId() { return nextKey(); },
  setEnemy(id, pub, priv) { return write(db => { setAt(db, R(`enemies/${id}`), fix(pub)); setAt(db, R(`dm/enemies/${id}`), fix(priv)); }); },
  patchEnemy(id, pub, priv) { return write(db => { for (const [k, v] of Object.entries(pub || {})) setAt(db, R(`enemies/${id}/${k}`), fix(v)); for (const [k, v] of Object.entries(priv || {})) setAt(db, R(`dm/enemies/${id}/${k}`), fix(v)); }); },
  removeEnemy(id) { return write(db => { setAt(db, R(`enemies/${id}`), null); setAt(db, R(`dm/enemies/${id}`), null); }); },
  syncBuffs(map, fromName) { return write(db => { for (const t of Object.keys(map)) setAt(db, R(`buffs/${t}/${uid}`), { from: uid, fromName, prayers: map[t] }); }); }
};
window.GreisNet = api;
setTimeout(() => { if (window.GreisApp) window.GreisApp.attach(api); }, 0);
