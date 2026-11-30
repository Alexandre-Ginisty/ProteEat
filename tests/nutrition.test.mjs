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

assert.equal(N.mealScore({ kcal: 0 }), null);
assert.ok(N.mealScore({ kcal: 600, p: 45, c: 60, f: 18, fib: 8, sug: 6 }).score >= 80);
assert.ok(N.mealScore({ kcal: 600, p: 5, c: 90, f: 25, fib: 1, sug: 60 }).score < 40);
console.log('ok');
