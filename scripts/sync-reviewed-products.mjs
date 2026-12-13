// Render reviewed public fields after the marketplace search import and before SEO validation.
// The original pdp-data rows, category assignments, SKUs and quote routing remain intact.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const miniatures = new Set(['rx044', 'rx042', 'rx056', 'rx100', 'rx224', 'rx228', 'rx259', 'rx477']);
const pending = new Set(['rx056', 'rx100', 'rx259']);
const names = {
  rx100: ['Mini PVC Pineapple Slice Craft Decorations', 'Mini Pineapple Slice Craft Decorations'],
  rx056: ['Mini PVC Ice Cream Cone Decorations', 'Mini Ice Cream Cone Decorations']
};
const reviews = {
  czb25784: {
    description: 'CZB25784 bear beads have a 2 mm bottom-center hole. Compare your beadable pen rod, usable length and face orientation before ordering a sample.',
    check: ['Rod clearance', 'A 2 mm rod and a nominal 2 mm hole leave no allowance for size variation. Test the widest part of your rod with a sample before ordering a full run.'],
    facts: { 'Loose Beads Material': null, Usage: 'Beadable pen projects. Check fit on the intended rod.' },
    search: 'resin bear vertical hole bottom center 2 mm pen bead'
  },
  ya425: {
    description: 'Compare YA425 AB heart acrylic beads, 16 × 18 mm with a 2.5 mm hole, in 500 g bags. Request a sample count for bracelet or pen kit planning.',
    summary: 'Each bag contains 500 g of 16 × 18 mm acrylic hearts with a 2.5 mm hole. For 100 bracelet kits with two hearts each, request a count for 200 beads plus spares. Ask for a sample bag count before converting pieces to bags.',
    search: 'acrylic AB heart 16 × 18 mm 2.5 mm hole 500 g bag'
  },
  cdk074: {
    description: 'Choose a CDK074 heart swivel clasp and key ring by finish, gate clearance and ring size. Request a matched sample for your bag charm assembly.',
    check: ['Attachment fit', 'Measure the thickest part of your bag loop. Compare it with the clear gate opening on your chosen clasp, then check that the attached ring turns freely.'],
    facts: { Usage: 'Swivel connection for bag charms and key rings', 'Brand Name': null },
    search: 'heart swivel lobster clasp bag charm connector key ring'
  },
  cdk183: {
    description: 'CDK183 colored metal lobster clasps measure 13 × 50 mm. Check the gate opening against your loop and request a quote by finish and quantity.',
    facts: { 'Product Type': 'Lobster clasp hook', Shape: null, Application: null, Feature: null, Usage: 'Key rings and removable bag charms' },
    search: 'metal lobster clasp hook 13 × 50 mm colored key ring bag charm'
  },
  rw5306: {
    description: 'RW5306 miniature wooden honey dippers for craft kits and display jars. Check the head width, handle length and packing before ordering.',
    summary: 'This miniature wooden dipper is a display prop for honey-themed craft kits. The handle is listed at 80 mm. Confirm the full length and head width against the jar opening before ordering.',
    facts: { Style: null, Feature: null, Application: 'Honey-themed craft kits and miniature displays' },
    search: 'wooden honey dipper stick 80 mm miniature jar craft kit display'
  },
  rx044: {
    check: ['Display depth', 'The 40 × 24 mm measurement covers the face. Request a side view and thickness before choosing a shallow display case.'],
    facts: { Feature: null, Application: 'Miniature displays and craft kits. Decorative use only.' },
    search: 'resin tangerine orange citrus slice 40 × 24 mm miniature display craft kit'
  },
  rx042: { facts: { Style: null }, search: 'assorted resin fruit slices cubes 20-50 mm' },
  rx056: { description: 'Select RX056 miniature ice cream cones for dessert displays. Confirm the opening, base dimensions and material before pairing them with scoops.',
    facts: { 'Product Type': 'Miniature cone decoration', Style: null }, search: 'miniature ice cream cone dessert display' },
  rx100: { description: 'RX100 pineapple slice miniatures measure 24 × 20 × 6 mm. Check the footprint and thickness for your display and confirm the material before ordering.',
    search: 'miniature pineapple slice 24 × 20 × 6 mm fruit decoration' },
  rx259: { description: 'Compare RX259 miniature banana slices in 50, 60 and 65 mm options. Specify the size mix and confirm the material for your display project.',
    search: 'banana slice fruit miniature 50 mm 60 mm 65 mm' },
  rx224: { search: 'resin oyster scallop miniature seafood display' },
  rx228: { search: 'resin strawberry miniature fruit model' },
  rx477: { search: 'resin raspberry miniature fruit decoration' }
};

