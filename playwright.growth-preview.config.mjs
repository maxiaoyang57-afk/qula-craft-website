import {defineConfig} from '@playwright/test';
if(!process.env.GROWTH_PREVIEW_URL)throw Error('Exact Preview URL required');
export default defineConfig({
 testDir:'./scripts/tests/browser',testMatch:'gsc-growth-20261130.spec.mjs',
 timeout:180000,workers:2,retries:0,reporter:[['list']],
 use:{baseURL:process.env.GROWTH_PREVIEW_URL,trace:'off'},
 projects:[375,414,1440].map(width=>({name:'width-'+width,use:{browserName:'chromium',viewport:{width,height:900},isMobile:width<600,hasTouch:width<600}}))
});
