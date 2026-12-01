// Onglet Stats : protéines, calories, calendrier, poids, repas. Graphiques en SVG écrits à la main.
import { S, db, day, dayTot, waterOn, sum, itemTot, MEAL_TYPES, mealType, esc, haptic, save, toast, ICONS } from './core.js';
import { mealScore, computeGoals, MODES } from './nutrition.js';
import { saveSettings } from './core.js';
import { trainStats } from './train.js';

const NB = ' ';
const nf = (n, d = 0) => (+n).toLocaleString('fr-FR', { maximumFractionDigits: d });
const nw = n => (+n).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const sg = (n, d = 1) => (+n).toLocaleString('fr-FR', { maximumFractionDigits: d, signDisplay: 'exceptZero' });
const D = s => new Date(s + 'T12:00:00');
const back = n => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return day(d); });
const fmtDay = s => D(s).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const LET = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const GRADES = [['Excellent', 'var(--good)', 1], ['Bon', 'var(--good)', .55], ['Moyen', 'var(--warn)', 1], ['À améliorer', 'var(--bad)', 1]];
const gradeOf = s => s >= 80 ? ['Excellent', 'good'] : s >= 60 ? ['Bon', 'good'] : s >= 40 ? ['Moyen', 'warn'] : ['À améliorer', 'bad'];

const CSS = `
.st .chart,.st .donut{stroke:none;stroke-width:1}
.st .sb{transform-box:fill-box;transform-origin:50% 100%;animation:sbg .6s var(--ease) both;transition:fill-opacity .2s}
.st .sb.sel{fill-opacity:1;stroke:var(--txt);stroke-width:1.2}
.st .ln{stroke-dasharray:1;animation:sdraw 1.1s var(--ease) both}
.st .ar{animation:sfade 1s ease both}
.st .arc{animation:sarc 1s var(--ease) both}
.st .bar i{animation:sw .9s var(--ease) both}
.st .cal span{font-variant-numeric:tabular-nums}
.st .cal span.hd{background:transparent;font-size:11px}
.st .cal span.fut{opacity:.45}
.st .mk{position:absolute;top:-4px;bottom:-4px;width:2px;border-radius:1px;background:var(--txt)}
.st .legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--mute);margin-top:10px}
.st .legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
@keyframes sbg{from{transform:scaleY(0)}}
@keyframes sdraw{from{stroke-dashoffset:1}}
@keyframes sfade{from{opacity:0}}
@keyframes sarc{from{stroke-dasharray:0 100}}
@keyframes sw{from{width:0}}
@media (prefers-reduced-motion:reduce){.st *{animation:none!important}}`;

let period = 30, calOff = 0, cur = [], curGp = 1;

export function renderStats(el) {
  el.onclick = e => {
    const t = e.target, q = s => t.closest(s);
    let b;
    if ((b = q('[data-p]'))) { period = +b.dataset.p; haptic.tap(); draw(el); }
    else if ((b = q('[data-cal]'))) { calOff = Math.min(0, calOff + +b.dataset.cal); haptic.tap(); draw(el); }
    else if ((b = q('[data-i]'))) pick(el, +b.dataset.i);
    else if (q('[data-wsave]')) saveWeight(el);
    else if ((b = q('[data-del]'))) {
      const i = db.weight.findIndex(w => w.day === b.dataset.del);
      if (i >= 0) { db.weight.splice(i, 1); save('weight'); haptic.medium(); draw(el); }
    } else if (q('[data-go]')) window.app.go('profile');
  };
  el.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('[data-w]')) saveWeight(el); };
  draw(el);
}

function saveWeight(el) {
  const kg = parseFloat(el.querySelector('[data-w]').value.replace(',', '.'));
  if (!(kg >= 20 && kg <= 400)) { haptic.warning(); toast('Entre un poids entre 20 et 400 kg.', 'bad'); return; }
  const w = { day: day(), kg: Math.round(kg * 10) / 10 }, i = db.weight.findIndex(x => x.day === w.day);
  if (i >= 0) db.weight[i] = w; else db.weight.push(w);
  db.weight.sort((a, b) => a.day < b.day ? -1 : 1);
  if (w.day === db.weight.at(-1).day) { S.profile.weight = w.kg; S.goals = computeGoals(S.profile); saveSettings(); } // les objectifs suivent le poids
  save('weight'); haptic.success(); draw(el);
}

