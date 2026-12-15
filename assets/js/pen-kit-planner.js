// The two catalog examples are sold in 100-piece reference bags.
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
