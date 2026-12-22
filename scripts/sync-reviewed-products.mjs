// Render reviewed public fields after the marketplace search import and before SEO validation.
// Preserve product identity, categories and quote routing while resolving legacy import conflicts.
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
// Keep the order examples' descriptions aligned across product HTML, the
// reviewed PDP copy, AI text and the 177-product search manifest.
const orderDescriptions = {
  rw25891: 'Compare RW25891 triangular resin pizza cabochons for miniature food kits. Check the 12 × 10 mm size reference, back surface and 100-piece bag count.',
  ma064: 'Plan 5 g retail pouches from a 500 g bag of MA064 polyester rhombus sequins. Compare bulk and portioned packing for craft kits.',
  slm707: 'Source SLM707 green hat polymer clay pieces and resin bottle decorations for St. Patrick’s Day slime kits. Ask for a bottle count per pack.',
};
for (const [key, description] of Object.entries(orderDescriptions)) {
  const record = copy[key];
  assert.equal(record.sku, key.toUpperCase());
  const fallback = record.displayTitle + '. SKU ' + record.sku + '. Request current packing, selection and wholesale quotation.';
  assert([fallback, description].includes(record.metaDescription), 'Review revised order copy for ' + key);
  replace.set(fallback, description);
  replace.set(fallback.replaceAll("'", '&#x27;'), description);
}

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
// Catalog review, 2026-12-13. Match imported values before changing a field.
// Preserve the source listing in git, never infer dimensions from a grid or a photo.
const fitChecks = {
  czb001023: 'For stacked cake beads, ask for the hole diameter and the distance through each layer along the rod.',
  czb001070: 'Choose a dessert shape and request its hole diameter. Check which way the face turns on your pen.',
  czb001890: 'For a fruit mix, confirm the smallest hole diameter across the selected shapes before choosing a rod.',
  czb23047: 'Ask for the hole diameter and the height of the chosen animal design along the pen shaft.',
  czb23106: 'Check the biscuit bead hole diameter and whether the decorated side faces out on the assembled pen.',
  czb25131: 'For a bread assortment, confirm the hole diameter and the space each shape takes between spacers.',
  czb25705: 'The outside size of the cat does not specify its hole diameter. Request a measurement through the body.',
  czb25847: 'Ask for the hole diameter of each bread shape and compare the widest part of your pen rod.',
  czb25849: 'For a mixed chocolate set, check hole diameter and direction separately for each design.',
  czb25897: 'Check the hole diameter and the top-to-bottom length of each apple design against your pen hardware.',
  czb26022: 'Select the holiday figures first. Ask for the smallest hole diameter in that mix and a photo on a rod.',
  czb26127: 'For a cup bead, check the hole diameter through both lid and base before choosing a pen.',
  czb26272: 'Ask for the hole diameter and rod length needed to keep the dog design clear of the pen cap.',
  czb26274: 'Confirm the puppy bead hole diameter and whether its base sits flat against your chosen spacer.',
  czb26286: 'Check the hole diameter and the width across the wings to allow room beside the pen clip.',
  czb26323: 'Confirm whether the selected dog has a through hole. If so, request its direction and diameter.',
  czb26353: 'Check the hole diameter and allow room for the scarf when comparing adjacent beads on your rod.',
  czb26436: 'Request the duck bead hole diameter and a side view showing the clearance above the head.',
  rw21805: 'For a candy corn stack, confirm the hole diameter and which end faces the pen tip.'
};
const corrections = {
  cdk879: { Application: [/^Protection, Waterproof, Fireproof, .*Advertising$/, null],
    Material: [/^Plastic$/, 'Confirm the charm material with a sample before ordering.'] },
  cdk3080: { 'Product Type': [/^Painting$/, 'Fruit charms with lobster clasps'] },
  rw21072: { 'Product Type': [/^Painting$/, 'Bear flatbacks'] },
  rw22741: { 'Product Type': [/^Painting$/, 'Frog flatbacks'] },
  rw994: { 'Product Type': [/^Painting$/, 'Strawberry cabochons'] },
  rx823: { 'Product Type': [/^Painting$/, 'Miniature potato chip models'] },
  slm671: { 'Product Type': [/^Badge & Emblem$/, 'Flower and leaf clay pieces'] },
  ma109: { Style: [/^Anime$/, null] }
};
for (const key of ['cdk002925-1','cdk003235','ma012','ma118','ma127']) {
  corrections[key] = { Feature: [/^Waterproof$/, null] };
}
const details = data('pdp-data');
const byKey = new Map(details.map(d => [d.assetKey, d]));
const changed = new Set([...Object.keys(corrections), ...Object.keys(fitChecks)]);
const current = file => edits.get(file) ?? read(file);
const revisedTitle = 'Ice Cream Cone Keychains for Bags';
const formerTitle = 'Ice Cream Cone Resin Keychains';
// Two independent detail pages. Do not add them to the December 13 cohorts,
// change card names, or propagate these descriptions into shared navigation.
const photoChecks = {
  ma107: {
    model: 'MO-MA107',
    fields: {
      Shape: ['Peach heart shape', 'Fish'],
      Usage: ['balloon ,Nail art,wedding,sew-on decoration', 'Shaker inserts and stitched craft details']
    },
    summary: 'These 5 × 8 mm mixed-color plastic fish sequins have a small opening near the head, visible in photo 2. Check a sample with your needle and thread before ordering.',
    search: 'Plastic 5 × 8 mm mixed color fish sequins shaker sewing',
    question: 'How do I choose the right bag size?',
    answer: 'Weigh the sequins in one approved kit and multiply by the number of kits. For a counted assortment, request a counted sample. Confirm net grams per bag, the color mix and the hole diameter with your quote.'
  },
  rw1620: {
    model: 'MO-RW1620',
    fields: {
      Shape: ['Small Insects Cabochon', 'Rounded top, flat back'],
      'Product Type': ['model', 'Resin flatback']
    },
    summary: 'Mini chocolate chip resin flatbacks measure 8 × 12 × 12 mm and come in bags of 100 pieces. Ask for a measured side view and base diameter to check the fit on a phone case.',
    search: 'Resin chocolate chip flatbacks rounded top flat back 8 × 12 × 12 mm 100 pieces per bag',
    question: 'How many bags do I need?',
    answer: 'For 450 pieces, five full bags give 500 pieces. The reference weight is 67 g per 100 pieces. Request the packed weight for freight and confirm the color assortment against your selected photo.'
  }
};
const aliases = new Map();
for (const [page, product] of active) {
  const key = page.slice(2, -5);
  const row = byKey.get(key);
  assert.equal(row?.sku, product.sku, page);
  const id = product.alibabaProductId;
  if (id) {
    if (!aliases.has(id)) aliases.set(id, []);
    aliases.get(id).push(key);
  }
  let html = current(page);
  const specs = row.specs;
  const item = photoChecks[key];
  if (item) {
    assert.equal(specs['Model Number'], item.model, page);
    assert(html.includes('sku=' + product.sku) && html.includes('>' + item.model + '<'), page);
    for (const [field, [before, after]] of Object.entries(item.fields)) {
      const cell = value => '<b>' + field + '</b></td><td>' + value + '</td>';
      assert([before, after].includes(specs[field]), 'Recheck ' + key + ' ' + field);
      html = html.replace(cell(before), cell(after));
      assert(html.includes(cell(after)), page);
      specs[field] = after;
    }
    search[page] = item.search;
    const intro = '<p class="pdp-summary">' + item.summary + '</p>';
    html = html.replace(/<p class="pdp-summary">[^<]*<\/p>/, intro);
    assert(html.includes(intro), page);
    const guide = '<details class="answer-box" data-pack-guide="' + key + '"><summary style="cursor:pointer"><b>' +
      item.question + '</b></summary><p>' + item.answer + '</p></details>';
    const marker = '<div class="pdp-cta"';
    if (!html.includes('data-pack-guide=')) html = html.replace(marker, guide + '\n  ' + marker);
    assert(html.includes(guide), page);
    edits.set(page, html);
  }
  if (changed.has(key)) {
    const marker = '<tr><td><b>Availability</b>';
    assert(html.includes(marker) && html.includes('sku=' + product.sku), page);
    for (const [field, [oldValue, value]] of Object.entries(corrections[key] ?? {})) {
      const label = '<tr><td><b>' + field + '</b></td><td>';
      const original = specs[field];
      if (original != null && original !== value) {
        assert(oldValue.test(original), 'Recheck supplier record ' + key + ' ' + field);
        const before = label + original.replaceAll('&', '&amp;') + '</td></tr>';
        assert(html.includes(before), 'Recheck visible field ' + key + ' ' + field);
        html = html.replace(before, value ? label + value + '</td></tr>' : '');
        if (value) specs[field] = value;
        else delete specs[field];
      }
      assert(value ? html.includes(label + value + '</td></tr>') : !html.includes(label), page);
    }
    if (fitChecks[key]) {
      const note = '<tr data-fit-review="' + key + '"><td><b>Before sampling</b></td><td>' + fitChecks[key] + '</td></tr>';
      assert(!Object.keys(specs).some(f => /\bhole\b|bore/i.test(f)), 'Revisit fit note ' + key);
      if (!html.includes('data-fit-review=')) html = html.replace(marker, note + marker);
      assert(html.includes(note), page);
    }
    edits.set(page, html);
  }
  // Align stale import-only values with their already reviewed public specification.
  if (key === 'cdk001208' && /Waterproof/.test(specs.Application)) {
    assert(html.includes('<b>Application</b></td><td>Bag and keychain decoration<'));
    specs.Application = 'Bag and keychain decoration';
  }
  if (key === 'cdk001208') search[page] = 'slipper keychain lobster clasp bag decoration';
  if (key === 'cdk879') {
    search[page] = 'ice cream cone keychain bag charm';
    assert([formerTitle, revisedTitle].includes(product.title), 'Recheck CDK879 title');
    row.titleFull = row.pageTitle = revisedTitle;
    row.metaTitle = revisedTitle + ' | CDK879';
  }
  if (reviews[key]) {
    const updates = { ...reviews[key].facts };
    if (miniatures.has(key)) Object.assign(updates, { Feature: null, Application: updates.Application ?? null });
    if (pending.has(key)) {
      assert(['Resin', 'Confirm the material for the selected sample before ordering.'].includes(specs.Material), key);
      updates.Material = 'Confirm the material for the selected sample before ordering.';
      row.titleFull = row.pageTitle = cardNames.get(product.sku);
      row.metaTitle = row.titleFull + ' | ' + product.sku;
    }
    for (const [field, value] of Object.entries(updates)) {
      if (value === null) delete specs[field];
      else specs[field] = value;
    }
  }
  if (['Painting','Badge & Emblem'].includes(specs['Product Type'])) {
    const published = html.match(/<b>Product Type<\/b><\/td><td>([^<]+)</)?.[1];
    if (['Resin bead', 'Resin flatback charm'].includes(published)) specs['Product Type'] = published;
    else if (!published && ['ym109','czb26337'].includes(key)) delete specs['Product Type'];
  }
  if (specs.Material === 'Plastic') assert(!/\bresin\b/i.test(product.title) || key === 'cdk879',
    'Verify material discrepancy: ' + key);
  assert(!/\b(?:waterproof|fireproof)\b/i.test(JSON.stringify([specs, search[page], html])), 'Verify performance evidence: ' + key);
  assert(!/<b>(?:Product Type|Style)<\/b><\/td><td>(?:Painting|Badge &amp; Emblem|Anime)</.test(html), 'Verify classification: ' + key);
}
for (const [id, keys] of aliases) {
  if (keys.length > 1) assert(id === '1600973529263' && keys.sort().join() === 'slm680,yx3531',
    'Review shared supplier ID: ' + keys.join());
}
const rename = s => s.replaceAll(formerTitle, revisedTitle)
  .replaceAll(encodeURIComponent(formerTitle), encodeURIComponent(revisedTitle))
  .replaceAll(/CDK879 10 pcs Summer Ice Cream Cone Key Chain [^"]+?(?=")/g, 'CDK879 ' + revisedTitle)
  .replaceAll(/CDK879%2010%20pcs%20Summer%20Ice%20Cream%20Cone%20Key%20Chain%20[^"&]+/g, encodeURIComponent('CDK879 ' + revisedTitle));
for (const file of [...fs.readdirSync('.').filter(f => f.endsWith('.html')), 'assets/data/product-catalog.json',
    'assets/data/pdp-copy.json', growthFile, 'llms-full.txt', 'sitemap.xml']) {
  const original = current(file);
  if (/cdk879/i.test(original)) edits.set(file, rename(original));
}
assert(current('p-cdk879.html').includes('<h1>' + revisedTitle + '</h1>'));
edits.set('assets/data/pdp-data.json', JSON.stringify(details, null, 2) + '\n');
edits.set('assets/data/catalog-search-specs.json', JSON.stringify(search));
edits.set('sitemap.xml', current('sitemap.xml').replace(/(<loc>https:\/\/www\.qulacrafts\.com\/p-([a-z0-9-]+)\.html<\/loc><lastmod>)(\d{4}-\d\d-\d\d)/g,
  (all, prefix, key, day) => changed.has(key) && day < '2026-12-13' ? prefix + '2026-12-13' : all));
console.log('Catalog review:', active.size, 'records checked,', changed.size, 'product pages reviewed.');

for (const [file, text] of edits) {
  if (file.endsWith('.json')) JSON.parse(text);
  if (text !== read(file)) fs.writeFileSync(file, text);
}
console.log('Reviewed product pages checked:', Object.keys(reviews).length);
