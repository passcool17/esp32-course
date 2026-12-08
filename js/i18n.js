// Language choice shared by app.js and bench.js: ?lang= > saved choice > browser language (fr* = FR, else EN).
const KEY = 'esp32-course-lang';
const OK = ['en', 'fr'];
function detect() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (OK.includes(q)) return q; } catch {}
  try { const s = localStorage.getItem(KEY); if (OK.includes(s)) return s; } catch {}
  const langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']);
  return String(langs[0]).toLowerCase().startsWith('fr') ? 'fr' : 'en';
}
// ?lang=xx is an explicit choice: remember it so a later reload without the parameter keeps it (QA 2026-12-07).
try { const q = new URLSearchParams(location.search).get('lang'); if (OK.includes(q)) localStorage.setItem(KEY, q); } catch {}
let lang = detect();
export const getLang = () => lang;
export function setLang(l) {
  if (!OK.includes(l) || l === lang) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch {}
  window.dispatchEvent(new CustomEvent('langchange', { detail: l }));
}
export const onLangChange = (fn) => window.addEventListener('langchange', (e) => fn(e.detail));
