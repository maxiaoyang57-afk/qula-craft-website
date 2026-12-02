"""Buyer-facing comparisons for the resin and polymer clay catalogues."""
from html import escape

PRODUCTS = {
    "rw25888": ("Pearl shell", "About 25 mm", "100 pieces per bag",
                "RW25888 pearl shell resin cabochons measure about 25 mm. Compare the shell outline with your layout and request a sample from the 100-piece reference pack."),
    "rw25840": ("Pastel starfish", "32 × 32 mm", "100 pieces per bag",
                "RW25840 pastel starfish resin cabochons measure 32 × 32 mm. Allow room for the tips when planning a frame layout. The reference bag contains 100 pieces."),
    "yx076": ("Yellow-green apple", "5 mm", "500 g per bag",
              "YX076 yellow-green apple polymer clay slices measure 5 mm and come in 500 g reference bags. Use a weighed sample to plan portions for fruit-themed craft kits."),
    "yx165": ("Red ladybug", "5 mm", "500 g per bag",
              "YX165 red ladybug polymer clay slices measure 5 mm. Plan garden-themed craft kits by weight using the 500 g reference bag and a measured trial portion."),
}

CATEGORIES = {
    "resin-charms": (
        "Compare shell and starfish resin cabochons",
        "Trace the available space on your frame or accessory. Compare the shell outline with the wider starfish tips, then check the reverse on a sample before choosing an adhesive.",
        ("rw25888", "rw25840")),
    "polymer-clay-slices": (
        "Choose a 5 mm clay slice for your kit",
        "The apple and ladybug designs share a size and bag weight. Choose the motif, weigh one finished kit portion, then divide the bag weight by that portion to estimate your yield.",
        ("yx076", "yx165")),
}


def shortlist(slug, entries):
    heading, advice, keys = CATEGORIES[slug]
    cards = []
    for key in keys:
        name, size, pack, _ = PRODUCTS[key]
        sku = escape(entries[key]["sku"])
        photo = escape(entries[key]["imagesLocal"][0], quote=True)
        cards.append(
            f'<article><a href="p-{key}.html"><img src="{photo}" loading="lazy" '
            f'width="96" height="96" style="object-fit:contain" alt="{sku} {escape(name)}">'
            f'<h3>{escape(name)} · {sku}</h3></a><p>{size} · {pack}</p></article>'
        )
    return (f'<section class="section" data-catalog-shortlist="{slug}"><div class="container">'
            f'<h2>{heading}</h2><p>{advice}</p><div class="article-grid">'
            + ''.join(cards) + '</div></div></section>')