// Sélection d'une barre : met à jour la ligne de détail sans redessiner.
function pick(el, i) {
  const r = cur[i]; if (!r) return;
  haptic.tap();
  el.querySelectorAll('.sb.sel').forEach(x => x.classList.remove('sel'));
  el.querySelector(`.sb[data-b="${i}"]`)?.classList.add('sel');
  el.querySelector('[data-detail]').innerHTML = r.on
    ? `<b>${esc(fmtDay(r.d))}</b> : ${nf(r.t.p)}${NB}g de protéines (${nf(r.t.p / curGp * 100)}${NB}% de l'objectif), ${nf(r.t.kcal)}${NB}kcal`
    : `<b>${esc(fmtDay(r.d))}</b> : aucun repas enregistré`;
}

const empty = msg => `<div class="card empty">${msg}</div>`;

// Étiquettes de l'axe des jours, partagées par les trois graphiques temporels.
function xl(rows, x0, st, y) {
  const n = rows.length, every = n <= 7 ? 1 : n <= 30 ? 5 : 15;
  return rows.map((r, i) => {
    if ((n - 1 - i) % every) return '';
    const d = D(r.d), t = n <= 7 ? LET[d.getDay()] : n <= 30 ? d.getDate() : `${d.getDate()}/${d.getMonth() + 1}`;
    return `<text x="${x0 + (i + .5) * st}" y="${y}" text-anchor="middle">${t}</text>`;
  }).join('');
}

function barChart(rows, gp) {
  const n = rows.length, W = 340, H = 190, T0 = 16, B = H - 24, st = W / n, bw = st * (n <= 7 ? .56 : n <= 30 ? .66 : .74);
  const mx = Math.max(gp, ...rows.map(r => r.t.p)) * 1.12, y = v => B - (B - T0) * v / mx, gy = y(gp);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Protéines par jour"><line x1="0" x2="${W}" y1="${B}" y2="${B}" stroke="var(--line)"/>`;
  rows.forEach((r, i) => {
    if (!r.on) return;
    s += `<rect class="sb" data-b="${i}" x="${i * st + (st - bw) / 2}" y="${y(r.t.p)}" width="${bw}" height="${B - y(r.t.p)}" rx="${Math.min(4, bw / 2)}" fill="var(--p)" fill-opacity="${r.t.p >= .9 * gp ? 1 : .4}" style="animation-delay:${Math.min(i * 15, 500)}ms"/>`;
  });
  s += xl(rows, 0, st, H - 6);
  s += `<line x1="0" x2="${W}" y1="${gy}" y2="${gy}" stroke="var(--txt)" stroke-opacity=".55" stroke-dasharray="4 4"/>`;
  s += `<text x="${W}" y="${gy - 5}" text-anchor="end" style="stroke:var(--surface);stroke-width:3;paint-order:stroke">Objectif ${nf(gp)}${NB}g</text>`;
  rows.forEach((r, i) => s += `<rect data-i="${i}" x="${i * st}" y="0" width="${st}" height="${H}" fill="transparent"/>`);
  return s + '</svg>';
}

function kcalChart(rows, gk) {
  const n = rows.length, W = 340, H = 170, T0 = 16, B = H - 24, st = W / n;
  const mx = Math.max(gk, ...rows.map(r => r.t.kcal)) * 1.12, y = v => B - (B - T0) * v / mx, gy = y(gk);
  const pts = rows.map((r, i) => r.on && [(i + .5) * st, y(r.t.kcal)]).filter(Boolean);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Calories par jour"><defs><linearGradient id="stg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--txt);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--txt);stop-opacity:0"/></linearGradient></defs>`;
  s += `<line x1="0" x2="${W}" y1="${B}" y2="${B}" stroke="var(--line)"/>` + xl(rows, 0, st, H - 6);
  if (pts.length > 1) s += `<path class="ar" d="${line}L${pts.at(-1)[0]} ${B}L${pts[0][0]} ${B}Z" fill="url(#stg)"/>`;
  if (pts.length > 1) s += `<path class="ln" pathLength="1" d="${line}" fill="none" stroke="var(--txt)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (n <= 30) s += pts.map(p => `<circle class="ar" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${n <= 7 ? 3.5 : 2.4}" fill="var(--txt)"/>`).join('');
  s += `<line x1="0" x2="${W}" y1="${gy}" y2="${gy}" stroke="var(--mute)" stroke-dasharray="4 4"/>`;
  s += `<text x="${W}" y="${gy - 5}" text-anchor="end" style="stroke:var(--surface);stroke-width:3;paint-order:stroke">Objectif ${nf(gk)}${NB}kcal</text>`;
  return s + '</svg>';
}

