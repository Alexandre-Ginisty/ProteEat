import { S, db, save, saveSettings, day, r0, r1, esc, $, sum, itemTot, dayTot, mealsOn, waterOn, MEAL_TYPES, mealType, haptic, sheet, toast, ICONS } from './core.js';
import { ciqual, search, merge, computeGoals, mealScore, PAL, GOALS, SOURCES } from './nutrition.js';
import { analyzePhoto, analyzeText, eveningReview, mealIdeas, quotaInfo, checkKey, MODELS } from './ai.js';
import { renderStats } from './stats.js';
import { renderScan } from './scan.js';

const P = () => window.Capacitor?.Plugins || {};
if (!S.goals) { S.goals = computeGoals(S.profile); saveSettings(); }
navigator.storage?.persist?.();

/* ---------- Navigation ---------- */
const TABS = [['journal', 'Journal', ICONS.journal], ['stats', 'Stats', ICONS.stats], ['cam'], ['scan', 'Scanner', ICONS.scan], ['profile', 'Profil', ICONS.profile]];
let current = 'journal';
$('#tabbar').innerHTML = TABS.map(([id, label, icon]) => id === 'cam'
  ? `<button class="tab cam" data-cam aria-label="Photographier un repas">${ICONS.camera}</button>`
  : `<button class="tab" data-tab="${id}">${icon}<span>${label}</span></button>`).join('');
$('#tabbar').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('cam' in b.dataset) { haptic.medium(); takePhoto(); return; }
  haptic.tap(); go(b.dataset.tab);
};
function go(id) {
  current = id;
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + id));
  document.querySelectorAll('[data-tab]').forEach(t => t.classList.toggle('on', t.dataset.tab === id));
  refresh(); scrollTo(0, 0);
}
function refresh() {
  const el = $('#v-' + current);
  ({ journal: renderJournal, stats: renderStats, scan: renderScan, profile: renderProfile })[current](el);
}
window.app = { go, refresh };

/* ---------- Journal ---------- */
const BRAND = `<div class="brand"><img src="icon.png" alt=""><span style="font:600 17px var(--serif)">ProteEat</span></div>`;
function ring(size, stroke, ratio, color, inner) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--surface-2)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c * (1 - Math.min(1, ratio))}"/></svg><div class="in">${inner}</div></div>`;
}
const animate = el => requestAnimationFrame(() => requestAnimationFrame(() => {
  el.querySelectorAll('[data-off]').forEach(c => c.style.strokeDashoffset = c.dataset.off);
  el.querySelectorAll('[data-w]').forEach(b => b.style.width = b.dataset.w);
}));