const edits = new Map();
const read = file => fs.readFileSync(file, 'utf8');
const data = file => JSON.parse(read('assets/data/' + file + '.json'));
const copy = data('pdp-copy');
const search = data('catalog-search-specs');
const catalog = data('product-catalog');
const active = new Map(catalog.categories.flatMap(c => c.products.map(p => [p.pdp, p])));
// The priority page generator and its checks use this working copy manifest.
const growthFile = 'scripts/data/gsc-growth-177-20261130.json';
const replace = new Map();
const cardNames = new Map();
for (const [key, review] of Object.entries(reviews)) {
  const page = 'p-' + key + '.html';
  const sku = key.toUpperCase();
  const record = copy[key];
  const product = active.get(page);
  assert.equal(product?.sku, sku, page);
  assert.equal(record?.sku, sku, page);
  const previous = names[key]?.[0] ?? record.displayTitle;
  const title = names[key]?.[1] ?? previous;
  assert([previous, title].includes(record.displayTitle), 'Review changed title for ' + sku);
  cardNames.set(sku, title);
  if (review.description) {
    const fallback = previous + '. SKU ' + sku + '. Request current packing, selection and wholesale quotation.';
    if (record.metaDescription === fallback || record.metaDescription === review.description) {
      replace.set(fallback, review.description);
    }
  }
  if (names[key]) {
    replace.set(previous, title);
    replace.set(encodeURIComponent(previous), encodeURIComponent(title));
  }
  search[page] = review.search;
  let html = read(page);
  assert(html.includes('SKU ' + sku + '<'), page);
  if (miniatures.has(key)) html = html.replaceAll('PVC Plastic Charms', 'Miniature Charms');
  const facts = { ...review.facts };
  if (miniatures.has(key)) Object.assign(facts, { Feature: null, Application: review.facts?.Application ?? null });
  if (pending.has(key)) {
    // Import title and specification disagree. Preserve both original fields for a supplier check.
    facts.Material = 'Confirm the material for the selected sample before ordering.';
  }
  const seen = new Set();
  html = html.replace(/<tr><td><b>([^<]+)<\/b><\/td><td>([^<]*)<\/td><\/tr>/g, (row, label, value) => {
    if (!Object.hasOwn(facts, label)) return row;
    if (label === 'Material' && value !== 'Resin' && value !== facts.Material) return row;
    seen.add(label);
    return facts[label] === null ? '' : '<tr><td><b>' + label + '</b></td><td>' + facts[label] + '</td></tr>';
  });
  for (const [field, value] of Object.entries(facts)) {
    if (value !== null) assert(seen.has(field), 'Review ' + sku + ' ' + field);
  }
  if (review.summary) {
    assert(html.includes('<p class="pdp-summary">'), page);
    html = html.replace(/<p class="pdp-summary">[^<]*<\/p>/, '<p class="pdp-summary">' + review.summary + '</p>');
  }
  if (review.check) {
    const [label, note] = review.check;
    const marker = '<tr><td><b>Availability</b>';
    assert(html.includes(marker), page);
    const row = '<tr data-sample-check="' + key + '"><td><b>' + label + '</b></td><td>' + note + '</td></tr>';
    if (!html.includes('data-sample-check=')) html = html.replace(marker, row + marker);
    assert(html.includes(row), page);
  }
  if (pending.has(key)) assert(!html.includes('<b>Material</b></td><td>Resin<'), page);
  assert(!/Compass Keychain|>Anime<|Fireproof|For Necklace Making/.test(html), page);
  edits.set(page, html);
}

function sync(text) {
  for (const [from, to] of replace) text = text.replaceAll(from, to);
  return text;
}
for (const file of ['assets/data/product-catalog.json', 'assets/data/pdp-copy.json', growthFile, 'llms-full.txt']) {
  edits.set(file, sync(read(file)));
}
edits.set('assets/data/catalog-search-specs.json', JSON.stringify(search));
for (const file of fs.readdirSync('.').filter(name => name.endsWith('.html'))) {
  const source = edits.get(file) ?? read(file);
  const html = sync(source).replace(/<article class="product-card"[^>]*>[\s\S]*?<\/article>/g, card => card
    .replace(/alt="([A-Z]+\d+) [^"]*"/g, (alt, sku) => {
      if (!cardNames.has(sku) || !/PVC|100 pcs|100Pcs|Anime|New Fashion|Simulation Food|Resin Miniature/i.test(alt)) return alt;
      return 'alt="' + sku + ' ' + cardNames.get(sku) + '"';
    })
    .replace(/href="quote\.html\?product=([A-Z]+\d+)%20[^"&]*/g, (href, sku) =>
      cardNames.has(sku) ? 'href="quote.html?product=' + encodeURIComponent(sku + ' ' + cardNames.get(sku)) : href));
  if (html !== source) edits.set(file, html);
}
const sitemap = sync(read('sitemap.xml')).replace(/(<loc>https:\/\/www\.qulacrafts\.com\/p-([a-z0-9]+)\.html<\/loc><lastmod>)(\d{4}-\d\d-\d\d)/g,
  (all, prefix, key, day) => Object.hasOwn(reviews, key) && day < '2026-12-13' ? prefix + '2026-12-13' : all);
edits.set('sitemap.xml', sitemap);
// Validate the rendered records before writing any file.
for (const [key, review] of Object.entries(reviews)) {
  const page = 'p-' + key + '.html';
  const html = edits.get(page);
  assert(html.includes('href="https://www.qulacrafts.com/' + page + '"'), page);
  assert(html.includes('sku=' + key.toUpperCase()), page);
  assert(html.includes('<h1>' + cardNames.get(key.toUpperCase()) + '</h1>'), page);
  if (review.description) assert(html.includes('name="description" content="' + sync(copy[key].metaDescription) + '"'), page);
  if (miniatures.has(key)) assert(html.includes('Miniature Charms · SKU '), page);
}
for (const [file, text] of edits) {
  if (file.endsWith('.json')) JSON.parse(text);
  if (text !== read(file)) fs.writeFileSync(file, text);
}
console.log('Reviewed product pages checked:', Object.keys(reviews).length);
