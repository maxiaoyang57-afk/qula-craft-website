import './check-catalog-scope.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { canonicalLinks, sitemapPageUrls, validateSitemapUrls } from './seo-url-guards.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = fs.readdirSync(root).filter((name) => name.endsWith('.html')).sort();
const base = 'https://www.qulacrafts.com/';
const failures = [];
const titles = new Map();
const descriptions = new Map();
const canonicals = new Map();
const organizationLogo = 'https://www.qulacrafts.com/assets/images/favicon.png';
const analyticsId = 'G-KKT7E44TD2';
const analyticsPath = path.join(root, 'assets', 'js', 'analytics.js');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/product-catalog.json'), 'utf8'));
const pdpData = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/pdp-data.json'), 'utf8'));
const pdpCopy = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/pdp-copy.json'), 'utf8'));
const pdpCopyByFile = new Map();
// QULA is an inquiry catalog. Historical source tiers are never current offers.
const quoteOnlyFiles = new Set(pdpData.map(entry => `p-${entry.assetKey}.html`));
for (const entry of pdpData) {
  if (entry.pricingMode && entry.pricingMode !== 'quote_only') {
    failures.push(`pdp-data.json: ${entry.assetKey} must use inquiry-only pricing`);
  }
  if (entry.priceTiers?.length) {
    failures.push(`pdp-data.json: ${entry.assetKey} must not publish unconfirmed price tiers`);
  }
  const copy = pdpCopy[entry.assetKey];
  if (!copy || copy.sku !== entry.sku) {
    failures.push(`pdp-copy.json: missing or mismatched copy for ${entry.assetKey}`);
    continue;
  }
  if (!copy.displayTitle || !copy.metaTitle) failures.push(`pdp-copy.json: incomplete title copy for ${entry.assetKey}`);
  if (copy.metaDescription.length < 80 || copy.metaDescription.length > 160) {
    failures.push(`pdp-copy.json: ${entry.assetKey} description is ${copy.metaDescription.length} characters`);
  }
  pdpCopyByFile.set(`p-${entry.assetKey}.html`, copy);
}
for (const assetKey of Object.keys(pdpCopy)) {
  if (!pdpData.some((entry) => entry.assetKey === assetKey)) failures.push(`pdp-copy.json: unknown asset key ${assetKey}`);
}
const categoryAliases = { 'polymer-clay-slices': 'polymer-clay-sprinkles', 'plastic-beads': 'acrylic-beads', 'plastic-sequins': 'glitter-sequins-fillers' };
const categoryPages = new Map(catalog.categories.map((category) => [(categoryAliases[category.slug] || category.slug) + '.html', category]));
const entityPriorityPages = new Set([
  'index.html',
  'resin-charms.html',
  'acrylic-beads.html',
  'polymer-clay-sprinkles.html',
  'products.html',
  'guide-slime-business-supply-checklist.html',
  'guide-seasonal-craft-calendar.html',
  'guide-bingsu-beads-slime-fillers.html',
  'guide-beadable-pen-beads.html',
  'customization.html',
  'p-rw26460.html',
  'p-rw26774.html',
  'p-rw26775.html',
  'p-rw26776.html',
  'p-rw26777.html',
  'p-rw26796.html',
  'p-rw26800.html',
  'p-rw26813.html',
  'p-rw26814.html',
  'p-rw26819.html',
  'p-yx162.html',
  'p-yx3150.html',
  'p-yx3461.html',
]);
const ctrPriorityMetadata = new Map([
  ['polymer-clay-sprinkles.html', { title: 'Polymer Clay Slices Wholesale for Slime & Crafts | Qula Craft', description: 'Wholesale polymer clay slices and fake sprinkles for slime, nail art and DIY kits. Browse stock mixes, custom shapes, packaging and B2B pricing.' }],
  ['guide-bingsu-beads-slime-fillers.html', { title: 'Bingsu Beads for Slime: Bulk Packs, Texture & Filler Guide', description: 'Compare bingsu beads, fishbowl beads and foam for slime by texture, material, bleed risk and dosing, with 500g pack guidance and bulk sourcing tips.' }],
  ['guide-slime-business-supply-checklist.html', { title: 'Slime Business Supplies Checklist: Charms, Beads & Packaging', description: 'Plan a slime shop supply list with charms, clay sprinkles, bingsu beads, glitter and packaging, plus trial-pack planning and safety paperwork.' }],
  ['guide-beadable-pen-beads.html', { title: 'Beadable Pen Beads Wholesale: Sizes, Focal Beads & Sourcing', description: 'Source beadable pen beads wholesale with hole-fit, focal bead, lot size and theme guidance for DIY pen makers, craft stores and private-label kits.' }],
  ['customization.html', { title: 'Custom Craft Supplies OEM/ODM & Private Label | Qula Craft', description: 'Custom polymer clay slices, resin charms, bead mixes and packaging for B2B buyers. Send your design for OEM/ODM samples, logo labels and wholesale quotes.' }],
]);


