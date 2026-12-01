// État, stockage, retours haptiques et petits utilitaires partagés par toutes les vues.

const load = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } };

export const S = Object.assign({
  key: '',
  profile: { sex: 'h', age: 25, height: 178, weight: 75, pal: 1.75, goal: 'muscle', trainDays: 4, trainMin: 75, meals: 4 },
  goals: null,            // calculés par nutrition.js, surchargeables à la main
  glasses: { s: 20, m: 25, l: 33 }, // cl
  allergens: [],          // pour le scanner
}, load('settings', {}));
// Réglages ajoutés après coup : complétés pour les anciens profils.
S.profile = { name: '', level: 'mid', diet: '', ...S.profile };
S.train = { focus: 'hyper', place: 'home', maxDb: 23, guided: true, week: [null, null, null, null, null, null, null], ...S.train };
S.prefs = { haptics: true, motion: 'full', restAlert: true, ...S.prefs };

export const db = {
  meals: load('meals', []),     // {ts, day, type, name, items:[{name,g,per100:{kcal,p,c,f,fib,sug},src,code,cands,conf,why}], thumb, model, note}
  water: load('water', {}),     // {jour: [cl, cl, ...]}
  weight: load('weight', []),   // [{day, kg}]
  scans: load('scans', []),     // produits scannés, géré par scan.js
  sessions: load('sessions', []), // {id, day, start, end, min, sport, place, prog, title, items:[{id, sets:[{kg, r}]}], climb, note}
};

export const saveSettings = () => localStorage.settings = JSON.stringify(S);
// Le stockage du téléphone est limité (~5 Mo) : s'il est plein, on retire les miniatures des plus vieux repas et on réessaie.
export function save(...names) {
  for (const n of names) {
    for (;;) {
      try { localStorage[n] = JSON.stringify(db[n]); break; }
      catch (e) {
        const old = db.meals.filter(m => m.thumb || m.photo).sort((a, b) => a.ts - b.ts).slice(0, 30);
        if (!old.length) throw e;
        old.forEach(m => { delete m.photo; delete m.thumb; });
        if (n !== 'meals') localStorage.meals = JSON.stringify(db.meals);
      }
    }
  }
}

export const day = (d = new Date()) => d.toLocaleDateString('sv');
export const r0 = n => Math.round(n || 0);
export const r1 = n => Math.round((n || 0) * 10) / 10;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);

// Les valeurs sont stockées pour 100 g : changer les grammes recalcule tout.
export const K = ['kcal', 'p', 'c', 'f', 'fib', 'sug'];
export function itemTot(it) { const o = {}; for (const k of K) o[k] = (it.per100?.[k] || 0) * it.g / 100; return o; }
export function sum(items) { const t = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: 0 }; for (const it of items) { const x = itemTot(it); for (const k of K) t[k] += x[k]; } return t; }
export const mealsOn = d => db.meals.filter(m => m.day === d);
export const dayTot = d => sum(mealsOn(d).flatMap(m => m.items));
export const waterOn = d => (db.water[d] || []).reduce((a, b) => a + b, 0);

export const MEAL_TYPES = { bf: 'Petit déjeuner', lu: 'Déjeuner', sn: 'Goûter', di: 'Dîner' };
export function mealType(ts) { const h = new Date(ts).getHours() + new Date(ts).getMinutes() / 60; return h < 10.5 ? 'bf' : h < 15 ? 'lu' : h < 18 ? 'sn' : 'di'; }

// Retours haptiques natifs (Taptic Engine sur iPhone, vibreur sur Android) via Capacitor.
const H = () => S.prefs.haptics ? window.Capacitor?.Plugins?.Haptics : null;
export const haptic = {
  tap() { H()?.selectionStart?.().then(() => H().selectionChanged()).then(() => H().selectionEnd()).catch(() => {}); },
  light() { H() ? H().impact({ style: 'LIGHT' }) : S.prefs.haptics && navigator.vibrate?.(8); },
  medium() { H() ? H().impact({ style: 'MEDIUM' }) : S.prefs.haptics && navigator.vibrate?.(15); },
  heavy() { H() ? H().impact({ style: 'HEAVY' }) : S.prefs.haptics && navigator.vibrate?.(25); },
  success() { H() ? H().notification({ type: 'SUCCESS' }) : S.prefs.haptics && navigator.vibrate?.([10, 60, 20]); },
  warning() { H() ? H().notification({ type: 'WARNING' }) : S.prefs.haptics && navigator.vibrate?.([20, 80, 20]); },
  error() { H() ? H().notification({ type: 'ERROR' }) : S.prefs.haptics && navigator.vibrate?.([30, 50, 30, 50, 30]); },
  // Montée progressive, pour les objectifs atteints.
  async celebrate() { for (const s of ['LIGHT', 'MEDIUM', 'HEAVY']) { H()?.impact({ style: s }); await new Promise(r => setTimeout(r, 90)); } this.success(); },
};

// Feuilles plein écran (éditeur de repas, fiche produit, réglages).
export function sheet(html, { onClose, cls = '' } = {}) {
  const el = document.createElement('div');
  el.className = 'sheet ' + cls;
  el.innerHTML = `<div class="sheet-bar"><button class="icon" data-close aria-label="Fermer">${ICONS.close}</button><div class="grow"></div><div class="sheet-actions"></div></div><div class="sheet-body">${html}</div>`;
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('on'));
  const close = () => { el.classList.remove("on"); setTimeout(() => el.remove(), 480); onClose?.(); };
  el.querySelector('[data-close]').onclick = () => { haptic.light(); close(); };
  return { el, body: el.querySelector('.sheet-body'), actions: el.querySelector('.sheet-actions'), close };
}

export function toast(msg, kind = '') {
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg;
  document.body.append(t); requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, 2600);
}

export const ICONS = {
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  journal: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  stats: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  scan: '<svg viewBox="0 0 24 24"><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M17 8v8"/></svg>',
  profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M4 10.5L12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/></svg>',
  bowl: '<svg viewBox="0 0 24 24"><path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 7c0-1.5 1-2 1-3.5M13 7c0-1.5 1-2 1-3.5"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4L5.3 5.3"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M4.5 12.5l5 5 10-11"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.5"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path d="M12 21c-4 0-6.5-2.6-6.5-6.2 0-4.3 4-6.3 4.5-10.8 3.4 2 7.5 5.7 7.5 10.8 0 3.6-2.5 6.2-5.5 6.2z"/><path d="M12 21c-1.6 0-2.7-1.2-2.7-2.8 0-2 1.6-3 2.7-4.7 1.1 1.7 2.7 2.7 2.7 4.7 0 1.6-1.1 2.8-2.7 2.8z"/></svg>',
  mountain: '<svg viewBox="0 0 24 24"><path d="M2.5 20l7-12 4 6.5 2.5-3.5 5.5 9z"/><path d="M8 10.5l1.5 1.5 1.5-1.5"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
};
