// Table Ciqual (ANSES), calcul des objectifs et note des repas. Tout est local et sourcé.

let CIQ = null; // [{code, name, n (nom normalisé), per100}]
export async function ciqual() {
  if (CIQ) return CIQ;
  const j = await (await fetch('ciqual.json')).json();
  CIQ = j.f.map(([code, name, kcal, p, c, f, fib, sug]) => ({ code, name, n: norm(name), per100: { kcal, p, c, f, fib, sug } }));
  return CIQ;
}
export const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'a', 'au', 'aux', 'et', 'en', 'l', 'd', 'un', 'une', 'avec', 'sans']);
const stem = w => w.replace(/(es|s|x)$/, '');
const words = s => norm(s).split(' ').filter(w => w.length > 1 && !STOP.has(w)).map(stem);

// Classe les aliments Ciqual pour une requête : mots trouvés, en tête de nom, nom court.
export function search(list, q, n = 8) {
  const qw = words(q); if (!qw.length) return [];
  const out = [];
  for (const it of list) {
    if (it.per100.kcal == null && it.per100.p == null) continue; // ligne sans données
    const iw = words(it.name); let hit = 0;
    for (const w of qw) if (iw.some(x => x === w || (w.length > 3 && x.startsWith(w)))) hit++;
    if (!hit) continue;
    const s = hit / qw.length * 10 + (iw[0] === qw[0] ? 2 : 0) - iw.length * 0.15 - (it.per100.kcal == null ? 3 : 0);
    out.push({ it, s });
  }
  return out.sort((a, b) => b.s - a.s).slice(0, n).map(x => x.it);
}

// Valeurs complètes : Ciqual d'abord, les trous comblés par l'estimation IA.
export function merge(base, fallback) { const o = {}; for (const k of ['kcal', 'p', 'c', 'f', 'fib', 'sug']) o[k] = base?.[k] ?? fallback?.[k] ?? 0; return o; }

/* ---------- Objectifs ---------- */
export const PAL = [
  [1.4, 'Sédentaire', 'Travail assis, peu de marche'],
  [1.6, 'Peu actif', 'Debout ou marche une partie de la journée'],
  [1.75, 'Actif', 'Sport 3 à 5 fois par semaine'],
  [1.9, 'Très actif', 'Sport presque tous les jours ou travail physique'],
  [2.2, 'Athlète', 'Deux entraînements par jour'],
];
// Modes de l'objectif. kcal : facteur sur la dépense ; pkg : protéines en g/kg ; wk : variation de poids visée en % par semaine.
// Sèche : -20 %, perte de 0,5 à 1 %/sem (Helms 2014, Garthe 2011). Masse légère : +10 %, +0,25 à 0,5 %/sem (Iraki 2019).
// Masse intensive : +20 %, haut de la plage d'Iraki ; plus de gras pris pour peu de muscle en plus (Helms 2023).
export const MODES = {
  cut: { label: 'Sèche', kcal: 0.8, pkg: 2.2, wk: [-1, -0.5] },
  keep: { label: 'Maintien', kcal: 1, pkg: 1.6, wk: [-0.25, 0.25] },
  muscle: { label: 'Prise de masse légère', kcal: 1.1, pkg: 2.0, wk: [0.25, 0.5] },
  bulk: { label: 'Prise de masse intensive', kcal: 1.2, pkg: 2.0, wk: [0.5, 0.75] },
};
export const GOALS = Object.fromEntries(Object.entries(MODES).map(([k, m]) => [k, m.label]));
const mode = g => MODES[g] || MODES.keep;

