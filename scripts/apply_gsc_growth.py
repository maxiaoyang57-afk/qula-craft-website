"""Apply the GSC-priority review; preserve source facts and commercial URL identity."""
import html,json,re,subprocess
from catalog_shortlists import CATEGORIES, PRODUCTS, shortlist
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit
ROOT=Path(__file__).resolve().parents[1]
BASE='https://www.qulacrafts.com/'
TITLES=dict(l.split('|',1) for l in (ROOT/'scripts/data/gsc-growth-titles-20261130.txt').read_text().splitlines() if l)
GUIDANCE=json.loads((ROOT/'scripts/data/growth-category-guidance.json').read_text())
E=html.escape
def section(text,key,body):
 block='<!-- '+key+':start -->\n'+body+'\n<!-- '+key+':end -->'
 pat=r'<!-- '+key+r':start -->.*?<!-- '+key+r':end -->'
 return re.sub(pat,lambda _:block,text,flags=re.S) if re.search(pat,text,re.S) else text.replace('</main>',block+'\n</main>',1)
def meta(text,key,val):
 return re.sub(r'(<meta\b[^>]*(?:name|property)="'+re.escape(key)+r'"[^>]*content=")[^"]*(")',lambda m:m[1]+E(val,quote=True)+m[2],text,count=1)
def heading(path):
 return re.sub('<[^>]+>','',html.unescape(re.search(r'<h1[^>]*>(.*?)</h1>',(ROOT/path).read_text(),re.S)[1])).strip()
def sync_inquiry_title(text, sku, title):
    """Keep the selected product title consistent in the quotation and basket."""
    def update_link(match):
        href = match[0]
        params = parse_qs(urlsplit(html.unescape(href)).query)
        if params.get('sku') != [sku] or not params.get('product'):
            return href
        prefix = sku + ' ' if params['product'][0].startswith(sku + ' ') else ''
        return re.sub(r'((?:[?&]|&amp;)product=)([^&"#]+)',
                      lambda m: m[1] + quote(prefix + title, safe=''), href, count=1)
    text = re.sub(r'quote\.html\?[^"<>\s]+', update_link, text)
    def update_panel(match):
        return re.sub(r'data-title="[^"]*"', lambda _: 'data-title="' + html.escape(title) + '"', match[0])
    return re.sub(r'<div class="pdp-cta"[^>]*>.*?</div>', update_panel, text, count=1, flags=re.S)

