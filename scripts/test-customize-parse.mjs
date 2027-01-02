// Provar Anpassa Aura utan webbläsare: node scripts/test-customize-parse.mjs
import { readFileSync } from 'fs';
const src = readFileSync(new URL('../www/aura/customize.js', import.meta.url), 'utf8');
const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, append() {}, remove() {}, addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} } });
const ls = new Map(), W = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k) } }; W.window = W;
const dok = { createElement: el, head: el(), body: el(), documentElement: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, getElementById: () => null, fonts: { load: async () => [] } };
if (new Function('hass', 'window', 'document', 'localStorage', src)({}, W, dok, W.localStorage) !== true) throw new Error('customize.js ska sluta med return true');
const { STIL, SEK, STILAR, BEHALL, BLAD, render } = W.AuraCustomize, { franGammal, norm, bara, lika } = STIL, krav = (ok, namn) => { if (!ok) throw new Error(namn); };
krav(typeof render === 'function', 'render saknas');

// Det som sparats i de äldre versionerna följer med
krav(norm({}).radie === 20, 'grundvärdet för hörn');
const n = norm(franGammal({ radius: 'bogus', accent: '#GGGGGG', hiddenTabs: ['belysning', 'nope'], chartCurve: 'bogus', gaugeStyle: 'x' }, ''));
krav(n.radie === 20 && n.accent === null && lika(n.sidDolda, ['ljus']), 'skräp i gamla val');
krav(n.kurva === 'mjuk' && n.fuktMatare === 'bage', 'grundvärden för kurva och mätare');
krav(norm(franGammal({ mobileCols: 1 }, '')).mobilkol === 1, 'kolumner på telefonen');
krav(norm(franGammal({ lightStyle: 'kompakt' }, '')).lampor === 'rader', 'lampornas gamla namn kompakt');

// Varje val i stilmotorn har en plats i studion, och studion pekar bara på val som finns
const hus = new Set(SEK.flatMap((s) => s.n || [])), enhet = new Set(SEK.flatMap((s) => s.en || []));
const utan = Object.keys(STIL.SCHEMA).filter((x) => !hus.has(x)).concat(Object.keys(STIL.ENHET).filter((x) => !enhet.has(x)));
krav(!utan.length, 'val utan plats i studion: ' + utan.join(', '));
const okand = [...hus].filter((x) => !STIL.SCHEMA[x]).concat([...enhet].filter((x) => !STIL.ENHET[x])).concat(BEHALL.filter((x) => !STIL.SCHEMA[x]));
krav(!okand.length, 'studion känner inte till: ' + okand.join(', '));
krav(new Set(SEK.map((s) => s.id)).size === SEK.length, 'två delar har samma id');

// De färdiga stilarna använder bara giltiga värden och rör inte det man ordnat själv
for (const s of STILAR) { const u = s.u || s[3] || {}; krav(lika(bara(norm(u)), bara({ ...norm({}), ...u })) && Object.keys(u).every((x) => STIL.SCHEMA[x] && !BEHALL.includes(x)), `stilen ${s.id || s[0]}`); for (const [x, v] of Object.entries(u)) krav(lika(norm(u)[x], v), `stilen ${s.id || s[0]}: ${x}`); }
krav(['egen', 'matare', 'bild', 'sidbg', 'sida', 'scen', 'genvag', 'export', 'lasin', 'nolla', 'andringar'].every((x) => typeof BLAD[x] === 'function'), 'ett blad saknas');
console.log(`customize OK: ${SEK.length} delar, ${hus.size + enhet.size} val, ${STILAR.length} färdiga stilar`);
process.exit(0); // studion har en klocka som annars håller skriptet igång