function validateCatalogSchema(value, file) {
  if (Array.isArray(value)) {
    for (const item of value) validateCatalogSchema(item, file);
    return;
  }
  if (!value || typeof value !== 'object') return;
  const types = [].concat(value['@type'] || []);
  if (types.includes('Product') && !value.offers && !value.review && !value.aggregateRating) {
    failures.push(`${file}: inquiry-only Product must not claim product rich-result eligibility`);
  }
  // These catalog exports contain price tiers, not a live inventory feed or
  // individually published offers. Do not infer either from the tier count.
  if (file.startsWith('p-') && types.includes('AggregateOffer')) {
    if ('availability' in value || 'offerCount' in value) {
      failures.push(`${file}: catalog price tiers cannot establish availability or offerCount`);
    }
  }
  if (categoryPages.has(file) && types.includes('Product')) {
    failures.push(`${file}: category must link to PDPs instead of declaring Product rich results`);
  }
  if (categoryPages.has(file) && types.includes('ItemList')) {
    const expected = categoryPages.get(file).products;
    const items = value.itemListElement || [];
    if (items.length !== expected.length || value.numberOfItems !== expected.length) {
      failures.push(`${file}: catalog ItemList count differs from source catalog`);
    }
    for (const [index, item] of items.entries()) {
      const product = expected[index];
      if (!product || item['@type'] !== 'ListItem' || item.position !== index + 1 ||
          item.url !== base + product.pdp || item.name !== (product.titleFull || product.title) ||
          item.image !== base + product.image || item.item) {
        failures.push(`${file}: catalog ItemList entry ${index + 1} differs from its product`);
      }
    }
  }
  for (const item of Object.values(value)) validateCatalogSchema(item, file);
}

function validateOrganizationLogos(value, file) {
  if (Array.isArray(value)) {
    for (const item of value) validateOrganizationLogos(item, file);
    return;
  }
  if (!value || typeof value !== 'object') return;
  const logoUrl = typeof value.logo === 'string' ? value.logo : value.logo?.url;
  if (value['@type'] === 'Organization' && logoUrl !== organizationLogo) {
    failures.push(`${file}: Organization must reference the verified QULA logo`);
  }
  for (const item of Object.values(value)) validateOrganizationLogos(item, file);
}


function collectSchemaNodes(value, nodes = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectSchemaNodes(item, nodes);
    return nodes;
  }
  if (!value || typeof value !== 'object') return nodes;
  nodes.push(value);
  for (const item of Object.values(value)) collectSchemaNodes(item, nodes);
  return nodes;
}

function decode(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&quot;/g, '"')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function add(map, key, file) {
  if (!key) return;
  const list = map.get(key) || [];
  list.push(file);
  map.set(key, list);
}

