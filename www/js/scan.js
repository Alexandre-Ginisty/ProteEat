// Onglet Scanner : code-barres, fiche produit Open Food Facts, note ProteEat, additifs, allergènes, alternatives, historique.
import { S, db, save, saveSettings, day, r0, r1, esc, mealType, MEAL_TYPES, haptic, sheet, toast, ICONS } from './core.js';

const OFF = 'https://world.openfoodfacts.org/api/v2/product/';
const SEARCH = 'https://search.openfoodfacts.org/search';
const FIELDS = 'code,product_name,product_name_fr,brands,quantity,serving_quantity,image_front_url,image_front_small_url,nutriscore_grade,nutriscore_score,nova_group,ecoscore_grade,additives_tags,labels_tags,categories_tags,ingredients_analysis_tags,allergens_tags,traces_tags,nutriments';

// Additifs : code | nom | risque 0-3 | raison | source. Sources officielles seulement (EFSA, SCF, CIRC, ANSES, règlement UE).
// Risque 0 : aucun problème connu. 1 : limité. 2 : modéré. 3 : élevé.
const UE = 'Règl. UE 1333/2008';
const ADD = Object.fromEntries(`
E100|Curcumine|0|Colorant du curcuma, sans préoccupation aux doses autorisées.|EFSA 2014
E101|Riboflavine|0|Vitamine B2.|EFSA 2013
E102|Tartrazine|2|Peut nuire à l'attention et à l'activité des enfants, mention obligatoire sur l'étiquette.|EFSA 2009
E104|Jaune de quinoléine|2|Même alerte enfants que la tartrazine, dose journalière abaissée.|EFSA 2009
E110|Jaune orangé S|2|Même alerte enfants, dose journalière abaissée à 4 mg/kg.|EFSA 2009
E120|Carmin (cochenille)|1|Origine animale, allergies rares possibles.|EFSA 2015
E122|Azorubine|2|Alerte enfants (attention, activité), mention obligatoire.|EFSA 2009
E123|Amarante|2|Dose journalière très basse (0,15 mg/kg), usage très restreint en UE.|EFSA 2010
E124|Ponceau 4R|2|Alerte enfants (attention, activité), mention obligatoire.|EFSA 2009
E129|Rouge allura AC|2|Alerte enfants (attention, activité), mention obligatoire.|EFSA 2009
E131|Bleu patenté V|1|Réactions allergiques rares possibles.|EFSA 2013
E132|Indigotine|0|Pas de préoccupation aux doses autorisées.|EFSA 2014
E133|Bleu brillant FCF|1|Colorant de synthèse sans intérêt nutritionnel.|EFSA 2010
E140|Chlorophylles|0|Colorant végétal.|EFSA 2015
E141|Chlorophyllines cuivrées|0|Colorant végétal.|EFSA 2015
E150a|Caramel ordinaire|0|Pas de préoccupation aux doses autorisées.|EFSA 2011
E150b|Caramel de sulfite caustique|1|Procédé industriel, impuretés surveillées.|EFSA 2011
E150c|Caramel ammoniacal|1|Procédé industriel, impuretés surveillées.|EFSA 2011
E150d|Caramel au sulfite d'ammonium|2|Peut contenir du 4-MEI, cancérogène possible (groupe 2B).|CIRC 2013, EFSA 2011
E153|Carbone végétal|1|Données insuffisantes, impuretés (HAP).|EFSA 2012
E160a|Carotènes|0|Colorant naturel.|EFSA 2012
E160b|Rocou|1|Allergies possibles, dose journalière abaissée.|EFSA 2016
E160c|Extrait de paprika|0|Colorant naturel.|EFSA 2015
E160d|Lycopène|0|Colorant naturel.|EFSA 2010
E161b|Lutéine|0|Colorant naturel.|EFSA 2010
E162|Rouge de betterave|0|Colorant végétal.|EFSA 2015
E163|Anthocyanes|0|Colorant végétal.|EFSA 2013
E170|Carbonate de calcium|0|Sans risque connu.|EFSA 2011
E171|Dioxyde de titane|3|Interdit dans l'UE depuis 2022, génotoxicité non exclue.|EFSA 2021
E172|Oxydes de fer|0|Sans risque aux doses autorisées.|EFSA 2015
E200|Acide sorbique|0|Conservateur bien toléré.|EFSA 2015
E202|Sorbate de potassium|0|Conservateur bien toléré.|EFSA 2015
E210|Acide benzoïque|1|Peut former du benzène avec la vitamine C.|EFSA 2016
E211|Benzoate de sodium|2|Alerte enfants (hyperactivité), benzène possible avec la vitamine C.|EFSA 2016
E212|Benzoate de potassium|1|Peut former du benzène avec la vitamine C.|EFSA 2016
E220|Dioxyde de soufre|1|Sulfite : allergène, crises d'asthme possibles.|EFSA 2016
E221|Sulfite de sodium|1|Sulfite : allergène, crises d'asthme possibles.|EFSA 2016
E223|Disulfite de sodium|1|Sulfite : allergène, crises d'asthme possibles.|EFSA 2016
E224|Disulfite de potassium|1|Sulfite : allergène, crises d'asthme possibles.|EFSA 2016
E234|Nisine|0|Conservateur naturel.|EFSA 2017
E235|Natamycine|0|Conservateur de croûte de fromage.|EFSA 2009
E249|Nitrite de potassium|3|Liés au cancer colorectal dans la charcuterie, l'ANSES recommande d'en réduire l'usage.|ANSES 2022, CIRC 2010
E250|Nitrite de sodium|3|Liés au cancer colorectal dans la charcuterie, l'ANSES recommande d'en réduire l'usage.|ANSES 2022, CIRC 2010
E251|Nitrate de sodium|2|Se transforme en nitrites.|ANSES 2022
E252|Nitrate de potassium|2|Se transforme en nitrites.|ANSES 2022
E260|Acide acétique|0|Vinaigre.|${UE}
E270|Acide lactique|0|Sans risque connu.|${UE}
E280|Acide propionique|0|Conservateur de pain.|EFSA 2014
E282|Propionate de calcium|0|Conservateur de pain.|EFSA 2014
E300|Acide ascorbique|0|Vitamine C.|EFSA 2015
E301|Ascorbate de sodium|0|Vitamine C.|EFSA 2015
E306|Extrait riche en tocophérols|0|Vitamine E.|EFSA 2015
E307|Alpha-tocophérol|0|Vitamine E.|EFSA 2015
E310|Gallate de propyle|1|Dose journalière basse, données limitées.|EFSA 2014
E320|BHA|3|Cancérogène possible (groupe 2B), perturbateur endocrinien suspecté.|CIRC 1987, EFSA 2011
E321|BHT|2|Effets sur le foie et la thyroïde chez l'animal, dose journalière basse.|EFSA 2012
E322|Lécithines|0|Émulsifiant naturel (soja, tournesol).|EFSA 2017
E330|Acide citrique|0|Sans risque connu.|${UE}
E331|Citrates de sodium|0|Sans risque connu.|${UE}
E338|Acide phosphorique|1|Apport en phosphates déjà élevé, à limiter en cas de maladie rénale.|EFSA 2019
E339|Phosphates de sodium|1|Apport en phosphates déjà élevé, à limiter en cas de maladie rénale.|EFSA 2019
E340|Phosphates de potassium|1|Apport en phosphates déjà élevé, à limiter en cas de maladie rénale.|EFSA 2019
E341|Phosphates de calcium|1|Apport en phosphates déjà élevé, à limiter en cas de maladie rénale.|EFSA 2019
E385|EDTA calcique disodique|1|Capte les minéraux, dose limitée.|EFSA 2018
E401|Alginate de sodium|0|Épaississant d'algue.|EFSA 2017
E406|Agar-agar|0|Épaississant d'algue.|EFSA 2016
E407|Carraghénane|1|Effets intestinaux débattus, données insuffisantes.|EFSA 2018
E410|Gomme de caroube|0|Épaississant végétal.|EFSA 2017
E412|Gomme guar|0|Épaississant végétal.|EFSA 2017
E414|Gomme arabique|0|Épaississant végétal.|EFSA 2017
E415|Gomme xanthane|0|Épaississant, bien toléré.|EFSA 2017
E420|Sorbitol|1|Effet laxatif à forte dose, mention obligatoire.|${UE}
E421|Mannitol|1|Effet laxatif à forte dose, mention obligatoire.|${UE}
E422|Glycérol|0|Sans risque connu.|EFSA 2017
E433|Polysorbate 80|1|Émulsifiant, effets possibles sur le microbiote chez l'animal.|EFSA 2015
E440|Pectines|0|Épaississant de fruit.|EFSA 2017
E450|Diphosphates|1|Apport en phosphates déjà élevé, à limiter en cas de maladie rénale.|EFSA 2019
E451|Triphosphates|1|Apport en phosphates déjà élevé, à limiter en cas de maladie rénale.|EFSA 2019
E452|Polyphosphates|1|Apport en phosphates déjà élevé, à limiter en cas de maladie rénale.|EFSA 2019
E460|Cellulose|0|Fibre végétale.|EFSA 2018
E466|Carboxyméthylcellulose|1|Marqueur d'ultra-transformation, pas de risque établi aux doses autorisées.|EFSA 2018
E471|Mono et diglycérides d'acides gras|1|Marqueur d'ultra-transformation, lien possible avec le risque cardiovasculaire (cohorte).|EFSA 2017, Inserm 2024
E476|PGPR|1|Émulsifiant du chocolat, dose limitée.|EFSA 2017
E481|Stéaroyl-2-lactylate de sodium|0|Émulsifiant de boulangerie.|EFSA 2013
E500|Carbonates de sodium|0|Poudre à lever.|${UE}
E501|Carbonates de potassium|0|Sans risque connu.|${UE}
E551|Silice|1|Données insuffisantes sur les nanoparticules.|EFSA 2018
E553b|Talc|1|Données insuffisantes, impuretés possibles.|EFSA 2018
E621|Glutamate monosodique|1|Exhausteur de goût, dose journalière de groupe 30 mg/kg.|EFSA 2017
E627|Guanylate disodique|1|Exhausteur de goût, dose journalière de groupe.|EFSA 2018
E631|Inosinate disodique|1|Exhausteur de goût, dose journalière de groupe.|EFSA 2018
E635|Ribonucléotides disodiques|1|Exhausteur de goût, dose journalière de groupe.|EFSA 2018
E900|Diméthylpolysiloxane|0|Anti-mousse.|EFSA 2020
E903|Cire de carnauba|0|Agent d'enrobage.|${UE}
E950|Acésulfame K|1|Édulcorant intense, dose journalière 9 mg/kg.|SCF 2000
E951|Aspartame|2|Cancérogène possible (groupe 2B), dose journalière 40 mg/kg maintenue.|CIRC 2023, EFSA 2013
E952|Cyclamate|2|Dose journalière basse (7 mg/kg), facile à dépasser chez les gros consommateurs.|SCF 2000
E953|Isomalt|1|Effet laxatif à forte dose, mention obligatoire.|${UE}
E954|Saccharine|1|Édulcorant intense, dose journalière 5 mg/kg.|SCF 1995
E955|Sucralose|1|Édulcorant intense, dose journalière 15 mg/kg.|SCF 2000
E960|Glycosides de stéviol|0|Édulcorant d'origine végétale.|EFSA 2010
E965|Maltitol|1|Effet laxatif à forte dose, mention obligatoire.|${UE}
E966|Lactitol|1|Effet laxatif à forte dose, mention obligatoire.|${UE}
E967|Xylitol|1|Effet laxatif à forte dose, mention obligatoire.|${UE}
E968|Érythritol|0|Bien toléré, laxatif seulement à très forte dose.|EFSA 2015
E1422|Adipate d'amidon acétylé|0|Amidon modifié.|EFSA 2017
E1520|Propylène glycol|0|Sans risque aux doses autorisées.|EFSA 2018
`.trim().split('\n').map(l => { const [c, name, risk, why, src] = l.split('|'); return [c.toUpperCase(), { c, name, risk: +risk, why, src }]; }));