export function computeGoals(pr) {
  const { sex, age, height, weight, pal, goal, trainDays, trainMin, meals } = pr;
  // Mifflin-St Jeor (1990) : métabolisme de base.
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'h' ? 5 : -161);
  const tdee = bmr * pal;
  const kcal = tdee * mode(goal).kcal;
  // Protéines (g/kg) : 1,6 au maintien actif (Morton 2018), 2,0 en prise de masse (ISSN 2017 : 1,4-2,0),
  // 2,2 en sèche (Helms 2014 : 2,3-3,1 g/kg de masse maigre). Maintien sédentaire : 1,0, au-dessus du minimum EFSA de 0,83.
  const pkg = goal === 'keep' && pal <= 1.4 ? 1.0 : mode(goal).pkg;
  const p = pkg * weight;
  const f = kcal * 0.27 / 9; // 27 % de l'énergie, dans la plage EFSA 20-35 %
  const c = Math.max(0, (kcal - p * 4 - f * 9) / 4);
  const fib = Math.max(25, kcal / 1000 * 14); // EFSA 25 g ; IOM 14 g pour 1000 kcal
  // Eau des boissons : EFSA 2010 (2,5 L d'eau totale homme, 2,0 L femme, environ 80 % bue)
  // + 0,5 L par heure d'entraînement (ACSM 2007 : 0,4 à 0,8 L/h).
  const water = (sex === 'h' ? 2.0 : 1.6) + 0.5 * (trainDays * trainMin / 60) / 7;
  return {
    bmr: Math.round(bmr), tdee: Math.round(tdee), kcal: Math.round(kcal), p: Math.round(p), pkg,
    c: Math.round(c), ckg: c / weight, f: Math.round(f), fib: Math.round(fib), water: Math.round(water * 10) / 10,
    perMeal: Math.round(0.4 * weight), meals, // Schoenfeld & Aragon 2018 : 0,4 g/kg par repas
    wk: mode(goal).wk, kgWeek: mode(goal).wk.map(x => Math.round(weight * x) / 100), // kg par semaine
  };
}

// Dépense d'une séance : MET × kg × heures (Compendium 2024). Les MET de chaque sport sont dans exercises.js.
// Déjà comptée dans le niveau d'activité du profil : affichée pour information, pas ajoutée à l'objectif.
export const sessionKcal = (met, min, kg) => Math.round(met * kg * min / 60);

/* ---------- Note d'un repas (0-100) ---------- */
// Part de l'énergie apportée par les protéines, fibres pour 1000 kcal, sucres et lipides dans les plages OMS / EFSA.
export function mealScore(t) {
  if (!t.kcal) return null;
  const pe = t.p * 4 / t.kcal, fe = t.f * 9 / t.kcal, se = t.sug * 4 / t.kcal, fib = t.fib / t.kcal * 1000;
  const parts = {
    p: 40 * Math.min(1, pe / 0.25),
    fib: 25 * Math.min(1, fib / 14),
    sug: 20 * (se <= 0.10 ? 1 : Math.max(0, 1 - (se - 0.10) / 0.15)),
    f: 15 * (fe >= 0.20 && fe <= 0.35 ? 1 : Math.max(0, 1 - Math.abs(fe - (fe < 0.2 ? 0.2 : 0.35)) / 0.15)),
  };
  const score = Math.round(parts.p + parts.fib + parts.sug + parts.f);
  const tips = [];
  if (pe < 0.2) tips.push('peu de protéines pour les calories');
  if (fib < 8) tips.push('peu de fibres, ajoute des légumes ou des légumineuses');
  if (se > 0.15) tips.push('beaucoup de sucres');
  if (fe > 0.40) tips.push('riche en graisses');
  return { score, parts, pe, fe, se, fib, tips, grade: score >= 80 ? ['Excellent', 'good'] : score >= 60 ? ['Bon', 'good'] : score >= 40 ? ['Moyen', 'warn'] : ['À améliorer', 'bad'] };
}