function donut(parts) {
  let off = 0, s = `<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="Répartition de l'énergie" style="width:128px;height:128px;flex:none;transform:rotate(-90deg)"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--surface-2)" stroke-width="6"/>`;
  parts.forEach(([, col, v], i) => {
    s += `<circle class="arc" cx="21" cy="21" r="15.9155" fill="none" stroke="${col}" stroke-width="6" pathLength="100" stroke-dasharray="${Math.max(0, v - .6)} ${100 - Math.max(0, v - .6)}" stroke-dashoffset="${-off}" style="animation-delay:${i * 120}ms;stroke-linecap:butt"/>`;
    off += v;
  });
  return s + '</svg>';
}

function calendar(logged, T, gp, today) {
  const b = new Date(); b.setDate(1); b.setMonth(b.getMonth() + calOff);
  const y = b.getFullYear(), m = b.getMonth(), lead = (b.getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
  let s = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(l => `<span class="hd">${l}</span>`).join('') + '<span class="l0"></span>'.repeat(lead);
  for (let d = 1; d <= nd; d++) {
    const ds = day(new Date(y, m, d)), r = logged.has(ds) ? T(ds).p / gp : -1;
    const cl = r < 0 ? '' : r >= .9 ? 'l3' : r >= .5 ? 'l2' : 'l1';
    s += `<span class="${cl}${ds === today ? ' today' : ''}${ds > today ? ' fut' : ''}">${d}</span>`;
  }
  const title = b.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return `<div class="card"><div class="row" style="margin-bottom:12px"><button class="icon" data-cal="-1" aria-label="Mois précédent">‹</button><b class="grow center" style="font:600 17px var(--serif);text-transform:capitalize">${title}</b><button class="icon" data-cal="1" aria-label="Mois suivant" ${calOff >= 0 ? 'disabled style="opacity:.35"' : ''}>›</button></div>
<div class="cal">${s}</div>
<div class="legend"><span><i style="background:color-mix(in srgb,var(--p) 25%,var(--surface-2))"></i>moins de 50${NB}%</span><span><i style="background:color-mix(in srgb,var(--p) 55%,var(--surface-2))"></i>50 à 90${NB}%</span><span><i style="background:var(--p)"></i>90${NB}% et plus</span></div></div>`;
}

function weightSection(days, goal, draft) {
  const all = [...db.weight].sort((a, b) => a.day < b.day ? -1 : 1), today = days.at(-1);
  // Moyenne mobile exponentielle (alpha 0,1), comme la « tendance » de Hacker's Diet.
  const trend = {}; let t = null;
  for (const w of all) trend[w.day] = t = t == null ? w.kg : t + .1 * (w.kg - t);
  const mine = all.find(w => w.day === today);
  const last = all.at(-1);
  let h = `<div class="card"><div class="row"><input class="grow" data-w inputmode="decimal" autocomplete="off" placeholder="${last ? nw(last.kg) + NB + 'kg' : 'Poids du jour (kg)'}" value="${esc(draft ?? (mine ? nw(mine.kg) : ''))}" aria-label="Poids du jour en kilogrammes"><button class="btn sm" data-wsave>Enregistrer</button></div>`;

  const idx = new Map(days.map((d, i) => [d, i])), pts = all.filter(w => idx.has(w.day));
  if (pts.length < 2) h += `<p class="empty" style="padding:22px 6px">${all.length ? 'Ajoute une autre pesée dans cette période pour voir la courbe.' : 'Aucune pesée pour le moment.'}</p>`;
  else {
    const n = days.length, W = 340, H = 190, T0 = 12, B = H - 24, L = 34, st = (W - L) / n;
    const vals = pts.flatMap(w => [w.kg, trend[w.day]]);
    let lo = Math.min(...vals) - .3, hi = Math.max(...vals) + .3; if (hi - lo < 1) { const c = (hi + lo) / 2; lo = c - .5; hi = c + .5; }
    const X = i => L + (i + .5) * st, Y = v => B - (B - T0) * (v - lo) / (hi - lo);
    let s = `<svg class="chart" style="margin-top:14px" viewBox="0 0 ${W} ${H}" role="img" aria-label="Poids">`;
    for (const v of [lo, (lo + hi) / 2, hi]) s += `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="0" y="${Y(v) + 4}">${nw(v)}</text>`;
    s += xl(days.map(d => ({ d })), L, st, H - 6);
    s += `<path class="ln" pathLength="1" fill="none" stroke="var(--txt)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" d="${pts.map((w, i) => `${i ? 'L' : 'M'}${X(idx.get(w.day)).toFixed(1)} ${Y(trend[w.day]).toFixed(1)}`).join('')}"/>`;
    s += pts.map(w => `<circle class="ar" cx="${X(idx.get(w.day)).toFixed(1)}" cy="${Y(w.kg).toFixed(1)}" r="${n <= 30 ? 3 : 2}" fill="var(--mute)"/>`).join('');
    h += s + '</svg><div class="legend"><span><i style="background:var(--mute);border-radius:50%"></i>pesée</span><span><i style="background:var(--txt);height:3px;vertical-align:2px"></i>tendance lissée</span></div>';
  }

  // Pente par régression linéaire des valeurs de tendance sur les 14 derniers jours.
  const w14 = all.filter(w => w.day >= back(14)[0]);
  if (w14.length >= 2 && w14.at(-1).day !== w14[0].day) {
    const xs = w14.map(w => (D(w.day) - D(w14[0].day)) / 864e5), ys = w14.map(w => trend[w.day]);
    const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
    const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0) * 7;
    const pct = slope / ys.at(-1) * 100;
    let pill = '', note = '';
    const [lo, hi] = (MODES[goal] || MODES.keep).wk, gain = lo > 0;
    pill = pct < lo ? ['warn', goal === 'keep' ? 'Poids en baisse' : gain ? 'Prise trop lente' : 'Perte trop rapide'] : pct > hi ? ['warn', goal === 'keep' ? 'Poids en hausse' : gain ? 'Prise trop rapide' : 'Perte trop lente'] : ['good', 'Dans la cible'];
    note = `${MODES[goal]?.label || 'Maintien'} : cible de ${sg(lo, 2)} à ${sg(hi, 2)}${NB}% du poids par semaine (${goal === 'cut' ? 'Helms 2014, Garthe 2011' : goal === 'keep' ? 'variation normale' : goal === 'bulk' ? 'Iraki 2019, Helms 2023' : 'Iraki 2019'}).`;
    h += `<div style="margin-top:14px"><b class="num" style="font-size:18px">Tendance : ${sg(slope)}${NB}kg / semaine</b><div class="row" style="margin-top:6px;flex-wrap:wrap;gap:6px 10px">${pill ? `<span class="pill ${pill[0]}">${pill[1]}</span>` : ''}<span class="small">Poids lissé ${nw(ys.at(-1))}${NB}kg, ${sg(pct, 2)}${NB}% par semaine</span></div>${note ? `<div class="small" style="margin-top:4px">${note}</div>` : ''}</div>`;
  } else h += `<p class="small" style="margin:14px 2px 0">Tendance : il faut au moins deux pesées sur les 14 derniers jours.</p>`;

  if (all.length) h += `<div class="divide" style="margin-top:12px">${all.slice(-10).reverse().map(w => `<div class="row" style="padding:6px 0"><span class="grow small" style="font-size:14px">${esc(fmtDay(w.day))}</span><b class="num">${nw(w.kg)}${NB}kg</b><button class="x" data-del="${esc(w.day)}" aria-label="Supprimer la pesée du ${esc(fmtDay(w.day))}">${ICONS.close}</button></div>`).join('')}</div>`;
  return h + '</div>';
}