const RISK = [['Aucun risque connu', 'good'], ['Risque limité', 'warn'], ['Risque modéré', 'bad'], ['Risque élevé', 'bad']];

// « en:e150d » -> E150D, puis repli sur E150 si le code exact manque (ex. E160ai -> E160a).
function additive(tag) {
  const k = tag.replace(/^[a-z]{2}:/, '').toUpperCase(), m = k.match(/^E(\d+)([A-Z]*)/);
  const info = ADD[k] || (m && (ADD[`E${m[1]}${m[2].slice(0, 1)}`] || ADD[`E${m[1]}`]));
  return { code: k, info };
}

const ALLERGENS = [['en:gluten', 'Gluten'], ['en:crustaceans', 'Crustacés'], ['en:eggs', 'Œufs'], ['en:fish', 'Poisson'], ['en:peanuts', 'Arachides'], ['en:soybeans', 'Soja'], ['en:milk', 'Lait'],
  ['en:nuts', 'Fruits à coque'], ['en:celery', 'Céleri'], ['en:mustard', 'Moutarde'], ['en:sesame-seeds', 'Sésame'], ['en:sulphur-dioxide-and-sulphites', 'Sulfites'], ['en:lupin', 'Lupin'], ['en:molluscs', 'Mollusques']];
const ALLERGEN_NAME = Object.fromEntries(ALLERGENS);

