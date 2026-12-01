"""Capture invariants and wire the durable review into existing generators."""
import hashlib,json,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
p=ROOT/'docs/gsc-growth-baseline-20261130.json'
if not p.exists():
 names=['assets/data/pdp-data.json','assets/data/verified-product-specs.json','assets/js/quote.js','vercel.json','robots.txt']
 names=[n for n in names if (ROOT/n).exists()]
 cat=json.loads((ROOT/'assets/data/product-catalog.json').read_text())
 p.write_text(json.dumps({'baseCommit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'files':{n:hashlib.sha256((ROOT/n).read_bytes()).hexdigest() for n in names},'publicPages':sorted(p['pdp'] for c in cat['categories'] for p in c['products'])},indent=2)+'\n')
p=ROOT/'scripts/pdp_public_copy.py';s=p.read_text()
if 'GROWTH_REVIEWS =' not in s:
 s=s.replace('def public_title(entry: dict) -> str:',"""GROWTH_REVIEWS = {r['key']: r for r in json.loads(
    (Path(__file__).resolve().parent / 'data/gsc-growth-177-20261130.json').read_text()
)} if (Path(__file__).resolve().parent / 'data/gsc-growth-177-20261130.json').exists() else {}

def public_title(entry: dict) -> str:
    if entry['assetKey'] in GROWTH_REVIEWS:
        return GROWTH_REVIEWS[entry['assetKey']]['title']""")
 s=s.replace('def meta_title(entry: dict, display_title: str) -> str:',"""def meta_title(entry: dict, display_title: str) -> str:
    if entry['assetKey'] in GROWTH_REVIEWS:
        return GROWTH_REVIEWS[entry['assetKey']]['metaTitle']""")
 s=s.replace('    sku = entry["sku"]\n    if entry["assetKey"] in PRODUCT_DETAILS:',"""    sku = entry["sku"]
    if entry['assetKey'] in GROWTH_REVIEWS:
        return GROWTH_REVIEWS[entry['assetKey']]['metaDescription']
    if entry["assetKey"] in PRODUCT_DETAILS:""")
 s=s.replace('    return specs\n',"""    if entry.get('assetKey') == 'ym109' and specs.get('Product Type') == 'Badge & Emblem':
        specs.pop('Product Type')
    return specs
""")
 p.write_text(s)
p=ROOT/'scripts/gen_pdp.py';s=p.read_text()
if 'from apply_gsc_growth import' not in s:
 p.write_text(s+'\n# Preserve the reviewed GSC-priority content after regeneration.\nfrom apply_gsc_growth import apply as apply_gsc_growth\napply_gsc_growth()\n')
