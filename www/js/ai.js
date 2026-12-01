// Appels à Gemini : analyse de photo en plusieurs étapes, correction, bilan, idées. Compte le quota gratuit.
import { S, db, r0, day } from './core.js';
import { ciqual, search, merge, MODES } from './nutrition.js';

// Quota gratuit relevé dans AI Studio (Google ne le publie pas) : ~500/jour en Flash-Lite, ~20 en Flash.
// Flash-Lite d'abord : testé sur une assiette réelle en 3 s contre 12 s pour Flash, précision proche (bioRxiv 2026, Nutrition5k).
export const MODELS = [
  ['gemini-3.5-flash-lite', 500], ['gemini-flash-lite-latest', 500], ['gemini-3.1-flash-lite', 500],
  ['gemini-3.8-flash', 20], ['gemini-3-flash-preview', 20], ['gemini-3.5-flash', 20],
];
// Le quota repart à minuit, heure du Pacifique.
const qDay = () => new Date().toLocaleDateString('sv', { timeZone: 'America/Los_Angeles' });
function quota() { const q = JSON.parse(localStorage.quota2 || '{}'); return q.day === qDay() ? q : { day: qDay(), used: {}, out: {} }; }
const setQuota = q => localStorage.quota2 = JSON.stringify(q);
export function quotaInfo() {
  const q = quota();
  const rows = MODELS.map(([m, lim]) => ({ m, lim, used: q.used[m] || 0, out: !!q.out[m] }));
  const left = rows.reduce((a, r) => a + (r.out ? 0 : Math.max(0, r.lim - r.used)), 0);
  return { rows, left, used: rows.reduce((a, r) => a + r.used, 0) };
}

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT = 30000; // un modèle saturé peut mettre plus d'une minute à répondre « occupé »
const busy = {};       // modèles saturés, évités 10 minutes
const withTimeout = p => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('timeout')), TIMEOUT))]);

// Vérifie la clé sans consommer de quota (liste des modèles).
export async function checkKey(key) {
  let r;
  try { r = await withTimeout(fetch(`${API}?pageSize=1`, { headers: { 'x-goog-api-key': key } })); }
  catch { throw new Error('Pas de connexion à Internet.'); }
  if (!r.ok) throw new Error('Clé refusée par Google. Recopie-la depuis aistudio.google.com/apikey.');
}

