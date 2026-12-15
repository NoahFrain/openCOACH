/* food-search.js — on-device food search for openCOACH. No network, no key.
   One scorer for the user's own library, the bundled restaurant/common-food catalog, and online results.
   - normalizes text ("Chick-fil-A®" / "chick fil a" / "CFA" → "chickfila")
   - stems plurals, drops filler words, matches prefixes and close typos
   - requires every query word first; relaxes to all-but-one only when that finds too little
   Works in the browser (window.FoodSearch) and in Node (require) for tests. */
(function (root) {
  'use strict';

  // Chain names people type many ways. Applied after punctuation is stripped, before tokenizing.
  const ALIASES = [
    [/\b(chick ?fil ?a|chik ?fil ?a|chickfila|cfa)\b/g, 'chickfila'],
    [/\b(mc ?donald ?s?|mcds?|mickey ?d ?s?)\b/g, 'mcdonalds'],
    [/\b(burger ?king|bk)\b/g, 'burgerking'],
    [/\btaco ?bell\b/g, 'tacobell'],
    [/\bwendy ?s?\b/g, 'wendys'],
    [/\b(kentucky fried chicken|kfc)\b/g, 'kfc'],
    [/\bpopeye ?s?\b/g, 'popeyes'],
    [/\braising ?cane ?s?\b/g, 'raisingcanes'],
    [/\bzaxby ?s?\b/g, 'zaxbys'],
    [/\bjersey ?mike ?s?\b/g, 'jerseymikes'],
    [/\bjimmy ?john ?s?\b/g, 'jimmyjohns'],
    [/\bfirehouse( subs?)?\b/g, 'firehouse'],
    [/\bpanda ?express\b/g, 'pandaexpress'],
    [/\bpanera( bread)?\b/g, 'panera'],
    [/\b(starbucks?|sbux)\b/g, 'starbucks'],
    [/\bdunkin( donuts)?\b/g, 'dunkin'],
    [/\b(dairy ?queen|dq)\b/g, 'dairyqueen'],
    [/\b(in ?n ?out|in and out)\b/g, 'innout'],
    [/\bfive ?guys\b/g, 'fiveguys'],
    [/\bshake ?shack\b/g, 'shakeshack'],
    [/\bwing ?stop\b/g, 'wingstop'],
    [/\bsweet ?green\b/g, 'sweetgreen'],
    [/\bpapa ?john ?s?\b/g, 'papajohns'],
    [/\bpizza ?hut\b/g, 'pizzahut'],
    [/\bdomino ?s?\b/g, 'dominos'],
    [/\bjack in the box\b/g, 'jackinthebox'],
    [/\bwhata ?burger\b/g, 'whataburger'],
    [/\bmoe ?s( southwest grill)?\b/g, 'moes'],
    [/\bsmoothie ?king\b/g, 'smoothieking'],
    [/\btropical ?smoothie( cafe)?\b/g, 'tropicalsmoothie'],
    [/\bpf ?chang ?s?\b/g, 'pfchangs'],
    [/\bolive ?garden\b/g, 'olivegarden'],
    [/\bcheesecake ?factory\b/g, 'cheesecakefactory'],
    [/\bcracker ?barrel\b/g, 'crackerbarrel'],
    [/\bwaffle ?house\b/g, 'wafflehouse'],
    [/\bbojangle ?s?\b/g, 'bojangles'],
    [/\bchurch ?s chicken\b/g, 'churchs'],
    [/\bpublix( deli)?\b/g, 'publix'],
    [/\bchipotle mexican grill\b/g, 'chipotle'],
    [/\bqdoba( mexican eats)?\b/g, 'qdoba'],
  ];
  // Words that carry no meaning in a food search. ("a" goes only after aliases, so "chick fil a" survives.)
  const STOP = new Set(['and', 'with', 'w', 'the', 'of', 'a', 'an', 'in', 'on', 'for', 'or', 'from', 'style']);
  // Abbreviations people type in a hurry
  const ABBR = { lg: 'large', sm: 'small', med: 'medium', reg: 'regular', choc: 'chocolate', sw: 'sandwich', sando: 'sandwich', sammy: 'sandwich', nugs: 'nugget', nug: 'nugget', ckn: 'chicken', chkn: 'chicken', pb: 'peanut butter', oj: 'orange juice', ff: 'fry', fries: 'fry' };

  function clean(s) {
    return String(s == null ? '' : s).toLowerCase()
      .normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[®™©]/g, '').replace(/&/g, ' and ').replace(/['’`]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }
  /** "Chick-fil-A® Grilled Nuggets" → "chickfila grilled nuggets" */
  function norm(s) {
    let t = ' ' + clean(s) + ' ';
    for (const [re, rep] of ALIASES) t = t.replace(re, rep);
    return t.replace(/\s+/g, ' ').trim();
  }
  function stem(w) {
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
    return w;
  }
  /** normalized, stemmed, de-duplicated words without filler */
  function tokens(s) {
    const out = [];
    for (let w of norm(s).split(' ')) {
      if (!w || STOP.has(w)) continue;
      if (ABBR[w]) { for (const x of ABBR[w].split(' ')) out.push(stem(x)); continue; }
      out.push(stem(w));
    }
    return [...new Set(out)];
  }

  /** Levenshtein distance, giving up past `max` */
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }

  /**
   * Build a searchable index.
   * opts.text(f)   extra text to match (alternate names, brand) — not shown
   * opts.brand(f)  brand/chain name; a query word that hits it ranks higher
   * opts.boost(f)  number added to every hit's score (favorites, history, source priority)
   * opts.pop(f, nameToks)  popularity: how commonly the food is eaten, also added to the score
   */
  function makeIndex(foods, opts) {
    const o = opts || {};
    return (foods || []).filter(Boolean).map(f => {
      const extra = o.text ? tokens(o.text(f)) : [];
      const brand = o.brand ? tokens(o.brand(f)) : [];
      const all = [...new Set(tokens(f.name).concat(extra, brand))];
      // ranking looks at the item itself: no "(Chick-fil-A)", no ", 8 ct", so sizes and brand don't count as clutter
      const nameToks = tokens(f.item || f.name).filter(t => !brand.includes(t));
      const pop = o.pop ? (+o.pop(f, nameToks) || 0) : 0, boost = (o.boost ? (+o.boost(f) || 0) : 0) + pop;
      return { f, toks: all, nameToks, brand: new Set(brand), sq: all.join(''), lead: nameToks.join(' '), boost, pop };
    });
  }

  /* What people actually log most (roughly most-logged first), so a bare "chicken" or "rice" puts the everyday version first.
     A catalog food gets the boost when its name is one of these plus only plain descriptors
     ("Rice, Cooked", "Chicken Breast, Boneless Skinless, Cooked" yes; "Rice Chips", "Egg Salad" no). */
  const COMMON = ['chicken breast', 'egg', 'rice', 'white rice', 'banana', 'oatmeal', 'ground beef', 'chicken thigh', 'chicken', 'ground turkey', 'steak', 'salmon', 'tuna', 'shrimp', 'tilapia', 'cod',
    'egg white', 'bacon', 'turkey breast', 'ham', 'pork chop', 'pork tenderloin', 'sausage',
    'brown rice', 'jasmine rice', 'oats', 'pasta', 'spaghetti', 'bread', 'white bread', 'whole wheat bread', 'bagel', 'english muffin', 'tortilla', 'potato', 'sweet potato', 'quinoa', 'granola', 'pancake', 'waffle',
    'apple', 'orange', 'strawberry', 'blueberry', 'grape', 'avocado', 'pineapple', 'mango', 'watermelon',
    'broccoli', 'spinach', 'carrot', 'green bean', 'asparagus', 'lettuce', 'tomato', 'onion', 'bell pepper', 'cucumber', 'corn', 'mixed vegetable',
    'milk', 'skim milk', 'almond milk', 'greek yogurt', 'yogurt', 'cottage cheese', 'cheddar cheese', 'mozzarella cheese', 'butter', 'cream cheese',
    'peanut butter', 'almond', 'walnut', 'cashew', 'olive oil', 'black bean', 'pinto bean', 'chickpea', 'lentil', 'hummus', 'tofu',
    'whey protein', 'protein bar', 'coffee', 'orange juice', 'honey', 'pizza', 'hamburger', 'cheeseburger', 'french fry', 'chicken nugget', 'chicken wing'];
  const PLAIN = new Set(tokens('cooked raw boiled hard soft poached scrambled grilled baked roasted steamed broiled sauteed mashed ' +
    'plain fresh frozen canned whole large medium small regular boneless skinless lean extra 1 2 4 80 85 90 93 20 percent fat sirloin ribeye strip flank russet atlantic ' +
    'nonfat lowfat low free reduced long short grain enriched white yellow red green ripe unsweetened sweetened salted unsalted drained water oil'));
  const COMMON_T = COMMON.map(p => tokens(p));
  /** 0 = not a staple; else 3.5 (bottom of the list) … 6.5 (top) */
  function commonness(nameToks) {
    const i = COMMON_T.findIndex(p => p.length && p.every(t => nameToks.includes(t)) && nameToks.every(t => p.includes(t) || PLAIN.has(t)));
    return i < 0 ? 0 : 3.5 + 3 * (1 - i / (COMMON_T.length - 1));
  }

  /** how well one query word hits one entry: 0 = miss */
  function wordScore(q, e) {
    let best = 0;
    for (const t of e.toks) {
      if (t === q) return 10;
      if (q.length >= 2 && t.startsWith(q)) best = Math.max(best, 7);
      else if (t.length >= 3 && q.length > t.length && q.startsWith(t) && q.length - t.length <= 2) best = Math.max(best, 6); // "potatoes" vs "potato"
      else if (best < 4 && q.length >= 4 && t.length >= 3 && t[0] === q[0] && lev(q, t, q.length >= 7 ? 2 : 1) <= (q.length >= 7 ? 2 : 1)) best = 4;
    }
    if (!best && q.length >= 3 && e.sq.includes(q)) best = 5; // spacing differences: "waffle fries" vs "wafflefries"
    return best;
  }

  /**
   * Search an index. Returns [{ f, score }] best first.
   * Every query word must match; if that leaves fewer than `min` hits, entries missing one word are added below them.
   */
  function search(index, query, opts) {
    const o = opts || {}, limit = o.limit || 40, min = o.min == null ? 6 : o.min;
    const qt = tokens(query);
    if (!qt.length || !index || !index.length) return [];
    const phrase = qt.join(' ');
    const bare = (e) => qt.filter(q => !e.brand.has(q)).join(' ');
    const strict = [], loose = [];
    for (const e of index) {
      let sum = 0, miss = 0, brandHit = false, itemHit = false;
      for (const q of qt) {
        const s = wordScore(q, e);
        if (!s) { miss++; if (miss > 1) break; continue; }
        sum += s;
        if (e.brand.has(q)) brandHit = true; else itemHit = true;
      }
      if (miss > 1 || (miss === 1 && (qt.length < 2 || !itemHit))) continue; // a near-miss must still match the food, not just the chain
      let score = sum + e.boost;
      if (brandHit) score += 3;
      const ph = e.brand.size ? bare(e) : phrase;
      if (ph && e.lead.startsWith(ph)) score += 6;
      else if (ph && e.lead.includes(ph)) score += e.pop >= 3 ? 6 : 3; // a staple counts as a full name match: "Large Eggs" for "egg"
      if (brandHit && !ph) score += 6;
      else if (e.brand.size && !brandHit) score -= 4; // no chain named: a menu item shouldn't bury the plain food ("chicken") // just the chain's name ("chipotle"): its menu beats foods that merely say chipotle
      // tighter names first: "Grilled Nuggets" above "Salad w/ Grilled Nuggets". Not for a chain-name-only
      // query, where the menu keeps its own most-ordered-first order (the pop boost) instead.
      if (!(brandHit && !ph)) score -= Math.max(0, e.nameToks.length - qt.length) * 0.35;
      (miss ? loose : strict).push({ f: e.f, score: miss ? score - 12 : score });
    }
    const by = (a, b) => b.score - a.score || String(a.f.name).length - String(b.f.name).length;
    strict.sort(by);
    if (strict.length >= min) return strict.slice(0, limit);
    loose.sort(by);
    return strict.concat(loose).slice(0, limit);
  }

  // ---------- catalog: curated chain menus + OpenNutrition, both per-serving → app's per-100g format ----------
  const r0 = (x) => Math.round(x), r1 = (x) => Math.round(x * 10) / 10;
  const slug = (s) => clean(s).replace(/ /g, '').slice(0, 40);

  /** Curated chain rows "Item|serving label|grams|kcal|fat|carb|protein|fiber|sodium" → foods */
  function chainFoods(chains) {
    const out = [];
    for (const ch of chains || []) {
      const n = (ch.items || []).length;
      for (const [pos, line] of (ch.items || []).entries()) {
        const [item, srvLabel, g, kcal, fat, carb, prot, fiber, na] = line.split('|');
        const grams = +g; if (!(grams > 0)) continue;
        const k = 100 / grams;
        out.push({
          // sized items carry the size in the name so 8 ct and 12 ct stay apart once saved to the library
          id: ch.id + '_' + slug(item + ' ' + srvLabel), name: `${item}${srvLabel && !/^1 /.test(srvLabel) ? ', ' + srvLabel : ''} (${ch.name})`, cat: 'Other',
          srvLabel: srvLabel || '1 serving', srvG: grams,
          kcal: r1(+kcal * k), p: r1(+prot * k), c: r1(+carb * k), f: r1(+fat * k), fiber: r1((+fiber || 0) * k), na: r0((+na || 0) * k), k: 0, ca: 0, fe: 0, vitd: 0,
          source: 'Menu', brand: ch.name, item, verified: ch.verified, url: ch.url,
          rank: n > 1 ? 1 - pos / (n - 1) : 1, // menus are listed most-ordered first: 1 = top of the menu, 0 = last row
        });
      }
    }
    return out;
  }

  /**
   * A bundled data file (data/opennutrition.json or data/usda.json) → foods, per 100 g.
   * Row: [id, name, alt, type, kcal, p, c, f, fiber, na_mg, srvG, srvLabel, (k_mg, ca_mg, fe_mg, vitd_mcg)]
   * USDA ids match the ones live USDA search used ("usda_<fdcId>"), so a food logged before stays the same food.
   */
  function bundleFoods(json) {
    const rows = (json && json.rows) || [];
    const usda = json && json.source === 'USDA', pre = usda ? 'usda_' : 'on_', source = usda ? 'USDA' : 'OpenNutrition';
    return rows.map(r => ({
      id: pre + r[0], name: r[1], alt: r[2] || '', type: r[3] || '', cat: 'Other',
      kcal: +r[4] || 0, p: +r[5] || 0, c: +r[6] || 0, f: +r[7] || 0, fiber: +r[8] || 0, na: +r[9] || 0,
      k: +r[12] || 0, ca: +r[13] || 0, fe: +r[14] || 0, vitd: +r[15] || 0,
      srvG: +r[10] > 0 ? +r[10] : 100, srvLabel: r[11] || ((+r[10] > 0 ? +r[10] : 100) + ' g'),
      source,
    })).filter(f => f.name && (f.kcal > 0 || f.p + f.c + f.f > 0));
  }
  const openNutritionFoods = bundleFoods;

  /** One index over the bundled catalog. Curated menus first, then OpenNutrition's cleaner names, then USDA.
   *  Popularity: within a chain, entrées outrank sauces (menu order); everyday staples outrank obscure entries. */
  function catalogIndex(...lists) {
    const pri = { Menu: 3, OpenNutrition: 1, USDA: 0.5 };
    const typeBoost = { restaurant: 0.5, everyday: 1, prepared: 0.5, foundation: 0.8, sr: 0.5, survey: 0 };
    return makeIndex([].concat(...lists.map(l => l || [])), {
      text: (f) => f.alt || '', brand: (f) => f.brand || '',
      boost: (f) => (pri[f.source] || 0) + (typeBoost[f.type] || 0),
      pop: (f, nameToks) => (f.source === 'Menu' ? 2 * (+f.rank || 0) : commonness(nameToks)),
    });
  }

  const api = { norm, tokens, stem, lev, makeIndex, search, chainFoods, bundleFoods, openNutritionFoods, catalogIndex, ALIASES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FoodSearch = api;
})(typeof window !== 'undefined' ? window : globalThis);
