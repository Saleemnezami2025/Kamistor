// Every country we can ship to, by ISO code. Names come from the browser in English.
const CODES = 'AF AX AL DZ AS AD AO AI AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW'.split(' ');

let names = null;
const display = () => {
  if (names) return names;
  let dn = null;
  try { dn = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { /* very old browser */ }
  names = Object.fromEntries(CODES.map(c => [c, (dn && dn.of(c)) || c]));
  names.US = 'United States';
  names.GB = 'United Kingdom';
  return names;
};

export const countryName = (code) => display()[code] || code || '';

// Most Kamistor shoppers first, then A–Z
const FIRST = ['US', 'GB', 'CA', 'AU', 'AE', 'DE', 'IN'];
export const COUNTRIES = () => {
  const n = display();
  const rest = CODES.filter(c => !FIRST.includes(c)).sort((a, b) => n[a].localeCompare(n[b]));
  return [...FIRST, ...rest].map(code => ({ code, name: n[code] }));
};

const ALIASES = {
  usa: 'US', 'u.s.': 'US', 'u.s.a.': 'US', 'united states of america': 'US', america: 'US',
  uk: 'GB', 'u.k.': 'GB', 'great britain': 'GB', britain: 'GB', england: 'GB', scotland: 'GB', wales: 'GB', 'northern ireland': 'GB',
  uae: 'AE', ksa: 'SA', holland: 'NL', deutschland: 'DE', turkiye: 'TR', 'türkiye': 'TR'
};

// "USA", "United Kingdom", "gb" → ISO code; empty → US (older addresses were US-only)
export const toCountryCode = (value) => {
  const v = String(value || '').trim();
  if (!v) return 'US';
  if (/^[a-z]{2}$/i.test(v) && display()[v.toUpperCase()]) return v.toUpperCase();
  const lower = v.toLowerCase();
  if (ALIASES[lower]) return ALIASES[lower];
  const hit = Object.entries(display()).find(([, name]) => name.toLowerCase() === lower);
  return hit ? hit[0] : '';
};
