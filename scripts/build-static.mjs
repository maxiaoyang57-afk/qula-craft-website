import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';
import { renderResinCardSpecs } from './resin-card-specs.mjs';
import { buildResinPages } from './resin-pagination.mjs';
import { categoryBriefs, renderBuyingBrief } from './product-buying-briefs.mjs';
import { minify } from 'html-minifier-terser';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
await fs.rm(out, { recursive: true, force: true });
await fs.mkdir(out);
const entries = await fs.readdir(root, { withFileTypes: true });
const catalog = JSON.parse(await fs.readFile(path.join(root, 'assets/data/product-catalog.json'), 'utf8'));
const htmlEscape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
for (const entry of entries) {
  if (entry.isFile() && /\.(?:html|txt|xml|ico)$/.test(entry.name) ||
      entry.isDirectory() && ['assets', 'images', 'docs'].includes(entry.name)) {
    await fs.cp(path.join(root, entry.name), path.join(out, entry.name), {
      recursive: true,
      // Source snapshots keep historical tiers for provenance, not publication.
      filter: source => !/^assets\/data\/[^/]*\.backup[-.]/.test(path.relative(root, source).split(path.sep).join('/')),
    });
  }
}

// Product selection is transient RFQ form state. Product/PDP URLs stay unchanged;
// previously shared query links continue to work in quote-v2.js.
const formStateLinks = text => text.replace(/quote\.html\?/g, 'quote.html#rfq:');
const fingerprints = new Map();
const savings = { js: { before: 0, after: 0, files: 0 }, css: { before: 0, after: 0, files: 0 }, html: { before: 0, after: 0, files: 0 } };
async function walk(dir) {
  const files = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(p));
    else files.push(p);
  }
  return files;
}
for (const file of await walk(path.join(out, 'assets'))) {
  const ext = path.extname(file);
  if (!['.js', '.css', '.json'].includes(ext)) continue;
  let code = await fs.readFile(file, 'utf8');
  const before = Buffer.byteLength(code);
  if (ext === '.json') {
    // Only inquiry URLs change; SKU identity, source facts and commercial values do not.
    code = formStateLinks(code);
    JSON.parse(code);
  } else {
    if (ext === '.js') code = formStateLinks(code);
    const result = await transform(code, { loader: ext.slice(1), minify: true, keepNames: true, legalComments: 'inline', charset: 'utf8' });
    if (result.warnings.length) throw new Error(`${path.relative(root, file)}: ${result.warnings.map(w => w.text).join('; ')}`);
    code = result.code;
    const stat = savings[ext.slice(1)];
    stat.before += before; stat.after += Buffer.byteLength(code); stat.files++;
    fingerprints.set(path.relative(out, file).split(path.sep).join('/'), crypto.createHash('sha256').update(code).digest('hex').slice(0, 12));
  }
  await fs.writeFile(file, code);
}

const analytics = await fs.readFile(path.join(root, 'assets/js/analytics.js'), 'utf8');
const panelContent = analytics.match(/panel\.innerHTML='([^']+)';/)?.[1];
if (!panelContent) throw new Error('Consent copy must come from the existing consent implementation');
const consent = '<section id="qula-analytics-consent" class="qc-consent" role="region" aria-labelledby="qc-consent-title" aria-describedby="qc-consent-description">' + panelContent + '</section>' +
  '<script>try{document.getElementById("qula-analytics-consent").hidden=!/^(www\\.)?qulacrafts\\.com$/i.test(location.hostname)||localStorage.getItem("qula_analytics_consent_v1")!==null}catch(e){}</script>';

function attr(tag, name) {
  return tag.match(new RegExp('\\b' + name + '=["\']([^"\']*)["\']', 'i'))?.[1];
}
function imagePreloads(html) {
  const hero = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]).find(tag => attr(tag, 'fetchpriority') === 'high');
  if (!hero) return '';
  const picture = [...html.matchAll(/<picture\b[^>]*>([\s\S]*?)<\/picture>/gi)].find(m => m[1].includes(hero));
  const source = picture?.[1].match(/<source\b[^>]*>/i)?.[0];
  const link = (tag, media = '') => {
    const srcset = attr(tag, 'srcset');
    const href = attr(tag, 'src') || srcset?.split(',')[0].trim().split(/\s+/)[0];
    if (!href) return '';
    return '<link rel="preload" as="image" fetchpriority="high" href="' + href + '"' +
      (srcset ? ' imagesrcset="' + srcset + '" imagesizes="' + (attr(tag, 'sizes') || '100vw') + '"' : '') +
      (media ? ' media="' + media + '"' : '') + '>';
  };
  return source ? link(source, attr(source, 'media')) + link(hero, '(min-width: 721px)') : link(hero);
}

