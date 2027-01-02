// Provar 3D-kartan utan webbläsare, med ett påhittat litet hus: node scripts/test-karta-parse.mjs
import { readFileSync } from 'fs';
const src = readFileSync(new URL('../www/aura/karta3d.js', import.meta.url), 'utf8'), krav = (ok, namn) => { if (!ok) throw new Error(namn); };
const el = () => ({ style: { setProperty() {} }, setAttribute() {}, appendChild() {}, append() {}, remove() {}, addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} } });
const starta = (rymd) => {
  const ls = new Map(), W = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) } };
  const dok = { createElement: el, head: el(), body: el(), documentElement: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, getElementById: () => null, fonts: { load: async () => [] } };
  krav(new Function('hass', 'AURA_RYMD', 'window', 'document', 'localStorage', src)({}, rymd, W, dok, W.localStorage) === true, 'karta3d.js ska sluta med return true'); return W.AuraKarta;
};
const K = starta(''); krav(typeof K.render === 'function' && /^\d+\.\d+\.\d+$/.test(K.VERSION), 'render eller VERSION saknas'); krav(starta('test').VERSION === K.VERSION, 'testversionen startar inte');

// Hemmets egna uppgifter hör hemma i dashboarden, aldrig i motorn
const egen = src.replace(/\/\* ── STIL: början[\s\S]*?\/\* ── STIL: slut ── \*\//, ''), enhet = egen.match(/['"`](light|switch|sensor|binary_sensor|climate|vacuum|camera|person|calendar)\.[a-z0-9_]{3,}/); krav(!enhet, 'en enhet från ett hem står i motorn: ' + enhet);

// Ett hus med golv, två väggar och ett fönster, som GLB
const lada = (x0, y0, z0, x1, y1, z1) => { const P = [], I = [], h = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]; for (const [a, b, c, d] of [[1, 0, 3, 2], [4, 5, 6, 7], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]]) { const n = P.length / 3; for (const i of [a, b, c, d]) P.push(...h[i]); I.push(n, n + 1, n + 2, n, n + 2, n + 3); } return { P, I }; };
const ihop = (...L) => L.reduce((s, l) => { const n = s.P.length / 3; return { P: s.P.concat(l.P), I: s.I.concat(l.I.map((i) => i + n)) }; }, { P: [], I: [] });
const glb = (noder) => { const bitar = [], vyer = [], acc = [], meshes = [], nodes = []; let o = 0; const lagg = (b) => { const u = new Uint8Array(b.buffer); vyer.push({ buffer: 0, byteOffset: o, byteLength: u.length }); bitar.push(u); o += u.length; return vyer.length - 1; };
  for (const n of noder) { acc.push({ bufferView: lagg(new Float32Array(n.P)), componentType: 5126, count: n.P.length / 3, type: 'VEC3' }, { bufferView: lagg(new Uint32Array(n.I)), componentType: 5125, count: n.I.length, type: 'SCALAR' }); meshes.push({ primitives: [{ attributes: { POSITION: acc.length - 2 }, indices: acc.length - 1 }] }); nodes.push({ name: n.namn, mesh: meshes.length - 1, ...n.flytt }); }
  let j = new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' }, nodes, meshes, accessors: acc, bufferViews: vyer, buffers: [{ byteLength: o }] })); const fyll = (4 - (j.length % 4)) % 4, J = new Uint8Array(j.length + fyll).fill(32); J.set(j);
  const ut = new ArrayBuffer(28 + J.length + o), dv = new DataView(ut), u = new Uint8Array(ut); [0x46546c67, 2, ut.byteLength, J.length, 0x4e4f534a].forEach((x, i) => dv.setUint32(i * 4, x, true)); u.set(J, 20); dv.setUint32(20 + J.length, o, true); dv.setUint32(24 + J.length, 0x004e4942, true); let p = 28 + J.length; for (const b of bitar) { u.set(b, p); p += b.length; } return ut; };
