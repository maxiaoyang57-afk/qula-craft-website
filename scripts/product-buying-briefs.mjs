const buyingBriefs = [
  {
    "key": "czb25784",
    "category": "beads-for-pens",
    "question": "Will these vertical-hole bear beads fit my beadable pen?",
    "select": "Check the widest part of your pen rod and the length left after spacers. CZB25784 has a 2 mm bottom-center hole. Confirm bead height and try a sample on your own blank and check which way its face points when the pen closes.",
    "price": "List loose bears by color, or give the number of kits and bears per kit. Ask for the loose-bead unit price, any sorting or retail packing charge, and the cost of a fit sample.",
    "deliveryQuestion": "How can I quote bear pen beads for delivery to Canada?",
    "delivery": "For delivery to Canada, give the city, province and postal code, plus the date your pen kits go into assembly. Ask for separate sample and bulk dispatch estimates so you can test the 2 mm hole on your pen rod before the full order is packed.",
    "application": "Pen kit fit sample and bulk bear bead pricing by color"
  },
  {
    "key": "rx044",
    "category": "pvc-plastic-charms",
    "question": "Will a 40 × 24 mm resin tangerine fit my miniature display?",
    "select": "RX044 is a decorative resin citrus piece measuring 40 × 24 mm. It is not edible. Mark a 40 × 24 mm outline on your display or case, allow room around adjoining pieces and request a side view with thickness before approving the layout.",
    "price": "Give the number of displays and pieces per display. Ask for the price per piece, pieces per bag, any counted-kit packing charge, and one sample for checking color, scale and the back surface.",
    "deliveryQuestion": "How do I get a US delivery quote for 40 × 24 mm resin orange slices?",
    "delivery": "Give the US city, state and ZIP code, the number of display sets and the orange slices per set. Ask for separate prices for the pieces, counted set packing and freight. Request an estimated arrival date for the packed sets and confirm which charges are included.",
    "application": "Decorative resin tangerines for display kits: sample, counted packing and freight"
  },
  {
    "key": "rw5306",
    "category": "slime-charms",
    "question": "Can I source miniature wooden honey dipper sticks for slime kits?",
    "select": "RW5306 is a wooden craft accessory for a honey-themed slime kit or display. Compare the full stick with your jar opening and retail pack. Ask for a ruler photo of the overall length and head width, then check the surface finish on a sample.",
    "price": "Specify the number of kits and sticks per kit. Ask for a bulk count and a separate price for individually packed sticks if the kit needs them. Confirm pack quantity, sample cost and freight for that configuration.",
    "deliveryQuestion": "Can I get wooden honey dipper sticks delivered to Australia for slime kits?",
    "delivery": "Send the Australian suburb, state and postcode, kit assembly date and sticks per kit. Request carton dimensions and freight estimates for loose sticks and individually packed sticks so you can compare the cost per finished kit.",
    "application": "Wooden honey dipper craft props for slime kits: count, packing, sample and delivery"
  },
  {
    "key": "cdk074",
    "category": "jewelry-accessories",
    "question": "Will a heart swivel clasp fit my bag charm attachment?",
    "select": "For CDK074, identify the heart style and finish from the product photos. Request the clear gate opening, ring inner diameter and material of that selection. Try it on the intended loop and check that the closed clasp swivels freely.",
    "price": "List quantities by finish and ask whether each quoted unit includes both clasp and key ring. Compare loose hardware with sets counted into retail bags; request sample, packing and freight charges separately.",
    "deliveryQuestion": "How do I quote heart swivel clasp sets for UK delivery?",
    "delivery": "Give the UK town and postcode, quantities by finish and your assembly date. Ask whether the sample and bulk sets ship separately, how many complete clasp-and-ring sets each carton holds, and which delivery charges the quote includes.",
    "application": "Heart swivel clasp and key ring sets: size check, finish, sample and delivery"
  }
];

export const categoryBriefs = new Map(buyingBriefs.map(brief => [brief.category + '.html', ['p-' + brief.key + '.html#buying-brief', brief.question]]));
const productBriefs = new Map(buyingBriefs.map(brief => ['p-' + brief.key + '.html', brief]));

export function renderBuyingBrief(name, html) {
  const brief = productBriefs.get(name);
  if (!brief) return '';
  const sku = brief.key.toUpperCase();
  const quote = [...html.matchAll(/href="(quote\.html\?[^"]+)"/g)].map(match => new URLSearchParams(match[1].slice('quote.html?'.length).replaceAll('&amp;', '&'))).find(params => params.get('sku') === sku);
  if (!quote) throw new Error('Missing product inquiry for ' + name);
  quote.set('entry_page', '/' + name);
  quote.set('application', brief.application);
  const href = 'quote.html?' + quote.toString().replaceAll('&', '&amp;');
  return `<section id="buying-brief" class="container guide-note"><h2>${brief.question}</h2><p>${brief.select}</p><h3>What should my quote include?</h3><p>${brief.price}</p><h3>${brief.deliveryQuestion}</h3><p>${brief.delivery}</p><p><a class="btn btn-primary" href="${href}">Request a sample and itemized quote for ${sku} →</a></p></section>`;
}