// Render the buying route in the delivered HTML, including for visitors without JS.
const priorityProducts = JSON.parse(await fs.readFile(path.join(root, 'scripts/data/gsc-growth-177-20261130.json'), 'utf8'));
const buyingRoutes = [
  ['slime-charms', 'slime-charms', 'Specify each charm or mix, the quantity per slime kit and the number of kits.'],
  ['polymer-clay-slices', 'polymer-clay-sprinkles', 'List the motifs and colors, total weight, and grams per retail pack.'],
  ['resin-charms', 'resin-charms', 'Specify pieces per design and ask for dimensions and a reverse-side sample photo.'],
  ['plastic-sequins', 'glitter-sequins-fillers', 'Specify the filler reference, weight per pouch and total number of pouches.'],
  ['pvc-plastic-charms', 'pvc-plastic-charms', 'List each miniature design, the space it must fit and pieces per assortment.'],
  ['plastic-beads', 'acrylic-beads', 'Specify bead size, finish and quantity per color. For stringing, confirm the hole against your cord.'],
  ['beads-for-pens', 'beads-for-pens', 'For pen kits, give the rod diameter and usable length and list the parts to include.'],
  ['keychain', 'keychain', 'Specify the hardware and finish and whether each unit is a loose component or an assembled keychain.'],
  ['jewelry-accessories', 'jewelry-accessories', 'List the hardware size, finish, attachment type and pieces per pack.'],
];
const projectGuides = new Map([
  ...categoryBriefs,
  ...['resin-charms', 'p-rw25888', 'p-rw25840'].map(page => [page + '.html', ['guide-decoden-supplies.html#paired-resin-kit', 'Compare loose and paired shell-and-starfish kit prices']]),
  ...['keychain', 'p-cdk080', 'p-cdk001890'].map(page => [page + '.html', ['guide-buy-keychains-in-bulk.html#retail-keychain-order', 'Compare loose wire rings and carded keychain orders']]),
]);
const routeByPage = new Map();
for (const [category, slug, advice] of buyingRoutes) {
  routeByPage.set(slug + '.html', { advice });
  for (const product of priorityProducts.filter(item => item.category === category)) {
    routeByPage.set('p-' + product.key + '.html', { advice, sku: product.sku });
  }
}
if (routeByPage.size !== buyingRoutes.length + priorityProducts.length) throw new Error('Incomplete wholesale buying routes');

