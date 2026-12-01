# QULA GSC growth review — 1 December 2026

This resumes the November 30 review after the original execution environment became unavailable. The reviewed 177-key selection and editorial changes were reconstructed from the conversation record and revalidated from current GitHub main (881d34e).

## Scope and evidence
- Preserve all 1,409 public products and nine existing categories. Review 20 per category except PVC Plastic Charms (17).
- Original workbook: QULA_GSC_410_1253_URL逐页分类与处理清单_2026-11-30.xlsx. Previous execution read the XLSX bytes (SHA256 1131771dbb7b1fd567ffa7c72b92e0d4f5590f1fad9873896713c9ed4915aaf1) and audited all 1,410 export records: 1,168 product URL records, 190 inquiry records, 52 other records.
- All supplied product URLs had local pages, no noindex and sitemap-listed canonical URLs. The old holiday theme URL already redirected. These are technical source checks, not live Google indexing results.
- The discovered-not-indexed export contains 1,000 of 1,253 reported URLs. Missing 253 URLs remain unverified. 1970 crawl dates are placeholders.
- The 177-key selection prioritizes GSC-exported products, then category coverage and data conflicts. This is an implementation selection, not a previously supplied standalone 177-row spreadsheet. No search volumes, rankings or traffic improvements are invented.

## Changes
Concise product/motif names replace marketplace-style titles. H1, search metadata, social metadata, catalog names, category structured lists, search data and related cards are synchronized. Existing product-specific body reviews remain intact. Image alt text and sitemap captions distinguish actual photos from illustrations. All 177 pages get relevant category and purchasing-guide links; nine categories get distinct selection guidance; 17 existing guide/blog/application pages get actual product links. WebPage/about identities use the exact URL and SKU without fabricated offers, prices or reviews.

YM109 and legacy p-ym109-2 are tube-shaped PET references with separate page/photo identity. The independent YM109-2 model retains its own 2×3 mm measurement; it is not copied to legacy YM109. Remove the conflicting Badge & Emblem display field while preserving raw source records. YM377 no-hole turtle pieces are not promoted as stringing beads.

## Reproduction and checks
Run python scripts/prepare_gsc_review.py, then python scripts/apply_gsc_growth.py. The first script captures protected sources and original public page identities. Neither script changes raw product facts, quote routing, canonical targets, robots rules, redirects or category membership. The full PDP generator reapplies the review after regeneration. The branch-specific rendering workflow saves generated changes only after build, Python tests, Node tests and PDP gates pass.

Browser coverage adds nine category/product/inquiry journeys and three distinct bingsu identities at 375, 414 and 1440 pixels to the existing suite. Test and deployment results are recorded on the PR. IndexNow automation remains responsible for notifying supported engines after production deployment. It is not Google indexing submission.
