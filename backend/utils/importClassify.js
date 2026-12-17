// Reads an imported product's words and decides where it belongs in Kamistor (women / men / kids, and the
// type inside it, e.g. women → Suits), and pulls fabric, care and fit details out of the description.

const norm = (s) => ` ${String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9%'&]+/g, ' ')} `;

// Words that say who it is for. Weighted by where they appear (title and store type count most).
const GENDER = {
  kids: [/ kids? /, / girls? /, / boys? /, / child(ren)? /, / baby /, / toddler /, / junior /, / teens? /, / \d+ ?(y|yr|yrs|years?) /, / boys&girls /, / kid ?boys /, / kid ?girls /, / little /],
  women: [/ women'?s? /, / womens /, / woman /, / ladies /, / lady /, / female /, / her /, / girls? night /, / pret /, / bridal /, / kurtis? /, / dupattas? /, / lehengas? /, / sarees? /, / saris? /, / frocks? /, / anarkali /, / gharara /, / sharara /, / maxi /, / abaya /, / lawn /, / chiffon /, / unstitched 3 piece /, / 3 piece /, / shirt trouser dupatta /, / shirt dupatta /, / scarf /, / formals? /],
  men: [/ men'?s? /, / mens /, / man /, / gents? /, / male /, / him /, / menswear /, / kurta /, / kurtas /, / waistcoats? /, / sherwani /, / shalwar kameez /, / kameez shalwar /, / qameez /, / prince coat /, / men division /]
};

// Types of clothing → the category web address they usually belong to
const TYPES = {
  women: {
    'party-wedding': [/ party /, / wedding /, / bridal /, / formals? /, / luxury /, / festive /, / chiffon /, / organza /, / velvet /, / net /, / jamawar /, / lehengas? /, / gharara /, / sharara /, / maxi /, / sarees? /, / eid collection formals /],
    kurtis: [/ kurtis? /, / tunics? /, / 1 piece /, / one piece /, / shirt only /, / single shirt /, / tops? /],
    dupattas: [/ dupattas? /, / shawls? /, / stoles? /, / scarf /, / scarves /, / wraps? /],
    suits: [/ suits? /, / 2 piece /, / 3 piece /, / two piece /, / three piece /, / unstitched /, / stitched /, / pret /, / ready to wear /, / lawn /, / khaddar /, / cambric /, / shirt trouser /, / shalwar kameez /, / pack suit /]
  },
  men: {
    waistcoats: [/ waistcoats? /, / vests? /, / prince coat /, / sherwani /, / coat /],
    kurtas: [/ kurta /, / kurtas /, / kurta trousers? /, / kurta pajama /, / kurta shalwar /],
    'shalwar-kameez': [/ shalwar kameez /, / kameez shalwar /, / shalwar suit /, / qameez /, / complete suit /, / 2 piece /, / unstitched /, / suits? /, / shalwar /, / trousers? /]
  },
  kids: {
    girls: [/ girls? /, / kid ?girls /, / frocks? /, / lehengas? /, / princess /],
    boys: [/ boys? /, / kid ?boys /, / kurta /, / waistcoats? /]
  }
};

const count = (text, patterns) => patterns.reduce((n, re) => n + ((text.match(new RegExp(re.source, 'g')) || []).length), 0);

// hints: { title, type, tags, vendor, url, breadcrumbs, description }
// categories: rows from the categories table (so new types the owner adds are matched by their name too)
function classify(hints, categories = []) {
  const parts = [
    [hints.title, 3], [hints.type, 3], [hints.breadcrumbs, 3], [hints.vendor, 2],
    [hints.url, 2], [hints.tags, 2], [hints.description, 0.5]
  ].map(([t, w]) => [norm(t), w]);

  const score = (patterns) => parts.reduce((s, [t, w]) => s + count(t, patterns) * w, 0);
  const g = { kids: score(GENDER.kids), women: score(GENDER.women), men: score(GENDER.men) };
  // "women" contains "men" only as part of a word, so the patterns are safe; kids words in sizes ("4 Y") are strong
  let category = 'women';
  if (g.kids >= 3 && g.kids >= Math.max(g.women, g.men) * 0.6) category = 'kids';
  else if (g.men > g.women) category = 'men';
  else if (g.women > 0) category = 'women';
  else category = g.men > 0 ? 'men' : 'women';

  // Type inside the section: built-in words, plus each category's own name
  const own = categories.filter(c => c.parent_category === category && c.is_active !== false);
  const typeScores = own.map(c => {
    const built = TYPES[category]?.[c.slug] || [];
    const nameWords = String(c.name).toLowerCase().split(/[^a-z]+/).filter(w => w.length > 3)
      .map(w => new RegExp(` ${w.replace(/s$/, '')}s? `));
    return { slug: c.slug, name: c.name, score: score([...built, ...nameWords]) };
  });
  // A shirt that comes with a trouser/shalwar is a suit, even when a dupatta is included
  const strong = parts.slice(0, 6).map(([t]) => t).join(' ');
  const isSet = / shirts? /.test(strong) && / (trousers?|shalwar|pants?|bottoms?) /.test(strong) || / (2|3|two|three) ?(piece|pc|pcs) /.test(strong);
  if (isSet) {
    for (const t of typeScores) {
      if (['dupattas', 'kurtis'].includes(t.slug)) t.score = 0;
      if (['suits', 'shalwar-kameez'].includes(t.slug)) t.score += 4;
    }
  }
  typeScores.sort((a, b) => b.score - a.score);
  const best = typeScores[0] && typeScores[0].score > 0 ? typeScores[0] : null;

  const reasonWords = (pats) => parts.slice(0, 6).flatMap(([t]) => pats.flatMap(re => (t.match(new RegExp(re.source, 'g')) || []).map(m => m.trim()))).filter(Boolean);
  const why = [...new Set([
    ...reasonWords(GENDER[category]),
    ...(best ? reasonWords(TYPES[category]?.[best.slug] || []) : [])
  ])].slice(0, 5);

  return {
    category,
    subcategory: best ? best.slug : '',
    subcategory_name: best ? best.name : '',
    reason: why.length ? `Matched “${why.join('”, “')}”` : 'No clear words on the page — please check',
    confident: Boolean(best) && (Math.max(g.kids, g.women, g.men) >= 2)
  };
}

// ---------- Details from the description ----------

const line = (text, labels) => {
  // Stops at the end of that line or sentence ("Composition: 60% cotton. Hand wash…" -> "60% cotton")
  const re = new RegExp(`(?:^|\\n|•|\\|)\\s*(?:${labels})\\s*[:\\-–]\\s*([^\\n•|]{2,120}?)(?=\\.\\s|\\.$|\\n|•|\\||$)`, 'i');
  return text.match(re)?.[1]?.trim().replace(/[.;,]+$/, '') || '';
};

const titleCase = (s) => s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());

const FIBERS = 'cotton|polyester|viscose|rayon|silk|linen|wool|nylon|spandex|elastane|lycra|acrylic|modal|chiffon|georgette|organza|velvet|lawn|khaddar|cambric|jacquard|karandi|marina|wash ?&? ?wear|blended|denim|net|crepe|satin|muslin|voile|leather';

function extractDetails(text, extra = {}) {
  const t = String(text || '');
  const lower = t.toLowerCase();

  // Fabric: a labelled line first ("Fabric: Lawn"), then a percentage ("60% cotton 40% polyester"), then a fabric option or tag
  let fiber = line(t, 'fabric|material|composition|fabric composition|shirt fabric|shirt');
  if (fiber && !new RegExp(FIBERS, 'i').test(fiber)) fiber = ''; // "Shirt: embroidered front" is not a fabric
  // "Embroidered Dyed Karandi Shirt 3.0 Meters" -> "Karandi"
  if (fiber && !/%/.test(fiber) && fiber.length > 24) {
    fiber = [...new Set((fiber.match(new RegExp(`\\b(${FIBERS})\\b`, 'gi')) || []).map(titleCase))].join(' / ');
  }
  if (!fiber) {
    const pct = t.match(/\b\d{1,3}\s?%\s?[a-z]+(?:\s*[,/&+]\s*\d{1,3}\s?%\s?[a-z]+)*/i)?.[0];
    if (pct) fiber = pct;
  }
  if (!fiber && extra.fabricOptions?.length) fiber = extra.fabricOptions.join(' / ');
  if (!fiber) {
    const named = (extra.title + ' ' + extra.tags + ' ' + extra.type + ' ' + lower).match(new RegExp(`\\b(${FIBERS})\\b`, 'i'))?.[1];
    if (named) fiber = titleCase(named);
  }

  // Care: a labelled line, else the sentences that are about washing
  let care = line(t, 'care|care instructions?|wash care|washing instructions?|care guide');
  if (!care) {
    const sentences = t.split(/(?<=[.!])\s+|\n/).filter(s => /(dry clean|hand wash|machine wash|wash (?:separately|cold|in)|do not (?:bleach|tumble|wring|soak)|iron (?:on|at|inside|low)|tumble dry|cold water)/i.test(s));
    care = sentences.slice(0, 3).join(' ').trim();
  }
  // "Note: Dry Clean Only Note: Dry Clean Only" -> "Dry clean only"
  care = [...new Set(care.split(/\s*(?:note\s*:|\n|(?<=[.!])\s)\s*/i).map(x => x.trim().replace(/[.;]+$/, '')).filter(Boolean)
    .map(x => x.toLowerCase()))].map(x => x.charAt(0).toUpperCase() + x.slice(1)).join('. ');
  if (/^[A-Z ]+$/.test(fiber)) fiber = titleCase(fiber);

  const modelSize = t.match(/model\s+(?:is\s+)?wearing\s+(?:a\s+)?(?:size\s+)?([A-Z0-9]{1,4})\b/i)?.[1] || '';
  const modelHeight = t.match(/model(?:'s)?\s+(?:height|is)\s*[:\-]?\s*(\d['’]\s?\d{1,2}["”]?|\d{3}\s?cm)/i)?.[1] || '';

  return {
    fiber_content: fiber.slice(0, 120),
    care_instructions: care.slice(0, 300),
    model_size: modelSize.toUpperCase(),
    model_height: modelHeight
  };
}

module.exports = { classify, extractDetails };