// Keep category shortcuts in the static HTML, separate from paginated cards
// and the mobile "show more" count. Only the five landing pages opt in.
const selectors = new Map([
  ['resin-charms.html', [
    'Choose resin charms by motif',
    'For a mixed pack, list the pieces you need per design. Check the space on your base and request a back view before choosing an adhesive.',
    [
      ['Animals', [['RW001548', 'Flowers & ducks'], ['RW24368', 'Rabbit heads'], ['RW25091', 'Glitter dogs'], ['RW2552', 'Mixed animals'], ['RW26450', 'Pandas']]],
      ['Desserts', [['RW001724', 'Pastel macarons'], ['RW25966', 'Mini cakes & bread'], ['RW25002', 'Scoop cupcakes'], ['RW26718', 'Chocolate bowls'], ['RW4827', 'Chocolate bars']]],
      ['Flowers', [['RW25910', 'Green flowers'], ['RW25257', '20 mm roses'], ['RW21136', 'Iridescent roses'], ['RW26673', 'Flower bouquets'], ['RW188', 'Tiny roses']]],
      ['Decorative accents', [['RW002817', 'Gradient bows'], ['RW26146', 'Pastel butterflies'], ['RW20793', 'Clear hearts'], ['RW25574', 'Glitter snowflakes'], ['RW26167', 'Heart coffee cups']]],
    ],
  ]],
  ['polymer-clay-sprinkles.html', [
    'Which slice size fits your pack?',
    'Compare the pattern with the clear area of your pouch. A 500 g bag gives 100 portions of 5 g before packing losses. For a custom mix, specify grams per design.',
    [['YX3392', '5 mm green lime'], ['YX006', '6 mm red, pink & white hearts'], ['YX100', 'Approx. 10–12 mm mixed fruit']],
  ]],
  ['acrylic-beads.html', [
    'Match the bead hole to your cord',
    'YA855 has an approximately 2 mm hole. For the heart and star, send the widest measurement of your cord tip and ask for a threading check. Include any doubled strands in the test.',
    [['YA855', '14 mm round bead with hearts'], ['YA445', '22 mm pink printed heart'], ['YH083', '23 × 14 mm star']],
  ]],
  ['slime-charms.html', [
    'Plan the contents of each slime kit',
    'A 500 g bag of the sea mix yields 125 portions of 4 g before packing losses. Need one tail per kit? Confirm the tail count separately. For complete kits, list the tools and containers you want included.',
    [['SLM10058', 'Sea mix by weight'], ['SLM612', 'Mermaid tails & pearls'], ['SLM600', 'Kit with tools & containers']],
  ]],
  ['keychain.html', [
    'How many bags make 100 pieces?',
    'For 100 pieces of one design, compare one 100-piece bag of loose rings with ten 10-piece bags of either clasp option. These are packing examples. Confirm the order minimum and assembly separately.',
    [['CDK070', '30 mm loose split rings'], ['CDK5001-2', 'Rings with chain & clasp'], ['CDK26017', 'Tree charms with clasps']],
  ]],
]);
const selectorStyle = `<style>
#catalog-start{scroll-margin-top:120px}
.q-pick{margin:24px auto;padding:clamp(16px,3vw,32px);background:#f2f8f6;border:1px solid #d6e7e2;border-radius:18px;color:#173f3a}
.q-pick h2{margin:0;font-size:clamp(21px,2vw,28px);line-height:1.25;letter-spacing:-.02em}
.q-pick p{margin:10px 0 16px;max-width:95ch;line-height:1.55;font-size:15px}
.q-pick a{color:#096451;text-decoration:underline;text-underline-offset:3px;text-decoration-color:#a0c4ba}
.q-pick a:hover,.q-pick a:focus-visible{color:#103934;text-decoration-color:currentColor}
.q-pick-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;font-size:15px;line-height:1.35}
.q-pick-list.groups{grid-template-columns:repeat(4,minmax(0,1fr))}
.q-pick-list>div,.q-pick-list>a{background:white;border-radius:12px;padding:14px}
.q-pick-list>div a{display:block;padding:6px 0}
.q-pick h3{font-size:16px;line-height:1.3;margin:0 0 5px}
.q-pick-list>a{display:flex;align-items:center;gap:12px;font-weight:600}
.q-pick-list img{width:54px;height:54px;object-fit:contain;border-radius:8px}
.q-pick small{display:block;font-size:13px;margin-top:4px}
.q-pick-links{display:flex;flex-wrap:wrap;gap:12px 22px;margin-top:16px;font-size:14px;line-height:1.5}
.q-pick-links a:first-child{font-weight:700}
@media(max-width:850px){.q-pick-list{grid-template-columns:1fr}.q-pick-list.groups{grid-template-columns:repeat(2,minmax(0,1fr))}.q-pick-list{gap:8px}.q-pick-list>div,.q-pick-list>a{padding:10px}.q-pick-list>div a{padding:9px 0}.q-pick-list img{width:42px;height:42px}}
@media(max-width:370px){.q-pick-list.groups{grid-template-columns:1fr}}
</style>`;
function renderSelector(name, projectLink, html) {
  const [title, advice, choices] = selectors.get(name);
  const grouped = name === 'resin-charms.html';
  const slug = buyingRoutes.find(([, page]) => page + '.html' === name)[0];
  const products = catalog.categories.find(c => c.slug === slug).products;
  const seen = new Set();
  function link([sku, label]) {
    const item = products.find(p => p.sku === sku);
    if (!item || item.pdp !== 'p-' + sku.toLowerCase() + '.html' || seen.has(sku) ||
        !htmlFiles.includes(item.pdp) || (!grouped && (!item.image || !html.includes(item.pdp)))) {
      throw new Error('Check category selection: ' + name + ' / ' + sku);
    }
    seen.add(sku);
    const body = grouped ? htmlEscape(label) :
      `<img loading="lazy" width="54" height="54" alt="" src="${htmlEscape(item.image)}"><span>${htmlEscape(label)}<small>${sku}</small></span>`;
    return `<a href="${item.pdp}">${body}</a>`;
  }
  const items = grouped ? choices.map(([heading, group]) =>
    `<div><h3>${htmlEscape(heading)}</h3>${group.map(link).join('')}</div>`).join('') : choices.map(link).join('');
  if (seen.size !== (grouped ? 20 : 3)) throw new Error('Incomplete category selection: ' + name);
  return `<aside class="container q-pick" aria-label="Wholesale ordering">
    <h2>${htmlEscape(title)}</h2><p>${htmlEscape(advice)}</p>
    <div class="q-pick-list${grouped ? ' groups' : ''}">${items}</div>
    <div class="q-pick-links"><a href="#catalog-start">Browse the catalog ↓</a>${projectLink}
    <a href="resources.html#wholesale-order">Compare pricing, sample approval and delivery dates →</a></div></aside>`;
}

