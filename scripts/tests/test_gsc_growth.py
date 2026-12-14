import json,re,unittest,hashlib
from pathlib import Path
from collections import Counter
from html import unescape
from urllib.parse import parse_qs, urlsplit
ROOT=Path(__file__).resolve().parents[2]
class GrowthTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.rows=json.loads((ROOT/'scripts/data/gsc-growth-177-20261130.json').read_text())
  cls.entries={e['assetKey']:e for e in json.loads((ROOT/'assets/data/pdp-data.json').read_text())}
 def test_scope(self):
  self.assertEqual(len(self.rows),177)
  counts=Counter(r['category'] for r in self.rows)
  self.assertEqual(len(counts),9)
  self.assertEqual(counts['pvc-plastic-charms'],17)
  self.assertTrue(all(n==20 for k,n in counts.items() if k!='pvc-plastic-charms'))
 def test_product_identity_and_semantics(self):
  for r in self.rows:
   with self.subTest(key=r['key']):
    name='p-'+r['key']+'.html';text=(ROOT/name).read_text()
    self.assertNotRegex(text,r'<meta[^>]+name="robots"[^>]+noindex')
    self.assertIn('rel="canonical" href="https://www.qulacrafts.com/'+name+'"',text)
    obj=json.loads(re.search(r'<script type="application/ld\+json" data-growth-entity="true">(.*?)</script>',text,re.S)[1])
    self.assertEqual(obj['about']['identifier'],self.entries[r['key']]['sku'])
    self.assertEqual(obj['description'],r['metaDescription'])
    self.assertEqual(text.count('data-growth-related='),1)
    self.assertIn('quote.html?',text)
 def test_bingsu_and_no_hole_facts(self):
  rows={r['key']:r for r in self.rows}
  self.assertNotIn('Stringing',rows['ym377']['metaTitle'])
  for key in ['ym109','ym109-2']:
   self.assertIn('Tube',rows[key]['title'])
   self.assertNotIn('Size',self.entries[key]['specs'])
   self.assertIn('data-product-identity=',(ROOT/f'p-{key}.html').read_text())
  self.assertEqual(self.entries['monica-ym109-2']['specs']['Size'],'2*3mm')
 def test_reviewed_quote_links_keep_the_selected_product_name(self):
  catalog=json.loads((ROOT/'assets/data/product-catalog.json').read_text())
  products={p['pdp']:p for category in catalog['categories'] for p in category['products']}
  for row in self.rows:
   with self.subTest(key=row['key']):
    filename='p-'+row['key']+'.html'
    links=re.findall(r'href="(quote\.html\?[^"]+)"',(ROOT/filename).read_text())
    if products[filename].get('inquiryUrl'):
     links.append(products[filename]['inquiryUrl'])
    selections=[parse_qs(urlsplit(unescape(link)).query) for link in links]
    names=[params['product'][0] for params in selections if params.get('sku')==[row['sku']] and params.get('product')]
    accepted={row['title'],row['sku']+' '+row['title']}
    self.assertTrue(names)
    self.assertTrue(set(names)<=accepted,(row['key'],names))
 def test_links(self):
  for path in ROOT.glob('*.html'):
   for block in re.findall(r'<!-- growth-[\w-]+:start -->(.*?)<!-- growth-[\w-]+:end -->',path.read_text(),re.S):
    for dest in re.findall(r'href="([^"]+)"',block):self.assertTrue((ROOT/dest).is_file(),(path.name,dest))
 def test_protected_sources(self):
  baseline=json.loads((ROOT/'docs/gsc-growth-baseline-20261130.json').read_text())
  # Keep the Nov 30 snapshot immutable. Pin the exact reviewed successor:
  # #262 RX044, #263 CZB25784, #269 YA445 + 163 catalogIndex shifts.
  expected=baseline['files'].copy()
  pdp='assets/data/pdp-data.json'
  self.assertEqual(expected[pdp],'fec8e5c071ac47fd91b67cd4d3f15812ad9d865d4bea587e816df8b919cb97a0')
  expected[pdp]='6079912af86c487166bbbd48e266cf27ea86cced8cedac02c4a01578ab2cf9fc'  # aadabd8
  for name,sha in expected.items():
   with self.subTest(source=name):
    self.assertEqual(hashlib.sha256((ROOT/name).read_bytes()).hexdigest(),sha)
  cat=json.loads((ROOT/'assets/data/product-catalog.json').read_text())
  pages=[p['pdp'] for c in cat['categories'] for p in c['products']]
  self.assertNotIn('p-ya445.html',baseline['publicPages'])
  self.assertEqual(sorted(pages),sorted(baseline['publicPages']+['p-ya445.html']))
if __name__=='__main__':unittest.main()