// Palier d'une valeur pour 100 g. Seuils : repères des feux tricolores (FSA) et de la DGS pour sucres, graisses saturées, sel.
const lowIsGood = (lo, hi) => v => v <= lo ? ['Faible', 'good'] : v <= hi ? ['Modéré', 'warn'] : ['Élevé', 'bad'];
const highIsGood = (lo, hi) => v => v >= hi ? ['Riche', 'good'] : v >= lo ? ['Moyen', 'warn'] : ['Faible', ''];
const NUTRIENTS = [
  ['kcal', 'Énergie', 'kcal', lowIsGood(150, 400)], ['sug', 'Sucres', 'g', lowIsGood(5, 22.5)], ['sat', 'Graisses saturées', 'g', lowIsGood(1.5, 5)],
  ['salt', 'Sel', 'g', lowIsGood(0.3, 1.5)], ['fib', 'Fibres', 'g', highIsGood(1.5, 3)], ['p', 'Protéines', 'g', highIsGood(5, 10)],
  ['c', 'Glucides', 'g'], ['f', 'Lipides', 'g'],
];
const COLOR = { good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)', '': 'var(--mute)' };

// ---------- Note ProteEat ----------
const GRADE_PTS = { a: 100, b: 75, c: 50, d: 25, e: 0 };
function noteOf(P) {
  // Nutri-Score continu de -15 (meilleur) à 40 (pire), sinon la lettre.
  const nut = typeof P.nsScore === 'number' ? Math.min(100, Math.max(0, (40 - P.nsScore) / 55 * 100)) : GRADE_PTS[P.ns];
  if (nut == null) return null;
  const risks = P.additives.map(t => additive(t).info?.risk || 0);
  const worst = Math.max(0, ...risks), many = risks.filter(r => r > 0).length;
  const add = Math.max(0, [100, 75, 40, 0][worst] - 5 * Math.max(0, many - 1));
  return Math.round(0.6 * nut + 0.3 * add + (P.organic ? 10 : 0));
}
const tier = n => n == null ? ['Non noté', ''] : n >= 75 ? ['Excellent', 'good'] : n >= 50 ? ['Bon', 'good'] : n >= 25 ? ['Médiocre', 'warn'] : ['Mauvais', 'bad'];
const tierColor = n => COLOR[tier(n)[1]];