// The search grid is populated by JS. Keep these sample orders and the
// corresponding product advice available in the initial HTML as well.
const orderExamples = new Map([
  ['p-rw25891.html', {
    facts: ['12 × 10 mm', '100 pcs/bag'],
    link: 'Mini pizza cabochons · RW25891',
    label: 'Count pieces per kit',
    summary: 'For 120 miniature food kits with two pizzas each, compare 240 loose pieces with three full bags of 100.',
    description: 'Compare RW25891 triangular resin pizza cabochons for miniature food kits. Check the 12 × 10 mm size reference, back surface and 100-piece bag count.',
    advice: 'Three bags give 300 pieces, leaving 60 after packing 120 pairs. Before choosing a tray insert, ask for a ruler photo showing which edges measure 12 and 10 mm, plus a back view for mounting.'
  }],
  ['p-ma064.html', {
    facts: ['Polyester', '500 g/opp bag'],
    link: '3D rhombus sequins · MA064',
    label: 'Weigh the sample pouch',
    summary: 'A 500 g bag of polyester sequins gives 100 portions at 5 g each before handling losses.',
    description: 'Plan 5 g retail pouches from a 500 g bag of MA064 polyester rhombus sequins. Compare bulk and portioned packing for craft kits.',
    advice: 'Weigh one 5 g sample in your own pouch and check how the raised shapes sit below the seal. For 100 pouches, 500 g covers the target weight exactly. Allow extra for sampling and ask for separate bulk and filling costs.'
  }],
  ['p-slm707.html', {
    facts: ['green-hat clay slices', 'resin bottle decorations'],
    link: 'Hat and bottle slime mix · SLM707',
    label: 'Check the mix by component',
    summary: 'For one resin bottle per kit, confirm the bottle count separately from the weight of the green hat pieces.',
    description: 'Source SLM707 green hat polymer clay pieces and resin bottle decorations for St. Patrick’s Day slime kits. Ask for a bottle count per pack.',
    advice: 'For 60 jars with one bottle each, ask for 60 bottles and specify the hat topping by weight. A sample bag can show the design mix, but its total weight alone cannot confirm the number of bottles. Ask whether counted bottles can be packed separately.'
  }]
]);
function addOrderExample(name, html) {
  if (name === 'products.html') {
    const section = /<section class="section section-soft"><div class="container"><div class="section-head"><span class="eyebrow">Category Strategy<\/span>[\s\S]*?<\/section>/;
    if (!section.test(html)) throw new Error('Review the order comparison placement');
    const cards = Array.from(orderExamples, ([url, item]) =>
      '<div><h3>' + item.label + '</h3><p>' + item.summary + '</p><a class="text-link" href="' + url + '">' + item.link + ' →</a></div>');
    return html.replace(section, '<section class="section section-soft"><div class="container"><div class="section-head"><span class="eyebrow">Sample orders</span><h2>How much should I order for each kit?</h2><p>Use the piece count, fill weight or mix breakdown to compare supplier quotes.</p></div><div class="strategy-grid">' + cards.join('') + '</div></div></section>');
  }
  const item = orderExamples.get(name);
  if (!item) return html;
  const route = routeByPage.get(name);
  if (!route?.sku || item.facts.some(fact => !html.includes(fact))) throw new Error('Review order example for ' + name);
  route.advice = item.advice;
  const meta = /(<meta (?:name="description"|property="og:description") content=")[^"]*"/g;
  if (html.match(meta)?.length !== 2) throw new Error('Review descriptions for ' + name);
  return html.replace(meta, (_, start) => start + htmlEscape(item.description) + '"');
}