const hus = glb([{ namn: 'Plan1', ...ihop(lada(-2, 0, -1.5, 2, 0.05, 1.5), lada(-1.99, 0.05, -1.49, 1.99, 1.2, -1.4), lada(-1.98, 0.05, -1.39, -1.9, 1.2, 1.49)) }, { namn: 'Fönsterglas', ...lada(0, 0, 0, 1, 0.5, 0.01), flytt: { translation: [1, 2, 3], rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2], scale: [2, 1, 1] } }]);
const noder = K.lasGlb(hus); krav(noder.length === 2 && noder[0].namn === 'Plan1' && !noder[0].glas && noder[1].glas, 'modellens delar'); const nara = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-5); let hitta = false; for (let i = 0; i < noder[1].P.length; i += 3) hitta ||= nara([...noder[1].P.slice(i, i + 3)], [1, 2, 1]); krav(hitta, 'flytt, vridning och storlek i modellen');
try { K.lasGlb(new ArrayBuffer(64)); krav(false, ''); } catch (e) { krav(/GLB/.test(e.message), 'begripligt fel för en trasig modell'); }

krav(K.packaUpp('gv2L') === 'gvvL' && K.packaUpp('v12') === 'v'.repeat(12), 'receptets kortform'); krav(K.delaUpp(noder[0].P, noder[0].I).antal === 3, 'golvet och väggarna hittas som tre delar');
const plan = K.byggPlan(noder, 'gv2', [{ id: 'a', typ: 'tak', pos: [0.5, 1, 0.2] }, { id: 'b', typ: 'bord', pos: [-1, 0.6, 0.4] }], 512), D = plan.data;
krav(D.length % 36 === 0 && D.length / 36 > 500 && D.every(Number.isFinite), 'hela trianglar utan skräp'); krav(plan.utanMark * 12 === D.length - 72 && plan.skugga < plan.utanMark && plan.skugga > 30, 'skuggkastare, lampglas och mark i rätt ordning'); krav(nara(plan.box[0], [-2, 0, -1.5]) && nara(plan.box[1], [2, 1.2, 1.5]), 'husets mått'); krav(plan.glas.length === 12 * 36, 'fönstret blir glas');
let lampor = new Set(); for (let i = 0; i < D.length; i += 12) { krav((D[i + 8] === -1 && D[i + 9] === -1) || (D[i + 8] >= 0 && D[i + 8] <= 1 && D[i + 9] >= 0 && D[i + 9] <= 1), 'platsen i ljuskartan'); krav(Math.abs(Math.hypot(D[i + 3], D[i + 4], D[i + 5]) - 1) < 1e-4, 'riktningen på en yta'); if (Math.floor(D[i + 10]) === K.KLASS.indexOf('L')) lampor.add(D[i + 11]); } krav(lampor.size === 2 && lampor.has(1) && lampor.has(2), 'varje lampa har sitt glas');
krav(egen.length < src.length - 50000, 'stilmotorn hittas inte');
const ytor = plan.ytor.filter((y) => y.px != null).map((y) => { const b = Math.round(y.bredd * y.Du), h = Math.round(y.hojd * y.Dv); return [y.px, y.py, y.px + (y.vrid ? h : b), y.py + (y.vrid ? b : h)]; }); krav(ytor.every((a, i) => ytor.every((b, j) => i >= j || a[2] + 3 < b[0] || b[2] + 3 < a[0] || a[3] + 3 < b[1] || b[3] + 3 < a[1])), 'två ytor delar plats i ljuskartan');
krav(Object.keys(K.STAMNING).length >= 2 && [...K.KLASS].every((k) => K.MATR[k]), 'ett material saknar utseende');
console.log(`karta OK: ${noder.length} delar, ${D.length / 36} trianglar, ${plan.ytor.length} ytor, ${[...K.KLASS].length} material`);
process.exit(0);
