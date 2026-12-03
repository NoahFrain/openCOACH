// Builds data/opennutrition.json — the bundled, keyless food catalog — from the OpenNutrition dataset.
// Keeps everyday, prepared and restaurant foods (grocery barcodes are covered live by Open Food Facts),
// and only what the app shows: name, alternate names, per-100 g macros, fiber, sodium, one serving.
//
//   node scripts/build-food-db.mjs                     # downloads the dataset (needs network)
//   node scripts/build-food-db.mjs path/to/file.zip    # or a local .zip / opennutrition_foods.tsv
//
// The GitHub Action "Food data" runs this and commits the result.
// License: OpenNutrition is ODbL 1.0 (contents DbCL 1.0). Credit "OpenNutrition" (https://www.opennutrition.app)
// wherever its data shows, and keep this derived database open under the same terms.
import { readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DATASET_URL = process.env.OPENNUTRITION_URL || 'https://downloads.opennutrition.app/opennutrition-dataset-2025.1.zip';
const OUT = process.env.OUT_FILE || 'data/opennutrition.json';
const KEEP_TYPES = new Set(['everyday', 'prepared', 'restaurant']);

async function getTSV(arg) {
  let src = arg;
  if (!src) {
    const dir = mkdtempSync(join(tmpdir(), 'on-'));
    src = join(dir, 'dataset.zip');
    console.log('Downloading', DATASET_URL);
    const res = await fetch(DATASET_URL);
    if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
    writeFileSync(src, Buffer.from(await res.arrayBuffer()));
  }
  if (!existsSync(src)) throw new Error('Not found: ' + src);
  if (src.endsWith('.tsv')) return readFileSync(src, 'utf8');
  const dir = mkdtempSync(join(tmpdir(), 'on-x-'));
  execFileSync('unzip', ['-o', '-q', src, '-d', dir]);
  const find = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { const r = find(p); if (r) return r; } else if (e.name.endsWith('.tsv')) return p; } return null; };
  const tsv = find(dir);
  if (!tsv) throw new Error('No .tsv inside ' + src);
  console.log('Using', tsv);
  return readFileSync(tsv, 'utf8');
}

const json = (s) => { if (!s) return null; try { return JSON.parse(s); } catch { return null; } };
const num = (v) => { const n = typeof v === 'object' && v ? +(v.value ?? v.quantity ?? v.amount) : +v; return Number.isFinite(n) ? n : 0; };
const r1 = (x) => Math.round(x * 10) / 10;
const pick = (obj, ...keys) => { for (const k of keys) if (obj && obj[k] != null) return num(obj[k]); return 0; };

/** Grams for one serving, and a short label, from OpenNutrition's serving object (shape varies by food). */
function serving(s) {
  if (!s || typeof s !== 'object') return [0, ''];
  let grams = 0, label = '';
  const metric = s.metric || s.weight || null;
  if (metric && /^(g|ml)$/i.test(String(metric.unit || 'g'))) grams = num(metric.quantity ?? metric.value ?? metric.amount);
  const common = s.common || s.household || null;
  if (common && (common.unit || common.quantity)) label = `${common.quantity ?? ''} ${common.unit ?? ''}`.replace(/\s+/g, ' ').trim();
  if (!grams) { // look one level down for any {unit:"g", quantity}
    for (const v of Object.values(s)) if (v && typeof v === 'object' && /^g$/i.test(String(v.unit || '')) && num(v.quantity) > 0) { grams = num(v.quantity); break; }
  }
  if (!(grams > 0 && grams <= 2000)) grams = 0;
  return [Math.round(grams), label.slice(0, 24)];
}

async function main() {
  const tsv = await getTSV(process.argv[2]);
  const lines = tsv.split(/\r?\n/);
  const head = lines[0].split('\t');
  const col = (n) => head.indexOf(n);
  const I = { id: col('id'), name: col('name'), alt: col('alternate_names'), type: col('type'), n: col('nutrition_100g'), srv: col('serving') };
  for (const [k, v] of Object.entries(I)) if (v < 0 && k !== 'alt' && k !== 'srv') throw new Error(`Column "${k}" missing. Header: ${head.join(', ')}`);

  const rows = [], types = {}, sodium = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const c = lines[i].split('\t');
    const type = (c[I.type] || '').trim();
    types[type] = (types[type] || 0) + 1;
    if (!KEEP_TYPES.has(type)) continue;
    const n = json(c[I.n]); if (!n) continue;
    const kcal = pick(n, 'calories', 'energy_kcal', 'energy'), p = pick(n, 'protein'), carb = pick(n, 'carbohydrates', 'total_carbohydrates'), f = pick(n, 'total_fat', 'fat');
    if (!(kcal > 0) && !(p + carb + f > 0)) continue;
    const fiber = pick(n, 'dietary_fiber', 'fiber'), na = pick(n, 'sodium');
    const altArr = I.alt >= 0 ? json(c[I.alt]) : null;
    const alt = Array.isArray(altArr) ? altArr.filter(x => typeof x === 'string').slice(0, 4).join(' | ').slice(0, 160) : '';
    const [srvG, srvLabel] = I.srv >= 0 ? serving(json(c[I.srv])) : [0, ''];
    const id = String(c[I.id] || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    const name = String(c[I.name] || '').trim().slice(0, 90);
    if (!id || !name) continue;
    sodium.push(na);
    rows.push([id, name, alt, type, Math.round(kcal), r1(p), r1(carb), r1(f), r1(fiber), na, srvG, srvLabel]);
  }
  // Sodium unit check: the app stores mg. If the dataset's median is tiny it's in grams.
  const med = sodium.filter(x => x > 0).sort((a, b) => a - b)[Math.floor(sodium.filter(x => x > 0).length / 2)] || 0;
  const naMul = med > 0 && med < 5 ? 1000 : 1;
  for (const r of rows) r[9] = Math.round(r[9] * naMul);

  mkdirSync('data', { recursive: true });
  const out = {
    source: 'OpenNutrition', url: 'https://www.opennutrition.app', license: 'ODbL-1.0 (contents DbCL-1.0)',
    built: new Date().toISOString().slice(0, 10), dataset: DATASET_URL.split('/').pop(),
    cols: ['id', 'name', 'alt', 'type', 'kcal', 'p', 'c', 'f', 'fiber', 'na_mg', 'srvG', 'srvLabel'],
    rows,
  };
  writeFileSync(OUT, JSON.stringify(out));
  const kb = Math.round(readFileSync(OUT).length / 1024);
  console.log(`Types in dataset: ${JSON.stringify(types)}`);
  console.log(`Wrote ${OUT}: ${rows.length} foods, ${kb} KB (sodium ×${naMul})`);
  const cfa = rows.filter(r => /chick.?fil.?a/i.test(r[1] + ' ' + r[2]));
  console.log(`Chick-fil-A rows: ${cfa.length}${cfa.length ? ' e.g. ' + cfa.slice(0, 3).map(r => r[1]).join('; ') : ''}`);
}
main().catch(e => { console.error(e.message || e); process.exit(1); });