// ---------- Open Food Facts ----------
const brandOf = b => (Array.isArray(b) ? b : String(b || '').split(',')).map(x => x.trim().replace(/^[a-z]{2}:/, '')).filter(Boolean)[0] || '';
const validGrade = g => /^[a-e]$/.test(g) ? g : '';

function normalize(p) {
  const n = p.nutriments || {}, v = k => typeof n[k + '_100g'] === 'number' ? n[k + '_100g'] : null;
  const kcal = v('energy-kcal') ?? (v('energy') != null ? v('energy') / 4.184 : null);
  return {
    code: p.code, name: p.product_name_fr || p.product_name || 'Produit sans nom', brand: brandOf(p.brands), qty: p.quantity || '',
    img: p.image_front_url || p.image_front_small_url || '', thumb: p.image_front_small_url || p.image_front_url || '',
    ns: validGrade(p.nutriscore_grade), nsScore: p.nutriscore_score, nova: p.nova_group, eco: validGrade(p.ecoscore_grade),
    additives: p.additives_tags || [], organic: (p.labels_tags || []).includes('en:organic'), cats: p.categories_tags || [],
    analysis: p.ingredients_analysis_tags || [], allergens: p.allergens_tags || [], traces: p.traces_tags || [],
    serving: +p.serving_quantity > 0 ? +p.serving_quantity : 0,
    n: { kcal, p: v('proteins'), c: v('carbohydrates'), f: v('fat'), fib: v('fiber'), sug: v('sugars'), sat: v('saturated-fat'), salt: v('salt') },
  };
}

