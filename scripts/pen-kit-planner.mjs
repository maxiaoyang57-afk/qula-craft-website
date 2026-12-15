import fs from 'node:fs/promises';
import path from 'node:path';

const guide = 'blog-beadable-pen-bead-size-guide.html';
const application = 'applications.html';
const changed = '2026-12-15';

function touchSitemap(xml, file) {
  const loc = '<loc>https://www.qulacrafts.com/' + file + '</loc>';
  const start = xml.indexOf(loc);
  const end = xml.indexOf('</url>', start);
  if (start < 0 || end < 0) throw new Error('Missing sitemap record for ' + file);
  const entry = xml.slice(start, end);
  const date = entry.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1];
  if (!date) throw new Error('Missing sitemap date for ' + file);
  return date < changed ? xml.slice(0, start) + entry.replace('<lastmod>' + date, '<lastmod>' + changed) + xml.slice(end) : xml;
}

// Generate assets for the two approved source pages before fingerprinting.
// The quote form, product references and resin listing schedule are unchanged.
export async function addPenKitPlanner(out) {
  const read = file => fs.readFile(path.join(out, file), 'utf8');
  const write = (file, content) => fs.writeFile(path.join(out, file), content);
  const page = await read(guide);
  if (!(await read(application)).includes(guide + '#pen-kit-planner') ||
      !page.includes('id="pen-kit-planner"') || !page.includes('assets/js/pen-kit-planner.js')) {
    throw new Error('Check the pen kit guide entry and calculator');
  }
  for (const sku of ['czb26846', 'ya855']) {
    const product = await read('p-' + sku + '.html');
    if (!page.includes('href="p-' + sku + '.html"') ||
        !product.includes('100 pieces per bag') || !/approx\. 2 mm/i.test(product)) {
      throw new Error('Recheck the planner link, reference pack and opening for ' + sku);
    }
  }
  await write('assets/js/pen-kit-planner.js', client);
  await fs.appendFile(path.join(out, 'assets/css/pen-bead-guide.css'), css);
  await write('sitemap.xml', touchSitemap(touchSitemap(await read('sitemap.xml'), guide), application));
}

const css = `
/* Inline quantity example on the illustrated sizing guide only. */
.pen-plan{scroll-margin-top:112px;padding:clamp(16px,3vw,38px);margin:28px 0;background:#f1f6ef;border-radius:24px;border:1px solid #dbe6d8}
.pen-plan h2{max-width:850px}
.pen-plan a:not(#pp-quote){color:#165b4c;text-underline-offset:3px;text-decoration:underline}
.pen-plan [hidden]{display:none!important}
.pp-work,.pp-notes{display:grid;grid-template-columns:1fr 1.25fr;gap:clamp(16px,2vw,28px);margin:24px 0}
.pp-settings,.pp-bags{background:#fff;border-radius:16px;padding:clamp(16px,2vw,26px);min-width:0}
.pp-settings[hidden]+.pp-bags{grid-column:1/-1}
.pp-counts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:17px 14px;margin:20px 0 14px}
.pp-counts label,.pp-counts input{display:block;color:#29473e;line-height:1.4}
.pp-counts label{font-weight:600;font-size:13px}
.pp-counts input{font-size:17px;width:100%;min-width:0;border:1px solid #9db1a9;border-radius:8px;background:#fcfcfb;padding:10px 9px;margin-top:6px;font-variant-numeric:tabular-nums}
.pp-counts input[aria-invalid=true]{border-color:#a02940}
.pen-plan :focus-visible{outline:3px solid #287564;outline-offset:3px}
.pen-plan .pp-help,.pen-plan .pp-status{font-size:13px;line-height:1.55;color:#526760;margin:12px 0}
.pen-plan .pp-error{color:#9e1c30}
#pp-reset{background:none;font:inherit;font-size:13px;padding:7px 0;cursor:pointer;color:#175949;text-decoration:underline;text-underline-offset:4px;border:0}
.pp-head,.pp-row,.pp-row a{display:flex;align-items:center;gap:12px;justify-content:space-between}
.pp-head h3{margin:0}
#pp-total{font-size:14px;background:#e6f2ed;color:#175949;font-weight:700;border-radius:18px;padding:4px 12px;white-space:nowrap}
.pp-row{padding:14px 0;border-bottom:1px solid #dfebe2;line-height:1.45}
.pp-row img{width:60px;height:60px;object-fit:contain;border-radius:9px;flex-shrink:0}
.pp-row a{font-size:15px;justify-content:flex-start;font-weight:600}
.pp-row a small{display:block;font-weight:400;line-height:1.6}
.pen-plan .pp-row p{margin:0;text-align:right;font-size:13px;color:#4a5e57;min-width:85px}
.pp-row strong{display:block;font-size:17px;color:#24473d}
#pp-quote{display:block;background:#186253;border-radius:10px;font-size:15px;color:white;text-align:center;text-decoration:none;padding:10px 14px;font-weight:600}
#pp-quote:hover{background:#104c40}
.pen-plan .pp-notes{grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:0}
.pen-plan .pp-notes p{font-size:14px;line-height:1.64;margin:0}
@media(max-width:940px){.pp-work{grid-template-columns:1fr}.pp-counts{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(max-width:680px){.pp-counts{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 9px}.pp-counts label{font-size:12px;display:flex;flex-direction:column;justify-content:space-between}.pen-plan .pp-notes{grid-template-columns:1fr}.pen-plan h3{font-size:17px}.pp-row{align-items:flex-start;flex-direction:column;gap:6px}.pen-plan .pp-row p{display:flex;align-items:center;gap:6px 12px;text-align:left;flex-wrap:wrap}.pp-row strong{font-size:15px}.pp-head{flex-wrap:wrap}.pen-plan{scroll-margin-top:88px}.pen-plan h2{font-size:27px}}
`;