function renderJournal(el) {
  const d = day(), t = dayTot(d), G = S.goals, ms = mealsOn(d).sort((a, b) => a.ts - b.ts);
  const w = waterOn(d) / 100, hour = new Date().getHours(), q = quotaInfo();
  const bar = (label, val, goal, color, unit = ' g') => `<div class="lbl"><span><i class="dot" style="background:${color}"></i>${label}</span><b>${r0(val)}<span class="small"> / ${goal}${unit}</span></b></div><div class="bar"><i style="width:0;background:${color}" data-w="${Math.min(100, val / goal * 100)}%"></i></div>`;
  el.innerHTML = `
  <div class="row" style="margin-top:6px">${BRAND}</div>
  <h1>${new Date().toLocaleDateString('fr-FR', { weekday: 'long' }).replace(/^./, c => c.toUpperCase())}</h1>
  <p class="sub">${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}${t.p >= G.p ? ' · objectif protéines atteint' : ` · encore ${r0(Math.max(0, G.p - t.p))} g de protéines`}</p>

  <div class="card row" style="gap:20px;align-items:center">
    ${ring(132, 12, t.p / G.p, 'var(--p)', `<b class="num">${r0(t.p)}</b><small>sur ${G.p} g<br>protéines</small>`)}
    <div class="grow">
      ${bar('Calories', t.kcal, G.kcal, 'var(--txt)', '')}
      ${bar('Glucides', t.c, G.c, 'var(--c)')}
      ${bar('Lipides', t.f, G.f, 'var(--f)')}
      ${bar('Fibres', t.fib, G.fib, 'var(--good)')}
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="row"><div class="grow"><div class="small">Eau</div><div style="font:600 24px var(--serif)">${r1(w).toLocaleString('fr-FR')} <span class="small">/ ${G.water.toLocaleString('fr-FR')} L</span></div></div>
      <button class="icon" data-undo aria-label="Retirer le dernier verre" ${(db.water[d] || []).length ? '' : 'disabled style="opacity:.3"'}>${ICONS.undo}</button></div>
    <div class="glasses">${(db.water[d] || []).map(cl => `<i class="${cl >= S.glasses.l ? 'l' : cl >= S.glasses.m ? 'm' : ''}"></i>`).join('')}</div>
    <div class="bar" style="margin:8px 0 14px"><i style="width:0;background:var(--w)" data-w="${Math.min(100, w / G.water * 100)}%"></i></div>
    <div class="grid2" style="grid-template-columns:repeat(3,1fr)">
      ${[['s', 'Petit'], ['m', 'Moyen'], ['l', 'Grand']].map(([k, n]) => `<button class="btn soft sm" style="width:100%" data-glass="${k}">${n}<br><span class="small">${S.glasses[k]} cl</span></button>`).join('')}
    </div>
  </div>

  <h2>Repas</h2>
  <div class="card divide" style="padding-top:6px;padding-bottom:6px">
    ${ms.length ? ms.map(m => { const x = sum(m.items), sc = mealScore(x); return `<div class="meal" data-meal="${m.ts}">
      ${m.thumb ? `<img src="${m.thumb}" alt="">` : `<div class="ph">${ICONS.journal}</div>`}
      <div class="grow"><div class="t">${esc(m.name)}</div><div class="m">${MEAL_TYPES[m.type] || ''} · ${r0(x.kcal)} kcal</div></div>
      <div style="text-align:right"><div style="font:600 18px var(--serif);color:var(--p)">${r0(x.p)} g</div>${sc ? `<span class="pill ${sc.grade[1]}">${sc.score}</span>` : ''}</div></div>`; }).join('')
      : `<div class="empty">Aucun repas aujourd'hui.<br>Photographie ton assiette avec le bouton du milieu.</div>`}
  </div>
  <div class="grid2" style="margin-top:12px">
    <button class="btn ghost" data-text>Écrire un repas</button>
    <button class="btn ghost" data-ideas>Idées de repas</button>
  </div>
  <button class="btn ghost sm" style="margin-top:10px;width:100%" data-manual>Saisir à la main</button>
  <button class="btn ${hour >= 18 ? '' : 'ghost'}" style="margin-top:12px" data-review>${ICONS.spark.replace('<svg', '<svg style="width:18px;height:18px;vertical-align:-3px;margin-right:6px"')}Bilan de la journée</button>
  <p class="small center" style="margin-top:16px">${q.used} requête${q.used > 1 ? 's' : ''} Gemini aujourd'hui · environ ${q.left} restantes</p>`;
  animate(el);

  el.onclick = e => {
    const b = e.target.closest('[data-meal],[data-glass],[data-undo],[data-text],[data-ideas],[data-review],[data-manual]'); if (!b) return;
    if (b.dataset.meal) { haptic.tap(); openMeal(db.meals.find(m => m.ts === +b.dataset.meal)); }
    else if (b.dataset.glass) addWater(S.glasses[b.dataset.glass]);
    else if ('undo' in b.dataset) { (db.water[d] || []).pop(); save('water'); haptic.light(); refresh(); }
    else if ('text' in b.dataset) textMeal();
    else if ('ideas' in b.dataset) ideas();
    else if ('review' in b.dataset) review();
    else if ('manual' in b.dataset) { const ts = Date.now(); openMeal({ ts, day: day(), type: mealType(ts), name: '', items: [], isNew: true }); }
  };
}

function addWater(cl) {
  const d = day(), before = waterOn(d) / 100;
  (db.water[d] ||= []).push(cl); save('water');
  const after = waterOn(d) / 100;
  if (before < S.goals.water && after >= S.goals.water) { haptic.celebrate(); toast('Objectif d\'eau atteint'); } else haptic.light();
  refresh();
}

// Félicite une seule fois par jour quand l'objectif protéines est franchi.
function checkGoal() {
  const d = day();
  if (dayTot(d).p >= S.goals.p && localStorage.celebrated !== d) { localStorage.celebrated = d; setTimeout(() => { haptic.celebrate(); toast(`Objectif de ${S.goals.p} g de protéines atteint`); }, 400); }
}

