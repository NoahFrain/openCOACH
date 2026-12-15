// food-search.test.js — run with: node --test food-search.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const FS = require('./food-search.js');
const CHAINS = require('./data/chains.js');

const chain = FS.chainFoods(CHAINS);
// small stand-ins for the generated data files, same row layout
const on = FS.bundleFoods({ source: 'OpenNutrition', rows: [
  ['fd_1', 'Grilled Chicken Breast', 'chicken breast grilled', 'everyday', 165, 31, 0, 3.6, 0, 74, 100, '100 g'],
  ['fd_2', 'Banana', '', 'everyday', 89, 1.1, 22.8, 0.3, 2.6, 1, 118, '1 medium'],
  ['fd_3', 'Chipotle Chicken Burrito Bowl', '', 'restaurant', 120, 9, 12, 4, 2, 300, 450, '1 bowl'],
  ['fd_4', 'Scallops, grilled', '', 'prepared', 108, 15.3, 4, 2.9, 0, 300, 100, '100 g'],
] });
const usda = FS.bundleFoods({ source: 'USDA', rows: [
  ['171477', 'Chicken, broilers or fryers, breast, meat only, cooked, roasted', '', 'sr', 165, 31, 0, 3.6, 0, 74, 140, '1 cup', 256, 15, 1, 0.1],
  ['2346393', 'Rice, white, long grain, cooked', '', 'foundation', 134, 2.8, 29.6, 0.4, 0.4, 0, 158, '1 cup'],
  ['2705999', 'Chicken nuggets, from fast food', '', 'survey', 296, 15.3, 16.7, 18.8, 0, 0, 16, '1 nugget'],
] });
const idx = FS.catalogIndex(chain, on, usda);
const names = (q, n = 5) => FS.search(idx, q, { limit: n }).map(h => h.f.name);

test('normalizes chain spellings to one token', () => {
  for (const s of ['Chick-fil-A®', 'chick fil a', 'chickfila', 'Chik fil a', 'CFA']) assert.equal(FS.norm(s), 'chickfila', s);
  assert.equal(FS.norm("McDonald's"), 'mcdonalds');
  assert.equal(FS.norm('mc donalds big mac'), 'mcdonalds big mac');
  assert.deepEqual(FS.tokens('8 ct Grilled Nuggets w/ sauce'), ['8', 'ct', 'grilled', 'nugget', 'sauce']);
});

test('"chick fil a grilled" finds Chick-fil-A grilled nuggets first', () => {
  const top = names('chick fil a grilled');
  assert.match(top[0], /^Grilled Nuggets, 8 ct \(Chick-fil-A\)$/);
  assert.ok(top.every(n => /Chick-fil-A/.test(n)), top.join(' / '));
});

test('every query word must match before anything looser shows', () => {
  const top = names('chick fil a grilled nuggets', 10);
  assert.ok(top.slice(0, 3).every(n => /Grilled Nuggets/.test(n)), top.join(' / '));
  assert.ok(!top.includes('Scallops, grilled'));
});

test('typos, plurals and missing hyphens still match', () => {
  assert.match(names('chikfila grilld nugget')[0], /Grilled Nuggets/);
  assert.match(names('waffle fry large')[0], /Waffle Potato Fries, large/);
  assert.match(names('cfa sauce')[0], /Chick-fil-A Sauce/);
});

test('bundled USDA basics are searchable with no key', () => {
  assert.match(names('chicken breast roasted')[0], /breast/i);
  assert.equal(names('white rice cooked')[0], 'Rice, white, long grain, cooked');
  const rice = usda.find(f => f.id === 'usda_2346393');
  assert.equal(rice.source, 'USDA');
  assert.equal(rice.srvG, 158);
  const ch = usda.find(f => f.id === 'usda_171477');
  assert.equal(ch.k, 256); assert.equal(ch.ca, 15);
});

test('chain rows convert per-serving facts to per-100 g that round-trip', () => {
  const g = chain.find(f => f.name === 'Grilled Nuggets, 8 ct (Chick-fil-A)');
  assert.equal(g.srvG, 95);
  assert.ok(Math.abs(g.kcal * g.srvG / 100 - 130) < 1);
  assert.ok(Math.abs(g.p * g.srvG / 100 - 25) < 0.2);
  assert.equal(new Set(chain.map(f => f.id)).size, chain.length, 'chain ids unique');
  for (const f of chain) assert.ok(f.srvG > 0 && Number.isFinite(f.kcal), f.name);
});

test('boosts lift the user\'s own foods, empty queries return nothing', () => {
  const lib = FS.makeIndex([{ id: 'a', name: 'Chicken Breast (my recipe)' }, { id: 'b', name: 'Chicken Breast' }], { boost: (f) => (f.id === 'a' ? 10 : 0) });
  assert.equal(FS.search(lib, 'chicken breast')[0].f.id, 'a');
  assert.deepEqual(FS.search(idx, '   '), []);
  assert.deepEqual(FS.search(idx, 'the and with'), []);
});

test('a bare chain name lists that chain\'s menu first, most-ordered items on top', () => {
  const ix = FS.catalogIndex(chain, FS.bundleFoods({ source: 'OpenNutrition', rows: [
    ['fd_9', 'Chipotle Mayo', '', 'everyday', 680, 1, 2, 75, 0, 600, 15, '1 tbsp'],
    ['fd_10', 'Chipotle Peppers in Adobo', '', 'everyday', 50, 2, 9, 1, 4, 900, 28, '1 oz'],
  ] }));
  const top = FS.search(ix, 'chipotle', { limit: 6 }).map(h => h.f.name);
  assert.ok(top.slice(0, 4).every(n => /\(Chipotle\)$/.test(n)), top.join(' / '));
  assert.match(top[0], /^Chicken Burrito Bowl/);
  assert.equal(FS.norm('Chipotle Mexican Grill'), 'chipotle');
});

test('"chipotle chicken" and "chipotle steak bowl" find the menu items', () => {
  assert.ok(/\(Chipotle\)$/.test(names('chipotle chicken')[0]), names('chipotle chicken').join(' / '));
  assert.match(names('chipotle steak bowl')[0], /^Steak Burrito Bowl/);
  assert.match(names('chipotle guac')[0], /^Guacamole/);
});

test('everyday staples outrank obscure entries on a generic word', () => {
  const ix = FS.catalogIndex(FS.bundleFoods({ source: 'OpenNutrition', rows: [
    ['c1', 'Chicken Liver Pate', '', 'prepared', 200, 10, 3, 16, 0, 500, 30, '2 tbsp'],
    ['c2', 'Chicken Breast', '', 'everyday', 165, 31, 0, 3.6, 0, 74, 100, '100 g'],
    ['c3', 'Chicken Gizzards', '', 'everyday', 150, 30, 0, 3, 0, 60, 100, '100 g'],
  ] }));
  assert.equal(FS.search(ix, 'chicken')[0].f.name, 'Chicken Breast');
});

test('with no chain named, a plain staple beats chain menu items', () => {
  const top = FS.search(idx, 'chicken', { limit: 3 })[0].f;
  assert.notEqual(top.source, 'Menu', top.name);
  assert.equal(names('chicken breast')[0], 'Grilled Chicken Breast');
});