def apply():
 entries={e['assetKey']:e for e in json.loads((ROOT/'assets/data/pdp-data.json').read_text())}
 copies=json.loads((ROOT/'assets/data/pdp-copy.json').read_text())
 catalog=json.loads((ROOT/'assets/data/product-catalog.json').read_text())
 public={p['pdp']:(p,c) for c in catalog['categories'] for p in c['products']}
 assert len(TITLES)==177
 oldfiles={p.name:p.read_text() for p in ROOT.glob('*.html')}
 raw=(ROOT/'assets/data/pdp-data.json').read_bytes()
 rows=[]
 for key,title in TITLES.items():
  e=entries[key];p,c=public['p-'+key+'.html'];g=GUIDANCE[c['slug']]
  old=copies[key]['displayTitle']
  mt=title+' | '+e['sku']
  if len(mt)>72:mt=title+' | Qula Craft'
  desc=title+'. SKU '+e['sku']+'. Request current packing, selection and wholesale quotation.'
  if len(desc)>160:desc=title+'. Confirm packing and request a wholesale quotation.'
  if key=='ym109':desc='Iridescent PET bingsu tube beads for slime, SKU YM109. Compare the original product photos; confirm tube dimensions and current packing by inquiry.'
  if key=='ym109-2':desc='PET bingsu tube beads for slime, legacy YM109 reference. Keep this product photo with your inquiry; confirm dimensions and selected packing.'
  if key in PRODUCTS:desc=PRODUCTS[key][3]
  assert 80<=len(desc)<=160,(key,len(desc))
  assert len(mt)<=72,(key,mt)
  copies[key].update(displayTitle=title,metaTitle=mt,metaDescription=desc)
  for f in ['title','titleFull','titleShort']:p[f]=title
  if p.get('inquiryUrl'):
   p['inquiryUrl']=sync_inquiry_title(p['inquiryUrl'],e['sku'],title)
  p['imageAlt']=e['sku']+' '+title
  path=ROOT/('p-'+key+'.html');text=path.read_text()
  text=text.replace(E(old,quote=True),E(title,quote=True)).replace(quote(old,safe=''),quote(title,safe=''))
  text=sync_inquiry_title(text,e['sku'],title)
  text=re.sub(r'<title>.*?</title>',lambda _:'<title>'+E(mt)+'</title>',text,count=1,flags=re.S)
  text=re.sub(r'(<h1[^>]*>).*?(</h1>)',lambda m:m[1]+E(title)+m[2],text,count=1,flags=re.S)
  for n,v in [('description',desc),('og:title',mt),('twitter:title',mt),('og:description',desc),('twitter:description',desc)]:text=meta(text,n,v)
  def alt(m):
   tag=m[0];src=re.search(r'\bsrc="([^"]+)"',tag)
   rel=html.unescape(src[1]).split('?')[0] if src else ''
   if rel not in e.get('imagesLocal',[]):return tag
   i=e['imagesLocal'].index(rel);labels=e.get('galleryLabels',[])
   label=labels[i] if i<len(labels) else ('Product photograph' if i==0 else 'Product reference image '+str(i+1))
   return re.sub(r'\balt="[^"]*"',lambda _:'alt="'+E(e['sku']+' '+title+' — '+label,quote=True)+'"',tag)
  text=re.sub(r'<img\b[^>]*>',alt,text)
  body='<section class="section" data-growth-related="'+key+'"><div class="container"><h2>Plan your '+E(e['sku'])+' order</h2><ul>'+''.join('<li><a href="'+url+'">'+E(heading(url))+'</a></li>' for url in [g[0],g[3],g[4]])+'</ul></div></section>'
  text=section(text,'growth-related',body)
  if key in ('ym109','ym109-2','monica-ym109-2'):
   note='This reference is a PET tube-shaped bingsu filler. The two legacy YM109 pages retain their own photos and inquiry links. YM109-2 is a separate model; its listed dimensions must not be applied to YM109.'
   body='<section class="section" data-product-identity="'+key+'"><div class="container"><h2>Which bingsu reference are you ordering?</h2><p>'+note+'</p><ul>'+''.join('<li><a href="p-'+k+'.html">'+E(TITLES[k])+' — '+('YM109-2' if k=='monica-ym109-2' else 'YM109')+'</a></li>' for k in ('ym109','ym109-2','monica-ym109-2') if k!=key)+'</ul></div></section>'
   text=section(text,'growth-identity',body)
   if key=='ym109':text=re.sub(r'<tr><td><b>Product Type</b></td><td>Badge &amp; Emblem</td></tr>','',text)
  obj={'@context':'https://schema.org','@type':'WebPage','@id':BASE+path.name+'#webpage','url':BASE+path.name,'name':mt,'description':desc,'inLanguage':'en','about':{'@type':'Thing','@id':BASE+path.name+'#item','name':title,'identifier':e['sku'],'url':BASE+path.name,'image':[BASE+x for x in e.get('imagesLocal',[])[:1]]},'publisher':{'@id':BASE+'#organization'}}
  text=re.sub(r'<script type="application/ld\+json" data-growth-entity="true">.*?</script>\n?','',text,flags=re.S)
  text=text.replace('</head>','<script type="application/ld+json" data-growth-entity="true">'+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'</script>\n</head>')
  path.write_text(text)
  rows.append({'key':key,'sku':e['sku'],'category':c['slug'],'title':title,'metaTitle':mt,'metaDescription':desc,'source':'assets/data/pdp-data.json#'+key})
 (ROOT/'scripts/data/gsc-growth-177-20261130.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
 (ROOT/'assets/data/pdp-copy.json').write_text(json.dumps(copies,ensure_ascii=False,indent=2)+'\n')
 (ROOT/'assets/data/product-catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=1)+'\n')
 for path in ROOT.glob('*.html'):
  if path.name=='seasonal-collections.html':continue
  def card(m):
   t=m[0];links=re.findall(r'href="p-([^"?#]+)\.html"',t)
   if not links or len(set(links))!=1 or links[0] not in TITLES:return t
   name=E(TITLES[links[0]],quote=True)
   t=re.sub(r'(<h3[^>]*>\s*<a\b[^>]*>).*?(</a>\s*</h3>)',lambda m:m[1]+name+m[2],t,flags=re.S)
   return re.sub(r'data-title="[^"]*"',lambda _:'data-title="'+name+'"',t)
  text=re.sub(r'<article\b[^>]*class="product-card[^"\n]*".*?</article>',card,path.read_text(),flags=re.S)
  path.write_text(text)
 from catalog_schema import catalog_list_item
 pages={}
 for slug,g in GUIDANCE.items():
  path=ROOT/g[0];cat=next(c for c in catalog['categories'] if c['slug']==slug)
  block='<section class="section" data-growth-category="'+slug+'"><div class="container"><h2>'+E(g[1])+'</h2><p>'+E(g[2])+'</p><p><a href="'+g[3]+'">'+E(heading(g[3]))+'</a></p></div></section>'
  text=section(path.read_text(),'growth-category',block)
  if slug in CATEGORIES:
   # Place the comparison between the category hero and the catalog.
   text=re.sub(r'<section class="section" data-catalog-shortlist="[^"]+">.*?</section>', '',text,flags=re.S)
   hero=text.index('</section>',text.index('<main'))+len('</section>')
   text=text[:hero]+shortlist(slug,entries)+text[hero:]
  def schema(m):
   obj=json.loads(m[1])
   if obj.get('@type')!='ItemList':return m[0]
   obj['itemListElement']=[catalog_list_item(p,i+1) for i,p in enumerate(cat['products'])]
   return '<script type="application/ld+json">'+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'</script>'
  path.write_text(re.sub(r'<script type="application/ld\+json">(.*?)</script>',schema,text,flags=re.S))
  selected=[r for r in rows if r['category']==slug][:4]
  for page in [g[3],g[4],'applications.html']:pages.setdefault(page,[]).append((cat['name'],selected))
 for page,groups in pages.items():
  path=ROOT/page;body='<section class="section" data-growth-products="true"><div class="container"><h2>Product references for your shortlist</h2>'
  for name,selected in groups:
   body+='<h3>'+E(name)+'</h3><ul>'+''.join('<li><a href="p-'+r['key']+'.html">'+E(r['title'])+' ('+E(r['sku'])+')</a></li>' for r in selected)+'</ul>'
  path.write_text(section(path.read_text(),'growth-products',body+'</div></section>'))
 subprocess.run(['node','scripts/sync-seasonal-collections.mjs','--write'],cwd=ROOT,check=True,capture_output=True)
 path=ROOT/'llms-full.txt';text=path.read_text()
 for row in rows:
  pattern=r'^- \[[^\n]*?\]\('+re.escape(BASE+'p-'+row['key']+'.html')+r'\):.*$'
  line='- ['+row['title']+']('+BASE+'p-'+row['key']+'.html): SKU '+row['sku']+' · '+row['metaDescription']
  text=re.sub(pattern,lambda _:line,text,flags=re.M)
 path.write_text(text)
 changed={p.name for p in ROOT.glob('*.html') if p.read_text()!=oldfiles[p.name]}
 path=ROOT/'sitemap.xml';text=path.read_text()
 pilot_pages={GUIDANCE[slug][0] for slug in CATEGORIES} | {'p-'+key+'.html' for key in PRODUCTS} | {'guide-bingsu-beads-slime-fillers.html'}
 for name in changed | pilot_pages:
  pattern=r'(<url>\s*<loc>'+re.escape(BASE+name)+r'</loc>.*?<lastmod>)([^<]+)(</lastmod>)'
  updated='2026-12-02' if name in pilot_pages else '2026-12-01'
  text=re.sub(pattern,lambda m:m[1]+max(m[2],updated)+m[3],text,flags=re.S)
 for row in rows:
  e=entries[row['key']]
  pattern=r'<url>\s*<loc>'+re.escape(BASE+'p-'+row['key']+'.html')+r'</loc>.*?</url>'
  def caption(block):
   def im(m):
    node=m[0];src=re.search(r'<image:loc>(.*?)</image:loc>',node)
    rel=html.unescape(src[1]).removeprefix(BASE) if src else ''
    if rel not in e.get('imagesLocal',[]):return node
    i=e['imagesLocal'].index(rel);ls=e.get('galleryLabels',[])
    label=ls[i] if i<len(ls) else ('Product photograph' if i==0 else 'Product reference image '+str(i+1))
    return re.sub(r'<image:title>.*?</image:title>',lambda _:'<image:title>'+E(row['title']+' — '+label)+'</image:title>',node,flags=re.S)
   return re.sub(r'<image:image>.*?</image:image>',im,block[0],flags=re.S)
  text=re.sub(pattern,caption,text,flags=re.S)
 path.write_text(text)
 assert (ROOT/'assets/data/pdp-data.json').read_bytes()==raw
 print(json.dumps({'reviewed_products':len(rows),'changed_html':len(changed),'categories':len(GUIDANCE),'content_pages':len(pages)}))
if __name__=='__main__':apply()