/* ---------- Photo ---------- */
function shrink(src, max, q = 0.82) {
  return new Promise((ok, ko) => { const img = new Image(); img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', q)); }; img.onerror = ko; img.src = src; });
}
async function takePhoto() {
  let src;
  if (P().Camera) {
    try { src = (await P().Camera.getPhoto({ source: 'PROMPT', resultType: 'dataUrl', quality: 88, width: 1600, correctOrientation: true, promptLabelHeader: 'Ton repas', promptLabelPhoto: 'Choisir une photo', promptLabelPicture: 'Prendre une photo', promptLabelCancel: 'Annuler' })).dataUrl; }
    catch { return; } // annulé
  } else {
    const pick = $('#pick');
    src = await new Promise(r => { pick.onchange = () => { const f = pick.files[0]; pick.value = ''; r(f && URL.createObjectURL(f)); }; pick.click(); });
    if (!src) return;
  }
  const [full, photo, thumb] = await Promise.all([shrink(src, 1280), shrink(src, 560, 0.7), shrink(src, 120, 0.6)]);
  const ts = Date.now();
  openMeal({ ts, day: day(), type: mealType(ts), name: '', items: [], thumb, photo, isNew: true }, full);
}

/* ---------- Éditeur de repas ---------- */
async function openMeal(meal, full) {
  const m = structuredClone(meal);
  const img = full || m.photo || m.thumb;
  const sh = sheet(`${img ? `<img class="photo" src="${img}" alt="">` : ''}<div data-body></div>`);
  const body = $('[data-body]', sh.body);
  if (!m.isNew) { sh.actions.innerHTML = `<button class="icon" data-del aria-label="Supprimer">${ICONS.trash}</button>`; sh.actions.onclick = () => { if (confirm('Supprimer ce repas ?')) { haptic.warning(); db.meals = db.meals.filter(x => x.ts !== (m.oldTs ?? m.ts)); save('meals'); sh.close(); refresh(); } }; }
  const list = await ciqual();
  const byCode = c => list.find(x => x.code === c);

  async function run(correction) {
    body.innerHTML = `<div class="spin"></div><p class="steps">Préparation…</p>`;
    const step = s => { const p = $('.steps', body); if (p) p.textContent = s; };
    try {
      const res = await analyzePhoto(img, { onStep: step, previous: correction != null ? m.items : null, correction });
      Object.assign(m, { name: res.dish, items: res.items, model: res.model, plate: res.plate });
      haptic.success(); draw();
    } catch (e) {
      haptic.error();
      body.innerHTML = `<p class="err">${esc(e.message)}</p><button class="btn" data-retry>Réessayer</button><div style="height:10px"></div><button class="btn ghost" data-manual>Saisir à la main</button>`;
      $('[data-retry]', body).onclick = () => run(correction);
      $('[data-manual]', body).onclick = () => draw();
    }
  }

  function draw() {
    const t = sum(m.items), sc = mealScore(t);
    body.innerHTML = `
    <input data-name value="${esc(m.name)}" placeholder="Nom du repas" style="font:600 26px var(--serif);background:none;border:0;padding:16px 2px 6px">
    <div class="row" style="gap:8px;margin-top:6px"><input type="date" data-date value="${m.day}" max="${day()}" class="grow"><input type="time" data-time value="${new Date(m.ts).toTimeString().slice(0, 5)}" style="width:110px"></div>
    <div class="seg" style="margin:10px 0 16px">${Object.entries(MEAL_TYPES).map(([k, v]) => `<button data-type="${k}" class="${m.type === k ? 'on' : ''}">${v.replace('Petit déjeuner', 'Petit déj.')}</button>`).join('')}</div>
    <div class="tot"><div><b>${r0(t.kcal)}</b><span>kcal</span></div><div><b style="color:var(--p)">${r0(t.p)}</b><span>protéines</span></div><div><b style="color:var(--c)">${r0(t.c)}</b><span>glucides</span></div><div><b style="color:var(--f)">${r0(t.f)}</b><span>lipides</span></div></div>
    ${sc ? `<div class="card row" style="margin-top:14px"><div class="score" style="background:var(--${sc.grade[1]})">${sc.score}</div><div class="grow"><b style="font:600 17px var(--serif)">${sc.grade[0]}</b><div class="small">${sc.tips.length ? sc.tips.join(' · ') : 'Bon équilibre protéines, fibres, sucres et graisses.'}</div>
      <details style="margin-top:6px"><summary>Comment la note est calculée</summary><p class="small">Protéines : ${r0(sc.pe * 100)} % de l'énergie (cible 25 %, 40 pts). Fibres : ${r0(sc.fib)} g pour 1000 kcal (cible 14 g, 25 pts). Sucres : ${r0(sc.se * 100)} % (OMS moins de 10 %, 20 pts). Lipides : ${r0(sc.fe * 100)} % (EFSA 20 à 35 %, 15 pts).</p></details></div></div>` : ''}
    <h2>Aliments${m.model ? ` <span class="pill">${esc(m.model)}</span>` : ''}</h2>
    <div class="card divide" style="padding-top:4px;padding-bottom:4px">${m.items.map((it, i) => { const x = itemTot(it); return `<div class="item">
      <div class="row"><input class="name grow" data-i="${i}" data-f="name" value="${esc(it.name)}"><input class="g" type="number" inputmode="decimal" data-i="${i}" data-f="g" value="${it.g}"><span class="small">g</span><button class="x" data-rm="${i}" aria-label="Retirer">${ICONS.close}</button></div>
      <div class="m">${r0(x.kcal)} kcal · <b style="color:var(--p)">P ${r1(x.p).toLocaleString('fr-FR')}</b> · G ${r0(x.c)} · L ${r0(x.f)}${it.min ? ` · estimé entre ${it.min} et ${it.max} g` : ''}${it.conf != null && it.conf < 0.6 ? ' · <span style="color:var(--warn)">incertain</span>' : ''}${it.hidden ? ' · <span style="color:var(--mute)">non visible</span>' : ''}</div>
      <div class="src">${it.src ? `Ciqual : ${esc(it.src)}` : it.code === undefined && it.ai ? 'Valeurs estimées par l\'IA' : esc(it.srcLabel || '')}<button data-swap="${i}">changer</button></div>
      ${it.why ? `<details><summary style="margin-top:4px">Calcul du poids</summary><p class="small" style="margin:4px 0 0">${esc(it.why)}</p></details>` : ''}
    </div>`; }).join('') || '<div class="empty">Aucun aliment.</div>'}</div>
    <button class="btn ghost" style="margin-top:12px" data-add>${ICONS.plus.replace('<svg', '<svg style="width:18px;height:18px;vertical-align:-4px;margin-right:6px"')}Ajouter un aliment</button>
    ${img ? `<h2>Corriger l'analyse</h2><div class="card stack"><p class="small" style="margin:0">Corrige les noms et les grammes ci-dessus, ajoute une remarque si besoin, puis relance : l'IA refait le calcul en partant de tes corrections.</p><textarea data-hint rows="2" placeholder="Ex. : c'est du tofu, pas du poulet. Il y a 2 œufs. Cuit sans huile."></textarea><button class="btn soft" data-rerun>Relancer avec mes corrections</button></div>` : ''}
    <div style="height:18px"></div>
    <button class="btn" data-save>${m.isNew ? 'Ajouter au journal' : 'Enregistrer'}</button>`;
  }

  body.oninput = e => { if (e.target.dataset.name !== undefined) m.name = e.target.value; };
  body.onchange = e => {
    const t = e.target;
    // Repas noté après coup : la date et l'heure changent l'horodatage, le type suit l'heure (modifiable ensuite).
    if ((t.dataset.date !== undefined || t.dataset.time !== undefined) && $('[data-date]', body).value && $('[data-time]', body).value) {
      const old = m.ts, ts = new Date(`${$('[data-date]', body).value}T${$('[data-time]', body).value}`).getTime();
      m.ts = ts; m.day = day(new Date(ts)); m.type = mealType(ts); m.oldTs ??= old; haptic.tap(); draw(); return;
    }
    const { i, f } = t.dataset; if (i == null) return;
    m.items[i][f] = f === 'g' ? Math.max(0, +e.target.value || 0) : e.target.value;
    if (f === 'g') { m.items[i].min = m.items[i].max = 0; haptic.tap(); draw(); }
  };
  body.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.type) { m.type = d.type; haptic.tap(); draw(); }
    else if (d.rm) { m.items.splice(+d.rm, 1); haptic.light(); draw(); }
    else if (d.swap) pickFood(m.items[+d.swap], byCode).then(draw);
    else if ('add' in d) { const it = { name: '', g: 100, per100: merge() }; pickFood(it, byCode, true).then(ok => { if (ok) { m.items.push(it); draw(); } }); }
    else if ('rerun' in d) { haptic.medium(); run($('[data-hint]', body).value.trim()); }
    else if ('save' in d) {
      if (!m.items.length) { haptic.error(); toast('Ajoute au moins un aliment', 'bad'); return; }
      const isNew = m.isNew; delete m.isNew; m.name ||= 'Repas';
      const old = m.oldTs ?? m.ts; delete m.oldTs;
      db.meals = db.meals.filter(x => x.ts !== old && x.ts !== m.ts).concat(m);
      prunePhotos(); save('meals'); haptic.success(); sh.close(); toast(isNew ? 'Repas ajouté' : 'Repas enregistré'); refresh(); checkGoal();
    }
  };
  if (m.isNew && full) run(); else draw();
}

// Garde la photo moyenne (pour relancer l'analyse) 2 jours seulement, la miniature pour toujours : le stockage reste léger.
function prunePhotos() { const lim = Date.now() - 2 * 864e5; db.meals.forEach(m => { if (m.ts < lim) delete m.photo; }); }

// Choix d'un aliment Ciqual : candidats proposés par l'analyse, puis recherche libre dans les 3484 aliments.
function pickFood(it, byCode, fresh) {
  return new Promise(resolve => {
    const sh = sheet(`<h1>${fresh ? 'Ajouter un aliment' : 'Changer l\'aliment'}</h1><p class="sub">Table Ciqual 2025 de l'ANSES</p>
      <input data-q placeholder="Rechercher : poulet grillé, riz cuit…" value="${esc(fresh ? '' : it.q || it.name)}">
      ${fresh ? `<div class="row" style="margin-top:10px"><label class="small grow">Quantité</label><input data-g type="number" inputmode="decimal" value="${it.g}" style="width:100px;text-align:right"><span class="small">g</span></div>` : ''}
      <div class="card divide" data-res style="margin-top:12px;padding-top:4px;padding-bottom:4px"></div>`, { onClose: () => resolve(false) });
    const res = $('[data-res]', sh.body), q = $('[data-q]', sh.body);
    let found = [];
    const show = async () => {
      const L = await ciqual();
      found = q.value.trim() ? search(L, q.value, 25) : (it.cands || []).map(byCode).filter(Boolean);
      res.innerHTML = found.map((f, i) => `<button class="meal" data-k="${i}" style="width:100%;text-align:left"><div class="grow"><div style="font-weight:500">${esc(f.name)}</div><div class="small">100 g : ${r0(f.per100.kcal)} kcal · P ${r1(f.per100.p).toLocaleString('fr-FR')} · G ${r0(f.per100.c)} · L ${r0(f.per100.f)}</div></div></button>`).join('') || '<div class="empty">Aucun résultat</div>';
    };
    q.oninput = show; show();
    res.onclick = e => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      const f = found[+b.dataset.k];
      Object.assign(it, { code: f.code, src: f.name, per100: merge(f.per100, it.ai) });
      if (fresh) { it.name = f.name.split(',')[0]; it.g = +$('[data-g]', sh.body).value || 100; }
      haptic.success(); sh.close(); resolve(true);
    };
  });
}

/* ---------- Saisie par texte, idées, bilan ---------- */
function textMeal() {
  const sh = sheet(`<h1>Écrire un repas</h1><p class="sub">Décris ce que tu as mangé, avec les quantités si tu les connais.</p>
    <textarea data-t rows="4" placeholder="Ex. : 2 œufs au plat, 2 tranches de pain complet, un café au lait"></textarea>
    <button class="btn" style="margin-top:12px" data-go>Calculer</button><div data-out></div>`);
  $('[data-go]', sh.body).onclick = async () => {
    const txt = $('[data-t]', sh.body).value.trim(); if (!txt) return;
    const out = $('[data-out]', sh.body); out.innerHTML = '<div class="spin"></div><p class="steps"></p>'; haptic.medium();
    try {
      const r = await analyzeText(txt, s => { const p = $('.steps', out); if (p) p.textContent = s; });
      sh.close(); const ts = Date.now();
      openMeal({ ts, day: day(), type: mealType(ts), name: r.dish, items: r.items, model: r.model, isNew: true });
    } catch (e) { haptic.error(); out.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  };
}

function ideas() {
  const t = dayTot(day()), G = S.goals;
  const left = { kcal: Math.max(0, G.kcal - t.kcal), p: Math.max(0, G.p - t.p), c: Math.max(0, G.c - t.c), f: Math.max(0, G.f - t.f), fib: Math.max(0, G.fib - t.fib) };
  const h = new Date().getHours(), moment = h < 10 ? 'petit déjeuner' : h < 15 ? 'déjeuner' : h < 18 ? 'goûter' : 'dîner';
  const sh = sheet(`<h1>Idées de repas</h1><p class="sub">Il te reste ${r0(left.p)} g de protéines et ${r0(left.kcal)} kcal aujourd'hui.</p>
    <label class="f">Ce que tu as chez toi (facultatif)</label><textarea data-p rows="2" placeholder="Ex. : œufs, thon, riz, courgettes, skyr">${esc(localStorage.pantry || '')}</textarea>
    <button class="btn" style="margin-top:12px" data-go>Proposer 3 idées de ${moment}</button><div data-out style="margin-top:6px"></div>`);
  $('[data-go]', sh.body).onclick = async () => {
    const pantry = localStorage.pantry = $('[data-p]', sh.body).value.trim();
    const out = $('[data-out]', sh.body); out.innerHTML = '<div class="spin"></div>'; haptic.medium();
    try {
      const list = await mealIdeas({ left, pantry, moment });
      haptic.success();
      out.innerHTML = list.map((idea, k) => { const x = sum(idea.items); return `<div class="card" style="margin-top:14px"><h3>${esc(idea.title)}</h3>
        <div class="small">${idea.minutes ? `${idea.minutes} min · ` : ''}${r0(x.kcal)} kcal · <b style="color:var(--p)">${r0(x.p)} g protéines</b></div>
        <p class="prose" style="margin:10px 0">${esc(idea.how)}</p><div class="small">${idea.items.map(i => `${esc(i.name)} ${i.g} g`).join(' · ')}</div>
        <button class="btn soft" style="margin-top:12px" data-k="${k}">Je mange ça</button></div>`; }).join('');
      out.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const idea = list[+b.dataset.k]; sh.close(); const ts = Date.now(); openMeal({ ts, day: day(), type: mealType(ts), name: idea.title, items: idea.items, isNew: true }); };
    } catch (e) { haptic.error(); out.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  };
}

async function review() {
  const d = day(), cache = JSON.parse(localStorage.review || '{}');
  const sh = sheet(`<h1>Bilan de la journée</h1><div data-out><div class="spin"></div></div>`);
  const out = $('[data-out]', sh.body);
  const key = `${d}:${mealsOn(d).length}:${waterOn(d)}`;
  try {
    // Pas de nouvelle requête si rien n'a changé depuis le dernier bilan.
    const text = cache.key === key ? cache.text : await eveningReview({ tot: dayTot(d), goals: S.goals, meals: mealsOn(d), water: r1(waterOn(d) / 100), waterGoal: S.goals.water });
    localStorage.review = JSON.stringify({ key, text });
    haptic.success();
    out.innerHTML = `<div class="card prose">${text.split(/\n+/).map(p => `<p>${esc(p)}</p>`).join('')}</div>`;
  } catch (e) { haptic.error(); out.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}

/* ---------- Profil ---------- */
function renderProfile(el) {
  const p = S.profile, G = S.goals, q = quotaInfo();
  const sel = (k, opts) => `<select data-p="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(p[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const num = (k, unit, step = 1) => `<div class="row"><input data-p="${k}" type="number" inputmode="decimal" step="${step}" value="${p[k]}" style="text-align:right"><span class="small" style="width:34px">${unit}</span></div>`;
  el.innerHTML = `
  <div class="row" style="margin-top:6px">${BRAND}</div>
  <h1>Profil</h1><p class="sub">Tes objectifs sont recalculés dès que tu changes une valeur.</p>
  <div class="card stack">
    <div class="grid2"><div><label class="f">Sexe</label>${sel('sex', [['h', 'Homme'], ['f', 'Femme']])}</div><div><label class="f">Âge</label>${num('age', 'ans')}</div></div>
    <div class="grid2"><div><label class="f">Taille</label>${num('height', 'cm')}</div><div><label class="f">Poids</label>${num('weight', 'kg', 0.1)}</div></div>
    <div><label class="f">Activité au quotidien</label>${sel('pal', PAL.map(([v, l, d]) => [v, `${l} : ${d}`]))}</div>
    <div><label class="f">Objectif</label>${sel('goal', Object.entries(GOALS))}</div>
    <div class="grid2"><div><label class="f">Entraînements / semaine</label>${num('trainDays', 'j')}</div><div><label class="f">Durée d'une séance</label>${num('trainMin', 'min')}</div></div>
    <div><label class="f">Repas par jour</label>${sel('meals', [[3, '3 repas'], [4, '4 repas (avec goûter)'], [5, '5 repas']])}</div>
  </div>

  <h2>Tes objectifs par jour</h2>
  <div class="card">
    <div class="grid2">
      <div class="stat"><b style="color:var(--p)">${G.p} g</b><span>protéines (${String(G.pkg).replace('.', ',')} g/kg)</span></div>
      <div class="stat"><b>${G.kcal}</b><span>kcal</span></div>
      <div class="stat"><b style="color:var(--c)">${G.c} g</b><span>glucides (${r1(G.ckg).toLocaleString('fr-FR')} g/kg)</span></div>
      <div class="stat"><b style="color:var(--f)">${G.f} g</b><span>lipides (27 % de l'énergie)</span></div>
      <div class="stat"><b style="color:var(--good)">${G.fib} g</b><span>fibres</span></div>
      <div class="stat"><b style="color:var(--w)">${G.water.toLocaleString('fr-FR')} L</b><span>eau à boire</span></div>
    </div>
    <details style="margin-top:14px"><summary>Voir le calcul</summary><div class="small prose" style="margin-top:8px">
      <p>Métabolisme de base (Mifflin-St Jeor) : ${G.bmr} kcal. Multiplié par ton niveau d'activité (${String(p.pal).replace('.', ',')}, FAO/OMS) : ${G.tdee} kcal de dépense. ${p.goal === 'cut' ? 'Sèche : 20 % de moins.' : p.goal === 'muscle' ? 'Prise de muscle : 10 % de plus (Iraki 2019 : 10 à 20 %).' : 'Maintien : pas d\'ajustement.'}</p>
      <p>Protéines : ${String(G.pkg).replace('.', ',')} g par kg. ${p.goal === 'cut' ? 'En sèche, plus de protéines protège le muscle (Helms 2014).' : p.goal === 'muscle' ? 'L\'ISSN recommande 1,4 à 2,0 g/kg ; le gain plafonne vers 1,6 g/kg en moyenne (Morton 2018), 2,0 couvre les profils au-dessus de la moyenne.' : 'Le gain plafonne vers 1,6 g/kg (Morton 2018).'} Vise environ ${G.perMeal} g par repas (0,4 g/kg, Schoenfeld et Aragon 2018).</p>
      <p>Lipides : 27 % de l'énergie, dans la plage EFSA de 20 à 35 %. Glucides : le reste. Eau : référence EFSA plus 0,5 L par heure d'entraînement (ACSM).</p></div></details>
  </div>

  <h2>Verres d'eau</h2>
  <div class="card"><div class="grid2" style="grid-template-columns:repeat(3,1fr)">${[['s', 'Petit'], ['m', 'Moyen'], ['l', 'Grand']].map(([k, n]) => `<div><label class="f">${n}</label><div class="row"><input data-glass="${k}" type="number" inputmode="numeric" value="${S.glasses[k]}" style="text-align:right"><span class="small">cl</span></div></div>`).join('')}</div></div>

  <h2>Gemini</h2>
  <div class="card stack">
    ${S.key ? `<div class="row"><div class="grow"><div style="font-weight:600;color:var(--good)">Clé enregistrée</div><div class="small">se termine par ${esc(S.key.slice(-4))}</div></div><button class="btn soft sm" data-keycheck>Tester</button><button class="btn ghost sm" data-keyedit>Changer</button></div>`
    : `<div><label class="f">Clé API (aistudio.google.com/apikey)</label><input data-key type="password" autocomplete="off" placeholder="Colle ta clé ici"></div><button class="btn" data-keysave>Valider la clé</button>`}
    <p class="small" style="margin:0" data-keymsg>La clé reste sur ce téléphone, tu ne la tapes qu'une fois.</p>
    <div class="divide">${q.rows.map(r => `<div class="row" style="padding:8px 0;font-size:14px"><span class="grow">${r.m}</span><span class="small">${r.out ? 'épuisé' : `${Math.max(0, r.lim - r.used)} / ${r.lim}`}</span></div>`).join('')}</div>
    <p class="small" style="margin:0">Restant aujourd'hui, environ : ${q.left} requêtes. Le compteur repart à 9 h (minuit en Californie). ProteEat utilise d'abord Flash-Lite (réponse en quelques secondes, gros quota), puis Flash si Flash-Lite est saturé.</p>
  </div>

  <h2>Mes données</h2>
  <div class="card stack">
    <div class="grid2"><button class="btn soft" data-exp="json">Sauvegarder (JSON)</button><button class="btn soft" data-exp="csv">Exporter (CSV)</button></div>
    <button class="btn ghost" data-imp>Restaurer une sauvegarde</button>
    <p class="small" style="margin:0">${db.meals.length} repas, ${db.weight.length} pesées. Tout reste sur ce téléphone.</p>
  </div>

  <h2>Sources</h2>
  <div class="card small prose">${SOURCES.map(([t, u]) => `<p><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></p>`).join('')}</div>
  <p class="small center" style="margin-top:18px">ProteEat · données Ciqual 2025 (ANSES), Open Food Facts</p>`;

  el.onchange = e => {
    const t = e.target;
    if (t.dataset.p) { const k = t.dataset.p; p[k] = ['sex', 'goal'].includes(k) ? t.value : +t.value; S.goals = computeGoals(p); saveSettings(); haptic.tap(); renderProfile(el); }
    else if (t.dataset.glass) { S.glasses[t.dataset.glass] = Math.max(5, +t.value || 25); saveSettings(); haptic.tap(); }
  };
  el.onclick = async e => {
    const k = e.target.closest('[data-keysave],[data-keycheck],[data-keyedit]');
    if (k) {
      if ('keyedit' in k.dataset) { S.key = ''; saveSettings(); haptic.tap(); return renderProfile(el); }
      const key = 'keysave' in k.dataset ? $('[data-key]', el).value.replace(/\s/g, '') : S.key, msg = $('[data-keymsg]', el);
      if (!key) return;
      k.disabled = true; msg.textContent = 'Vérification auprès de Google…'; haptic.light();
      try { await checkKey(key); S.key = key; saveSettings(); haptic.success(); toast('Clé valide'); renderProfile(el); }
      catch (err) { haptic.error(); msg.textContent = err.message; msg.style.color = 'var(--bad)'; k.disabled = false; }
      return;
    }
    const b = e.target.closest('[data-exp],[data-imp]'); if (!b) return;
    haptic.tap(); b.dataset.exp ? exportData(b.dataset.exp) : importData();
  };
}

async function exportData(kind) {
  const name = `proteeat-${day()}.${kind}`;
  const data = kind === 'json'
    ? JSON.stringify({ app: 'ProteEat', v: 1, settings: { ...S, key: undefined }, ...db }, null, 1)
    : 'date;heure;repas;type;aliment;grammes;kcal;proteines;glucides;lipides;fibres;source\n' + db.meals.flatMap(m => m.items.map(i => { const x = itemTot(i); return [m.day, new Date(m.ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), m.name, MEAL_TYPES[m.type], i.name, i.g, r1(x.kcal), r1(x.p), r1(x.c), r1(x.f), r1(x.fib), i.src || 'IA'].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'); })).join('\n');
  const { Filesystem, Share } = P();
  if (Filesystem && Share) {
    try {
      const w = await Filesystem.writeFile({ path: name, data, directory: 'CACHE', encoding: 'utf8' });
      await Share.share({ title: name, url: w.uri }); haptic.success(); return;
    } catch (e) { if (/cancel/i.test(e.message)) return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/plain' })); a.download = name; a.click(); haptic.success();
}

function importData() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    try {
      const j = JSON.parse(await inp.files[0].text());
      if (j.app !== 'ProteEat') throw new Error();
      if (!confirm(`Remplacer tes données par cette sauvegarde (${j.meals?.length || 0} repas) ?`)) return;
      for (const k of ['meals', 'water', 'weight', 'scans']) if (j[k]) { db[k] = j[k]; save(k); }
      const { key, ...rest } = j.settings || {}; Object.assign(S, rest); saveSettings();
      haptic.success(); toast('Sauvegarde restaurée'); refresh();
    } catch { haptic.error(); toast('Fichier de sauvegarde illisible', 'bad'); }
  };
  inp.click();
}

/* ---------- Démarrage ---------- */
P().StatusBar?.setStyle?.({ style: 'DEFAULT' });
P().App?.addListener?.('resume', () => refresh()); // nouveau jour, quota mis à jour
go('journal');
if (!S.key) setTimeout(() => { go('profile'); toast('Colle ta clé Gemini pour commencer'); }, 300);
