// Onglet Entraînement : planning de la semaine, programmes, exercices en 3D, séance guidée ou libre, historique.
import { S, db, save, saveSettings, day, r0, esc, $, haptic, sheet, toast, ICONS } from './core.js';
import { EXERCISES, EX, PROGRAMS, PROG, prescription, SPORTS, SPORT, MUSCLES } from './exercises.js';
import { mount } from './figure.js';
import { sessionKcal, TRAIN_SOURCES, computeGoals } from './nutrition.js';

/* ---------- Petits outils ---------- */
const NB = ' ';
const pad = n => String(n).padStart(2, '0');
export const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600); return (h ? h + ':' + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + pad(s % 60); };
export const dur = min => min >= 60 ? `${Math.floor(min / 60)}${NB}h${NB}${pad(Math.round(min % 60))}` : `${Math.round(min)}${NB}min`;
const restTxt = s => s >= 60 ? `${Math.floor(s / 60)}${NB}min${s % 60 ? NB + pad(s % 60) : ''}` : `${s}${NB}s`;
const repsTxt = (p, ex) => ex.time ? `${p.reps[0]} à ${p.reps[1]}${NB}s` : `${p.reps[0]} à ${p.reps[1]}`;
const hhmm = ts => new Date(ts).toTimeString().slice(0, 5);
const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const wd = (d = new Date()) => (d.getDay() + 6) % 7; // 0 = lundi
const monday = () => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - wd(d)); return d; };
const weekDays = () => Array.from({ length: 7 }, (_, i) => { const d = monday(); d.setDate(d.getDate() + i); return day(d); });
const presc = (ex, place = S.train.place) => prescription(ex, { focus: S.train.focus, level: S.profile.level, goal: S.profile.goal, place });
const met = s => SPORT[s.sport]?.met || 3.5;
const kcalOf = s => sessionKcal(met(s), s.min || 0, S.profile.weight);
export const sessionName = s => s.title || (s.sport === 'lift' ? 'Musculation' : SPORT[s.sport]?.n || 'Séance');
const sportIcon = s => s === 'lift' ? ICONS.dumbbell : s === 'climb' ? ICONS.mountain : ICONS.flame;
const planName = p => !p ? 'Repos' : p.sport === 'lift' ? PROG[p.prog]?.name || 'Musculation' : SPORT[p.sport]?.n || '';
const planShort = p => !p ? '' : p.sport === 'lift' ? (p.prog || 'M').slice(1).toUpperCase() || 'M' : p.sport === 'climb' ? 'Esc' : (SPORT[p.sport]?.n || '').slice(0, 3);

// Dernières séries faites sur un exercice, et la suggestion de progression (double progression).
function lastSets(id) {
  for (let i = db.sessions.length - 1; i >= 0; i--) { const it = db.sessions[i].items?.find(x => x.id === id && x.sets.length); if (it) return { sets: it.sets, day: db.sessions[i].day }; }
  return null;
}
function advice(ex, place) {
  const last = lastSets(ex.id); if (!last) return '';
  const p = presc(ex, place), best = last.sets.reduce((a, s) => (+s.kg || 0) * 100 + (+s.r || 0) > (+a.kg || 0) * 100 + (+a.r || 0) ? s : a, last.sets[0]);
  const txt = `Dernière fois : ${last.sets.map(s => s.kg ? `${s.kg}${NB}kg × ${s.r}` : `${s.r}`).join(', ')}.`;
  if (ex.time) return txt;
  const top = last.sets.every(s => +s.r >= p.reps[1]);
  if (!top) return `${txt} Vise une répétition de plus sur la première série.`;
  const kg = +best.kg || 0, step = place === 'gym' ? 2.5 : 2;
  if (!kg) return `${txt} Haut de fourchette atteint : ajoute du lest ou ralentis la descente (3${NB}s).`;
  if (place === 'home' && kg + step > S.train.maxDb) return `${txt} Haltères au maximum : ajoute 1 à 2 répétitions, ralentis la descente à 3${NB}s ou marque une pause en bas. Jusqu'à 30 répétitions proches de l'échec font encore grossir le muscle (Schoenfeld 2021).`;
  return `${txt} Haut de fourchette atteint partout : passe à ${kg + step}${NB}kg.`;
}
const lastKg = id => lastSets(id)?.sets.at(-1)?.kg ?? '';
const loaded = ex => ex.eq?.some(e => /db|bb|cable|Db/.test(e.t));

/* ---------- Séance en cours (gardée dans le stockage : survit à la fermeture de l'appli) ---------- */
const getA = () => { try { return JSON.parse(localStorage.active || 'null'); } catch { return null; } };
const setA = a => { if (a) localStorage.active = JSON.stringify(a); else localStorage.removeItem('active'); };
export const activeSession = getA;

function mkItem(id, place) {
  const ex = EX[id], p = presc(ex, place), kg = lastKg(id);
  return { id, rest: p.rest, sets: Array.from({ length: p.sets }, () => ({ kg, r: '', done: false })) };
}
function begin({ sport, place, prog, ids, guided, start }) {
  const lift = sport === 'lift';
  const list = ids || (prog ? PROG[prog].items.map(i => i[0]) : []);
  const a = { id: Date.now(), start: start || Date.now(), sport, place: lift ? place : null, prog: prog || null,
    title: lift ? (prog ? PROG[prog].name : ids?.length === 1 ? EX[ids[0]].name : 'Séance libre') : SPORT[sport].n,
    items: lift ? list.map(id => mkItem(id, place)) : [], guided: lift && guided && list.length > 0, rest: null, setStart: Date.now() };
  setA(a); haptic.celebrate(); openRunner();
  window.app?.refresh();
}

/* ---------- Écran de séance ---------- */
let runner = null; // { sh, timer, fig }

export function openRunner() {
  const a = getA(); if (!a) return;
  if (runner) runner.sh.close();
  const sh = sheet('<div data-run></div>', { cls: 'run', onClose: () => { clearInterval(r.timer); r.fig?.stop(); runner = null; window.app?.refresh(); } });
  const r = runner = { sh, timer: 0, fig: null, beep: -1 };
  sh.el.querySelector('[data-close]').innerHTML = ICONS.down;
  sh.el.querySelector('[data-close]').setAttribute('aria-label', 'Réduire la séance');
  sh.actions.innerHTML = `<button class="btn sm" data-finish>Terminer</button>`;
  sh.actions.onclick = e => { if (e.target.closest('[data-finish]')) finish(); };
  drawRun();
  r.timer = setInterval(tick, 250);
}

function curStep(a) {
  for (let i = 0; i < a.items.length; i++) { const s = a.items[i].sets.findIndex(x => !x.done); if (s >= 0) return { i, s }; }
  return null;
}

