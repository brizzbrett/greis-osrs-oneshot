// Small helpers with no knowledge of the sheet: numbers, HTML escaping, saved preferences, and whether the page runs inside Claude.

// Outside the Claude viewer (e.g. GitHub Pages) there's no account storage: saves live in the browser, so offer backup files
export const STANDALONE = !(window.claude && typeof window.claude.use === "function");
export const readPref = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
export const writePref = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} };
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const toInt = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
export const fmt = n => (n < 0 ? "−" : "+") + Math.abs(n);

export const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
