import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
test.beforeEach(async({context})=>{
 const origin=process.env.GROWTH_PREVIEW_URL;
 const secret=process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
 if(origin&&secret)await context.route(origin+'/**',route=>route.continue({headers:{...route.request().headers(),'x-vercel-protection-bypass':secret}}));
});
const rows=JSON.parse(readFileSync('scripts/data/gsc-growth-177-20261130.json','utf8'));
const guidance=JSON.parse(readFileSync('scripts/data/growth-category-guidance.json','utf8'));
for(const [slug,g] of Object.entries(guidance))test('GSC category and inquiry '+slug,async({page,context})=>{
 await context.route(/formsubmit\.co|google-analytics\.com|googletagmanager\.com|clarity\.ms|\/api\/inquiry/,r=>r.abort());
 await page.goto('/'+g[0],{waitUntil:'domcontentloaded'});
 await expect(page.locator('[data-growth-category="'+slug+'"]')).toContainText(g[1]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 const row=rows.find(r=>r.category===slug);
 await page.goto('/p-'+row.key+'.html',{waitUntil:'domcontentloaded'});
 await expect(page.locator('h1')).toHaveText(row.title);
 await expect(page.locator('meta[name="description"]')).toHaveAttribute('content',row.metaDescription);
 await expect(page.locator('[data-growth-related] a')).toHaveCount(3);
 const img=page.locator('.gallery-main img');
 await expect(img).toBeVisible();await expect.poll(()=>img.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 const cta=page.locator('.pdp-cta a[href^="quote.html?"]').first();
 const params=new URL(await cta.getAttribute('href'),'https://www.qulacrafts.com').searchParams;
 await cta.press('Enter');await expect(page.locator('#hiddenSku')).toHaveValue(params.get('sku'));
});
for(const key of ['ym109','ym109-2','monica-ym109-2'])test('Bingsu identity '+key,async({page,context})=>{
 await context.route(/formsubmit\.co|google-analytics\.com|googletagmanager\.com|clarity\.ms|\/api\/inquiry/,r=>r.abort());
 await page.goto('/p-'+key+'.html',{waitUntil:'domcontentloaded'});
 await expect(page.locator('[data-product-identity]')).toHaveCount(1);
 await expect(page.locator('h1')).toContainText('Tube');
 const params=new URL(await page.locator('.pdp-cta a[href^="quote.html?"]').first().getAttribute('href'),'https://www.qulacrafts.com').searchParams;
 expect(params.get('sku')).toBe(key==='monica-ym109-2'?'YM109-2':'YM109');
 expect(params.get('image')).toContain('/'+key+'/');
});