function drawRun() {
  const a = getA(), body = $('[data-run]', runner.sh.body); if (!a) return;
  runner.fig?.stop(); runner.fig = null;
  const lift = a.sport === 'lift';
  let h = `<div class="run-head"><div class="small">${a.place === 'gym' ? 'Salle' : a.place === 'home' ? 'Maison' : 'Séance en cours'}</div><h1 style="margin:2px 0 0">${esc(a.title)}</h1>
    <div class="clock num" data-clock>${clock(Date.now() - a.start)}</div><div class="small">commencée à ${hhmm(a.start)}</div></div>`;
  if (lift) h += `<div class="seg" style="margin:14px 0 18px"><button data-mode="g" class="${a.guided ? 'on' : ''}">Guidée</button><button data-mode="f" class="${a.guided ? '' : 'on'}">Libre</button></div>`;
  if (!lift) h += otherRun(a);
  else if (a.guided) h += guided(a);
  else h += free(a);
  body.innerHTML = h;
  const cv = $('canvas[data-fig]', body);
  if (cv) runner.fig = mount(cv, EX[cv.dataset.fig], { onPhase: (ph, s) => { const l = $('[data-phase]', body); if (l) l.textContent = phaseTxt(ph, s); } });
  bindRun(body);
  tick();
}
const phaseTxt = (ph, s) => ['Effort', 'Tiens', 'Retour contrôlé', 'Pause'][ph] + ` · ${String(s).replace('.', ',')}${NB}s`;