function draw(el) {
  const y0 = scrollY, g = S.goals, draft = el.querySelector('[data-w]')?.value;
  const head = `<style>${CSS}</style><h1>Analyse</h1><p class="sub">Ton évolution : poids, alimentation et entraînement.</p>`;
  if (!g) {
    el.innerHTML = `${head}<div class="card center" style="margin-top:18px"><h3>Renseigne ton profil</h3><p class="sub" style="margin-bottom:14px">Les statistiques se comparent à tes objectifs. Ils se calculent à partir de ton profil.</p><button class="btn sm" data-go>Ouvrir le profil</button></div>`;
    return;
  }
  const gp = g.p || 1, gk = g.kcal || 1, days = back(period), n = days.length, today = days[n - 1];
  const logged = new Set(db.meals.map(m => m.day)), cache = {}, T = d => cache[d] ??= dayTot(d);
  const rows = days.map(d => ({ d, t: T(d), on: logged.has(d) }));
  cur = rows; curGp = gp;
  const on = rows.filter(r => r.on), avg = k => on.length ? on.reduce((a, r) => a + r.t[k], 0) / on.length : 0;
  const hit = on.filter(r => r.t.p >= .9 * gp).length, any = on.length > 0;

  const met = d => logged.has(d) && T(d).p >= .9 * gp;
  let cs = 0; const dd = new Date(); if (!met(day(dd))) dd.setDate(dd.getDate() - 1);
  while (met(day(dd))) { cs++; dd.setDate(dd.getDate() - 1); }
  let best = 0, run = 0; const first = [...logged].sort()[0];
  if (first) for (const d = D(first); day(d) <= today; d.setDate(d.getDate() + 1)) { run = met(day(d)) ? run + 1 : 0; best = Math.max(best, run); }
  const water = days.filter(d => waterOn(d) > 0), wavg = water.length ? water.reduce((a, d) => a + waterOn(d), 0) / water.length : 0;

  const noData = `Aucun repas enregistré sur cette période.`;
  const st = (v, l) => `<div class="card stat"><b>${v}</b><span>${l}</span></div>`;
  let h = head + `<div class="seg" style="margin:14px 0 0">${[7, 30, 90].map(p => `<button data-p="${p}" class="${p === period ? 'on' : ''}">${p} jours</button>`).join('')}</div>`;

  h += `<h2>Vue d'ensemble</h2>` + (!any ? empty(noData) : `<div class="grid2">
${st(`${nf(avg('p'))}${NB}g`, `Protéines par jour, ${nf(avg('p') / gp * 100)}${NB}% de l'objectif`)}
${st(`${nf(avg('kcal'))}`, `kcal par jour, objectif ${nf(gk)}`)}
${st(`${hit}${NB}/${NB}${on.length}`, `jours à 90${NB}% de l'objectif protéines ou plus`)}
${st(`${cs}${NB}j`, `Série en cours`)}
${st(`${best}${NB}j`, `Meilleure série`)}
${st(wavg ? `${nf(wavg)}${NB}cl` : '–', wavg ? `Eau par jour, objectif ${nf(g.water * 100)}${NB}cl` : 'Eau par jour, aucune donnée')}
</div>`);

  h += `<h2>Protéines par jour</h2>` + (!any ? empty(noData) : `<div class="card">${barChart(rows, gp)}<p class="small" data-detail style="margin:10px 0 0;min-height:20px">Touche une barre pour voir le détail du jour.</p><p class="small" style="margin:4px 0 0">Barre pleine : 90${NB}% de l'objectif ou plus.</p></div>`);

  h += `<h2>Calories</h2>` + (!any ? empty(noData) : `<div class="card">${kcalChart(rows, gk)}</div>`);

  h += `<h2>Répartition de l'énergie</h2>`;
  const ep = avg('p') * 4, ec = avg('c') * 4, ef = avg('f') * 9, et = ep + ec + ef;
  if (!et) h += empty(noData);
  else {
    const parts = [['Protéines', 'var(--p)', ep / et * 100, avg('p')], ['Glucides', 'var(--c)', ec / et * 100, avg('c')], ['Lipides', 'var(--f)', ef / et * 100, avg('f')]];
    h += `<div class="card row" style="gap:20px">${donut(parts)}<div class="grow stack" style="--g:10px">${parts.map(([l, col, v, gr]) => `<div><div class="row" style="gap:0"><span class="dot" style="background:${col}"></span><span class="grow">${l}</span><b class="num">${nf(v)}${NB}%</b></div><div class="small" style="margin-left:14px">${nf(gr)}${NB}g par jour</div></div>`).join('')}</div></div>`;
  }

  h += `<h2>Calendrier</h2>` + calendar(logged, T, gp, today);

  h += `<h2>Poids</h2>` + weightSection(days, S.profile?.goal, draft);

  h += `<h2>Entraînement</h2>` + trainStats(period);

  // Repas de la période.
  const meals = db.meals.filter(m => m.day >= days[0] && m.day <= today);
  h += `<h2>Protéines par repas</h2>`;
  if (!meals.length) h += empty(noData);
  else {
    const by = Object.fromEntries(Object.keys(MEAL_TYPES).map(k => [k, []]));
    meals.forEach(m => (by[m.type] || by[mealType(m.ts)]).push(sum(m.items).p));
    const av = Object.fromEntries(Object.entries(by).map(([k, a]) => [k, a.length ? a.reduce((x, y) => x + y) / a.length : 0]));
    const top = Math.max(g.perMeal || 0, ...Object.values(av)) * 1.15 || 1;
    h += `<div class="card stack">${Object.entries(MEAL_TYPES).map(([k, l]) => `<div><div class="lbl" style="margin-top:0"><span>${l} · ${by[k].length} repas</span><b>${by[k].length ? nf(av[k]) + NB + 'g' : '–'}</b></div><div style="position:relative"><div class="bar"><i style="width:${av[k] / top * 100}%;background:var(--p)"></i></div>${g.perMeal ? `<span class="mk" style="left:calc(${g.perMeal / top * 100}% - 1px)"></span>` : ''}</div></div>`).join('')}${g.perMeal ? `<p class="small" style="margin:14px 0 0"><span class="dot" style="background:var(--txt);width:2px;height:10px;border-radius:1px;margin-right:8px;vertical-align:-1px"></span>Cible par repas : ${nf(g.perMeal)}${NB}g (Schoenfeld et Aragon 2018)</p>` : ''}</div>`;
  }

  h += `<h2>Aliments les plus riches en protéines</h2>`;
  const foods = {};
  for (const m of meals) for (const it of m.items) {
    const k = (it.name || '?').trim().toLowerCase(), f = foods[k] ??= { name: (it.name || '?').trim(), p: 0, k: 0 };
    f.p += itemTot(it).p; f.k++;
  }
  const list = Object.values(foods).sort((a, b) => b.p - a.p).slice(0, 8), tp = Object.values(foods).reduce((a, f) => a + f.p, 0);
  h += !list.length || !tp ? empty(noData) : `<div class="card divide">${list.map(f => `<div style="padding:10px 0"><div class="row"><span class="grow" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:600 15px var(--serif)">${esc(f.name[0].toUpperCase() + f.name.slice(1))}</span><span class="small">${nf(f.p)}${NB}g · ${nf(f.p / tp * 100)}${NB}%</span></div><div class="bar" style="margin-top:7px;height:4px"><i style="width:${f.p / list[0].p * 100}%;background:var(--p)"></i></div></div>`).join('')}</div>`;

  h += `<h2>Note des repas</h2>`;
  const sc = meals.map(m => mealScore(sum(m.items))?.score).filter(s => s != null);
  if (!sc.length) h += empty(noData);
  else {
    const av = sc.reduce((a, b) => a + b) / sc.length, gr = gradeOf(av), cnt = GRADES.map(([l]) => sc.filter(s => gradeOf(s)[0] === l).length);
    h += `<div class="card"><div class="row"><div class="grow"><b class="num" style="font-size:30px">${nf(av)}</b><span class="small"> / 100 en moyenne sur ${sc.length} repas</span></div><span class="pill ${gr[1]}">${gr[0]}</span></div><div class="stack" style="margin-top:6px">${GRADES.map(([l, col, op], i) => `<div><div class="lbl" style="margin:8px 0 5px"><span>${l}</span><b>${cnt[i]}</b></div><div class="bar"><i style="width:${cnt[i] / sc.length * 100}%;background:${col};opacity:${op}"></i></div></div>`).join('')}</div></div>`;
  }

  el.innerHTML = `<div class="st">${h}</div>`;
  scrollTo(0, y0);
}