async function getJSON(url) {
  if (navigator.onLine === false) throw new Error('Pas de connexion internet. Vérifiez le réseau et réessayez.');
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (r.status === 404) return null;
    if (r.status === 429 || r.status === 503) throw new Error('Open Food Facts reçoit trop de demandes. Réessayez dans une minute.');
    if (!r.ok) throw new Error(`Open Food Facts ne répond pas (erreur ${r.status}).`);
    return await r.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Open Food Facts met trop de temps à répondre. Réessayez.');
    if (e instanceof TypeError) throw new Error('Connexion impossible à Open Food Facts. Vérifiez votre réseau.');
    throw e;
  } finally { clearTimeout(t); }
}

async function fetchProduct(code) {
  const j = await getJSON(`${OFF}${code}.json?fields=${FIELDS}`);
  if (!j || j.status === 0 || !j.product) throw new Error('Produit inconnu dans Open Food Facts. Vous pouvez l\'ajouter sur openfoodfacts.org.');
  return normalize({ code, ...j.product });
}

// EAN-8, UPC-A (12), EAN-13, GTIN-14. Un UPC-A est stocké avec un zéro devant.
function cleanEan(s) {
  const d = String(s).replace(/\D/g, '');
  return [8, 12, 13, 14].includes(d.length) ? (d.length === 12 ? '0' + d : d) : '';
}

