// Builds data/usda.json — USDA FoodData Central's free basic-food data, bundled so search needs no API key.
// Sources (public domain, US Government work):
//   Foundation Foods  — lab-analyzed whole foods
//   SR Legacy         — the classic ~7,800-food reference set
//   FNDDS (Survey)    — foods and mixed dishes "as eaten" (incl. generic fast food)
//
//   node scripts/build-usda-db.mjs                       # downloads all three (needs network)
//   node scripts/build-usda-db.mjs a.zip b.json ...      # or local .zip/.json files
//
// The GitHub Action "Food data" runs this and commits the result.
import { readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = 'https://fdc.nal.usda.gov/fdc-datasets/';
const FILES = (process.env.USDA_FILES || [
  'FoodData_Central_foundation_food_json_2026-10-29.zip',
  'FoodData_Central_sr_legacy_food_json_2018-04.zip',
  'FoodData_Central_survey_food_json_2024-10-31.zip',
].join(',')).split(',').map(s => s.trim()).filter(Boolean);
const OUT = process.env.OUT_FILE || 'data/usda.json';

async function fetchTo(url, path) {
  console.log('Downloading', url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status} for ${url}`);
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
}
function readJSONFrom(src) {
  if (src.endsWith('.json')) return JSON.parse(readFileSync(src, 'utf8'));
  const dir = mkdtempSync(join(tmpdir(), 'fdc-x-'));
  execFileSync('unzip', ['-o', '-q', src, '-d', dir]);
  const find = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { const r = find(p); if (r) return r; } else if (e.name.endsWith('.json')) return p; } return null; };
  const f = find(dir); if (!f) throw new Error('No .json inside ' + src);
  return JSON.parse(readFileSync(f, 'utf8'));
}

// FDC nutrient numbers (stable across datasets)
const NUM = { kcal: ['208'], kcalAtwater: ['958', '957'], p: ['203'], f: ['204'], c: ['205'], fiber: ['291'], na: ['307'], k: ['306'], ca: ['301'], fe: ['303'], vitd: ['328'] };
const r1 = (x) => Math.round(x * 10) / 10;

function nutrients(food) {
  const by = {};
  for (const n of food.foodNutrients || []) {
    const num = String((n.nutrient && n.nutrient.number) || n.number || '');
    const amt = +(n.amount ?? n.value);
    if (num && Number.isFinite(amt) && by[num] == null) by[num] = amt;
  }
  const get = (keys) => { for (const k of keys) if (by[k] != null) return by[k]; return null; };
  let kcal = get(NUM.kcal); if (kcal == null) kcal = get(NUM.kcalAtwater);
  const p = get(NUM.p) || 0, f = get(NUM.f) || 0, c = get(NUM.c) || 0;
  if (kcal == null) kcal = p * 4 + c * 4 + f * 9;
  return { kcal, p, f, c, fiber: get(NUM.fiber) || 0, na: get(NUM.na) || 0, k: get(NUM.k) || 0, ca: get(NUM.ca) || 0, fe: get(NUM.fe) || 0, vitd: get(NUM.vitd) || 0 };
}

/** First sensible household portion → [grams, label] ("1 cup, chopped", "1 medium") */
function portion(food) {
  for (const pt of food.foodPortions || []) {
    const g = +pt.gramWeight; if (!(g > 0 && g <= 2000)) continue;
    const unit = (pt.measureUnit && pt.measureUnit.name && pt.measureUnit.name !== 'undetermined') ? pt.measureUnit.name : '';
    const label = (pt.portionDescription && !/quantity not specified/i.test(pt.portionDescription)) ? pt.portionDescription
      : [pt.amount, unit, pt.modifier].filter(x => x != null && x !== '').join(' ');
    if (/quantity not specified/i.test(label)) continue;
    return [Math.round(g), String(label || `${Math.round(g)} g`).replace(/\s+/g, ' ').trim().slice(0, 24)];
  }
  return [100, '100 g'];
}

async function main() {
  const srcs = process.argv.slice(2);
  if (!srcs.length) {
    const dir = mkdtempSync(join(tmpdir(), 'fdc-'));
    for (const f of FILES) { const p = join(dir, f); await fetchTo(BASE + f, p); srcs.push(p); }
  }
  const rows = [], counts = {}, seen = new Set();
  for (const src of srcs) {
    if (!existsSync(src)) throw new Error('Not found: ' + src);
    const j = readJSONFrom(src);
    const [key, type] = j.FoundationFoods ? ['FoundationFoods', 'foundation'] : j.SRLegacyFoods ? ['SRLegacyFoods', 'sr'] : j.SurveyFoods ? ['SurveyFoods', 'survey'] : [null, null];
    if (!key) throw new Error('Unknown FDC file (keys: ' + Object.keys(j).join(', ') + ')');
    let n = 0;
    for (const food of j[key]) {
      const id = String(food.fdcId || '').replace(/\D/g, ''), name = String(food.description || '').trim().slice(0, 100);
      if (!id || !name) continue;
      const dup = type + '|' + name.toLowerCase();
      if (seen.has(dup)) continue; seen.add(dup);
      const x = nutrients(food);
      if (!(x.kcal > 0) && !(x.p + x.c + x.f > 0)) continue;
      const [srvG, srvLabel] = portion(food);
      rows.push([id, name, '', type, Math.round(x.kcal), r1(x.p), r1(x.c), r1(x.f), r1(x.fiber), Math.round(x.na), srvG, srvLabel,
        Math.round(x.k), Math.round(x.ca), r1(x.fe), r1(x.vitd)]);
      n++;
    }
    counts[type] = n;
  }
  mkdirSync('data', { recursive: true });
  writeFileSync(OUT, JSON.stringify({
    source: 'USDA', url: 'https://fdc.nal.usda.gov', license: 'Public domain (U.S. Government work)',
    built: new Date().toISOString().slice(0, 10), files: FILES,
    cols: ['id', 'name', 'alt', 'type', 'kcal', 'p', 'c', 'f', 'fiber', 'na_mg', 'srvG', 'srvLabel', 'k_mg', 'ca_mg', 'fe_mg', 'vitd_mcg'],
    rows,
  }));
  console.log(`Wrote ${OUT}: ${rows.length} foods ${JSON.stringify(counts)}, ${Math.round(readFileSync(OUT).length / 1024)} KB`);
}
main().catch(e => { console.error(e.message || e); process.exit(1); });