export const SOURCES = [
  ['Mifflin MD et al. (1990). Am J Clin Nutr 51:241-247. Équation du métabolisme de base.', 'https://pubmed.ncbi.nlm.nih.gov/2305711/'],
  ['FAO/OMS/UNU (2004). Human energy requirements. Niveaux d\'activité physique (PAL).', 'https://www.fao.org/4/y5686e/y5686e00.htm'],
  ['Jäger R et al. (2017). ISSN Position Stand: protein and exercise. JISSN 14:20.', 'https://doi.org/10.1186/s12970-017-0177-8'],
  ['Morton RW et al. (2018). Méta-analyse protéines et gain musculaire. Br J Sports Med 52:376-384.', 'https://doi.org/10.1136/bjsports-2017-097608'],
  ['Helms ER et al. (2014). Recommandations nutritionnelles en préparation physique. JISSN 11:20.', 'https://doi.org/10.1186/1550-2783-11-20'],
  ['Schoenfeld BJ, Aragon AA (2018). Protéines par repas. JISSN 15:10.', 'https://doi.org/10.1186/s12970-018-0215-1'],
  ['Iraki J et al. (2019). Nutrition des pratiquants de musculation hors compétition. Sports 7(7):154.', 'https://doi.org/10.3390/sports7070154'],
  ['EFSA (2012). Valeurs de référence pour les protéines. EFSA Journal 10(2):2557.', 'https://doi.org/10.2903/j.efsa.2012.2557'],
  ['EFSA (2010). Valeurs de référence pour les lipides. EFSA Journal 8(3):1461.', 'https://doi.org/10.2903/j.efsa.2010.1461'],
  ['EFSA (2010). Valeurs de référence pour l\'eau. EFSA Journal 8(3):1459.', 'https://doi.org/10.2903/j.efsa.2010.1459'],
  ['ACSM (2007). Exercise and fluid replacement. Med Sci Sports Exerc 39(2):377-390.', 'https://doi.org/10.1249/mss.0b013e31802ca597'],
  ['OMS (2015). Recommandation sur les apports en sucres.', 'https://www.who.int/publications/i/item/9789241549028'],
  ['Helms ER et al. (2023). Petit ou grand surplus calorique chez des pratiquants entraînés. Sports Med Open 9:102.', 'https://doi.org/10.1186/s40798-023-00651-y'],
  ['Slater GJ et al. (2019). Faut-il un surplus calorique pour maximiser l\'hypertrophie ? Front Nutr 6:131.', 'https://doi.org/10.3389/fnut.2019.00131'],
  ['Garthe I et al. (2011). Deux vitesses de perte de poids chez des athlètes. IJSNEM 21(2):97-104.', 'https://doi.org/10.1123/ijsnem.21.2.97'],
  ['Herrmann SD et al. (2024). Compendium 2024 des activités physiques. J Sport Health Sci 13(1):6-12.', 'https://doi.org/10.1016/j.jshs.2023.10.010'],
  ['ANSES. Table de composition nutritionnelle des aliments Ciqual 2025.', 'https://ciqual.anses.fr/'],
];

export const TRAIN_SOURCES = [
  ['Schoenfeld BJ et al. (2017). Volume hebdomadaire et gain musculaire. J Sports Sci 35(11):1073-1082.', 'https://doi.org/10.1080/02640414.2016.1210197'],
  ['Schoenfeld BJ et al. (2016). Fréquence d\'entraînement et hypertrophie. Sports Med 46(11):1689-1697.', 'https://doi.org/10.1007/s40279-016-0543-8'],
  ['Schoenfeld BJ et al. (2021). Charges et répétitions : de 6 à 30 répétitions proches de l\'échec. Sports 9(2):32.', 'https://doi.org/10.3390/sports9020032'],
  ['Schoenfeld BJ et al. (2016). Repos de 3 min contre 1 min entre les séries. J Strength Cond Res 30(7):1805-1812.', 'https://doi.org/10.1519/JSC.0000000000001272'],
  ['Refalo MC et al. (2023). Proximité de l\'échec et hypertrophie. Sports Med 53(3):649-665.', 'https://doi.org/10.1007/s40279-022-01784-y'],
  ['Maeo S et al. (2023). Triceps : extension au-dessus de la tête contre bras le long du corps. Eur J Sport Sci 23(7):1240-1250.', 'https://doi.org/10.1080/17461391.2022.2100279'],
  ['Maeo S et al. (2021). Ischios entraînés en position étirée. Med Sci Sports Exerc 53(4):825-837.', 'https://doi.org/10.1249/MSS.0000000000002523'],
  ['Simão R et al. (2012). Ordre des exercices. Sports Med 42(3):251-265.', 'https://doi.org/10.2165/11597240-000000000-00000'],
  ['Herrmann SD et al. (2024). Compendium 2024 des activités physiques (MET). J Sport Health Sci 13(1):6-12.', 'https://doi.org/10.1016/j.jshs.2023.10.010'],
];