// ---------- Scan natif ----------
async function nativeScan() {
  const cap = window.Capacitor, B = cap?.Plugins?.BarcodeScanner;
  if (!B) throw new Error('Le scan par caméra n\'est pas disponible ici. Saisissez le code à la main.');
  if (cap.getPlatform?.() === 'android') {
    if (!(await B.isGoogleBarcodeScannerModuleAvailable()).available) {
      toast('Installation du module de scan…');
      await new Promise(async (ok, ko) => {
        const h = await B.addListener('googleBarcodeScannerModuleInstallProgress', e => {
          if (e.state === 4) { h.remove(); ok(); } else if (e.state === 3 || e.state === 5) { h.remove(); ko(new Error('Le module de scan n\'a pas pu être installé.')); }
        });
        B.installGoogleBarcodeScannerModule().catch(ko);
      });
    }
  } else {
    const { camera } = await B.requestPermissions();
    if (camera !== 'granted' && camera !== 'limited') throw new Error('Accès à la caméra refusé. Autorisez-le dans les réglages ou saisissez le code.');
  }
  const { barcodes } = await B.scan({ formats: ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E'] });
  return barcodes?.find(b => b.rawValue)?.rawValue || '';
}

// ---------- Historique ----------
function remember(P, note) {
  db.scans = [{ code: P.code, name: P.name, brand: P.brand, img: P.thumb, note, ts: Date.now() }, ...db.scans.filter(s => s.code !== P.code)].slice(0, 200);
  save('scans');
  if (view?.isConnected) renderScan(view);
}

// ---------- Fiche produit ----------
const pill = (txt, cls = '') => `<span class="pill ${cls}">${esc(txt)}</span>`;
const dot = c => `<span class="dot" style="background:${COLOR[c]}"></span>`;
const NS_CLS = { a: 'good', b: 'good', c: 'warn', d: 'warn', e: 'bad' }, ECO_CLS = { a: 'good', b: 'good', c: 'warn', d: 'warn', e: 'bad', f: 'bad' }, NOVA_CLS = { 1: 'good', 2: 'good', 3: 'warn', 4: 'bad' };

function sheetHTML(P, note) {
  const [label, cls] = tier(note), n = P.n;
  const mine = [...P.allergens].filter(a => S.allergens.includes(a)), maybe = P.traces.filter(a => S.allergens.includes(a));
  const palm = P.analysis.includes('en:palm-oil') ? 'Contient de l\'huile de palme' : P.analysis.includes('en:palm-oil-free') ? 'Sans huile de palme' : '';
  const vegan = P.analysis.includes('en:vegan') ? 'Vegan' : P.analysis.includes('en:non-vegan') ? 'Non vegan' : P.analysis.includes('en:maybe-vegan') ? 'Peut-être vegan' : '';
  const veg = P.analysis.includes('en:vegetarian') ? 'Végétarien' : P.analysis.includes('en:non-vegetarian') ? 'Non végétarien' : P.analysis.includes('en:maybe-vegetarian') ? 'Peut-être végétarien' : '';
  const dens = n.p != null && n.kcal > 0 ? n.p / n.kcal * 100 : null;
  const [dl, dc] = dens == null ? ['', ''] : dens >= 10 ? ['Très riche en protéines', 'good'] : dens >= 5 ? ['Bonne source de protéines', 'good'] : dens >= 2.5 ? ['Protéines moyennes', 'warn'] : ['Peu de protéines', 'bad'];
  const adds = P.additives.map(additive);
  return `
  ${P.img ? `<img class="photo" src="${esc(P.img)}" alt="">` : ''}
  <h3 style="margin-top:14px">${esc(P.name)}</h3>
  <div class="small">${esc([P.brand, P.qty].filter(Boolean).join(' · '))}</div>
  ${mine.length || maybe.length ? `<div class="card stack" style="margin-top:14px;box-shadow:inset 0 0 0 2px var(--bad)">
    <b style="color:var(--bad)">Attention, allergènes de votre liste</b>
    <div>${mine.map(a => pill('Contient : ' + (ALLERGEN_NAME[a] || a), 'bad')).join(' ')} ${maybe.map(a => pill('Traces : ' + (ALLERGEN_NAME[a] || a), 'warn')).join(' ')}</div></div>` : ''}
  <div class="card row" style="margin-top:14px">
    <div class="score" style="background:${tierColor(note)}">${note ?? '–'}</div>
    <div class="grow"><b class="num" style="font-size:18px">Note ProteEat</b><div>${pill(label, cls)}</div>
      ${note == null ? '<div class="small">Nutri-Score absent, note impossible.</div>' : ''}</div>
  </div>
  <details style="margin:8px 4px"><summary>Comment la note est calculée</summary>
    <div class="prose small" style="margin-top:8px">
      <p>Note sur 100 = 60 % nutrition + 30 % additifs + 10 % bio.</p>
      <p>Nutrition : le score du Nutri-Score ramené sur 100 (meilleur score = 100, pire = 0), la lettre si le score manque.</p>
      <p>Additifs : 100 sans additif à risque. Le pire additif fixe le niveau (limité 75, modéré 40, élevé 0), puis moins 5 points par autre additif à risque.</p>
      <p>Bio : 100 si le produit a le label bio européen, sinon 0.</p>
      <p>Paliers : excellent à partir de 75, bon 50, médiocre 25, mauvais en dessous.</p></div></details>
  <div class="row" style="flex-wrap:wrap;gap:8px;margin:12px 0">
    ${P.ns ? pill('Nutri-Score ' + P.ns.toUpperCase(), NS_CLS[P.ns]) : ''}
    ${P.nova ? pill('NOVA ' + P.nova, NOVA_CLS[P.nova]) : ''}
    ${P.eco ? pill('Green-Score ' + P.eco.toUpperCase(), ECO_CLS[P.eco]) : ''}
    ${P.organic ? pill('Bio', 'good') : ''}
    ${palm ? pill(palm, palm.startsWith('Contient') ? 'warn' : 'good') : ''}${vegan ? pill(vegan) : ''}${veg ? pill(veg) : ''}
  </div>
  ${dens != null ? `<div class="card flat row"><div class="num" style="font-size:34px;font-weight:600;color:var(--p)">${r1(dens)}</div>
    <div class="grow"><b>g de protéines pour 100 kcal</b><div>${pill(dl, dc)}</div></div></div>` : ''}
  <h2>Pour 100 g</h2>
  <div class="card divide">${NUTRIENTS.map(([k, name, unit, f]) => {
    const v = n[k], l = v != null && f ? f(v) : null;
    return `<div class="row" style="padding:10px 0">${dot(l ? l[1] : '')}<span class="grow">${name}</span><b class="num">${v == null ? '–' : r1(v)} ${v == null ? '' : unit}</b>
      <span class="small" style="width:60px;text-align:right">${l ? l[0] : ''}</span></div>`;
  }).join('')}</div>
  <h2>Additifs</h2>
  ${adds.length ? `<div class="card divide">${adds.map(({ code, info }) => `<div style="padding:10px 0">
    <div class="row"><b class="grow">${esc(code)}${info ? ' · ' + esc(info.name) : ''}</b>${info ? pill(...RISK[info.risk]) : pill('Non évalué')}</div>
    ${info ? `<div class="small">${esc(info.why)} (${esc(info.src)})</div>` : '<div class="small">Cet additif n\'est pas dans la liste de ProteEat.</div>'}</div>`).join('')}</div>`
    : '<div class="card empty" style="padding:18px">Aucun additif déclaré.</div>'}
  <h2>Meilleures alternatives</h2>
  <div data-alts><div class="spin" style="margin:18px auto"></div></div>
  <div class="stack" style="margin-top:22px">
    <button class="btn" data-add>Ajouter à mon repas</button>
    <div class="row" data-box hidden><input type="number" inputmode="decimal" min="1" step="1" value="${r0(P.serving || 100)}" data-g aria-label="Grammes"><span>g</span>
      <button class="btn sm" data-ok>Valider</button></div>
  </div>`;
}

// Ajoute le produit au repas en cours (même jour, même moment) : pasta box puis gâteau finissent dans le même déjeuner.
function addToJournal(P, g) {
  const n = P.n, now = Date.now(), type = mealType(now);
  const item = { name: P.name, g, per100: { kcal: n.kcal || 0, p: n.p || 0, c: n.c || 0, f: n.f || 0, fib: n.fib || 0, sug: n.sug || 0 }, src: 'Open Food Facts', code: P.code };
  const meal = db.meals.filter(m => m.day === day() && m.type === type).sort((a, b) => b.ts - a.ts)[0];
  if (meal) meal.items.push(item);
  else db.meals.push({ ts: now, day: day(), type, name: P.name, thumb: P.thumb, items: [item] });
  save('meals'); haptic.success(); toast(`Ajouté au ${MEAL_TYPES[type].toLowerCase()}`); window.app?.refresh?.();
}

async function loadAlts(P, note, box) {
  try {
    if (note == null) throw 0;
    const tags = P.cats.filter(c => c.startsWith('en:')).slice(-3).reverse(); // du plus précis au plus large
    let best = [];
    for (const tag of tags) {
      const q = new URLSearchParams({ q: `categories:"${tag}" AND nutriscore_grade:(a OR b OR c OR d) AND NOT code:${P.code}`, sort_by: 'nutriscore_score', page_size: '20',
        fields: 'code,product_name,brands,image_front_small_url,nutriscore_grade,nutriscore_score,additives_tags,labels_tags' });
      const j = await getJSON(`${SEARCH}?${q}`);
      best = (j?.hits || []).filter(h => h.product_name).map(h => { const a = normalize({ ...h, brands: h.brands }); return { ...a, note: noteOf(a) }; })
        .filter(a => a.note > note).sort((a, b) => b.note - a.note).slice(0, 5);
      if (best.length >= 3 && j.count >= 30) break; // catégorie trop étroite : on élargit
    }
    box.innerHTML = best.length ? `<div class="card divide">${best.map(a => `<div class="meal" data-code="${esc(a.code)}" style="cursor:pointer">
      ${a.thumb ? `<img src="${esc(a.thumb)}" alt="" loading="lazy">` : '<div class="ph">?</div>'}
      <div class="grow"><div class="t">${esc(a.name)}</div><div class="m">${esc(a.brand)}</div></div>${pill(`${a.note} · ${tier(a.note)[0]}`, tier(a.note)[1])}</div>`).join('')}</div>`
      : `<div class="card empty" style="padding:18px">${note >= 75 ? 'Ce produit est déjà parmi les meilleurs de sa catégorie.' : 'Aucune meilleure alternative trouvée.'}</div>`;
    box.querySelectorAll('[data-code]').forEach(r => r.onclick = () => { haptic.light(); openProduct(r.dataset.code); });
  } catch (e) {
    box.innerHTML = `<div class="card empty" style="padding:18px">${note == null ? 'Sans note, pas de comparaison possible.' : esc(e.message || 'Alternatives indisponibles.')}</div>`;
  }
}

async function openProduct(code) {
  const s = sheet('<div class="spin"></div><p class="steps">Recherche du produit…</p>');
  try {
    const P = await fetchProduct(code), note = noteOf(P);
    haptic.success();
    s.body.innerHTML = sheetHTML(P, note);
    remember(P, note);
    loadAlts(P, note, s.body.querySelector('[data-alts]'));
    const box = s.body.querySelector('[data-box]'), add = s.body.querySelector('[data-add]');
    add.onclick = () => { add.hidden = true; box.hidden = false; box.querySelector('input').select(); };
    s.body.querySelector('[data-ok]').onclick = () => {
      const g = +box.querySelector('input').value;
      if (!(g > 0)) return toast('Indiquez une quantité en grammes', 'bad');
      addToJournal(P, g); s.close();
    };
  } catch (e) {
    haptic.error();
    s.body.innerHTML = `<p class="err">${esc(e.message)}</p>`;
  }
}

// ---------- Onglet ----------
let view;
export function renderScan(el) {
  view = el;
  const sc = db.scans, noted = sc.filter(s => typeof s.note === 'number');
  const avg = noted.length ? r0(noted.reduce((a, s) => a + s.note, 0) / noted.length) : null;
  const good = noted.length ? r0(noted.filter(s => s.note >= 50).length / noted.length * 100) : null;
  const keep = el.querySelector('#ean')?.value || '';
  el.innerHTML = `
  <button class="link back" data-back>${ICONS.right}Nutrition</button><h1>Scanner</h1><p class="sub">Note un produit en quelques secondes.</p>
  <button class="btn" id="scan"><span class="row" style="justify-content:center;gap:8px">${ICONS.scan}Scanner un code-barres</span></button>
  <form class="row" id="manual" style="margin-top:12px"><input id="ean" inputmode="numeric" placeholder="Ou saisissez le code (EAN)" value="${esc(keep)}"><button class="btn soft sm" style="white-space:nowrap">Chercher</button></form>
  <h2>Historique</h2>
  ${sc.length ? `<div class="card row" style="margin-bottom:12px">
    <div class="stat grow center"><b>${sc.length}</b><span>produits</span></div>
    <div class="stat grow center"><b>${avg ?? '–'}</b><span>note moyenne</span></div>
    <div class="stat grow center"><b>${good == null ? '–' : good + ' %'}</b><span>bon ou mieux</span></div></div>
  <div class="card divide">${sc.slice(0, 50).map(s => `<div class="meal" data-code="${esc(s.code)}" style="cursor:pointer">
    ${s.img ? `<img src="${esc(s.img)}" alt="" loading="lazy">` : `<div class="ph">${ICONS.scan}</div>`}
    <div class="grow"><div class="t">${esc(s.name)}</div><div class="m">${esc(s.brand || '')}</div></div>${pill(s.note == null ? 'Non noté' : `${s.note} · ${tier(s.note)[0]}`, tier(s.note)[1])}</div>`).join('')}</div>
  <button class="btn ghost sm" id="clear" style="margin-top:12px">Effacer l'historique</button>`
    : '<div class="card empty">Aucun produit scanné pour l\'instant.</div>'}
  <h2>Mes allergènes</h2>
  <div class="card"><p class="small" style="margin:0 0 10px">ProteEat vous prévient quand un produit en contient ou peut en contenir des traces.</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px">${ALLERGENS.map(([t, n]) => `<button class="pill ${S.allergens.includes(t) ? 'bad' : ''}" data-a="${t}" style="padding:8px 13px;font-size:13px">${n}</button>`).join('')}</div></div>`;

  const go = code => { const c = cleanEan(code); c ? openProduct(c) : (haptic.error(), toast('Code invalide : 8, 12, 13 ou 14 chiffres', 'bad')); };
  el.querySelector('#manual').onsubmit = e => { e.preventDefault(); go(el.querySelector('#ean').value); };
  el.querySelector('#scan').onclick = async () => {
    haptic.light();
    try { const c = await nativeScan(); if (c) go(c); }
    catch (e) { const m = String(e.message || e); if (!/cancel|annul/i.test(m)) { haptic.error(); toast(m, 'bad'); } }
  };
  el.querySelectorAll('[data-code]').forEach(r => r.onclick = () => { haptic.light(); openProduct(r.dataset.code); });
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    const t = b.dataset.a; S.allergens = S.allergens.includes(t) ? S.allergens.filter(x => x !== t) : [...S.allergens, t];
    saveSettings(); haptic.tap(); b.classList.toggle('bad');
  });
  el.querySelector('#clear')?.addEventListener('click', () => { db.scans = []; save('scans'); renderScan(el); });
  el.querySelector('[data-back]').onclick = () => { haptic.tap(); window.app.go('journal'); };
}