const indexable = [];
for (const file of files) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const noindex = /<meta[^>]+name="robots"[^>]+noindex/i.test(html);
  const title = decode((html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '');
  const description = decode((html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1] || '');
  const ogTitle = decode((html.match(/<meta\s+property="og:title"\s+content="([^"]*)"/i) || [])[1] || '');
  const ogDescription = decode((html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/i) || [])[1] || '');
  const h1 = decode((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '');
  const pageCanonicals = canonicalLinks(html);
  const canonical = pageCanonicals[0] || '';
  const analyticsTags = html.match(/<script\s+src="\/?assets\/js\/analytics\.js\?v=[^"]+"\s+defer><\/script>/gi) || [];
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  const quoteOnly = /<b>(?:Quoted by pack and quantity|Wholesale pricing by quotation|Packaging &amp; MOQ)<\/b>/i.test(html);
  if (quoteOnlyFiles.has(file) && !quoteOnly) {
    failures.push(`${file}: source pricing policy requires inquiry-only copy`);
  }
  if (quoteOnlyFiles.has(file) && /From\s*\$|itemprop=["'](?:price|lowPrice|highPrice)["']/i.test(html)) {
    failures.push(`${file}: unconfirmed public product price remains`);
  }
  const schemaNodes = [];

  if (!title) failures.push(`${file}: missing title`);
  if (/^Wholesale .* from Qula Craft\. Reference SKU/.test(description)) {
    failures.push(`${file}: product description falls back to category-only copy`);
  }
  if (['index.html', 'products.html'].includes(file) && /<span class="pill">In Stock<\/span>/.test(html)) {
    failures.push(`${file}: category badge must not assert unverified inventory`);
  }
  if (/\b(?:for|and|with|of|in|to)\s+\([A-Z0-9-]+\)(?:\s*\||\s*$)/i.test(title)) {
    failures.push(`${file}: title ends with a dangling preposition before the SKU`);
  }
  if (/\b(?:for|and|with|of|in|to)\.\s/i.test(description) || /,\.\s/.test(description)) {
    failures.push(`${file}: meta description contains a truncated phrase`);
  }
  if (description.endsWith('…') || !/[.!?]$/.test(description)) failures.push(`${file}: meta description must end as a complete sentence`);
  if (/Suggested proof to replace later|From Yiwu; batch reports on request|live stock listing|Live production item|Every item below is in production today/i.test(html)) {
    failures.push(`${file}: internal, truncated or unverified stock wording remains`);
  }
  if (/\bfor choose\b|\bNails Art\b|\bDoll House\b|\b1bag\b|\bPlearl\b|\bGllitter\b|\bDecorfor\b|\bPhoneCase\b/i.test(html)) {
    failures.push(`${file}: known public-copy typo remains`);
  }
  if (ctrPriorityMetadata.has(file)) {
    const expectedMeta = ctrPriorityMetadata.get(file);
    if (title !== expectedMeta.title) failures.push(`${file}: CTR priority title changed unexpectedly`);
    if (description !== expectedMeta.description) failures.push(`${file}: CTR priority description changed unexpectedly`);
    if (ogTitle !== expectedMeta.title) failures.push(`${file}: CTR priority og:title differs from title`);
    if (ogDescription !== expectedMeta.description) failures.push(`${file}: CTR priority og:description differs from description`);
  }
  if (pdpCopyByFile.has(file)) {
    const expected = pdpCopyByFile.get(file);
    const expectedWhatsApp = `https://wa.me/8618632026595?text=Hello%20Qula%20Craft%2C%20I%20just%20viewed%20SKU%20${expected.sku}%20and%20would%20like%20to%20discuss%20a%20custom%20quote.%20Can%20we%20chat%3F`;
    if (title !== expected.metaTitle) failures.push(`${file}: PDP title differs from public copy data`);
    if (description !== expected.metaDescription) failures.push(`${file}: PDP description differs from public copy data`);
    if (h1 !== expected.displayTitle) failures.push(`${file}: PDP H1 differs from public copy data`);
    if (ogTitle !== expected.metaTitle) failures.push(`${file}: PDP og:title differs from public copy data`);
    if (ogDescription !== expected.metaDescription) failures.push(`${file}: PDP og:description differs from public copy data`);
    if (!html.includes(`<a class="btn btn-wa-3d" href="${expectedWhatsApp}"`)) {
      failures.push(`${file}: PDP WhatsApp inquiry link differs from the SKU-specific message`);
    }
  }
  if (h1Count !== 1) failures.push(`${file}: expected one H1, found ${h1Count}`);
  if (analyticsTags.length !== 1) failures.push(`${file}: expected one versioned GA4 analytics script, found ${analyticsTags.length}`);
  if (/https:\/\/qulacrafts\.com(?:\/|["'])/i.test(html)) {
    failures.push(`${file}: non-www absolute QULA URL must use the canonical www host`);
  }
  if (/quantitys\b|\bbagss\b/i.test(html)) failures.push(`${file}: malformed pricing copy`);

  for (const raw of html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(raw[1]);
      collectSchemaNodes(data, schemaNodes);
      validateOrganizationLogos(data, file);
      validateCatalogSchema(data, file);
      if (quoteOnly && schemaNodes.some(node => [].concat(node['@type'] || []).includes('Product'))) {
        failures.push(`${file}: quote-only page must not publish Product markup`);
      }
    } catch (error) {
      failures.push(`${file}: invalid JSON-LD (${error.message})`);
    }
  }

  if (quoteOnlyFiles.has(file) && schemaNodes.some(node =>
    [].concat(node['@type'] || []).some(type => ['Product', 'Offer', 'AggregateOffer', 'PriceSpecification'].includes(type)) ||
    ['price', 'lowPrice', 'highPrice', 'priceCurrency'].some(key => key in node))) {
    failures.push(`${file}: inquiry-only product must not publish offer or price data`);
  }

  if (pdpCopyByFile.has(file)) {
    const expected = pdpCopyByFile.get(file);
    const product = schemaNodes.find((node) => node['@type'] === 'Product');
    if (!quoteOnly && (!product || product.name !== expected.displayTitle || product.description !== expected.metaDescription ||
        product.isFamilyFriendly !== expected.isFamilyFriendly)) {
      failures.push(`${file}: Product schema differs from public copy data`);
    }
    const crumb = schemaNodes.find(node => node['@type'] === 'BreadcrumbList');
    const last = crumb?.itemListElement?.at(-1);
    if (!last || last.name !== expected.sku || last.item !== base + file) {
      failures.push(`${file}: breadcrumb must retain the exact SKU and canonical product URL`);
    }
  }

  if (entityPriorityPages.has(file)) {
    const orgId = base + '#organization';
    const organizations = schemaNodes.filter((node) =>
      node['@type'] === 'Organization' && node['@id'] === orgId
    );
    if (organizations.length !== 1) {
      failures.push(`${file}: expected exactly one canonical Organization entity, found ${organizations.length}`);
    } else {
      const org = organizations[0];
      if (org.legalName !== 'Yiwu Sola Craft Co., Ltd.') {
        failures.push(`${file}: canonical Organization legalName changed unexpectedly`);
      }
      const sameAs = new Set([].concat(org.sameAs || []));
      for (const required of ['https://solagarland.en.alibaba.com/', 'https://www.youtube.com/channel/UCKeqaiZQYSMGdKvRAcLMnJQ']) {
        if (!sameAs.has(required)) failures.push(`${file}: canonical Organization missing sameAs ${required}`);
      }
      const credentials = [].concat(org.hasCredential || []);
      if (credentials.some((credential) => credential?.['@type'] === 'EducationalOccupationalCredential')) {
        failures.push(`${file}: company audit/verification must not use EducationalOccupationalCredential`);
      }
    }

    const websites = schemaNodes.filter((node) => node['@type'] === 'WebSite' && node.url === base);
    if (websites.length !== 1 || websites[0].publisher?.['@id'] !== orgId) {
      failures.push(`${file}: WebSite must reference the canonical Organization as publisher`);
    }
  }

  for (const img of html.match(/<img\b[^>]*>/gi) || []) {
    // Empty-src elements are hidden client-side placeholders, not crawlable images.
    if (/\bsrc=""/i.test(img)) continue;
    if (!/\balt="[^"]*"/i.test(img)) failures.push(`${file}: image missing alt attribute`);
    if (!/\bwidth="\d+"/i.test(img) || !/\bheight="\d+"/i.test(img)) {
      failures.push(`${file}: image missing numeric width/height`);
    }
  }

  if (noindex) continue;
  indexable.push(file);
  const expected = file === 'index.html' ? base : base + file;
  if (pageCanonicals.length !== 1) failures.push(`${file}: expected exactly one canonical link, found ${pageCanonicals.length}`);
  if (!description) failures.push(`${file}: missing meta description`);
  if (title.length > 65) failures.push(`${file}: title is ${title.length} characters`);
  if (description.length < 80 || description.length > 160) {
    failures.push(`${file}: description is ${description.length} characters`);
  }
  if (canonical !== expected) failures.push(`${file}: canonical should be ${expected}`);
  add(titles, title, file);
  add(descriptions, description, file);
  add(canonicals, canonical, file);

  const price = html.match(/<b>From \$[^<]+ \/ ([^<]+)<\/b> · MOQ ([^—<]+)/i);
  if (price) {
    const family = (text) => /\b(?:bag|bags|box|boxes|set|sets|roll|rolls)\b/i.test(text)
      ? 'pack'
      : /\b(?:pc|pcs|piece|pieces|pair|pairs)\b/i.test(text) ? 'piece' : null;
    if (family(price[1]) && family(price[2]) && family(price[1]) !== family(price[2])) {
      failures.push(`${file}: price unit ${price[1]} conflicts with MOQ ${price[2].trim()}`);
    }
  }
}

const analyticsSource = fs.readFileSync(analyticsPath, 'utf8');
if (!analyticsSource.includes(`var GA_ID='${analyticsId}'`)) {
  failures.push(`assets/js/analytics.js: expected QULA measurement ID ${analyticsId}`);
}
if (/G-XXXXXXXXXX|\/XXXX\//.test(analyticsSource)) {
  failures.push('assets/js/analytics.js: placeholder measurement ID or placeholder guard remains');
}

for (const [label, map] of [['title', titles], ['description', descriptions], ['canonical', canonicals]]) {
  for (const [value, owners] of map) {
    if (owners.length > 1) failures.push(`duplicate ${label}: ${owners.join(', ')} (${value.slice(0, 80)})`);
  }
}

const crawlPriorityInboundMinimum = new Map([
  ['polymer-clay-sprinkles.html', 10],
  ['resin-charms.html', 10],
  ['slime-charms.html', 10],
  ['guide-polymer-clay-sprinkles-bulk.html', 3],
  ['p-rw26746.html', 3],
]);
for (const [target, minimum] of crawlPriorityInboundMinimum) {
  let linkingPages = 0;
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const link = new RegExp(`href=["']${escaped}(?:[?#][^"']*)?["']`, 'i');
  for (const source of files) {
    if (source === target) continue;
    const html = fs.readFileSync(path.join(root, source), 'utf8');
    if (link.test(html)) linkingPages += 1;
  }
  if (linkingPages < minimum) {
    failures.push(`${target}: only ${linkingPages} internal linking pages; expected at least ${minimum}`);
  }
}

const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
if (sitemap.includes('\\n</urlset>')) failures.push('sitemap.xml: contains a literal \\n escape before </urlset>');
const urlsetOpenCount = sitemap.split('<urlset').length - 1;
const urlsetCloseCount = sitemap.split('</urlset>').length - 1;
if (urlsetOpenCount !== 1 || urlsetCloseCount !== 1) failures.push('sitemap.xml: expected exactly one urlset root');
const urlOpenCount = sitemap.split('<url>').length - 1;
const urlCloseCount = sitemap.split('</url>').length - 1;
if (urlOpenCount !== urlCloseCount) failures.push('sitemap.xml: unbalanced url elements');
// Read every page location before validating the host. Filtering first can hide
// foreign-host, asset and duplicate entries from the release guard.
const sitemapUrls = sitemapPageUrls(sitemap);
const expectedUrls = new Set(indexable.map((file) => file === 'index.html' ? base : base + file));
failures.push(...validateSitemapUrls(sitemapUrls, expectedUrls));

const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const hasCanonicalRedirect = (vercel.redirects || []).some((rule) =>
  rule.destination === 'https://www.qulacrafts.com/:path*' &&
  (rule.has || []).some((condition) => condition.type === 'host' && condition.value === 'qulacrafts.com')
);
if (!hasCanonicalRedirect) failures.push('vercel.json: missing non-www to www canonical redirect');
const redirects = vercel.redirects || [];
// The production edge did not redirect the apex root with the wildcard rule.
// Keep an explicit host-scoped root rule; a hostless rule would loop on www.
if (!redirects.some((rule) => rule.source === '/' && rule.destination === base && rule.statusCode === 301 &&
    rule.has?.some((condition) => condition.type === 'host' && condition.value === 'qulacrafts.com'))) {
  failures.push('vercel.json: missing explicit apex root 301 redirect');
}
if (!redirects.some((rule) => rule.source === '/index.html' && rule.destination === '/' && rule.statusCode === 301 && !rule.has)) {
  failures.push('vercel.json: missing preview-safe index.html to root 301');
}
if (!redirects.some((rule) => rule.source === '/index.html' && rule.destination === base && rule.statusCode === 301 &&
    rule.has?.some((condition) => condition.type === 'host' && condition.value === 'qulacrafts.com'))) {
  failures.push('vercel.json: missing single-hop apex index.html redirect');
}
for (const rule of redirects) {
  if (rule.statusCode && 'permanent' in rule) failures.push('vercel.json: statusCode and permanent are mutually exclusive');
}

const globalHeaders = (vercel.headers || []).find((rule) => rule.source === '/(.*)')?.headers || [];
const cspReportOnly = globalHeaders.find((header) => header.key.toLowerCase() === 'content-security-policy-report-only')?.value || '';
for (const directive of ["default-src 'self'", "object-src 'none'", "form-action 'self' https://formsubmit.co"]) {
  if (!cspReportOnly.includes(directive)) failures.push(`vercel.json: CSP Report-Only missing ${directive}`);
}
if (globalHeaders.some((header) => header.key.toLowerCase() === 'content-security-policy')) {
  failures.push('vercel.json: CSP must remain Report-Only during the observation phase');
}

// A replaced product image must update both its manifest fingerprint and the
// intrinsic dimensions in the PDP. This prevents stale layout metadata from
// silently shipping after gallery replacements.
const batchManifestPath = path.join(root, 'docs', 'product-batch-manifest-20260912.json');
const batchManifest = JSON.parse(fs.readFileSync(batchManifestPath, 'utf8'));
const currentGalleryChecks = new Map(batchManifest.products.map(product => [product.sku, product]));
const extensionManifest = JSON.parse(fs.readFileSync(path.join(root, 'docs/product-batch-manifest-20261018-extension.json'), 'utf8'));
for (const product of extensionManifest.products) {
  currentGalleryChecks.set(product.sku, { ...product, slug: product.pdp });
}
const finalManifest = JSON.parse(fs.readFileSync(path.join(root, 'docs/product-batch-manifest-20261018-final.json'), 'utf8'));
for (const product of finalManifest.products) {
  currentGalleryChecks.set(product.sku, { ...product, slug: product.pdp });
}
for (const product of currentGalleryChecks.values()) {
  const htmlPath = path.join(root, product.slug);
  const html = fs.readFileSync(htmlPath, 'utf8');
  for (const image of product.imageOutputs) {
    const imagePath = path.join(root, image.path);
    if (!fs.existsSync(imagePath)) {
      failures.push(`${product.slug}: missing batch image ${image.path}`);
      continue;
    }
    const digest = crypto.createHash('sha256').update(fs.readFileSync(imagePath)).digest('hex');
    if (digest !== image.sha256) failures.push(`${image.path}: SHA-256 differs from batch manifest`);
    const escaped = image.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tag = (html.match(new RegExp(`<img\\b[^>]*src=["']${escaped}["'][^>]*>`, 'i')) || [])[0] || '';
    if (!tag) failures.push(`${product.slug}: missing gallery image ${image.path}`);
    else if (!new RegExp(`\\bwidth=["']${image.width}["']`, 'i').test(tag) ||
             !new RegExp(`\\bheight=["']${image.height}["']`, 'i').test(tag)) {
      failures.push(`${product.slug}: stale dimensions for ${image.path}`);
    }
  }
}

if (failures.length) {
  console.error(`SEO checks failed (${failures.length}):`);
  for (const failure of failures.slice(0, 80)) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`SEO checks passed: ${indexable.length} indexable pages, unique metadata/canonicals, valid JSON-LD, complete image attributes, canonical host enforced.`);