// Date of the selector release. Preserve later sitemap updates.
const mapPath = path.join(out, 'sitemap.xml');
let sitemap = await fs.readFile(mapPath, 'utf8');
for (const name of [...selectors.keys(), 'products.html', ...orderExamples.keys()]) {
  const prefix = '<loc>https://www.qulacrafts.com/' + name + '</loc><lastmod>';
  const start = sitemap.indexOf(prefix) + prefix.length;
  const date = sitemap.slice(start, start + 10);
  if (!sitemap.includes(prefix) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Check sitemap date: ' + name);
  const changed = selectors.has(name) ? '2026-12-13' : '2026-12-15';
  if (date < changed) sitemap = sitemap.slice(0, start) + changed + sitemap.slice(start + 10);
}
await fs.writeFile(mapPath, sitemap);

const htmlFiles = entries.filter(e => e.isFile() && e.name.endsWith('.html')).map(e => e.name);
const resinSource = await fs.readFile(path.join(out, 'resin-charms.html'), 'utf8');
const resinPages = buildResinPages(await renderResinCardSpecs(root, resinSource));
for (const name of resinPages.keys()) {
  if (name === 'resin-charms.html') continue;
  if (htmlFiles.includes(name)) throw new Error('Resin pagination would overwrite ' + name);
  htmlFiles.push(name);
}
for (const name of htmlFiles) {
  const file = path.join(out, name);
  let html = resinPages.get(name) ?? await fs.readFile(file, 'utf8');
  const before = Buffer.byteLength(html);
  html = addOrderExample(name, html);
  const route = routeByPage.get(name);
  if (route) {
    const marker = html.indexOf('</section>', html.indexOf('<main'));
    if (marker < 0) throw new Error('Missing buying guide placement on ' + name);
    const sectionEnd = marker + '</section>'.length;
    const label = route.sku ? 'Ordering ' + htmlEscape(route.sku) + ' in bulk?' : 'Planning a wholesale order?';
    const project = projectGuides.get(name);
    const projectLink = project ? ' <a href="' + project[0] + '">' + project[1] + ' →</a>' : '';
    let note = '<aside class="container guide-note" aria-label="Wholesale ordering"><p><strong>' + label + '</strong> ' + route.advice + projectLink +
      ' <a href="resources.html#wholesale-order">Compare pricing, sample approval and delivery dates →</a></p></aside>';
    if (selectors.has(name)) {
      const grid = '<div class="product-grid compact"';
      if (html.indexOf(grid) < sectionEnd || html.includes('id="catalog-start"')) throw new Error('Check catalog jump: ' + name);
      note = renderSelector(name, projectLink, html);
      html = html.replace(grid, grid + ' id="catalog-start"');
    }
    html = html.slice(0, sectionEnd) + renderBuyingBrief(name, html) + note + html.slice(sectionEnd);
    if (selectors.has(name)) html = html.replace('</head>', selectorStyle + '</head>');
  }

  html = html.replace(/\bhref=(["'])([^"']+)\1/gi, (all, quote, url) => {
    if (/^\/?index\.html(?:#.*)?$/.test(url)) return 'href=' + quote + url.replace(/^\/?index\.html/, '/') + quote;
    if (!/^(?:https:\/\/www\.qulacrafts\.com\/)?\/?quote\.html\?/.test(url)) return all;
    return 'href=' + quote + formStateLinks(url) + quote;
  });
  if (['seasonal-collections.html', 'guide-polymer-clay-sprinkles-bulk.html'].includes(name)) {
    // These above-the-fold images were lazy-loaded in the Lighthouse sample.
    html = html.replace(/(<main\b[\s\S]*?<img\b)([^>]*>)/i, (all, prefix, attrs) => {
      attrs = attrs.replace(/\sloading=["']lazy["']/i, ' loading="eager"');
      if (!/\bfetchpriority=/.test(attrs)) attrs = ' fetchpriority="high"' + attrs;
      if (name.startsWith('guide-') && !/\bsrcset=/.test(attrs)) {
        attrs = ' srcset="assets/images/responsive-20261029/polymer-clay-slices-cover-v2-680f8f51-360w.webp 360w, assets/images/responsive-20261029/polymer-clay-slices-cover-v2-680f8f51-640w.webp 640w, assets/images/responsive-20261029/polymer-clay-slices-cover-v2-680f8f51-960w.webp 960w" sizes="(max-width: 900px) calc(100vw - 48px), 860px"' + attrs;
      }
      return prefix + attrs;
    });
  }
  if (name === 'guide-seasonal-craft-calendar.html') {
    // The complete repository graph confirmed this SKU really had only one
    // incoming page; most other sampled warnings were a 100-page crawl artifact.
    const products = ['p-yx4102.html', 'p-yx163.html', 'p-yx4057.html', 'p-yx421.html'].map(pdp => {
      const product = catalog.categories.flatMap(c => c.products).find(p => p.pdp === pdp);
      if (!product) throw new Error('Missing published seasonal comparison product: ' + pdp);
      return '<a href="' + product.pdp + '">' + htmlEscape(product.titleFull || product.title) + '</a>';
    });
    html = html.replace('</main>', '<aside class="container guide-note">Compare current seasonal products: ' + products.join(' · ') + '.</aside></main>');
  }
  if (html.includes('assets/js/analytics.js')) {
    // Parse-time markup and its CSS reserve space before the first paint. The
    // existing consent code still owns all choices, cookies and tracking gates.
    html = html.replace('</head>', '<link rel="stylesheet" href="assets/css/analytics-consent.css" data-consent-style></head>');
    html = html.replace(/<main\b/, consent + '<main');
  }
  const preloads = imagePreloads(html);
  if (preloads) {
    html = html.replace(/<link\b(?=[^>]*\brel=["']preload["'])(?=[^>]*\bas=["']image["'])[^>]*>/gi, '');
    // Discover hero images before the inlined CSS, while keeping charset first.
    const marker = html.match(/<meta\b(?=[^>]*\bname=["']viewport["'])[^>]*>/i)?.[0] || '<head>';
    html = html.replace(marker, marker + preloads);
  }
  html = html.replace(/\b(href|src)=(["'])(\/?assets\/[^"'?#]+)(?:\?[^"']*)?\2/g, (all, key, quote, asset) => {
    const version = fingerprints.get(asset.replace(/^\//, ''));
    return version ? `${key}=${quote}${asset}?v=${version}${quote}` : all;
  });
  html = await minify(html, { collapseWhitespace: true, conservativeCollapse: true, removeComments: true, minifyCSS: true, minifyJS: false });
  await fs.writeFile(file, html);
  savings.html.before += before; savings.html.after += Buffer.byteLength(html); savings.html.files++;
}
// Test sitemap discovery on three generated listings only. Keep the matched
// product-link cohorts and the comparison pages (15, 20, 21) out of this change.
// These pages are built from the current catalog, so never invent a lastmod.
const discoveryPages = [4, 16, 22];
const additions = [];
for (const number of discoveryPages) {
  const name = 'resin-charms-page-' + number + '.html';
  if (!resinPages.has(name)) continue;
  const page = await fs.readFile(path.join(out, name), 'utf8');
  const url = 'https://www.qulacrafts.com/' + name;
  if (!page.includes('<link rel="canonical" href="' + url + '"') ||
      !page.includes('<meta name="robots" content="index,follow">') ||
      !page.includes('<article class="product-card"')) {
    throw new Error('Check resin listing before publishing: ' + name);
  }
  const loc = '<loc>' + url + '</loc>';
  if (!sitemap.includes(loc)) additions.push('  <url>' + loc + '</url>');
}
if (additions.length) {
  if (!sitemap.includes('</urlset>')) throw new Error('Missing sitemap closing tag');
  sitemap = sitemap.replace('</urlset>', additions.join('\n') + '\n</urlset>');
  await fs.writeFile(mapPath, sitemap);
}
console.log(JSON.stringify({ output: 'dist', savings }, null, 2));
