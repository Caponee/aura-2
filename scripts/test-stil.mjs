// Provar stilmotorn: node scripts/test-stil.mjs
import { readFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const las = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), fel = [];
const kolla = (namn, ok, mer = '') => { if (!ok) fel.push(`${namn}${mer !== '' ? ': ' + (typeof mer === 'string' ? mer : JSON.stringify(mer)) : ''}`); };
const STIL = new Function(las('www/aura/stil.js') + '\nreturn STIL;')();
const { SCHEMA, ENHET, norm, normEnhet, bara, baraEnhet, lika } = STIL;

// 1. motor.js och customize.js har samma stilmotor som stil.js
try { execFileSync(process.execPath, [fileURLToPath(new URL('bygg-stil.mjs', import.meta.url)), '--kolla'], { stdio: 'pipe' }); } catch (e) { kolla('kopiorna av stil.js är lika, kör node scripts/bygg-stil.mjs', false, String(e.stderr || e.stdout || e.message).trim()); }

// 2. Det som inte valts sparas inte, och varje giltigt värde överlever
kolla('tomma val ger inget att spara', lika(bara({}), {}) && lika(baraEnhet({}), {}));
kolla('skräp ger grundvärden', lika(norm({ palett: 'finns-inte', radie: 'abc', yta: 5, accent: 'röd', egna: 'x', hemKol: {}, matare: [], genvagar: [{}], okand: 1 }), norm({})));
for (const [sch, n] of [[SCHEMA, norm], [ENHET, normEnhet]]) for (const [namn, f] of Object.entries(sch)) {
  const varden = f.typ === 'val' ? f.l : f.typ === 'tal' ? [f.min, f.max] : f.typ === 'ja' ? [true, false] : f.typ === 'farg' ? ['#12AB34'] : f.typ === 'lista' ? [f.l.slice(0, 2)] : [];
  varden.forEach((v) => kolla(`${namn} = ${JSON.stringify(v)} sparas`, lika(n({ [namn]: v })[namn], v), n({ [namn]: v })[namn]));
  kolla(`${namn} har sitt grundvärde`, lika(n({})[namn], f.d));
}
kolla('tal hålls inom gränserna', norm({ radie: 999 }).radie === 40 && norm({ radie: -5 }).radie === 0);
kolla('bildadresser kan inte bryta sig ur stilmallen', norm({ hemBild: "/x');}body{" }).hemBild === '' && lika(norm({ rumBild: { Kök: 'javascript:alert(1)', Hall: '/local/hall.jpg' } }).rumBild, { Hall: '/local/hall.jpg' }));
kolla('genvägar måste vara en adress', norm({ genvagar: [{ namn: 'x', url: 'javascript:alert(1)' }, { namn: 'y', url: '/hem-3d' }] }).genvagar.length === 1);

// 3. Alla färgteman går att läsa, i ljust och mörkt (Klassisk och Linne behåller sina färger från början)
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const kontrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }, hex = (x) => /^#[0-9a-f]{6}$/i.test(x);
const egna = ['varm', 'neutral', 'sval'].flatMap((bas, i) => ['#FF0000', '#FFFF00', '#0000FF', '#111111', '#FFFFFF'].map((acc, j) => ({ id: `p${i}${j}`, namn: 'x', bas, acc, acc2: null, ton: 60 }))).slice(0, 12);
let samst = 99;
for (const id of STIL.PALETTER.map((p) => p.id || p[0]).concat(egna.map((p) => 'egen:' + p.id))) for (const ljus of [true, false]) {
  const t = STIL.farger({ egna }, id, ljus), yta = hex(t.yta) ? t.yta : t.bg, aldre = ljus && /^(klassisk|linne)$/.test(id), m = `${id} ${ljus ? 'ljust' : 'mörkt'}`;
  for (const [vad, a, b, minst] of [['text på kort', t.text, yta, 7], ['grå text på kort', t.dim, yta, 4.5], ['text på knapp', t.ink, t.acc, aldre ? 3.5 : 3.9], ['accent mot kort', t.acc, yta, 3], ['bra mot kort', t.ok, yta, 3], ['varning mot kort', t.varn, yta, aldre ? 2.8 : 3], ['fel mot kort', t.fel, yta, 3]]) {
    if (!hex(a) || !hex(b)) continue; const k = kontrast(a, b); samst = Math.min(samst, k / minst); kolla(`${m}: ${vad}`, k >= minst, k.toFixed(2) + ' av ' + minst); }
}