const client = String.raw`// The two catalog examples are sold in 100-piece reference bags.
// Quantities never determine sample fit, design availability or MOQ.
(() => {
  const block = document.getElementById('pen-kit-planner');
  if (!block) return;
  const find = id => block.querySelector('#pp-' + id);
  const fields = ['pens', 'spare', 'fox', 'round'].map(find);
  const quote = find('quote');
  const status = find('status');
  const format = n => n.toLocaleString('en-US');
  const unit = (n, word) => format(n) + ' ' + word + (n === 1 ? '' : 's');
  const parts = [
    { id: 'fox', sku: 'CZB26846', pack: 100 },
    { id: 'round', sku: 'YA855', pack: 100 }
  ];
  function update() {
    const [pens, spare, fox, round] = fields.map(input => input.valueAsNumber);
    const invalid = fields.find(input => !input.validity.valid || !Number.isSafeInteger(input.valueAsNumber));
    const empty = !invalid && !fox && !round;
    for (const input of fields) {
      input.setAttribute('aria-invalid', String(!input.validity.valid || (empty && fields.indexOf(input) > 1)));
    }
    if (invalid || empty) {
      const message = invalid
        ? invalid.labels[0].textContent.trim() + ' must be a whole number from ' + invalid.min + ' to ' + format(Number(invalid.max)) + '.'
        : 'Include at least one bead per pen.';
      status.textContent = message;
      status.classList.add('pp-error');
      find('total').textContent = '—';
      for (const part of parts) find(part.id + '-result').textContent = '—';
      quote.hidden = true;
      quote.removeAttribute('href');
      return;
    }
    const lines = [];
    const spoken = [];
    let total = 0;
    parts.forEach(({ id, sku, pack }, i) => {
      const needed = (pens + spare) * [fox, round][i];
      const bags = Math.ceil(needed / pack);
      const left = bags * pack - needed;
      const label = document.createElement('strong');
      label.textContent = bags ? unit(bags, 'bag') : 'Omitted';
      const detail = bags ? format(needed) + ' needed · ' + format(left) + ' left' : '';
      find(id + '-result').replaceChildren(label, detail);
      if (bags) {
        lines.push(sku + ' ' + unit(bags, 'bag') + ' (' + format(needed) + ' needed)');
        spoken.push(sku + ' ' + unit(bags, 'bag'));
      }
      total += bags;
    });
    const batch = unit(pens, 'pen') + (spare ? ' + ' + unit(spare, 'spare set') : '');
    find('total').textContent = unit(total, 'bag');
    status.classList.remove('pp-error');
    status.textContent = batch + ' · ' + spoken.join(' · ');
    const params = new URLSearchParams({
      product: 'Pen beads for ' + batch,
      category: 'Beads for Pens',
      image: 'assets/images/pen-fit-guide/heart-bead-pen-buying-guide-cover.jpg',
      application: batch + ' | ' + lines.join(' + '),
      entry_context: 'guide',
      entry_title: 'Pen kit bead calculator',
      entry_page: '/blog-beadable-pen-bead-size-guide.html'
    });
    quote.href = 'quote.html#rfq:' + params.toString();
    quote.hidden = false;
  }
  find('reset').addEventListener('click', () => {
    fields.forEach(input => { input.value = input.defaultValue; });
    update();
  });
  fields.forEach(input => input.addEventListener('input', update));
  window.addEventListener('pageshow', update);
  update();
  block.querySelector('.pp-settings').hidden = false;
})();
`;