function otherRun(a) {
  return `${a.sport === 'climb' ? `<label class="f" style="margin-top:18px">Type</label><div class="seg">${[['bloc', 'Bloc'], ['voie', 'Voie'], ['both', 'Les deux']].map(([k, l]) => `<button data-climb="${k}" class="${(a.climb || 'bloc') === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
    <label class="f" style="margin-top:16px">Note (facultatif)</label><textarea data-note rows="3" placeholder="${a.sport === 'climb' ? 'Ex. : 3 blocs 6a, travail des réglettes' : 'Ex. : 5 km, bonnes sensations'}">${esc(a.note || '')}</textarea>
    <div class="card flat small" style="margin-top:16px">Dépense estimée : <b data-kcal>${kcalOf({ sport: a.sport, min: (Date.now() - a.start) / 6e4 })}</b>${NB}kcal (MET ${String(met(a)).replace('.', ',')}, Compendium 2024). Déjà comptée dans ton niveau d'activité.</div>`;
}

function guided(a) {
  const st = curStep(a);
  if (!st) return `<div class="card center pop" style="margin-top:8px"><div class="big-check">${ICONS.check}</div><h3>Toutes les séries sont faites</h3><p class="sub">Tu peux terminer la séance.</p><button class="btn" data-finish2>Terminer et enregistrer</button></div>`;
  const it = a.items[st.i], ex = EX[it.id], p = presc(ex, a.place), why = PROG[a.prog]?.items.find(x => x[0] === it.id)?.[1];
  const nextSt = (() => { const b = structuredClone(a); b.items[st.i].sets[st.s].done = true; return curStep(b); })();
  const nextTxt = !nextSt ? 'Dernière série de la séance' : nextSt.i === st.i ? `Ensuite : série ${nextSt.s + 1} sur ${it.sets.length}` : `Ensuite : ${EX[a.items[nextSt.i].id].name}`;
  const dots = `<div class="dots">${a.items.map((x, i) => `<i class="${x.sets.every(s => s.done) ? 'ok' : i === st.i ? 'cur' : ''}"></i>`).join('')}</div>`;
  if (a.rest) {
    const prev = a.items[a.rest.i]?.sets[a.rest.s];
    return `${dots}<div class="rest-wrap pop"><div class="ring rest-ring" style="width:220px;height:220px"><svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="100" stroke="var(--surface-2)" stroke-width="10" fill="none"/><circle data-rring cx="110" cy="110" r="100" stroke="var(--ink)" stroke-width="10" fill="none" stroke-dasharray="628.3" stroke-dashoffset="0"/></svg><div class="in"><small>Repos</small><b class="num" data-rest>${clock(a.rest.until - Date.now())}</b><small>${restTxt(a.rest.total)} conseillé</small></div></div>
      <div class="row" style="justify-content:center;gap:10px;margin-top:16px"><button class="btn soft sm" data-radd="-15">−15${NB}s</button><button class="btn soft sm" data-radd="15">+15${NB}s</button><button class="btn sm" data-rskip>Passer</button></div>
      ${prev ? `<p class="small center" style="margin-top:14px">Série validée : ${prev.kg ? `${esc(prev.kg)}${NB}kg × ` : ''}${esc(prev.r)}${ex.time ? NB + 's' : ''}</p>` : ''}
      <div class="card flat" style="margin-top:12px"><div class="small">À suivre</div><b>${esc(ex.name)}</b> · série ${st.s + 1} sur ${it.sets.length}<div class="small" style="margin-top:4px">${repsTxt(p, ex)}${ex.time ? '' : ' répétitions'}, ${p.rir}</div></div></div>`;
  }
  const set = it.sets[st.s];
  return `${dots}<div class="card fig-card pop"><canvas data-fig="${ex.id}" class="fig"></canvas><span class="phase" data-phase></span><button class="icon fig-info" data-ex="${ex.id}" aria-label="Fiche de l'exercice">${ICONS.info}</button></div>
    <div class="row" style="margin-top:14px;align-items:flex-end"><div class="grow"><div class="small">Exercice ${st.i + 1} sur ${a.items.length}</div><h3 style="margin:2px 0 0">${esc(ex.name)}</h3></div><div class="setno num">${st.s + 1}<span>/${it.sets.length}</span></div></div>
    <div class="target"><span>${ex.time ? 'Tiens' : 'Vise'} <b>${repsTxt(p, ex)}</b>${ex.time ? '' : ' répétitions'}</span><span>repos ${restTxt(it.rest)}</span></div>
    ${why ? `<p class="small why">${esc(why)}</p>` : ''}
    ${st.s === 0 && advice(ex, a.place) ? `<p class="small advice">${esc(advice(ex, a.place))}</p>` : ''}
    <div class="grid2" style="margin-top:14px"><div><label class="f">Charge (kg)</label><input data-gkg type="number" inputmode="decimal" value="${esc(set.kg)}" placeholder="${loaded(ex) ? 'kg' : 'poids du corps'}"></div><div><label class="f">${ex.time ? 'Secondes' : 'Répétitions'}</label><input data-gr type="number" inputmode="numeric" value="${esc(set.r)}" placeholder="${p.reps[1]}"></div></div>
    <div class="small center" style="margin:14px 0 8px">Série en cours : <b class="num" data-settime>0:00</b></div>
    <button class="btn big" data-done>${ICONS.check}Série terminée</button>
    <div class="row" style="justify-content:space-between;margin-top:10px"><span class="small">${nextTxt}</span><button class="link" data-skipex>Passer l'exercice</button></div>`;
}

function free(a) {
  let h = a.items.map((it, i) => {
    const ex = EX[it.id], p = presc(ex, a.place), adv = advice(ex, a.place);
    return `<div class="card ex-card" style="margin-bottom:12px"><div class="row"><button class="grow ex-title" data-ex="${ex.id}"><b>${esc(ex.name)}</b><div class="small">${it.sets.length} séries · ${repsTxt(p, ex)}${ex.time ? '' : ' rép.'} · repos ${restTxt(it.rest)}</div></button><button class="x" data-rmex="${i}" aria-label="Retirer l'exercice">${ICONS.close}</button></div>
      ${adv ? `<p class="small advice">${esc(adv)}</p>` : ''}
      <div class="sets"><div class="set head"><span>#</span><span>kg</span><span>${ex.time ? 's' : 'rép.'}</span><span></span></div>
      ${it.sets.map((s, k) => `<div class="set ${s.done ? 'done' : ''}"><span class="num">${k + 1}</span><input type="number" inputmode="decimal" data-i="${i}" data-k="${k}" data-f="kg" value="${esc(s.kg)}" placeholder="–"><input type="number" inputmode="numeric" data-i="${i}" data-k="${k}" data-f="r" value="${esc(s.r)}" placeholder="${p.reps[1]}"><button class="chk" data-chk="${i}:${k}" aria-label="Valider la série">${ICONS.check}</button></div>`).join('')}</div>
      <button class="link" data-addset="${i}">+ Ajouter une série</button></div>`;
  }).join('');
  h += `<button class="btn ghost" data-addex>${ICONS.plus}Ajouter un exercice</button>`;
  h += `<div class="restbar ${a.rest ? 'on' : ''}" data-restbar><div class="grow"><div class="small">Repos</div><b class="num" data-rest>${a.rest ? clock(a.rest.until - Date.now()) : ''}</b><div class="bar"><i data-rbar></i></div></div><button class="btn soft sm" data-radd="-15">−15</button><button class="btn soft sm" data-radd="15">+15</button><button class="icon" data-rskip aria-label="Arrêter le repos">${ICONS.close}</button></div>`;
  return h;
}

function startRest(a, i, s) {
  a.rest = { until: Date.now() + a.items[i].rest * 1000, total: a.items[i].rest, i, s };
  runner.beep = -1;
}

function bindRun(body) {
  body.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = getA(), d = b.dataset;
    if (d.mode) { a.guided = d.mode === 'g'; a.setStart = Date.now(); setA(a); haptic.tap(); drawRun(); }
    else if (d.ex) { haptic.tap(); openExercise(EX[d.ex], { inRun: true }); }
    else if ('done' in d) {
      const st = curStep(a); if (!st) return;
      const set = a.items[st.i].sets[st.s];
      set.kg = $('[data-gkg]', body).value; set.r = $('[data-gr]', body).value || String(presc(EX[a.items[st.i].id], a.place).reps[1]); set.done = true;
      // La charge suit sur la série suivante.
      const nx = a.items[st.i].sets[st.s + 1]; if (nx && nx.kg === '') nx.kg = set.kg;
      haptic.success();
      if (curStep(a)) startRest(a, st.i, st.s); else a.rest = null;
      setA(a); drawRun();
    }
    else if ('skipex' in d) { const st = curStep(a); if (!st) return; a.items[st.i].sets = a.items[st.i].sets.filter(s => s.done); if (!a.items[st.i].sets.length) a.items.splice(st.i, 1); a.rest = null; setA(a); haptic.light(); drawRun(); }
    else if (d.radd) { if (!a.rest) return; a.rest.until += +d.radd * 1000; a.rest.total = Math.max(0, a.rest.total + +d.radd); setA(a); haptic.tap(); tick(); }
    else if ('rskip' in d) { a.rest = null; a.setStart = Date.now(); setA(a); haptic.light(); drawRun(); }
    else if (d.chk) {
      const [i, k] = d.chk.split(':').map(Number), s = a.items[i].sets[k];
      const row = b.closest('.set');
      s.kg = $('[data-f="kg"]', row).value; s.r = $('[data-f="r"]', row).value || String(presc(EX[a.items[i].id], a.place).reps[1]);
      s.done = !s.done;
      if (s.done) { const nx = a.items[i].sets[k + 1]; if (nx && nx.kg === '') nx.kg = s.kg; startRest(a, i, k); haptic.success(); } else { a.rest = null; haptic.light(); }
      setA(a); drawRun();
    }
    else if (d.addset) { const it = a.items[+d.addset]; it.sets.push({ kg: it.sets.at(-1)?.kg ?? '', r: '', done: false }); setA(a); haptic.tap(); drawRun(); }
    else if (d.rmex) { if (!confirm('Retirer cet exercice de la séance ?')) return; a.items.splice(+d.rmex, 1); setA(a); haptic.light(); drawRun(); }
    else if ('addex' in d) pickExercise(a.place).then(id => { if (!id) return; const b2 = getA(); b2.items.push(mkItem(id, b2.place)); setA(b2); drawRun(); });
    else if (d.climb) { a.climb = d.climb; setA(a); haptic.tap(); drawRun(); }
    else if ('finish2' in d) finish();
  };
  body.oninput = e => {
    const t = e.target, a = getA();
    if (t.dataset.note !== undefined) { a.note = t.value; setA(a); }
    else if (t.dataset.f) { a.items[+t.dataset.i].sets[+t.dataset.k][t.dataset.f] = t.value; setA(a); }
  };
}

function tick() {
  const a = getA(); if (!a || !runner) return;
  const body = runner.sh.body, now = Date.now();
  const c = $('[data-clock]', body); if (c) c.textContent = clock(now - a.start);
  const k = $('[data-kcal]', body); if (k) k.textContent = kcalOf({ sport: a.sport, min: (now - a.start) / 6e4 });
  const st = $('[data-settime]', body); if (st) st.textContent = clock(now - (a.setStart || now));
  if (!a.rest) return;
  const left = a.rest.until - now, sec = Math.ceil(left / 1000);
  const rt = $('[data-rest]', body); if (rt) rt.textContent = clock(Math.max(0, left) + 999);
  const ring = $('[data-rring]', body); if (ring) ring.style.strokeDashoffset = 628.3 * (1 - Math.max(0, left) / (a.rest.total * 1000 || 1));
  const bar = $('[data-rbar]', body); if (bar) bar.style.width = Math.max(0, left) / (a.rest.total * 1000 || 1) * 100 + '%';
  // 3, 2, 1 : petits retours haptiques, puis un plus fort à la fin du repos.
  if (S.prefs.restAlert && sec <= 3 && sec > 0 && runner.beep !== sec) { runner.beep = sec; haptic.light(); }
  if (left <= 0) {
    a.rest = null; a.setStart = now; setA(a);
    if (S.prefs.restAlert) haptic.heavy();
    toast('Repos terminé');
    drawRun();
  }
}

async function finish() {
  const a = getA(); if (!a) return;
  const lift = a.sport === 'lift';
  const items = lift ? a.items.map(it => ({ id: it.id, sets: it.sets.filter(s => s.done).map(s => ({ kg: s.kg === '' ? '' : +s.kg, r: +s.r || 0 })) })).filter(it => it.sets.length) : [];
  if (lift && !items.length && !confirm('Aucune série validée. Enregistrer quand même la durée de la séance ?')) return;
  const end = Date.now(), s = { id: a.id, day: day(new Date(a.start)), start: a.start, end, min: (end - a.start) / 6e4, sport: a.sport, place: a.place, prog: a.prog, title: a.title, items, climb: a.climb, note: a.note };
  const prs = lift ? records(s) : [];
  db.sessions.push(s); db.sessions.sort((x, y) => x.start - y.start); save('sessions'); setA(null);
  runner?.sh.close();
  haptic.celebrate();
  summary(s, prs);
}

// Records : meilleure estimation du 1RM (Epley) battue par rapport aux séances précédentes.
const e1rm = s => (+s.kg || 0) * (1 + (+s.r || 0) / 30);
function records(s) {
  const out = [];
  for (const it of s.items) {
    const best = Math.max(...it.sets.map(e1rm)); if (!best) continue;
    const before = Math.max(0, ...db.sessions.flatMap(x => x.items?.filter(y => y.id === it.id).flatMap(y => y.sets.map(e1rm)) || []));
    if (before && best > before) out.push(`${EX[it.id]?.name} : ${Math.round(best)}${NB}kg estimés sur 1 répétition (avant ${Math.round(before)})`);
  }
  return out;
}

function summary(s, prs = []) {
  const sets = s.items.reduce((a, it) => a + it.sets.length, 0), vol = s.items.reduce((a, it) => a + it.sets.reduce((b, x) => b + (+x.kg || 0) * (+x.r || 0), 0), 0);
  const sh = sheet(`<div class="center pop" style="margin-top:20px"><div class="big-check">${ICONS.check}</div><h1>Séance enregistrée</h1><p class="sub">${esc(sessionName(s))} · ${new Date(s.start).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
    <div class="grid2 stagger"><div class="card stat"><b>${dur(s.min)}</b><span>durée</span></div><div class="card stat"><b>${kcalOf(s)}</b><span>kcal estimées</span></div>
    ${s.sport === 'lift' ? `<div class="card stat"><b>${sets}</b><span>séries</span></div><div class="card stat"><b>${Math.round(vol).toLocaleString('fr-FR')}</b><span>kg soulevés</span></div>` : ''}</div>
    ${prs.length ? `<h2>Nouveaux records</h2><div class="card stack">${prs.map(p => `<div class="row">${ICONS.star}<span class="grow">${esc(p)}</span></div>`).join('')}</div>` : ''}
    <p class="small center" style="margin-top:18px">Pense à des protéines dans les heures qui suivent : environ ${S.goals?.perMeal || 30}${NB}g.</p>
    <button class="btn" style="margin-top:12px" data-ok>Fermer</button>`);
  $('[data-ok]', sh.body).onclick = () => { haptic.light(); sh.close(); };
}

/* ---------- Démarrer, noter une séance passée ---------- */
// Programme proposé : celui du planning du jour, sinon le suivant dans la rotation du lieu choisi.
function nextProg(place) {
  const plan = S.train.week[wd()]; if (plan?.sport === 'lift' && PROG[plan.prog]?.id[0] === place[0]) return plan.prog;
  const list = PROGRAMS[place], last = [...db.sessions].reverse().find(s => s.prog && PROG[s.prog]?.id[0] === place[0]);
  return list[(list.findIndex(p => p.id === last?.prog) + 1) % list.length].id;
}

export function startFlow(preset = {}) {
  if (getA()) { openRunner(); return; }
  const plan = S.train.week[wd()];
  let sport = preset.sport || plan?.sport || 'lift', place = preset.place || (plan?.prog ? (plan.prog[0] === 'g' ? 'gym' : 'home') : S.train.place), prog = preset.prog || nextProg(place), guidedOn = S.train.guided;
  const sh = sheet('<div data-st></div>');
  const box = $('[data-st]', sh.body);
  const draw = () => {
    box.innerHTML = `<h1>Démarrer une séance</h1><p class="sub">Le chronomètre démarre dès que tu appuies sur Démarrer.</p>
      <div class="sport-grid">${[['lift:home', 'Muscu maison', ICONS.home], ['lift:gym', 'Muscu salle', ICONS.dumbbell], ['climb', 'Escalade', ICONS.mountain]].map(([k, l, ic]) => { const on = k === (sport === 'lift' ? 'lift:' + place : sport); return `<button class="sport ${on ? 'on' : ''}" data-sp="${k}">${ic}<span>${l}</span></button>`; }).join('')}</div>
      <label class="f" style="margin-top:14px">Autre sport</label><select data-other><option value="">Choisir un sport…</option>${SPORTS.filter(([k]) => k !== 'lift' && k !== 'climb').map(([k, n]) => `<option value="${k}" ${sport === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      ${sport === 'lift' ? `<h2>Programme</h2><div class="stack">${PROGRAMS[place].map(p => `<button class="opt ${prog === p.id ? 'on' : ''}" data-prog="${p.id}"><b>${esc(p.name)}</b><span class="small">${esc(p.tag)} · ${p.items.length} exercices</span></button>`).join('')}<button class="opt ${prog === '' ? 'on' : ''}" data-prog=""><b>Séance libre</b><span class="small">Tu ajoutes les exercices au fur et à mesure</span></button></div>
      <h2>Mode</h2><div class="seg"><button data-g="1" class="${guidedOn ? 'on' : ''}">Guidée</button><button data-g="0" class="${guidedOn ? '' : 'on'}">Libre</button></div>
      <p class="small" style="margin:8px 4px 0">${guidedOn ? 'Un exercice à la fois, avec le mannequin 3D, la série en cours et le repos minuté.' : 'La liste des exercices, tu coches tes séries ; le repos se lance tout seul.'} Tu peux changer de mode pendant la séance.</p>` : ''}
      <details style="margin-top:16px"><summary>Commencée plus tôt ?</summary><div class="row" style="margin-top:8px"><span class="small grow">Heure de début</span><input type="time" data-start value="${hhmm(Date.now())}" style="width:120px"></div></details>
      <button class="btn big" style="margin-top:18px" data-go>${ICONS.play}Démarrer</button>`;
  };
  draw();
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.sp) { [sport, place] = d.sp.split(':'); place ||= S.train.place; if (sport === 'lift') prog = nextProg(place); haptic.tap(); draw(); }
    else if (d.prog !== undefined) { prog = d.prog; haptic.tap(); draw(); }
    else if (d.g) { guidedOn = d.g === '1'; haptic.tap(); draw(); }
    else if ('go' in d) {
      const t = $('[data-start]', box).value, [hh, mm] = t.split(':').map(Number), st = new Date(); st.setHours(hh, mm, 0, 0);
      const start = t && st.getTime() < Date.now() - 6e4 ? st.getTime() : Date.now();
      sh.close(); begin({ sport, place, prog: sport === 'lift' ? prog : null, guided: guidedOn, start, ids: preset.ids });
    }
  };
  box.onchange = e => { if (e.target.dataset.other !== undefined && e.target.value) { sport = e.target.value; haptic.tap(); draw(); } };
}

function logPast(edit) {
  const s = edit ? structuredClone(edit) : { sport: 'lift', place: S.train.place, prog: '', day: day(), start: Date.now() - 36e5, end: Date.now(), note: '' };
  const opts = [['lift:home', 'Muscu maison'], ['lift:gym', 'Muscu salle'], ...SPORTS.filter(([k]) => k !== 'lift').map(([k, n]) => [k, n])];
  const sh = sheet(`<h1>${edit ? 'Modifier la séance' : 'Noter une séance faite'}</h1><p class="sub">Indique quand tu l'as faite, la durée est calculée.</p>
    <div class="stack"><div><label class="f">Sport</label><select data-sp>${opts.map(([k, n]) => `<option value="${k}" ${k === (s.sport === 'lift' ? 'lift:' + (s.place || 'home') : s.sport) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
    <div data-progbox></div>
    <div><label class="f">Date</label><input type="date" data-day value="${s.day}" max="${day()}"></div>
    <div class="grid2"><div><label class="f">Début</label><input type="time" data-t0 value="${hhmm(s.start)}"></div><div><label class="f">Fin</label><input type="time" data-t1 value="${hhmm(s.end)}"></div></div>
    <div><label class="f">Note</label><textarea data-note rows="2" placeholder="Facultatif">${esc(s.note || '')}</textarea></div>
    <p class="small" data-dur style="margin:0"></p>
    <button class="btn" data-save>Enregistrer</button></div>`);
  const b = sh.body, progBox = $('[data-progbox]', b);
  const upd = () => {
    const [sp, pl] = $('[data-sp]', b).value.split(':');
    progBox.innerHTML = sp === 'lift' ? `<label class="f">Programme</label><select data-prog><option value="">Séance libre</option>${PROGRAMS[pl].map(p => `<option value="${p.id}" ${s.prog === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : '';
    const t = times(); $('[data-dur]', b).textContent = t ? `Durée : ${dur(t.min)}` : 'La fin doit être après le début.';
  };
  const times = () => {
    const d = $('[data-day]', b).value, t0 = new Date(`${d}T${$('[data-t0]', b).value}`).getTime(); let t1 = new Date(`${d}T${$('[data-t1]', b).value}`).getTime();
    if (t1 <= t0) t1 += 864e5; // séance passée minuit
    return t0 && t1 && t1 - t0 < 12 * 36e5 ? { start: t0, end: t1, min: (t1 - t0) / 6e4, day: d } : null;
  };
  upd(); b.onchange = upd;
  $('[data-save]', b).onclick = () => {
    const t = times(); if (!t) { haptic.error(); toast('Vérifie les heures', 'bad'); return; }
    const [sp, pl] = $('[data-sp]', b).value.split(':'), prog = $('[data-prog]', b)?.value || null;
    Object.assign(s, t, { sport: sp, place: sp === 'lift' ? pl : null, prog, title: sp === 'lift' ? (prog ? PROG[prog].name : 'Musculation') : SPORT[sp].n, note: $('[data-note]', b).value.trim(), items: s.items || [] });
    s.id ??= t.start;
    db.sessions = db.sessions.filter(x => x.id !== s.id).concat(s).sort((x, y) => x.start - y.start); save('sessions');
    haptic.success(); sh.close(); toast(edit ? 'Séance modifiée' : 'Séance ajoutée'); window.app?.refresh();
  };
}

function openSession(s) {
  const sh = sheet(`<h1>${esc(sessionName(s))}</h1><p class="sub">${new Date(s.start).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${hhmm(s.start)} à ${hhmm(s.end)}</p>
    <div class="grid2"><div class="card stat"><b>${dur(s.min)}</b><span>durée</span></div><div class="card stat"><b>${kcalOf(s)}</b><span>kcal estimées</span></div></div>
    ${s.items?.length ? `<h2>Séries</h2><div class="card divide">${s.items.map(it => `<div style="padding:10px 0"><b>${esc(EX[it.id]?.name || it.id)}</b><div class="small">${it.sets.map(x => x.kg !== '' && x.kg != null ? `${x.kg}${NB}kg × ${x.r}` : `${x.r}`).join(' · ')}</div></div>`).join('')}</div>` : ''}
    ${s.climb ? `<p class="small">Type : ${{ bloc: 'bloc', voie: 'voie', both: 'bloc et voie' }[s.climb]}</p>` : ''}
    ${s.note ? `<div class="card flat prose" style="margin-top:12px">${esc(s.note)}</div>` : ''}
    <div class="grid2" style="margin-top:16px"><button class="btn soft" data-edit>Modifier</button><button class="btn ghost" data-del>Supprimer</button></div>`);
  sh.body.onclick = e => {
    if (e.target.closest('[data-edit]')) { sh.close(); logPast(s); }
    if (e.target.closest('[data-del]') && confirm('Supprimer cette séance ?')) { db.sessions = db.sessions.filter(x => x.id !== s.id); save('sessions'); haptic.warning(); sh.close(); window.app?.refresh(); }
  };
}

/* ---------- Fiche exercice (3D) ---------- */
export function openExercise(ex, { inRun } = {}) {
  const place = ex.place === 'gym' ? 'gym' : ex.place === 'home' ? 'home' : S.train.place;
  const p = presc(ex, place), adv = advice(ex, place), forceP = prescription(ex, { focus: 'force', level: S.profile.level, goal: S.profile.goal, place });
  let fig;
  const sh = sheet(`<div class="card fig-card big"><canvas class="fig" data-fig></canvas><span class="phase" data-phase></span><span class="fig-hint">Glisse pour tourner</span></div>
    <h1 style="font-size:28px">${esc(ex.name)}</h1>
    <div class="pills">${ex.muscles.map((m, i) => `<span class="pill ${i ? '' : 'acc'}">${MUSCLES[m]}</span>`).join('')}<span class="pill">${ex.place === 'gym' ? 'Salle' : ex.place === 'home' ? 'Maison' : 'Maison et salle'}</span></div>
    <div class="card presc stagger" style="margin-top:14px"><div><b class="num">${p.sets}</b><span>séries</span></div><div><b class="num">${p.reps.join('–')}</b><span>${ex.time ? 'secondes' : 'répétitions'}</span></div><div><b class="num">${restTxt(p.rest)}</b><span>de repos</span></div></div>
    <p class="small" style="margin:10px 4px 0">${S.train.focus === 'force' ? 'Orientation force' : 'Orientation esthétique'}, ${p.rir}. ${esc(p.note)}${ex.kind === 'comp' && S.train.focus !== 'force' ? ` En mode force : ${forceP.sets} × ${forceP.reps.join('–')}, repos ${restTxt(forceP.rest)}.` : ''}</p>
    ${adv ? `<p class="small advice" style="margin-top:10px">${esc(adv)}</p>` : ''}
    <h2>Pourquoi cet exercice</h2><div class="card prose">${esc(ex.why)}</div>
    <h2>À faire</h2><div class="card stack">${ex.do.map(t => `<div class="row do">${ICONS.check}<span>${esc(t)}</span></div>`).join('')}</div>
    <h2>À éviter</h2><div class="card stack">${ex.avoid.map(t => `<div class="row dont">${ICONS.close}<span>${esc(t)}</span></div>`).join('')}</div>
    ${inRun ? '' : `<button class="btn big" style="margin-top:18px" data-do>${ICONS.play}${getA() ? 'Ajouter à la séance en cours' : 'Faire cet exercice'}</button>`}`, { onClose: () => fig?.stop() });
  fig = mount($('[data-fig]', sh.body), ex, { onPhase: (ph, s) => { const l = $('[data-phase]', sh.body); if (l) l.textContent = phaseTxt(ph, s); } });
  $('[data-do]', sh.body)?.addEventListener('click', () => {
    const a = getA();
    sh.close();
    if (a) { if (a.sport !== 'lift') { toast('La séance en cours n\'est pas de la musculation', 'bad'); return; } a.items.push(mkItem(ex.id, a.place || place)); setA(a); openRunner(); return; }
    // Un seul exercice : mode libre, le repos se lance à chaque série validée.
    begin({ sport: 'lift', place, ids: [ex.id], guided: false });
  });
}

// Choix d'un exercice dans la bibliothèque (ajout pendant une séance).
function pickExercise(place) {
  return new Promise(res => {
    const sh = sheet(`<h1>Ajouter un exercice</h1><div class="search">${ICONS.search}<input data-q placeholder="Rechercher"></div><div class="card divide" data-list style="margin-top:12px"></div>`, { onClose: () => res(null) });
    const list = $('[data-list]', sh.body);
    const draw = q => { list.innerHTML = filterEx(q, place === 'gym' ? 'all' : 'home', '').map(exRow).join(''); };
    draw(''); $('[data-q]', sh.body).oninput = e => draw(e.target.value);
    list.onclick = e => { const b = e.target.closest('[data-ex]'); if (!b) return; haptic.success(); res(b.dataset.ex); sh.close(); };
  });
}

/* ---------- Onglet ---------- */
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function filterEx(q, where, muscle) {
  const w = norm(q.trim());
  return EXERCISES.filter(e => (where === 'all' || e.place === 'both' || e.place === where) && (!muscle || e.muscles.includes(muscle)) && (!w || norm(e.name + ' ' + e.muscles.map(m => MUSCLES[m]).join(' ')).includes(w)));
}
const exRow = e => { const p = presc(e, e.place === 'gym' ? 'gym' : S.train.place); return `<button class="exrow" data-ex="${e.id}"><div class="grow"><b>${esc(e.name)}</b><div class="small">${e.muscles.map(m => MUSCLES[m]).join(', ')}</div></div><div class="exmeta"><b class="num">${p.sets}×${p.reps[0]}–${p.reps[1]}</b><span>repos ${restTxt(p.rest)}</span></div>${ICONS.right}</button>`; };

// Séries par muscle sur la semaine en cours : 1 pour le muscle principal, 0,5 pour les secondaires. Repère : 10 séries (Schoenfeld 2017).
function weekVolume() {
  const days = weekDays(), v = {};
  for (const s of db.sessions.filter(s => days.includes(s.day))) for (const it of s.items || []) {
    const ex = EX[it.id]; if (!ex) continue;
    ex.muscles.forEach((m, i) => v[m] = (v[m] || 0) + it.sets.length * (i ? 0.5 : 1));
  }
  return v;
}

let lib = { q: '', where: '', muscle: '' };

export function renderTrain(el) {
  const a = getA(), days = weekDays(), today = day(), plan = S.train.week;
  const done = new Set(db.sessions.map(s => s.day));
  const weekS = db.sessions.filter(s => days.includes(s.day)), weekMin = weekS.reduce((x, s) => x + s.min, 0);
  const tp = plan[wd()];
  lib.where ||= S.train.place;
  const vol = weekVolume(), hasVol = Object.keys(vol).length;
  // Escalade le lendemain d'une séance de tirage : avant-bras et dorsaux encore fatigués.
  const clash = plan.map((p, i) => p?.sport === 'climb' && ['hC', 'gC'].includes(plan[(i + 6) % 7]?.prog) ? i : -1).filter(i => i >= 0);
  el.innerHTML = `
  <h1>Entraînement</h1><p class="sub">${weekS.length ? `${weekS.length} séance${weekS.length > 1 ? 's' : ''} cette semaine · ${dur(weekMin)}` : 'Aucune séance cette semaine pour l\'instant.'}</p>
  ${a ? `<button class="card live" data-resume><span class="pulse"></span><div class="grow"><div class="small">Séance en cours</div><b>${esc(a.title)}</b></div><b class="num" data-liveclock>${clock(Date.now() - a.start)}</b>${ICONS.right}</button>`
    : `<button class="btn big glow" data-start>${ICONS.play}${tp ? `Démarrer · ${esc(planName(tp))}` : 'Démarrer une séance'}</button>`}
  <button class="btn ghost" style="margin-top:10px" data-log>Noter une séance déjà faite</button>

  <h2>Ma semaine</h2>
  <div class="week">${days.map((d, i) => `<button class="wday ${d === today ? 'today' : ''} ${done.has(d) ? 'done' : ''} ${plan[i] ? 'planned' : ''}" data-day="${i}"><span>${DAYS[i][0]}</span><b class="num">${+d.slice(8)}</b><i>${done.has(d) ? ICONS.check : esc(planShort(plan[i]))}</i></button>`).join('')}</div>
  <p class="small" style="margin:10px 4px 0">${plan.some(Boolean) ? `Aujourd'hui : ${esc(planName(tp))}. Touche un jour pour changer le planning, rien n'est obligatoire.` : 'Touche un jour pour placer tes séances de muscu et d\'escalade.'}</p>
  ${clash.length ? `<p class="small advice" style="margin-top:8px">${clash.map(i => DAYS[i]).join(', ')} : escalade le lendemain d'une séance de tirage. Avant-bras et dos seront encore fatigués ; place plutôt le tirage après l'escalade ou après un jour de repos.</p>` : ''}

  <h2>Programmes</h2>
  <div class="seg" style="margin-bottom:12px"><button data-place="home" class="${S.train.place === 'home' ? 'on' : ''}">Maison</button><button data-place="gym" class="${S.train.place === 'gym' ? 'on' : ''}">Salle</button></div>
  <div class="hscroll">${PROGRAMS[S.train.place].map(p => `<button class="card prog" data-prog="${p.id}"><span class="small">${esc(p.tag)}</span><b>${esc(p.name)}</b><span class="small">${p.items.length} exercices · ${dur(p.items.reduce((x, [id]) => { const q = presc(EX[id]); return x + q.sets * (q.rest + 45) / 60; }, 0))} environ</span></button>`).join('')}</div>
  ${S.train.place === 'home' ? `<p class="small" style="margin:10px 4px 0">Prévus pour ton matériel : banc, barre de traction, barre de dips, haltères jusqu'à ${S.train.maxDb}${NB}kg, poignées de pompes.</p>` : ''}

  ${hasVol ? `<h2>Volume de la semaine</h2><div class="card stack">${Object.entries(vol).sort((x, y) => y[1] - x[1]).map(([m, n]) => `<div><div class="lbl" style="margin-top:0"><span>${MUSCLES[m]}</span><b>${String(n).replace('.', ',')} série${n > 1 ? 's' : ''}</b></div><div class="bar"><i data-w="${Math.min(100, n / 10 * 100)}%" style="width:0;background:${n >= 10 ? 'var(--good)' : 'var(--ink)'}"></i></div></div>`).join('')}<p class="small" style="margin:4px 0 0">Repère : 10 séries par muscle et par semaine ou plus (Schoenfeld 2017). Les muscles secondaires comptent pour moitié.</p></div>` : ''}

  <h2>Exercices</h2>
  <div class="search">${ICONS.search}<input data-q placeholder="Rechercher : traction, épaules, squat…" value="${esc(lib.q)}"></div>
  <div class="chips" style="margin-top:10px">${[['home', 'Maison'], ['gym', 'Salle'], ['all', 'Tous']].map(([k, l]) => `<button class="chip ${lib.where === k ? 'on' : ''}" data-where="${k}">${l}</button>`).join('')}<span class="sep"></span>${Object.entries(MUSCLES).map(([k, l]) => `<button class="chip ${lib.muscle === k ? 'on' : ''}" data-muscle="${k}">${l}</button>`).join('')}</div>
  <div class="card divide" data-exlist style="margin-top:12px"></div>

  <h2>Historique</h2>
  <div class="card divide">${db.sessions.length ? [...db.sessions].reverse().slice(0, 12).map(s => `<button class="meal" data-sess="${s.id}" style="width:100%;text-align:left"><div class="ph">${sportIcon(s.sport)}</div><div class="grow"><div class="t">${esc(sessionName(s))}</div><div class="m">${new Date(s.start).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} · ${hhmm(s.start)} · ${kcalOf(s)}${NB}kcal</div></div><b class="num">${dur(s.min)}</b></button>`).join('') : '<div class="empty">Tes séances apparaîtront ici.</div>'}</div>

  <h2>Méthode et sources</h2>
  <div class="card prose small">
    <p>Objectif esthétique : 10 séries ou plus par muscle et par semaine, chaque muscle 2 fois par semaine, séries arrêtées 1 à 2 répétitions avant l'échec. De 6 à 30 répétitions, le gain musculaire est proche si tu finis près de l'échec : avec des haltères de ${S.train.maxDb}${NB}kg, tu progresses en ajoutant des répétitions, en ralentissant la descente ou en passant sur une jambe.</p>
    <p>Repos : 2 à 3${NB}min sur les gros mouvements, 1 à 1,5${NB}min en isolation. Le mode force passe à 3 à 6 répétitions lourdes avec 3 à 5${NB}min de repos.</p>
    <p>Soulevé de terre : tu as en partie raison. Le soulevé classique sert surtout la force ; pour l'esthétique, le roumain travaille mieux les ischios et les fessiers en étirement (Maeo 2021) avec moins de fatigue. Il reste dans la bibliothèque mais hors des programmes.</p>
    <p>Escalade : elle sollicite le dos, les biceps et les avant-bras. Évite de la placer le lendemain d'une séance de tirage.</p>
    ${TRAIN_SOURCES.map(([t, u]) => `<p><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></p>`).join('')}
  </div>`;

  const list = $('[data-exlist]', el);
  const drawList = () => { const r = filterEx(lib.q, lib.where, lib.muscle); list.innerHTML = r.map(exRow).join('') || '<div class="empty">Aucun exercice.</div>'; };
  drawList();
  $('[data-q]', el).oninput = e => { lib.q = e.target.value; drawList(); };

  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('start' in d) { haptic.medium(); startFlow(); }
    else if ('resume' in d) { haptic.tap(); openRunner(); }
    else if ('log' in d) { haptic.tap(); logPast(); }
    else if (d.day) { haptic.tap(); planDay(+d.day); }
    else if (d.place) { S.train.place = lib.where = d.place; saveSettings(); haptic.tap(); renderTrain(el); }
    else if (d.prog) { haptic.tap(); openProgram(PROG[d.prog]); }
    else if (d.where) { lib.where = d.where; haptic.tap(); el.querySelectorAll('[data-where]').forEach(x => x.classList.toggle('on', x === b)); drawList(); }
    else if (d.muscle) { lib.muscle = lib.muscle === d.muscle ? '' : d.muscle; haptic.tap(); el.querySelectorAll('[data-muscle]').forEach(x => x.classList.toggle('on', x.dataset.muscle === lib.muscle)); drawList(); }
    else if (d.ex) { haptic.tap(); openExercise(EX[d.ex]); }
    else if (d.sess) { haptic.tap(); openSession(db.sessions.find(s => s.id === +d.sess)); }
  };
  // Le chrono de la carte « séance en cours » avance tant que l'onglet est affiché.
  clearInterval(el._t);
  if (a) el._t = setInterval(() => { const c = $('[data-liveclock]', el); if (!c || !getA()) return clearInterval(el._t); c.textContent = clock(Date.now() - getA().start); }, 1000);
}

function openProgram(p) {
  const place = p.id[0] === 'g' ? 'gym' : 'home';
  const sh = sheet(`<h1>${esc(p.name)}</h1><p class="sub">${place === 'gym' ? 'Salle' : 'Maison'} · ${esc(p.tag)}</p>
    <div class="stack stagger">${p.items.map(([id, why], i) => { const ex = EX[id], q = presc(ex, place); return `<button class="card step" data-ex="${id}"><span class="n num">${i + 1}</span><div class="grow"><b>${esc(ex.name)}</b><div class="small">${q.sets} séries · ${repsTxt(q, ex)}${ex.time ? '' : ' rép.'} · repos ${restTxt(q.rest)}</div><div class="small why">${esc(why)}</div></div>${ICONS.right}</button>`; }).join('')}</div>
    <button class="btn big" style="margin-top:18px" data-go>${ICONS.play}Démarrer cette séance</button>`);
  sh.body.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ex) { haptic.tap(); openExercise(EX[b.dataset.ex]); }
    if ('go' in b.dataset) { sh.close(); haptic.medium(); startFlow({ sport: 'lift', place, prog: p.id }); }
  };
}

function planDay(i) {
  const cur = S.train.week[i];
  const opts = [['', 'Repos'], ...PROGRAMS.home.map(p => [`lift:${p.id}`, `Maison · ${p.name}`]), ...PROGRAMS.gym.map(p => [`lift:${p.id}`, `Salle · ${p.name}`]), ...SPORTS.filter(([k]) => k !== 'lift').map(([k, n]) => [k, n])];
  const key = !cur ? '' : cur.sport === 'lift' ? `lift:${cur.prog}` : cur.sport;
  const sh = sheet(`<h1>${DAYS[i]}</h1><p class="sub">Ce que tu prévois ce jour-là. Tu restes libre de changer.</p><div class="stack">${opts.slice(0, 8).map(([k, l]) => `<button class="opt ${k === key ? 'on' : ''}" data-k="${k}"><b>${esc(l)}</b></button>`).join('')}</div>
    <label class="f" style="margin-top:14px">Autre sport</label><select data-other><option value="">Choisir…</option>${opts.slice(8).map(([k, l]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`);
  const set = k => {
    const [sport, prog] = k.split(':');
    S.train.week[i] = k ? (sport === 'lift' ? { sport, prog } : { sport }) : null;
    S.profile.trainDays = S.train.week.filter(Boolean).length || S.profile.trainDays; S.goals = computeGoals(S.profile); // l'eau conseillée suit le planning
    saveSettings(); haptic.success(); sh.close(); window.app?.refresh();
  };
  sh.body.onclick = e => { const b = e.target.closest('[data-k]'); if (b) set(b.dataset.k); };
  sh.body.onchange = e => { if (e.target.value) set(e.target.value); };
}

/* ---------- Pour l'accueil et l'analyse ---------- */
export function todayCard() {
  const a = getA(), tp = S.train.week[wd()], doneToday = db.sessions.filter(s => s.day === day());
  if (a) return `<button class="card live" data-resume><span class="pulse"></span><div class="grow"><div class="small">Séance en cours</div><b>${esc(a.title)}</b></div><b class="num" data-liveclock>${clock(Date.now() - a.start)}</b>${ICONS.right}</button>`;
  if (doneToday.length) return `<div class="card row"><div class="ph-ic ok">${ICONS.check}</div><div class="grow"><div class="small">Fait aujourd'hui</div><b>${doneToday.map(s => esc(sessionName(s))).join(', ')}</b></div><b class="num">${dur(doneToday.reduce((x, s) => x + s.min, 0))}</b></div>`;
  return `<div class="card row"><div class="ph-ic">${tp ? sportIcon(tp.sport) : ICONS.calendar}</div><div class="grow"><div class="small">Prévu aujourd'hui</div><b>${esc(planName(tp))}</b></div><button class="btn sm" data-start>${ICONS.play}Démarrer</button></div>`;
}
export const weekStats = () => { const days = weekDays(), w = db.sessions.filter(s => days.includes(s.day)); return { n: w.length, min: w.reduce((x, s) => x + s.min, 0), kcal: w.reduce((x, s) => x + kcalOf(s), 0), planned: S.train.week.filter(Boolean).length }; };

// Section entraînement de l'onglet Analyse : minutes par semaine et progression des charges.
export function trainStats(period) {
  if (!db.sessions.length) return `<div class="card empty">Aucune séance enregistrée.</div>`;
  const weeks = Math.max(4, Math.min(13, Math.round(period / 7)));
  const rows = Array.from({ length: weeks }, (_, k) => {
    const m = monday(); m.setDate(m.getDate() - 7 * (weeks - 1 - k)); const ds = Array.from({ length: 7 }, (_, i) => { const d = new Date(m); d.setDate(d.getDate() + i); return day(d); });
    const ss = db.sessions.filter(s => ds.includes(s.day));
    return { label: `${m.getDate()}/${m.getMonth() + 1}`, lift: ss.filter(s => s.sport === 'lift').reduce((x, s) => x + s.min, 0), climb: ss.filter(s => s.sport === 'climb').reduce((x, s) => x + s.min, 0), other: ss.filter(s => s.sport !== 'lift' && s.sport !== 'climb').reduce((x, s) => x + s.min, 0) };
  });
  const top = Math.max(60, ...rows.map(r => r.lift + r.climb + r.other)), W = 340, H = 160, B = H - 22, st = W / weeks;
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Minutes d'entraînement par semaine">`;
  rows.forEach((r, i) => {
    let y = B; const x = i * st + st * 0.2, w = st * 0.6;
    for (const [k, col] of [['lift', 'var(--ink)'], ['climb', 'var(--good)'], ['other', 'var(--c)']]) { const h = r[k] / top * (B - 8); if (h > 0) { y -= h; svg += `<rect class="sb" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${col}"/>`; } }
    if (i % Math.ceil(weeks / 6) === 0 || i === weeks - 1) svg += `<text x="${(x + w / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${r.label}</text>`;
  });
  svg += '</svg>';
  // Progression : 1RM estimé (Epley) de la première à la dernière séance de la période, par exercice.
  const from = new Date(); from.setDate(from.getDate() - period); const f = day(from);
  const prog = {};
  for (const s of db.sessions.filter(s => s.day >= f)) for (const it of s.items || []) { const b = Math.max(...it.sets.map(e1rm)); if (!b) continue; (prog[it.id] ||= []).push(b); }
  const lines = Object.entries(prog).filter(([, v]) => v.length >= 2).map(([id, v]) => ({ id, a: v[0], b: v.at(-1) })).sort((x, y) => (y.b - y.a) / y.a - (x.b - x.a) / x.a).slice(0, 6);
  const tot = rows.reduce((x, r) => x + r.lift + r.climb + r.other, 0);
  return `<div class="card">${svg}<div class="legend"><span><i style="background:var(--ink)"></i>muscu</span><span><i style="background:var(--good)"></i>escalade</span><span><i style="background:var(--c)"></i>autres sports</span></div><p class="small" style="margin:10px 0 0">${dur(tot / weeks)} par semaine en moyenne sur ${weeks} semaines.</p></div>
    ${lines.length ? `<div class="card divide" style="margin-top:12px">${lines.map(l => { const pc = (l.b - l.a) / l.a * 100; return `<div class="row" style="padding:10px 0"><span class="grow">${esc(EX[l.id]?.name || l.id)}</span><span class="small">${Math.round(l.a)} → ${Math.round(l.b)}${NB}kg</span><span class="pill ${pc > 0 ? 'good' : ''}">${pc > 0 ? '+' : ''}${Math.round(pc)}${NB}%</span></div>`; }).join('')}<p class="small" style="margin:8px 0 4px">Force estimée sur 1 répétition (formule d'Epley), de la première à la dernière séance de la période.</p></div>` : ''}`;
}
