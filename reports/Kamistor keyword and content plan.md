# Kamistor — Keyword & Content Plan (DataForSEO research, Nov 2026)

Data: DataForSEO (Google Ads volumes, DataForSEO Labs, clickstream estimates, live Google results, ChatGPT answers). Volumes are average monthly searches.

## 1. The big picture

| Market | What people search | Monthly searches (examples) | How hard |
|---|---|---|---|
| **Indian wear (USA)** | lehenga 49,500 · saree 40,500 · indian clothes 22,200 · sherwani 12,100 · kurta for men 8,100 · sharara 8,100 · anarkali dress 4,400 | ~150,000+ | Easy–medium (difficulty 1–38) |
| **Shalwar kameez (USA)** | salwar kameez 14,800 · shalwar kameez 12,100 · for women 4,400 · for men 1,600 · mens 880 | ~35,000 | **Easy** (difficulty 1–18) |
| **Pakistani (USA)** | pakistani clothes 5,400 · pakistani dresses 5,400 · pakistani wedding dresses 5,400 · pakistani suits 1,900 · near me 1,900 | ~25,000 | Medium (difficulty 4–30) |
| **Afghan (USA)** | afghan dresses ~620 (rising) · afghan wedding dress ~200–570 · afghan dress ~200–410 · perahan tunban 720 · pakol 2,400 · kuchi dress 320 (peaks 1,300 at Eid/Nowruz) | ~5,000 | **Very easy** — page 1 is Etsy, eBay, Facebook, Pinterest |
| **Afghan in Dari** | لباس افغانی 480 (USA) · 720 (Germany) · لباس افغانی مردانه 170 · خیاطی 320 | ~2,000+ | **Nobody competes** |
| **Germany (Afghan diaspora)** | afghanische Kleider 720 · afghanische Kleidung 590 · afghanisches Kleid 260 · pakistanische Kleidung 480 · indische Kleidung 2,400 | ~5,000 | **Almost zero competition** (pages that rank have ~0 links) |
| **UK** | lehenga 18,100 · saree 14,800 · salwar kameez 9,900 · shalwar kameez 8,100 · pakistani wedding dresses 5,400 · sharara 5,400 · sherwani 5,400 · pakistani clothes 4,400 · asian clothes 1,900 | ~80,000 | Easy–medium |
| **Canada** | lehenga 12,100 · saree 9,900 · indian clothing store near me 5,400 · pakistani suits 2,900 (difficulty 5) · shalwar/salwar 2,900 each · sherwani 2,900 | ~45,000 | Easy |
| **Australia** | lehenga 8,100 · saree 8,100 · abaya 6,600 · salwar 2,400 · indian clothing store near me 2,400 | ~30,000 | Easy |
| **Modest / Muslim wear (USA)** | hijab 110,000 · abaya 49,500 · kaftan 40,500 · modest dresses 27,100 · thobe for men 14,800 | ~240,000 | Easy (abaya difficulty 4) |
| **Seasonal spikes** | eid dresses: 12,100 in March (UK) vs 140 in August · kuchi dress ×4 in March · diwali outfits 880 → 5,400 in October | — | Must publish **6–8 weeks before** |

**Bottom line:** shalwar kameez and Afghan searches are easy to win. The really big traffic is in Indian wear (lehenga, saree, sherwani) and modest wear (abaya). Selling worldwide (UK, Canada, Australia, Germany) roughly **triples** the market.

## 2. Who wins today — and how

