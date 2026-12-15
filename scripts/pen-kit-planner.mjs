import fs from 'node:fs/promises';
import path from 'node:path';

const guide = 'blog-beadable-pen-bead-size-guide.html';
const application = 'applications.html';
const changed = '2026-12-15';
const description = 'Check the hole, threaded tip and usable rod length on a beadable pen. Calculate whole bags of resin and acrylic beads for your batch, including spare sets.';

function insertOnce(source, anchor, replacement) {
  if (source.split(anchor).length !== 2) {
    throw new Error('Review the pen planner placement at ' + anchor);
  }
  return source.replace(anchor, () => replacement);
}

function renderGuide(html) {
  const examples = '<section class="pen-chapter" id="product-examples">';
  const jump = '<a href="#product-examples">Shop by specification';
  const currentCss = /<link rel="stylesheet" href="assets\/css\/pen-bead-guide\.css[^"]*">/g;
  const [style] = html.match(currentCss) || [];
  if (!style) throw new Error('Pen guide styles not found');
  html = insertOnce(html, style, style + '\n<script src="assets/js/pen-kit-planner.js" defer></script>');
  html = insertOnce(html, jump, '<a href="#pen-kit-planner">Calculate bags per order</a>' + jump);
  html = insertOnce(html, examples, planner + '\n\n' + examples);
  const old = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
  if (!old) throw new Error('Missing pen guide description');
  if (old === 'Measure bead diameter, hole size and usable pen-rod length. Use illustrated sizing steps, a stack calculation and a wholesale checklist to choose pen beads.') {
    html = html.replaceAll(old, description);
  }
  return html.replace('Updated November 6, 2026', 'Updated December 15, 2026')
    .replace('"dateModified": "2026-11-06"', '"dateModified": "' + changed + '"');
}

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

// The change is limited to the deployed copy. Do not mutate the source catalog,
// the original guide template, quote handling, or the separate resin experiment.
export async function addPenKitPlanner(out) {
  const read = file => fs.readFile(path.join(out, file), 'utf8');
  const write = (file, content) => fs.writeFile(path.join(out, file), content);
  const line = 'Build theme-sorted pen lines from focal beads, spacers, acrylic accents and matching hardware.';
  const link = 'Already have pen blanks? Check the rod and <a class="text-link" href="' + guide + '#pen-kit-planner">calculate how many bags of beads to buy</a> for your next batch.';
  for (const sku of ['czb26846', 'ya855']) {
    const page = await read('p-' + sku + '.html');
    if (!page.includes('100 pieces per bag') || !/approx\. 2 mm/i.test(page)) {
      throw new Error('Recheck the reference pack and opening for ' + sku);
    }
  }
  await write(application, insertOnce(await read(application), line, link));
  await write(guide, renderGuide(await read(guide)));
  await write('assets/js/pen-kit-planner.js', client);
  await fs.appendFile(path.join(out, 'assets/css/pen-bead-guide.css'), css);
  await write('sitemap.xml', touchSitemap(touchSitemap(await read('sitemap.xml'), guide), application));
}

const planner = `<section class="pen-plan" id="pen-kit-planner" data-ux-no-reveal aria-labelledby="pen-plan-title">
  <span class="pen-kicker">WHOLESALE PLANNING · BEADS ONLY</span>
  <h2 id="pen-plan-title">How many bags of beads do I need for a pen kit order?</h2>
  <p>Allow one fox and two round beads per pen in this example. For 60 pens, that’s 60 foxes and 120 rounds. Round each design up to whole bags of 100. The same three bags cover 100 pens if you can use every color and style.</p>
  <div class="pp-work">
    <div class="pp-settings" hidden>
      <h3>Plan your batch</h3>
      <div class="pp-counts">
        <label>Pens to make<input id="pp-pens" type="number" inputmode="numeric" min="1" max="1000000" step="1" value="60" required></label>
        <label>Spare bead sets<input id="pp-spare" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="0" required></label>
        <label>Foxes per pen<input id="pp-fox" type="number" inputmode="numeric" min="0" max="100" step="1" value="1" required></label>
        <label>Rounds per pen<input id="pp-round" type="number" inputmode="numeric" min="0" max="100" step="1" value="2" required></label>
      </div>
      <p class="pp-help">Each spare set uses the same bead counts as one pen. Enter 0 to leave a bead out.</p>
      <button type="button" id="pp-reset">Restore the 60-pen example</button>
    </div>
    <div class="pp-bags">
      <div class="pp-head"><h3>Whole bags by design</h3><span id="pp-total">3 bags</span></div>
      <div class="pp-row">
        <a href="p-czb26846.html"><img src="assets/images/pdp/czb26846/czb26846-1-orange-fox-resin-craft-beads.png" alt="" width="82" height="82" loading="lazy"><span>Resin fox beads <small>CZB26846 · 100 per bag</small></span></a>
        <p id="pp-fox-result"><strong>1 bag</strong>60 needed · 40 left</p>
      </div>
      <div class="pp-row">
        <a href="p-ya855.html"><img src="assets/images/pdp/ya855/ya855-1-ab-heart-acrylic-round-beads-20261018c.jpg" alt="" width="82" height="82" loading="lazy"><span>14 mm acrylic rounds <small>YA855 · 100 per bag</small></span></a>
        <p id="pp-round-result"><strong>2 bags</strong>120 needed · 80 left</p>
      </div>
      <p class="pp-status" role="status" aria-live="polite" aria-atomic="true" id="pp-status">For 60 pens, with no extra sets.</p>
      <a id="pp-quote" href="quote.html?product=Pen+bead+order&amp;category=Beads+for+Pens&amp;application=Pen+kit+planning&amp;entry_context=guide&amp;entry_page=%2Fblog-beadable-pen-bead-size-guide.html">Review a quote request →</a>
    </div>
  </div>
  <div class="pp-notes">
    <div><h3>Will a 2 mm rod fit?</h3><p>Both beads have an opening of about 2 mm. A 2 mm rod can still be too tight. <a href="#pen-measurements">Measure the threaded tip and usable length</a>, then test the stack and end cap on a sample. The 14 mm figure is the round bead’s outer diameter.</p></div>
    <div><h3>Need matching sets?</h3><p>Ask for the count of each fox style and the color mix before you order. A mixed bag may not cover a single-color run. Confirm the minimum order separately. The calculation excludes pen blanks, refills, spacers and packaging.</p></div>
  </div>
</section>`;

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
