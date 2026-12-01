// Vérifie les calculs locaux : recherche Ciqual, objectifs, note des repas. Lancer : node tests/nutrition.test.mjs
import fs from 'fs';
import assert from 'assert/strict';
const www = new URL('../www/', import.meta.url);
globalThis.fetch = async p => ({ json: async () => JSON.parse(fs.readFileSync(new URL(p, www))) });
const N = await import(new URL('js/nutrition.js', www));
const L = await N.ciqual();

assert.match(N.search(L, 'riz blanc cuit')[0].name, /^Riz blanc, cuit/);
assert.match(N.search(L, 'brocoli cuit vapeur')[0].name, /^Brocoli, cuit à la vapeur/);
assert.match(N.search(L, 'steak haché 5%')[0].name, /steak haché 5% MG/);
assert.equal(N.search(L, 'zzzz').length, 0);

const g = N.computeGoals({ sex: 'h', age: 25, height: 178, weight: 75, pal: 1.75, goal: 'muscle', trainDays: 4, trainMin: 75, meals: 4 });
assert.equal(g.bmr, 1743);            // Mifflin-St Jeor
assert.equal(g.p, 150);               // 2,0 g/kg en prise de muscle
assert.equal(g.kcal, Math.round(1742.5 * 1.75 * 1.1));
assert.equal(N.computeGoals({ ...g, sex: 'f', age: 30, height: 165, weight: 60, pal: 1.4, goal: 'keep', trainDays: 0, trainMin: 0 }).p, 60); // sédentaire : 1,0 g/kg

// Modes : sèche -20 %, masse légère +10 %, masse intensive +20 % ; cibles de poids hebdomadaires.
const base = { sex: 'h', age: 25, height: 178, weight: 80, pal: 1.75, trainDays: 4, trainMin: 75, meals: 4 };
const k = goal => N.computeGoals({ ...base, goal });
assert.equal(k('cut').kcal, Math.round(k('keep').tdee * 0.8));
assert.equal(k('bulk').kcal, Math.round(k('keep').tdee * 1.2));
assert.ok(k('bulk').kcal > k('muscle').kcal && k('muscle').kcal > k('keep').kcal);
assert.equal(k('cut').p, 176);                     // 2,2 g/kg
assert.deepEqual(k('muscle').kgWeek, [0.2, 0.4]);  // 0,25 à 0,5 % de 80 kg
assert.equal(k('unknown').kcal, k('keep').kcal);   // ancien objectif inconnu : maintien
assert.equal(N.sessionKcal(5.8, 60, 75), 435);     // MET × kg × h

// Programmes : chaque exercice existe, prescription cohérente.
const E = await import(new URL('js/exercises.js', www));
for (const p of [...E.PROGRAMS.home, ...E.PROGRAMS.gym]) for (const [id] of p.items) assert.ok(E.EX[id], id);
for (const p of E.PROGRAMS.home) for (const [id] of p.items) assert.notEqual(E.EX[id].place, 'gym', id); // rien de la salle à la maison
const pr = E.prescription(E.EX.tractions, { focus: 'force', level: 'mid' });
assert.deepEqual([pr.reps, pr.rest], [[3, 6], 210]);
assert.equal(E.prescription(E.EX.elev_lat, { focus: 'force' }).rest, 75); // l'isolation reste en hypertrophie

assert.equal(N.mealScore({ kcal: 0 }), null);
assert.ok(N.mealScore({ kcal: 600, p: 45, c: 60, f: 18, fib: 8, sug: 6 }).score >= 80);
assert.ok(N.mealScore({ kcal: 600, p: 5, c: 90, f: 25, fib: 1, sug: 60 }).score < 40);
console.log('ok');