* **"Afghan dresses" (USA):** Google's first page is Etsy, eBay, a Facebook video, Pinterest and Instagram. **No real store ranks.** Google Shopping boxes (free listings) take most of the clicks; sellers there: Aseel, Made By Afghan Women and Etsy shops. → Kamistor's **Google Merchant feed is the fastest win** (already built at `/feeds/google.xml`).
* **"Shalwar kameez for men":** Shopping boxes first, then Studio by TCS, Rangreza, Bargello and Amazon.
* **Rangreza (biggest US competitor):** gets most of its traffic from **blog guides** (for example "maroon vs burgundy", 12,100/mo, ranks #4; "traditional Indian dresses for women", 9,900/mo, ranks #3–6) and from **"[Pakistani brand] USA" collection pages** (Agha Noor USA 14,800/mo, Junaid Jamshed USA 4,400, Maria B USA 1,900).
* **Sacramento map results:** Naaz Boutique (4.8★, 120 reviews), Bakhtar Fashion, Ethnic Bollywood. **Naaz's own website is weak** — it ranks only #13–18 for "Indian clothing store Sacramento", a group of searches worth ~2,000/month. Yelp lists own the rest.
* **ChatGPT, when asked "where to buy Afghan and Pakistani clothes in Sacramento + custom shalwar kameez":** names Naaz Boutique, Afghan Fashion (Watt Ave), Bakhtar Fashion, Afghan Clothes Collection, Ghazala Collections and Jasmin's Boutique, and recommends Rajinder Tailoring and Neazi for custom stitching. Its sources: Google Business listings, Wheree, southindiafashion.com directories. **Kamistor is not mentioned.** To be recommended, Kamistor must appear in those same places.

## 3. What the site has vs. what people search

| People search for | Kamistor today | Gap |
|---|---|---|
| Afghan dresses / Kuchi / Afghan wedding dress / Afghan nikah dress | Products exist ("Afghan Kuchi Dress") but **no Afghan category page** | Add `/women/afghan-dresses` + `/men/perahan-tunban` |
| Lehenga, saree, sherwani, sharara, anarkali | **Not sold** | Business decision: add Indian lines (biggest volume) |
| Abaya, modest dresses, kaftan, thobe | **Not sold** | Business decision |
| Pakol (2,400/mo, low competition) | Not sold | Easy add-on product |
| Pakistani wedding/bridal dresses (5,400 + 5,400) | "Party & Wedding" page | Rename/retitle to match the searches |
| Shalwar kameez for women / men / kids | Category pages exist | Titles and intro text need the exact phrases |
| Indian/Pakistani/Afghan clothing store Sacramento | Home page only | Add a Sacramento store page (needs real address) |
| Dari searches (لباس افغانی) | Only a few Dari words | Add Dari pages for Afghan collections |
| German searches (afghanische Kleider) | None | Add German pages **only if** shipping to Germany |
| Informational ("what is a sharara", "kuchi dress history", "how to measure for shalwar kameez") | 4 guides | Grow to 25–40 guides (Rangreza's main traffic source) |

## 4. Plan (in order of traffic per hour of work)

### Do now (no business decisions needed)
1. **Category pages written for the exact searches:**
   * Women › Suits: "Pakistani Suits & Shalwar Kameez for Women"
   * Party & Wedding: "Pakistani & Afghan Wedding and Party Dresses"
   * Men › Shalwar Kameez: "Men's Shalwar Kameez"
   * Also: kurta, waistcoat ("waistcoat for shalwar kameez"), and kids shalwar kameez.

   Each page gets 150–250 words of real copy, an FAQ (shown on the page and in schema), and links to the size guide and made-to-measure.
2. **New Afghan collection pages:**
   * Afghan Dresses (Kuchi, Gand, velvet, wedding/nikah)
   * Perahan Tunban & Afghan Menswear

   Write them in English with Dari headings and terms (لباس افغانی, پیراهن تنبان).
3. **10 new guides, timed to the seasons:**
   * What is a Kuchi dress
   * Afghan wedding dress guide (nikah, henna, engagement)
   * Perahan tunban vs shalwar kameez
   * What to wear to a Pakistani wedding
   * Shalwar kameez for men: styles and fabrics
   * Lawn vs cotton vs chiffon
   * Sharara vs gharara
   * Eid 2027 dates and outfits — publish by late January (Eid al-Fitr ≈ March 2027)
   * Nowruz outfits
   * How to style a waistcoat with shalwar kameez
4. **Make AI assistants recommend Kamistor:**
   * an FAQ that answers "where to buy… in Sacramento", "custom shalwar kameez in the USA", "do you ship Afghan dresses"
   * llms.txt kept current
   * listings in the same directories ChatGPT cites
5. **Google Merchant Center** free listings, using the feed that's already built, as soon as the site is live. This is the single biggest quick win.

### Needs your decision
6. **Ship worldwide?** If yes, starting with Canada, the UK, Australia and Germany, add:
   * country pages
   * shipping and duty info
   * prices in local currencies
   * hreflang tags (tell Google which country/language each page is for)

   That gives ~3× the search market.
7. **Add Indian wear?** Lehenga, saree, sherwani and sharara are ~150k searches/month in the USA alone. Sellers on the marketplace could supply them with no stock risk for Kamistor.
8. **Add modest wear?** Abaya, kaftan, thobe and pakol.
9. **Dari and German versions of the Afghan pages.**

### Only you can do
10. **Google Business Profile** with the real address, photos and the "Afghan / Pakistani / Indian clothing store" categories. Then collect real reviews (Naaz has 120).
11. **Get listed** on Yelp, Wheree, southindiafashion.com (the site ChatGPT cites), Apple Maps and Bing Places.
12. **Instagram and TikTok:** Afghan dress sellers win through Instagram Reels, and Google shows them on page 1.