async function call(parts, { schema, temp = 0.2, onStep } = {}) {
  if (!S.key) throw new Error('Ajoute ta clé Gemini dans Profil.');
  const body = { contents: [{ parts }], generationConfig: { temperature: temp, ...(schema && { responseMimeType: 'application/json', responseSchema: schema }) } };
  const t0 = Date.now();
  let last = '';
  for (const [model] of MODELS) {
    if (quota().out[model] || busy[model] > Date.now()) continue;
    const name = model.replace('gemini-', '').replace(/-/g, ' ');
    const tick = setInterval(() => onStep?.(`${name} · ${Math.round((Date.now() - t0) / 1000)} s (30 s max par modèle)`), 1000);
    onStep?.(`${name} · ${Math.round((Date.now() - t0) / 1000)} s`);
    let r, j;
    try {
      r = await withTimeout(fetch(`${API}/${model}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': S.key }, body: JSON.stringify(body) }));
      j = await r.json().catch(() => ({}));
    } catch (e) {
      clearInterval(tick);
      if (e.message !== 'timeout') throw new Error('Pas de connexion à Internet.');
      busy[model] = Date.now() + 6e5; last = `${model} trop lent`; continue;
    }
    clearInterval(tick);
    if (r.ok) {
      const q = quota(); q.used[model] = (q.used[model] || 0) + 1; setQuota(q);
      const text = j.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text).join('') || '';
      if (!schema) return { model, text };
      try { return { model, text, data: JSON.parse(text || '{}') }; }
      catch { last = 'réponse incomplète'; continue; } // réponse coupée : modèle suivant
    }
    last = j.error?.message || `erreur ${r.status}`;
    if (r.status === 429) { const q = quota(); q.out[model] = 1; setQuota(q); continue; } // quota du jour épuisé
    if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error(r.status !== 400 || /API key/i.test(last) ? 'Clé Gemini refusée. Vérifie-la dans Profil.' : last);
    if (r.status >= 500) busy[model] = Date.now() + 6e5; // saturé : modèle suivant tout de suite
    // 404 : modèle absent, on passe au suivant
  }
  throw new Error('Tous les modèles sont saturés ou à court de quota. Réessaie dans quelques minutes. ' + last);
}

/* ---------- Analyse d'une photo ---------- */
const PROMPT = `Tu es diététicien du sport. Analyse la photo de ce repas avec une méthode de mesure, pas une impression.

Méthode, à suivre dans l'ordre :
1. Échelle. Repère un objet de référence (assiette plate ≈ 26-27 cm, assiette creuse ≈ 22 cm, bol ≈ 15 cm, fourchette ≈ 19 cm, couteau ≈ 22 cm, cuillère à soupe ≈ 17 cm, canette 33 cl ≈ 12 cm de haut, main adulte ≈ 9 cm de large). Donne le diamètre estimé de l'assiette.
2. Pour chaque composant visible, estime sa surface (cm²) puis son épaisseur moyenne (cm), donc son volume (ml). Convertis en grammes avec une densité réaliste de l'aliment tel que servi (riz cuit ≈ 0,8 g/ml en tas, pâtes cuites ≈ 0,6, légumes vapeur ≈ 0,4-0,6, viande ≈ 1,05, purée ≈ 1,0, salade ≈ 0,1-0,2). Pour les pièces entières (œuf, fruit, filet, pilon), utilise le poids unitaire standard.
3. Les grammes sont toujours la partie mangée : sans os, sans noyau, sans peau non consommée.
4. Ajoute ce qu'on ne voit pas mais qui est presque toujours là : matière grasse de cuisson (huile, beurre), sauce, assaisonnement. Mets-les comme aliments séparés avec hidden = true et une confiance plus basse.
5. Donne une fourchette basse-haute réaliste pour chaque poids.
6. Pour chaque aliment, écris une requête courte pour la table française Ciqual : nom générique + état (ex. « poulet filet grillé », « riz blanc cuit », « brocoli cuit vapeur », « patate douce cuite », « huile d'olive »).
7. Donne aussi tes valeurs pour 100 g (tel que servi), utilisées seulement si la table n'a pas l'aliment.

Noms en français, courts. Confiance entre 0 et 1. Le champ why explique en une phrase le calcul du poids (ex. « 12 × 8 cm, 2 cm d'épaisseur ≈ 190 ml × 1,05 »).`;

const SCHEMA = { type: 'OBJECT', properties: {
  dish: { type: 'STRING' }, plate_cm: { type: 'NUMBER' },
  items: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    name: { type: 'STRING' }, ciqual: { type: 'STRING' },
    grams: { type: 'NUMBER' }, grams_min: { type: 'NUMBER' }, grams_max: { type: 'NUMBER' },
    confidence: { type: 'NUMBER' }, hidden: { type: 'BOOLEAN' }, why: { type: 'STRING' },
    kcal_100g: { type: 'NUMBER' }, protein_100g: { type: 'NUMBER' }, carbs_100g: { type: 'NUMBER' }, fat_100g: { type: 'NUMBER' }, fiber_100g: { type: 'NUMBER' }, sugars_100g: { type: 'NUMBER' } },
    required: ['name', 'ciqual', 'grams', 'grams_min', 'grams_max', 'confidence', 'why', 'kcal_100g', 'protein_100g', 'carbs_100g', 'fat_100g'] } } },
  required: ['dish', 'items'] };

// Étape 2, locale : chaque aliment est relié à la table Ciqual de l'ANSES. Les valeurs IA ne servent qu'en secours.
export async function toItems(raw) {
  const list = await ciqual();
  return raw.map(i => {
    const ai = { kcal: i.kcal_100g, p: i.protein_100g, c: i.carbs_100g, f: i.fat_100g, fib: i.fiber_100g, sug: i.sugars_100g };
    const cands = search(list, i.ciqual || i.name, 6);
    const best = cands[0];
    return {
      name: i.name, g: r0(i.grams), min: r0(i.grams_min), max: r0(i.grams_max), conf: i.confidence, hidden: !!i.hidden, why: i.why,
      q: i.ciqual, ai, cands: cands.map(c => c.code),
      ...(best ? { code: best.code, src: best.name, per100: merge(best.per100, ai) } : { src: null, per100: merge(ai) }),
    };
  });
}

export async function analyzePhoto(dataUrl, { onStep, previous, correction } = {}) {
  const parts = [{ text: PROMPT }];
  if (previous) parts.push({ text: `Analyse précédente, déjà corrigée à la main par l'utilisateur (ses grammes et ses noms sont fiables, garde-les sauf si sa remarque dit autre chose) :\n${JSON.stringify(previous.map(i => ({ name: i.name, grams: i.g })))}\nRemarque de l'utilisateur, prioritaire : ${correction || '(aucune)'}\nRefais l'analyse complète en tenant compte de tout ça.` });
  parts.push({ inline_data: { mime_type: 'image/jpeg', data: dataUrl.split(',')[1] } });
  onStep?.('Mesure des portions…');
  const res = await call(parts, { schema: SCHEMA, onStep });
  onStep?.('Calcul avec la table Ciqual…');
  return { model: res.model, dish: res.data.dish || 'Repas', plate: res.data.plate_cm, items: await toItems(res.data.items || []) };
}

// Saisie par texte (« 200 g de poulet et un bol de riz ») : même chaîne, sans photo, quota Flash-Lite.
export async function analyzeText(text, onStep) {
  const res = await call([{ text: `${PROMPT.split('Méthode')[0]}L'utilisateur décrit son repas en texte. Déduis chaque aliment et son poids (portions standard françaises si non précisé : bol de riz cuit 150 g, assiette de pâtes cuites 200 g, œuf 50 g, yaourt 125 g, tranche de pain 30 g, cuillère à soupe d'huile 10 g). Applique les points 3, 4, 6 et 7 de la méthode : grammes de la partie mangée, matière grasse cachée, requête Ciqual, valeurs pour 100 g.\nRepas : ${text}` }], { schema: SCHEMA, onStep });
  return { model: res.model, dish: res.data.dish || 'Repas', items: await toItems(res.data.items || []) };
}

/* ---------- Bilan du soir et idées de repas ---------- */
// Contexte commun : objectif, préférences, sport du jour.
const context = () => {
  const p = S.profile, t = db.sessions.filter(s => s.day === day());
  return `Objectif de l'utilisateur : ${(MODES[p.goal] || MODES.keep).label.toLowerCase()}.${p.diet ? ` Préférences alimentaires : ${p.diet}.` : ''} Sport aujourd'hui : ${t.length ? t.map(s => `${s.title} ${Math.round(s.min)} min`).join(', ') : 'aucun'}.`;
};
const fmt = t => `${r0(t.kcal)} kcal, ${r0(t.p)} g protéines, ${r0(t.c)} g glucides, ${r0(t.f)} g lipides, ${r0(t.fib)} g fibres`;

export async function eveningReview({ tot, goals, meals, water, waterGoal }) {
  const list = meals.map(m => `- ${m.name} : ${m.items.map(i => `${i.name} ${i.g} g`).join(', ')}`).join('\n');
  const res = await call([{ text: `Tu es diététicien du sport. Fais le bilan de la journée de l'utilisateur, en français, en 4 à 6 phrases courtes, tutoiement, ton direct et bienveillant, sans titre ni liste ni emoji.
Dis ce qui va, ce qui manque (chiffres à l'appui), et donne une action concrète pour demain (un aliment, une quantité, un moment).
${context()}
Objectifs : ${fmt(goals)}, eau ${waterGoal} L.
Réalisé : ${fmt(tot)}, eau ${water} L.
Repas :\n${list || '(aucun repas noté)'}` }], { temp: 0.6 });
  return res.text.trim();
}

const IDEAS = { type: 'ARRAY', items: { type: 'OBJECT', properties: {
  title: { type: 'STRING' }, how: { type: 'STRING' }, minutes: { type: 'NUMBER' },
  items: { type: 'ARRAY', items: { type: 'OBJECT', properties: { name: { type: 'STRING' }, ciqual: { type: 'STRING' }, grams: { type: 'NUMBER' } }, required: ['name', 'ciqual', 'grams'] } } },
  required: ['title', 'how', 'items'] } };

export async function mealIdeas({ left, pantry, moment }) {
  const res = await call([{ text: `Propose 3 idées de ${moment} simples et bonnes pour atteindre ces apports restants : ${fmt(left)}. Priorité aux protéines. ${context()}
${pantry ? `Utilise surtout ce que l'utilisateur a chez lui : ${pantry}.` : 'Ingrédients courants en France.'}
Pour chaque idée : un titre court, la préparation en 1 ou 2 phrases, le temps en minutes, et les ingrédients en grammes (partie mangée, cuite si cuite) avec une requête Ciqual (nom générique + état).` }], { schema: IDEAS, temp: 0.7 });
  const list = await ciqual();
  return res.data.map(idea => {
    const items = idea.items.map(i => { const b = search(list, i.ciqual || i.name, 1)[0]; return { name: i.name, g: r0(i.grams), code: b?.code, src: b?.name, per100: merge(b?.per100) }; });
    return { ...idea, items };
  });
}