// 4. Varje val ger hel stilmall, varje diagram och mätare ritas utan hål
const hel = (css) => { let d = 0; for (const c of css.replace(/"[^"]*"|'[^']*'/g, '')) { if (c === '{') d++; if (c === '}' && --d < 0) return false; } return d === 0 && !/undefined|NaN|\[object/.test(css); };
const nu = new Date('2027-01-01T12:00:00'), hass = { states: {}, themes: { darkMode: true } };
for (const [namn, f] of Object.entries(SCHEMA)) for (const v of f.typ === 'val' ? f.l : f.typ === 'tal' ? [f.min, f.max] : f.typ === 'ja' ? [true, false] : f.typ === 'farg' ? ['#12AB34'] : []) {
  const s = norm({ [namn]: v, ...(namn.startsWith('bg') && namn !== 'bg' ? { bg: namn === 'bgFarg' ? 'farg' : 'bild', bgBild: '/local/x.jpg' } : {}) }), t = STIL.aktuell(s, hass, 'glas', nu), e = normEnhet({});
  kolla(`stilmallen för ${namn} = ${v}`, hel(STIL.css(s, t, { aktiv: '.aura[data-sida="hem"] .navk[data-v="hem"]', enhet: e, latt: false }))); kolla(`fönstren för ${namn} = ${v}`, hel(STIL.ytterCss(s, t, e, false)));
}
const p = Array.from({ length: 40 }, (_, i) => ({ t: i, v: 20 + Math.sin(i / 4) * 3 }));
for (const diagram of SCHEMA.diagram.l) for (const x of [{}, { punkter: 'alla' }, { punkter: 'toppar', nuMark: 'linje', rutnat: 'tydligt', fyllSort: 'platt', kurva: 'rak', diaSkugga: 12 }]) { const h = STIL.diagram({ s: norm({ diagram, ...x }), p, t0: 0, t1: 39, lo: 16, hi: 24, id: 'x', linjer: [18, 20], lodrat: [10, 20], nu: 39, farg: '#123456' }); kolla(`diagram ${diagram} ${JSON.stringify(x)}`, h.length > 80 && !/undefined|NaN/.test(h), h.match(/.{30}(undefined|NaN).{10}/)?.[0]); }
for (const typ of STIL.MATARE) for (const v of [0, 46, 100, -5, 140]) { const h = STIL.matare(typ, { s: norm({}), v, min: 0, max: 100, text: String(v), enhet: '%', farg: '#123456', id: 'm' }); kolla(`mätare ${typ} ${v}`, h.length > 60 && !/undefined|NaN/.test(h), h.match(/.{30}(undefined|NaN).{10}/)?.[0]); }

// 5. Ljust och mörkt följer klockan och solen
const mork = (s, h, tid) => STIL.arMorkt(norm(s), h, new Date(`2027-01-01T${tid}:00`));
kolla('klockslag: dag', mork({ lage: 'tid', dagFran: '07:00', nattFran: '21:00' }, hass, '12:00') === false); kolla('klockslag: natt', mork({ lage: 'tid', dagFran: '07:00', nattFran: '21:00' }, hass, '23:00') === true && mork({ lage: 'tid', dagFran: '07:00', nattFran: '21:00' }, hass, '05:00') === true);
kolla('solen', mork({ lage: 'sol' }, { ...hass, states: { 'sun.sun': { state: 'above_horizon' } } }, '12:00') === false && mork({ lage: 'sol' }, { ...hass, states: { 'sun.sun': { state: 'below_horizon' } } }, '12:00') === true);

// 5b. Scenerna: bara riktiga scener, en ikon och en färg var, och nya scener hamnar sist
{
  const s = norm({ scenOrdning: ['scene.b', 'scene.b', 'skräp', 7, 'script.c'], scenDolda: ['scene.a', '<b>'], scenIkon: { 'scene.a': 'mdi:sofa', 'scene.b': 'x"><script>', 'Inte en scen': 'mdi:sofa' }, scenFarg: { 'scene.a': '#12AB34', 'scene.b': 'röd;}body{' } });
  kolla('scenernas ordning och vilka som döljs städas', lika(s.scenOrdning, ['scene.b', 'script.c']) && lika(s.scenDolda, ['scene.a']), [s.scenOrdning, s.scenDolda]);
  kolla('bara riktiga ikoner och färger på scener', lika(s.scenIkon, { 'scene.a': 'mdi:sofa' }) && lika(s.scenFarg, { 'scene.a': '#12AB34' }), [s.scenIkon, s.scenFarg]);
  kolla('scenval överlever att sparas', lika(norm(bara(s)), s)); kolla('inga egna scenval ger inget att spara', lika(bara(norm({ scenOrdning: [], scenIkon: {} })), {}));
  kolla('scener i vald ordning, nya sist', lika(STIL.scenOrdna(s, ['scene.a', 'scene.b', 'script.c', 'scene.ny']), ['scene.b', 'script.c', 'scene.a', 'scene.ny']), STIL.scenOrdna(s, ['scene.a', 'scene.b', 'script.c', 'scene.ny']));
  for (const scener of SCHEMA.scener.l) for (const scenKol of SCHEMA.scenKol.l) for (const x of [{}, { scenPlats: 'sist', scenText: false }]) { const v = norm({ scener, scenKol, ...x }); kolla(`scener ${scener} med ${scenKol} i bredd`, hel(STIL.css(v, STIL.aktuell(v, hass, 'glas', nu), { aktiv: '.aura[data-sida="hem"] .navk[data-v="hem"]', enhet: normEnhet({}), latt: false }))); }
}

// 6. Egna namn: bara riktiga saker, aldrig tomma, och alltid för hela hemmet
kolla('namnen städas', lika(norm({ namn: { 'switch.kaffe': '  Kaffe   maskinen ', 'rum:Kök': 'Köket', 'sak:hem': 'Huset', 'light.a': ' ', 'light.b': 7, 'skräp': 'x', 'Switch.A': 'x' } }).namn, { 'rum:Kök': 'Köket', 'sak:hem': 'Huset', 'switch.kaffe': 'Kaffe maskinen' }), norm({ namn: { 'switch.kaffe': '  Kaffe   maskinen ', 'rum:Kök': 'Köket', 'sak:hem': 'Huset', 'light.a': ' ', 'light.b': 7, 'skräp': 'x', 'Switch.A': 'x' } }).namn);
kolla('namn blir högst 40 tecken', norm({ namn: { 'switch.a': 'x'.repeat(90) } }).namn['switch.a'].length === 40);
{
  const minne = {}, ls = { getItem: (k) => minne[k] ?? null, setItem: (k, v) => { minne[k] = v; }, removeItem: (k) => { delete minne[k]; } }, ha = [], nyL = () => STIL.Lager({ ls, hamtaHass: () => ({ callWS: async (m) => { ha.push(m.value); return null; } }), andrad: () => {} });
  let L = nyL(); await L.sparaHus({ radie: 12 }); await L.bytNamn('switch.a', 'Kaffe'); L = nyL();
  kolla('ett namn sparas i Home Assistant och finns kvar efter omstart', ha.at(-1).u.namn['switch.a'] === 'Kaffe' && L.gallande().namn['switch.a'] === 'Kaffe');
  L.prova({ ...L.gallande(), radie: 24 }); await L.bytNamn('rum:Kök', 'Köket');
  kolla('namn som byts medan något är på prov syns direkt, och provet ligger kvar', L.gallande().radie === 24 && L.gallande().namn['rum:Kök'] === 'Köket' && L.hus.u.radie === 12, [L.gallande(), L.hus.u]);
  L.prova(null); L.egenSkarm(true); await L.sparaSkarm({ ...L.sparat(), radie: 30, namn: { 'switch.a': 'Te' } });
  kolla('en skärm med eget utseende delar namnen med huset', L.gallande().radie === 30 && lika(L.hus.u, { radie: 12, namn: { 'switch.a': 'Te' } }) && lika(L.enhet.u, { radie: 30 }), [L.hus.u, L.enhet.u]);
  await L.bytNamn('switch.a', ''); kolla('tomt namn tar tillbaka det ursprungliga', lika(L.hus.u, { radie: 12 }), L.hus.u);
}

if (fel.length) { console.error(fel.slice(0, 40).join('\n') + `\n${fel.length} fel`); process.exit(1); }
console.log(`stil OK: ${Object.keys(SCHEMA).length + Object.keys(ENHET).length} val, ${STIL.PALETTER.length} färgteman, sämsta kontrast ${(samst * 100).toFixed(0)} % av kravet`);
