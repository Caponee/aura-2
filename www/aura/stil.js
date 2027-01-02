/* ═══════════════════════════════════════════════════════════════════════════
   STILMOTORN · färger, former, diagram och mätare för hela Aura
   Den här filen är den enda källan. "node scripts/bygg-stil.mjs" lägger in den
   i motor.js och customize.js, så att studion och dashboarden alltid ritar likadant.
   ═══════════════════════════════════════════════════════════════════════════ */
const STIL = (() => {
  const VERSION = 4;
  // Testversionen av Aura får ett eget utrymme (AURA_RYMD), så att den aldrig rör den riktiga
  const RYMD = typeof AURA_RYMD === 'string' && AURA_RYMD ? '-' + AURA_RYMD : '';
  const NYCKEL = 'aura' + RYMD;
  const klamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f1 = (v) => (Math.round(v * 10) / 10).toString();

  // ───────────── Färgräkning ─────────────
  const HEX = /^#[0-9a-f]{6}$/i;
  const delar = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const tillHex = (r, g, b) => '#' + [r, g, b].map((v) => klamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  const lyster = (h) => { const [r, g, b] = delar(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const kontrast = (a, b) => { const x = lyster(a), y = lyster(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // OKLCH: ljushet, mättnad och kulör så som ögat ser dem
  const tillOk = (h) => {
    const [r, g, b] = delar(h).map(lin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
  };
  const rakOk = (L, C, H) => {
    const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180);
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  };
  // Går färgen inte att visa på skärmen sänks mättnaden tills den gör det
  const franOk = (L, C, H) => { let c = Math.max(0, C), v = rakOk(L, c, H); for (let i = 0; i < 40 && v.some((x) => x < -0.0008 || x > 1.0008); i++) { c *= 0.92; v = rakOk(L, c, H); } return tillHex(...v.map((x) => gam(klamp(x, 0, 1)))); };
  const blanda = (a, b, t) => { const x = delar(a), y = delar(b); return tillHex(...x.map((v, i) => v + (y[i] - v) * t)); };
  const genom = (h, a) => `rgba(${delar(h).join(',')},${a})`;
  const blackPa = (h) => (kontrast(h, '#FFFFFF') >= 3.9 ? '#FFFFFF' : franOk(0.2, Math.min(0.03, tillOk(h)[1] * 0.3), tillOk(h)[2]));
  // Flyttar färgens ljushet tills den syns mot bakgrunden – kulören behålls
  const passa = (h, mot, min) => {
    if (kontrast(h, mot) >= min) return h;
    const [L, C, H] = tillOk(h), upp = lyster(mot) < 0.25;
    for (let i = 1; i <= 40; i++) { const n = franOk(klamp(L + (upp ? 1 : -1) * i * 0.015, 0.05, 0.99), C, H); if (kontrast(n, mot) >= min) return n; }
    return upp ? '#FFFFFF' : '#111111';
  };

  // ───────────── Paletter ─────────────
  // Varje palett finns i ljust och mörkt. h/c = ytornas kulör och mättnad, l/m = accent och glans i ljust och mörkt
  const PALETTER = [
    { id: 'klassisk', namn: 'Klassisk', under: 'Kräm & brons, marin & indigo', sig: 'ljus' },
    { id: 'noir', namn: 'Noir', under: 'Svart & champagne', sig: 'mork' },
    { id: 'glas', namn: 'Glas', under: 'Ert foto bakom frostat glas', sig: 'mork' },
    { id: 'linne', namn: 'Linne', under: 'Varmvitt & salvia', sig: 'ljus' },
    { id: 'aurora', namn: 'Aurora', under: 'Norrsken bakom glas', sig: 'mork' },
    { id: 'havre', namn: 'Havre', under: 'Ljung, halm & honung', h: 92, c: 0.017, l: ['#8A7340', '#C4AE78'], m: ['#DCC78F', '#F3E6C2'] },
    { id: 'eukalyptus', namn: 'Eukalyptus', under: 'Blågrönt & stillsamt', h: 172, c: 0.011, l: ['#3C7C71', '#86B9AE'], m: ['#8ECFC1', '#C9EFE6'] },
    { id: 'dimma', namn: 'Dimma', under: 'Svalt grått & ljusblått', h: 248, c: 0.007, l: ['#54728D', '#9DB6CB'], m: ['#AEC9E0', '#DCEBF7'] },
    { id: 'terrakotta', namn: 'Terrakotta', under: 'Bränd lera & sand', h: 48, c: 0.016, l: ['#B5553A', '#DE977B'], m: ['#F09E7E', '#FBD0BC'] },
    { id: 'skiffer', namn: 'Skiffer', under: 'Blågrå sten', h: 262, c: 0.013, l: ['#435F8A', '#8CA4CB'], m: ['#9FBAE6', '#D3E1F8'] },
    { id: 'hamn', namn: 'Hamn', under: 'Djupt vatten & cyan', h: 236, c: 0.019, l: ['#12698F', '#5FABCB'], m: ['#62C2EC', '#B8E6FA'] },
    { id: 'skymning', namn: 'Skymning', under: 'Violett & rosa himmel', h: 308, c: 0.015, l: ['#7A55AE', '#C98FC4'], m: ['#C6A5F4', '#F4C2DE'] },
    { id: 'glod', namn: 'Glöd', under: 'Kol & eldsken', h: 52, c: 0.013, l: ['#C4531B', '#EE9A5C'], m: ['#FF9C58', '#FFD09A'] },
    { id: 'fjall', namn: 'Fjäll', under: 'Glaciär & klippa', h: 205, c: 0.012, l: ['#2A7681', '#78B3BA'], m: ['#82D2D9', '#CDF1F3'] },
    { id: 'lingon', namn: 'Lingon', under: 'Djuprött & tuva', h: 16, c: 0.011, l: ['#A62B45', '#D97F90'], m: ['#F58C9F', '#FCCAD2'] },
    { id: 'blabar', namn: 'Blåbär', under: 'Indigo & natt', h: 279, c: 0.019, l: ['#484EB6', '#9196E3'], m: ['#A5ABFF', '#D9DBFF'] },
    { id: 'kantarell', namn: 'Kantarell', under: 'Guldgult & skogsbryn', h: 82, c: 0.016, l: ['#A8730A', '#E0B14C'], m: ['#F5C04A', '#FDE6A8'] },
    { id: 'citrus', namn: 'Citrus', under: 'Lime & morgonljus', h: 118, c: 0.014, l: ['#667E0F', '#A9C04C'], m: ['#C8E060', '#ECF7B4'] },
    { id: 'mynta', namn: 'Mynta', under: 'Friskt grönt', h: 162, c: 0.012, l: ['#128068', '#61BDA3'], m: ['#6FE2C1', '#C2F7E5'] },
    { id: 'pion', namn: 'Pion', under: 'Rosa & rosenblad', h: 356, c: 0.012, l: ['#B53D6C', '#E590B1'], m: ['#F89DC1', '#FDD3E3'] },
    { id: 'mossa', namn: 'Mossa', under: 'Skogsmark & granbarr', h: 138, c: 0.014, l: ['#4C7434', '#9CBD84'], m: ['#A9D48A', '#DCF2C9'] },
    { id: 'kakao', namn: 'Kakao', under: 'Choklad & grädde', h: 62, c: 0.018, l: ['#8A5533', '#C79A78'], m: ['#DDB08C', '#F5DDC7'] },
    { id: 'plommon', namn: 'Plommon', under: 'Mörkt & moget', h: 338, c: 0.014, l: ['#87406F', '#C58DB3'], m: ['#E2A3D0', '#F7D9EC'] },
    { id: 'kol', namn: 'Kol', under: 'Bara svart & vitt', h: 260, c: 0.002, l: ['#232326', '#6B6B71'], m: ['#EDEDF0', '#FFFFFF'] },
  ];
  const PAL = Object.fromEntries(PALETTER.map((p) => [p.id, p]));
  // Äldre temanamn ↔ palett och läge
  const TEMAN = { ljus: ['klassisk', 1], mork: ['klassisk', 0], noir: ['noir', 0], glas: ['glas', 0], linne: ['linne', 1], aurora: ['aurora', 0] };
  const BASTON = { varm: [70, 0.014], neutral: [260, 0.002], sval: [248, 0.012] };
  const STATUS = { l: { ok: '#388F5A', varn: '#B47A12', fel: '#D0503F', info: '#3B7DD8' }, m: { ok: '#6FCF97', varn: '#F0BC55', fel: '#F07F74', info: '#7DB4F0' } };

  const ytor = (h, c, ljus) => (ljus
    ? { bg: franOk(0.927, c * 0.95, h), yta: franOk(0.984, c * 0.36, h), yta2: franOk(0.954, c * 0.62, h), yta3: franOk(0.914, c * 0.95, h), text: franOk(0.225, c * 0.8, h) }
    : { bg: franOk(0.148, c * 0.75, h), yta: franOk(0.208, c * 0.95, h), yta2: franOk(0.251, c * 1.05, h), yta3: franOk(0.308, c * 1.15, h), text: franOk(0.968, c * 0.45, h) });
  // Signaturernas ytor: de ursprungliga temana ordagrant, plus deras motsvarighet för dag eller natt
  const SIGNATUR = {
    'klassisk-l': { bg: '#ECE6DD', yta: '#FBF9F5', yta2: '#F2EDE5', yta3: '#E7E0D5', text: '#1E1A15', acc: '#B07D3A', acc2: '#D9B072', ink: '#FFFFFF', g1: '#F7F2EA', g2: '#E2D6C4', ok: '#3E9A62', varn: '#C68A1A', fel: '#D0503F', info: '#3B7DD8' },
    'klassisk-m': { bg: '#080A15', yta: '#111427', yta2: '#181C34', yta3: '#222744', text: '#EEF0FF', acc: '#7568FF', acc2: '#A69EFF', ink: '#FFFFFF', g1: '#7568FF', g2: '#1E6BFF', ok: '#4ADE80', varn: '#FBBF24', fel: '#FB7185', info: '#60A5FA' },
    'noir-m': { bg: '#0D0B09', yta: '#1B1815', yta2: '#25211D', yta3: '#332E28', text: '#F7F1E8', acc: '#D4AF7A', acc2: '#F0D9AE', ink: '#1B150D', g1: '#D4AF7A', g2: '#6B4523', ok: '#7CC9A0', varn: '#E8B85C', fel: '#E3806F', info: '#8DB4DE' },
    'noir-l': { bg: '#F1EEE8', yta: '#FFFFFF', yta2: '#F7F4EE', yta3: '#E9E3D8', text: '#14110D', acc: '#94702F', acc2: '#CFAE6E', ink: '#FFFFFF', g1: '#FFFFFF', g2: '#E4DACA', ok: '#2F8A57', varn: '#B87A10', fel: '#C4452F', info: '#2F6FC4' },
    'glas-m': { bg: '#07080A', yta: '#141210', yta2: '#1E1B17', yta3: '#2A2620', text: '#FFFFFF', acc: '#F3D7A4', acc2: '#FFF1D6', ink: '#1D150A', g1: '#5A4632', g2: '#14100C', ok: '#7CC9A0', varn: '#E8B85C', fel: '#E3806F', info: '#8DB4DE' },
    'glas-l': { bg: '#DFE3E8', yta: '#F7F8FA', yta2: '#ECEFF2', yta3: '#DCE1E6', text: '#14171C', acc: '#8C6224', acc2: '#C79A54', ink: '#FFFFFF', g1: '#FFFFFF', g2: '#C9D3DD', ok: '#2F8A57', varn: '#B0740C', fel: '#C4452F', info: '#2F6FC4' },
    'linne-l': { bg: '#E9ECE4', yta: '#FBFCF8', yta2: '#F0F3EB', yta3: '#E2E7DA', text: '#1B211C', acc: '#6F8F6A', acc2: '#A9C49B', ink: '#FFFFFF', g1: '#F7F8F1', g2: '#D3DDC8', ok: '#3E9A62', varn: '#C68A1A', fel: '#D0503F', info: '#3B7DD8' },
    'linne-m': { bg: '#0D110D', yta: '#171D17', yta2: '#1F2720', yta3: '#2B352B', text: '#EFF4EC', acc: '#A6C69A', acc2: '#D3E6C8', ink: '#11190F', g1: '#54704E', g2: '#3B4A2C', ok: '#7CC9A0', varn: '#E3BB63', fel: '#E68A7A', info: '#8DB4DE' },
    'aurora-m': { bg: '#04060D', yta: '#0C1120', yta2: '#151C30', yta3: '#202A44', text: '#FFFFFF', acc: '#8FE3CF', acc2: '#D3FFF3', ink: '#062B24', g1: '#18A88E', g2: '#6A47D6', ok: '#7FDDAE', varn: '#F0C568', fel: '#F58C8C', info: '#8BBBF7' },
    'aurora-l': { bg: '#E6F0F2', yta: '#F8FBFC', yta2: '#ECF3F5', yta3: '#DBE6EA', text: '#10201F', acc: '#1B8370', acc2: '#6CC9B5', ink: '#FFFFFF', g1: '#A5E8D8', g2: '#CFC0F7', ok: '#2F8A57', varn: '#B0740C', fel: '#C4452F', info: '#2F6FC4' },
  };
  const NATIV = { 'klassisk-l': 'ljus', 'klassisk-m': 'mork', 'noir-m': 'noir', 'glas-m': 'glas', 'linne-l': 'linne', 'aurora-m': 'aurora' };
  const GLASIGA = new Set(['glas-m', 'glas-l', 'aurora-m', 'aurora-l']);

  const egenPalett = (s, id) => (s && Array.isArray(s.egna) ? s.egna : []).find((p) => 'egen:' + p.id === id) || null;
  const paletten = (s, id) => PAL[id] || (egenPalett(s, id) ? { ...egenPalett(s, id), id } : null);

  // Alla färger för en palett i ett läge. Används av dashboarden, fönstren, diagrammen och studions bilder
  const farger = (s, id, ljus) => {
    const p = paletten(s, id) || PAL.klassisk, lm = ljus ? 'l' : 'm', sig = SIGNATUR[`${p.id}-${lm}`];
    let t;
    if (sig) t = { ...sig };
    else if (p.acc) {
      // Egen palett: grundton, accent och glans valda av användaren
      const [bh, bc] = BASTON[p.bas] || BASTON.neutral, ah = tillOk(p.acc), ton = klamp(p.ton == null ? 30 : +p.ton, 0, 100) / 100;
      const h = ton > 0.02 && p.bas === 'neutral' ? ah[2] : bh, c = p.bas === 'neutral' ? 0.002 + ton * 0.022 : bc * (0.4 + ton * 1.5);
      const y = ytor(h, c, ljus), acc = passa(p.acc, y.yta, ljus ? 3.9 : 4);
      t = { ...y, acc, acc2: p.acc2 && HEX.test(p.acc2) ? p.acc2 : franOk(klamp(tillOk(acc)[0] + 0.13, 0, 0.96), tillOk(acc)[1] * 0.72, tillOk(acc)[2]), g1: ljus ? '#FFFFFF' : acc, g2: ljus ? y.yta3 : franOk(0.42, Math.min(0.12, ah[1]), (ah[2] + 50) % 360), ...STATUS[lm] };
    } else {
      const y = ytor(p.h, p.c, ljus), [acc, acc2] = p[lm];
      t = { ...y, acc, acc2, g1: ljus ? franOk(0.985, p.c * 0.3, p.h) : acc, g2: ljus ? franOk(0.885, p.c * 1.5, p.h) : franOk(0.45, Math.min(0.13, tillOk(acc)[1] + 0.01), (tillOk(acc)[2] + 48) % 360), ...STATUS[lm] };
    }
    if (s && s.accent && HEX.test(s.accent)) {
      t.acc = s.exakt ? s.accent : passa(s.accent, t.yta, ljus ? 3.9 : 3.6);
      const [L, C, H] = tillOk(t.acc);
      t.acc2 = s.accent2 && HEX.test(s.accent2) ? s.accent2 : franOk(klamp(L + 0.12, 0, 0.97), C * 0.74, H); t.ink = null; t.egen = true;
    } else if (s && s.accent2 && HEX.test(s.accent2)) { t.acc2 = s.accent2; t.egen = true; }
    for (const [n, f] of [['ok', 'statusOk'], ['varn', 'statusVarn'], ['fel', 'statusFel'], ['info', 'statusInfo']]) if (s && s[f] && HEX.test(s[f])) { t[n] = s.exakt ? s[f] : passa(s[f], t.yta, 2.6); t.status = true; }
    if (!t.ink) t.ink = blackPa(t.acc);
    t.id = p.id; t.ljus = !!ljus; t.nyckel = `${p.id}-${lm}`; t.glas = GLASIGA.has(t.nyckel); t.nativ = NATIV[t.nyckel] || '';
    t.tema = t.nativ || `${p.id}-${ljus ? 'ljus' : 'mork'}`;
    t.dim = genom(t.text, ljus ? 0.6 : 0.64); t.svag = genom(t.text, ljus ? 0.38 : 0.42); t.rad = genom(t.text, ljus ? 0.08 : 0.07); t.tog = ljus ? blanda(t.yta3, t.text, 0.07) : genom(t.text, 0.16);
    t.kant = t.glas ? (ljus ? 'rgba(255,255,255,.72)' : 'rgba(255,255,255,.14)') : ljus ? genom(blanda(t.text, t.acc, 0.3), 0.09) : genom(t.text, 0.09);
    t.skugga = ljus ? `0 1px 2px ${genom(t.text, 0.05)}, 0 20px 44px -26px ${genom(blanda(t.text, t.acc, 0.25), 0.36)}` : `inset 0 1px 0 ${genom(t.text, 0.055)}, 0 24px 50px -28px rgba(0,0,0,.92)`;
    return t;
  };
  const tokCss = (t) => {
    const g = t.glas, d = (a) => (t.ljus ? `rgba(255,255,255,${a})` : `rgba(255,255,255,${a})`);
    return `--bg:${t.bg};--yta:${g ? d(t.ljus ? 0.62 : 0.075) : t.yta};--yta2:${g ? d(t.ljus ? 0.56 : 0.09) : t.yta2};--yta3:${g ? (t.ljus ? genom(t.text, 0.13) : d(0.14)) : t.yta3};--text:${t.text};--dim:${t.dim};--svag:${t.svag};--kant:${t.kant};--acc:${t.acc};--acc2:${t.acc2};--acc-ink:${t.ink};--tog:${t.tog};--ok:${t.ok};--varn:${t.varn};--fel:${t.fel};--info:${t.info};--skugga:${t.skugga};--rad:${t.rad};`;
  };
  // Seriefärger i diagram: sex färger som hör ihop med paletten, eller en egen uppsättning
  const SERIER = {
    jord: ['#B5794A', '#8C9A5B', '#C9A24D', '#6F7F86', '#A65F4E', '#D3B58C'], hav: ['#2F7FB5', '#4FB3BF', '#7C8FD6', '#A7D3E8', '#2B9B8A', '#5A6FA8'], skog: ['#4E8A5B', '#9DB46A', '#C7A24A', '#5E9E95', '#7D6B4F', '#B7CFA5'],
    bar: ['#B5345A', '#7A55AE', '#E08AA6', '#4F58B8', '#D9694E', '#C3A1DE'], neon: ['#22D3EE', '#A78BFA', '#F472B6', '#FACC15', '#4ADE80', '#FB923C'], gra: ['#5B6068', '#8A9099', '#B4B9C0', '#3E434A', '#9EA5AE', '#737983'],
  };
  const serier = (s, t) => {
    if (s.serier === 'egna' && s.serieEgna.length) return [0, 1, 2, 3, 4, 5].map((i) => s.serieEgna[i % s.serieEgna.length]);
    if (SERIER[s.serier]) return SERIER[s.serier].map((f) => passa(f, t.yta, 1.9));
    const [L, C, H] = tillOk(t.acc), c = klamp(C, 0.06, 0.14);
    return [t.acc, ...[52, 150, 205, 265, 318].map((d, i) => franOk(klamp(L + (i % 2 ? 0.05 : -0.03), 0.45, 0.86), c, (H + d) % 360))];
  };

  // En mätares färg i diagrammen: temats accent, eller platsen i den valda färgserien
  const SERIEPLATS = { temperatur: 0, fukt: 1, vatten: 1, effekt: 2, energi: 2, ljus: 2, batteri: 3, pris: 4, luft: 5, ovrigt: 0 };
  const seriefarg = (s, t, sort, annars) => (s.serier === 'tema' ? annars || 'var(--acc)' : serier(s, t)[SERIEPLATS[sort] || 0]);

  // ───────────── Alla val, med standardvärden som ger dagens utseende ─────────────
  const VAL = (d, ...l) => ({ typ: 'val', d, l }), TAL = (d, min, max, steg, tomt) => ({ typ: 'tal', d, min, max, steg, tomt }), JA = (d) => ({ typ: 'ja', d }), FARG = () => ({ typ: 'farg', d: null }), TXT = (d, max) => ({ typ: 'txt', d, max });
  const LISTA = (l) => ({ typ: 'lista', d: [], l }), KARTA = (max) => ({ typ: 'karta', d: {}, max }), KLOCKA = (d) => ({ typ: 'klocka', d });
  const MATARE = ['streck', 'tavla', 'bage', 'ring', 'linjal', 'stapel', 'vatska', 'tank', 'batteri', 'puls', 'luft', 'sol', 'himmel', 'termometer'];
  const SORTER = { temperatur: 'streck', fukt: 'vatska', batteri: 'batteri', effekt: 'puls', energi: 'ring', pris: 'tavla', ljus: 'sol', luft: 'luft', vatten: 'tank', ovrigt: 'bage' };
  const SORTNAMN = { temperatur: ['Temperatur', 'mdi:thermometer'], fukt: ['Fuktighet', 'mdi:water-percent'], batteri: ['Batterier', 'mdi:battery-60'], effekt: ['Effekt', 'mdi:flash'], energi: ['Energi', 'mdi:lightning-bolt-outline'], pris: ['Pris', 'mdi:cash'], ljus: ['Ljus', 'mdi:white-balance-sunny'], luft: ['Luftkvalitet', 'mdi:weather-windy'], vatten: ['Vatten', 'mdi:water'], ovrigt: ['Andra mätare', 'mdi:gauge'], kontakt: ['Dörrar, rörelse & larm', 'mdi:door'] };
  const SIDOR = ['hem', 'ljus', 'media', 'energi', 'sakerhet', 'vader', 'varme', 'portar', 'hushall', 'system'];
  // Korten på varje sida: id och namn. Hem kan också låna kort från de andra sidorna
  const KORT = {
    hem: [['hero', 'Bilden av hemmet'], ['enheter', 'Lampor & enheter'], ['klimat', 'Klimat'], ['forslag', 'Smart förslag'], ['mediamini', 'Spelas nu'], ['vaderkort', 'Väder'], ['elmini', 'Elpris'], ['hemma', 'Hushållet']],
    ljus: [['scener', 'Scener'], ['ljusrum', 'Lampor rum för rum']], media: [['media', 'Spelaren'], ['bib', 'Sök & bibliotek']],
    energi: [['elnu', 'Elpris just nu'], ['topplaster', 'Vad som drar mest'], ['elbil', 'Elbilen'], ['elgraf', 'Timpriser'], ['elapp', 'Vad kostar det?'], ['solkort', 'Sol & batteri'], ['vpdrift', 'Värmepumpens drift'], ['elhist', 'Förbrukning över tid'], ['elstat', 'Elpriset i siffror']],
    sakerhet: [['larm', 'Larmet'], ['kameror', 'Kameror'], ['handelser', 'Händelser'], ['skydd', 'Dörrar & fönster']],
    vader: [['vnu', 'Vädret just nu'], ['vsido', 'Sol, måne & varningar'], ['vkoll', 'Kläder & råd'], ['vute', 'Ute i detalj'], ['vprog', 'Prognos']],
    varme: [['vmlagen', 'Lägen'], ['varmepump', 'Värmepumpen'], ['rumklimat', 'Daggpunkt & frostvakt'], ['varmekort', 'Termostater']], portar: [['portlagen', 'Lägen'], ['portgrupp', 'Gardiner & portar']],
    hushall: [['spa', 'Spabadet'], ['handla', 'Handla'], ['todo', 'Kom ihåg'], ['kaffe', 'Kaffe'], ['dammsugare', 'Dammsugare'], ['buss', 'Bussen'], ['vaxter', 'Växter'], ['kalender', 'Kalender']],
    system: [['server', 'Servern'], ['halsa', 'Hälsa'], ['tema', 'Utseende'], ['batterier', 'Batterier']],
  };
  const LANA = ['scener', 'elnu', 'elgraf', 'topplaster', 'elhist', 'vpdrift', 'varmepump', 'larm', 'vprog', 'handla', 'kalender', 'dammsugare', 'kaffe', 'buss', 'spa', 'server', 'halsa', 'batterier'], HEMKORT = KORT.hem.map((x) => x[0]).concat(LANA), HEMSTD = [['klimat', 'forslag', 'mediamini'], ['hero', 'enheter'], ['vaderkort', 'hemma', 'elmini']];
  const SCHEMA = {
    // Färg
    palett: { typ: 'palett', d: '' }, lage: VAL('tema', 'tema', 'ljus', 'mork', 'auto', 'sol', 'tid'), nattPalett: { typ: 'palett', d: '' }, dagFran: KLOCKA('07:00'), nattFran: KLOCKA('21:00'),
    accent: FARG(), accent2: FARG(), exakt: JA(false), fyllning: VAL('skimmer', 'skimmer', 'slat', 'tonad'), egna: { typ: 'egna', d: [] },
    statusOk: FARG(), statusVarn: FARG(), statusFel: FARG(), statusInfo: FARG(),
    // Form
    radie: TAL(20, 0, 40, 1), knappform: VAL('pill', 'pill', 'mjuk', 'skarp', 'fyrkant'), ikonform: VAL('rund', 'rund', 'mjuk', 'utan'),
    // Kort
    yta: VAL('tema', 'tema', 'fylld', 'kontur', 'platt', 'glas'), opacitet: TAL(null, 0, 100, 5, true), oskarpa: TAL(null, 0, 40, 2, true), kant: VAL('tema', 'tema', 'av', 'tunn', 'tydlig', 'accent'), skugga: VAL('tema', 'tema', 'av', 'mjuk', 'djup'),
    tathet: VAL('normal', 'kompakt', 'normal', 'luftig'), gap: VAL(0, 0, 8, 12, 16, 20, 24), rubrik: VAL('versal', 'versal', 'vanlig', 'stor'), fonster: VAL('tema', 'tema', 'glas'),
    // Bakgrund
    bg: VAL('tema', 'tema', 'farg', 'toning', 'bild'), bgFarg: FARG(), bgFarg2: FARG(), bgVinkel: TAL(160, 0, 360, 5), bgBild: TXT('', 400), bgMork: TAL(40, 0, 80, 5), bgOskarpa: TAL(24, 0, 60, 2), bgRum: JA(false), bgSidor: { typ: 'bgsidor', d: {} },
    // Egna bilder: en på Hem och en för varje rum
    hemBild: { typ: 'bild', d: '' }, rumBild: { typ: 'rumbild', d: {} },
    // Meny, flikar och topplist
    navInne: VAL('auto', 'auto', 'ikoner', 'bada', 'namn'), navMark: VAL('platta', 'platta', 'fylld', 'streck', 'prick'), navForm: VAL('flytande', 'flytande', 'fast'), navTathet: VAL('normal', 'normal', 'kompakt'), navLogga: JA(true), navAvdelare: JA(false),
    rumStil: VAL('kapsel', 'kapsel', 'piller', 'streck', 'dold'), rumInne: VAL('namn', 'namn', 'ikoner', 'bada'), toppDolda: LISTA(['datum', 'halsning', 'klocka', 'vader', 'larm', 'notiser', 'godnatt', 'meny']), toppSamla: JA(false),
    // Text och fält
    typsnitt: VAL('manrope', 'manrope', 'inter', 'nunito', 'outfit', 'lexend', 'grotesk', 'fraunces', 'system'), textvikt: VAL('normal', 'latt', 'normal', 'kraftig'), siffror: VAL('tunna', 'tunna', 'normala', 'feta'), falt: VAL('mjuk', 'mjuk', 'kontur', 'fylld', 'linje'),
    // Enheter och kort
    lampor: VAL('standard', 'standard', 'slider', 'rader', 'runda'), enhetBild: VAL('illustration', 'illustration', 'utan'), tillstand: VAL('aktiv', 'aktiv', 'aldrig', 'alltid'), tillstandSom: VAL('ton', 'ton', 'kant', 'fylld', 'knapp'), lampfarg: VAL('lampa', 'lampa', 'accent', 'aldrig'),
    ikonVila: VAL('neutral', 'neutral', 'accent'), ikonNiva: JA(false), otillganglig: VAL('blek', 'blek', 'streckad', 'somav'), vaxel: VAL('vipp', 'vipp', 'smal', 'kontur', 'knapp', 'punkt', 'varde'), mobilkol: VAL(2, 1, 2, 3),
    hjalte: VAL('full', 'full', 'kompakt', 'dold'), termostat: VAL('standard', 'standard', 'kompakt', 'linjar', 'matare'), energi: VAL('standard', 'standard', 'kompakt', 'detaljerad'), dolda: { typ: 'fria', d: [] }, ordning: { typ: 'fria', d: [] }, hemKol: { typ: 'kolumner', d: [] }, hemBredd: { typ: 'bredder', d: [] },
    // Scener: utseende, antal i bredd (0 = så många som får plats), raden under namnet, plats på Ljus-sidan, och egen ordning, ikon och färg per scen
    scener: VAL('brickor', 'brickor', 'rutnat', 'ikoner', 'band', 'chips', 'rader'), scenKol: VAL(0, 0, 2, 3, 4, 5), scenText: JA(true), scenPlats: VAL('forst', 'forst', 'sist'),
    scenOrdning: { typ: 'ider', d: [] }, scenDolda: { typ: 'ider', d: [] }, scenIkon: { typ: 'idkarta', d: {}, av: 'ikon' }, scenFarg: { typ: 'idkarta', d: {}, av: 'farg' },
    // Reglage
    reglage: VAL('tema', 'tema', 'linjal', 'stapel', 'vatska', 'fyll'), reglageKnopp: VAL('rund', 'rund', 'visare', 'ingen'), reglageOrd: VAL('av', 'av', 'andar', 'alla'),
    // Diagram och mätare
    diagram: VAL('klassisk', 'klassisk', 'mjuk', 'glod', 'minimal', 'steg', 'staplar', 'kolumner', 'band'), kurva: VAL('mjuk', 'mjuk', 'rak'), linje: TAL(2.5, 1, 5, 0.25), fyll: TAL(50, 0, 80, 5), fyllSort: VAL('toning', 'toning', 'platt'), diaSkugga: TAL(null, 0, 12, 1, true),
    rutnat: VAL('subtilt', 'av', 'harstreck', 'subtilt', 'tydligt'), punkter: VAL('av', 'av', 'toppar', 'alla'), slut: VAL('knopp', 'knopp', 'prick', 'ingen'), nuMark: VAL('prick', 'prick', 'linje', 'ingen'), stapelform: VAL('topp', 'topp', 'bada', 'rak'), bubbla: VAL('mork', 'mork', 'serie', 'ljus'),
    serier: VAL('tema', 'tema', ...Object.keys(SERIER), 'egna'), serieEgna: { typ: 'farger', d: [], max: 6 }, vagor: VAL('medel', 'lag', 'medel', 'hog'), diaRorelse: JA(true), tid: VAL(24, 4, 12, 24, 48, 168), takt: VAL(0, 0, 5, 15, 30, 60),
    matare: { typ: 'matare', d: {} }, matarfarg: VAL('accent', 'accent', 'status', 'neutral'), matarskala: JA(true), fuktMatare: VAL('bage', 'bage', 'ring', 'stapel'), matarKort: JA(false),
    // Detaljblad
    detalj: JA(true), detaljDolda: LISTA(Object.keys(SORTER).concat('kontakt')), histDolda: LISTA(Object.keys(SORTER).concat('kontakt')),
    // Sidor, rum och genvägar
    sidordning: LISTA(SIDOR), sidDolda: LISTA(SIDOR), sidNamn: KARTA(18), sidIkon: KARTA(60), start: VAL('senaste', 'senaste', ...SIDOR), genvagar: { typ: 'genvagar', d: [] },
    rumOrdning: VAL('installd', 'installd', 'az', 'egen'), rumLista: { typ: 'fria', d: [] }, rumDolda: { typ: 'fria', d: [] },
    // Egna namn på prylar och rum. Nyckeln är prylens entitet, rum:<namnet i dashboarden> eller sak:<värmepump, elbil, spabad>
    namn: { typ: 'namn', d: {}, max: 40 },
    aktivitet: JA(false), haFarger: VAL('av', 'av', 'aura', 'alltid'),
  };
  // Det som bara gäller skärmen man sitter vid
  const ENHET = {
    eget: JA(false), storlek: TAL(100, 80, 150, 5), prestanda: VAL('auto', 'auto', 'full', 'latt'), rorelse: VAL('full', 'full', 'lugn', 'av'), haptik: JA(true), hall: JA(false), blad: VAL('standard', 'standard', 'full'),
    vagg: JA(false), vilo: VAL(-1, -1, 0, 1, 2, 3, 5, 10, 30), viloKlocka: VAL('tunn', 'tunn', 'fet', 'analog', 'ingen'), viloBg: VAL('landskap', 'landskap', 'foto', 'aura', 'svart'), viloDampa: TAL(0, 0, 80, 10), viloDolda: LISTA(['datum', 'vader', 'buss', 'el']), viloUt: VAL('tryck', 'tryck', 'dubbel', 'hall'),
    natt: VAL('av', 'av', 'sol', 'tid'), nattFran: KLOCKA('22:00'), nattTill: KLOCKA('06:00'), nattDim: VAL(40, 0, 20, 40, 60, 80), hemEfter: VAL(0, 0, 1, 2, 5, 10),
  };
  const PID = /^(egen:[a-z0-9]{1,16}|[a-z]{2,16})$/;
  const BILD = /^(\/|https?:\/\/)[^\s"'()<>\\]{1,400}$/;
  const NAMNID = /^((rum|sak):.{1,60}|[a-z_]+\.[a-z0-9_]{1,200})$/;
  const ENTID = /^[a-z_]+\.[a-z0-9_]{1,200}$/, IKON = /^[a-z0-9]+:[a-z0-9-]{1,60}$/;
  const KOLLA = {
    val: (v, f) => { const n = typeof f.d === 'number' && v != null && v !== '' ? +v : v; return f.l.includes(n) ? n : f.d; },
    tal: (v, f) => { if (v == null || v === '') return f.tomt ? null : f.d; const n = +v; return isNaN(n) ? f.d : klamp(Math.round(n / f.steg) * f.steg, f.min, f.max); },
    ja: (v, f) => (typeof v === 'boolean' ? v : f.d),
    farg: (v) => (HEX.test(String(v || '')) ? String(v).toUpperCase() : null),
    txt: (v, f) => (typeof v === 'string' ? v.slice(0, f.max) : f.d),
    bild: (v) => (typeof v === 'string' && BILD.test(v) ? v : ''),
    rumbild: (v) => { const o = {}; if (v && typeof v === 'object') for (const [n, x] of Object.entries(v).slice(0, 40)) { const b = KOLLA.bild(x); if (n && b) o[n.slice(0, 60)] = b; } return o; },
    klocka: (v, f) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? v : f.d),
    lista: (v, f) => (Array.isArray(v) ? [...new Set(v.map(String))].filter((x) => f.l.includes(x)) : []),
    fria: (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 60)))].slice(0, 80) : []),
    ikon: (v) => (typeof v === 'string' && IKON.test(v) ? v : ''),
    ider: (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && ENTID.test(x)))].slice(0, 80) : []),
    idkarta: (v, f) => { const o = {}; if (v && typeof v === 'object') for (const n of Object.keys(v).filter((x) => ENTID.test(x)).sort().slice(0, 80)) { const x = KOLLA[f.av](v[n]); if (x) o[n] = x; } return o; },
    kolumner: (v) => { if (!Array.isArray(v)) return []; const sedda = new Set(), ut = v.slice(0, 4).map((k) => (Array.isArray(k) ? k.filter((n) => HEMKORT.includes(n) && !sedda.has(n) && sedda.add(n)) : [])); return sedda.size ? ut : []; },
    bredder: (v) => (Array.isArray(v) ? v.slice(0, 4).map((x) => klamp(Math.round((+x || 1) * 4) / 4, 0.5, 3)) : []),
    farger: (v, f) => (Array.isArray(v) ? v.map((x) => KOLLA.farg(x)).filter(Boolean).slice(0, f.max) : []),
    karta: (v, f) => { const o = {}; if (v && typeof v === 'object') for (const [n, x] of Object.entries(v)) if (SIDOR.includes(n) && typeof x === 'string' && x.trim()) o[n] = x.trim().slice(0, f.max); return o; },
    namn: (v, f) => { const o = {}; if (v && typeof v === 'object') for (const n of Object.keys(v).filter((x) => NAMNID.test(x)).sort().slice(0, 300)) { const x = typeof v[n] === 'string' ? v[n].replace(/\s+/g, ' ').trim().slice(0, f.max).trim() : ''; if (x) o[n] = x; } return o; },
    palett: (v) => (typeof v === 'string' && PID.test(v) && (PAL[v] || v.startsWith('egen:')) ? v : ''),
    matare: (v) => { const o = {}; if (v && typeof v === 'object') for (const n of Object.keys(SORTER)) if (MATARE.includes(v[n])) o[n] = v[n]; return o; },
    bgsidor: (v) => { const o = {}; if (v && typeof v === 'object') for (const n of SIDOR) { const x = v[n]; if (!x || typeof x !== 'object') continue; if (x.farg && HEX.test(x.farg)) o[n] = { farg: x.farg.toUpperCase() }; else if (typeof x.bild === 'string' && x.bild) o[n] = { bild: x.bild.slice(0, 400) }; } return o; },
    genvagar: (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x.url === 'string' && /^(\/|https?:\/\/)/.test(x.url)).slice(0, 8).map((x) => ({ namn: String(x.namn || 'Länk').slice(0, 18), ikon: /^[a-z0-9]+:[a-z0-9-]+$/.test(x.ikon || '') ? x.ikon : 'mdi:link-variant', url: x.url.slice(0, 200) })) : []),
    egna: (v) => (Array.isArray(v) ? v.filter((p) => p && HEX.test(p.acc || '')).slice(0, 12).map((p, i) => ({ id: /^[a-z0-9]{1,16}$/.test(p.id || '') ? p.id : 'p' + (i + 1), namn: String(p.namn || 'Min palett').slice(0, 24), bas: BASTON[p.bas] ? p.bas : 'neutral', acc: p.acc.toUpperCase(), acc2: HEX.test(p.acc2 || '') ? p.acc2.toUpperCase() : null, ton: klamp(Math.round(p.ton == null ? 30 : +p.ton || 0), 0, 100) })) : []),
  };
  const normMed = (sch) => (ra) => { const o = {}; for (const [n, f] of Object.entries(sch)) o[n] = ra && ra[n] !== undefined ? KOLLA[f.typ](ra[n], f) : f.d && typeof f.d === 'object' ? JSON.parse(JSON.stringify(f.d)) : f.d; return o; };
  const norm = (ra) => { const o = normMed(SCHEMA)(ra); for (const n of ['palett', 'nattPalett']) if (o[n].startsWith('egen:') && !egenPalett(o, o[n])) o[n] = ''; return o; };
  const normEnhet = normMed(ENHET);
  const lika = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // Bara det som skiljer sig från standard sparas – då följer nya versioner med automatiskt
  const skillnad = (sch, n) => (v) => { const a = n(v), d = n({}), o = {}; for (const k of Object.keys(sch)) if (!lika(a[k], d[k])) o[k] = a[k]; return o; };
  const bara = skillnad(SCHEMA, norm), baraEnhet = skillnad(ENHET, normEnhet);

  // Scenerna i den ordning man valt. En ny scen i dashboarden hamnar sist tills man flyttat den
  const scenOrdna = (s, l, id = (x) => x) => { const p = (x) => { const i = s.scenOrdning.indexOf(id(x)); return i < 0 ? 500 : i; }; return l.map((x, i) => [x, i]).sort((a, b) => p(a[0]) - p(b[0]) || a[1] - b[1]).map((x) => x[0]); };

  // ───────────── Från de tidigare versionernas val ─────────────
  const FLIKAR = { belysning: 'ljus', klimat: 'varme', media: 'media', energi: 'energi', vader: 'vader', rutiner: 'hushall' };
  const franGammal = (g, tema) => {
    const o = {}, v = (x, k) => (x != null && k[x] !== undefined ? k[x] : undefined), satt = (n, x) => { if (x !== undefined) o[n] = x; };
    if (TEMAN[tema]) { o.palett = TEMAN[tema][0]; o.lage = TEMAN[tema][1] ? 'ljus' : 'mork'; }
    if (!g || typeof g !== 'object') return o;
    if (HEX.test(g.accent || '')) o.accent = g.accent;
    satt('radie', v(g.radius, { skarp: 10, mjuk: 26, rund: 32 })); satt('tathet', v(g.density, { kompakt: 'kompakt', luftig: 'luftig' }));
    if (g.cardStyle === 'platt') { o.yta = 'platt'; o.skugga = 'av'; } else if (g.cardStyle === 'skugga') o.skugga = 'djup'; else if (g.cardStyle === 'glas') o.yta = 'glas';
    if (g.border === 'av') o.kant = 'av'; else if (g.border === 'tydlig') o.kant = 'tydlig';
    satt('mobilkol', +g.mobileCols === 1 ? 1 : undefined); satt('hjalte', v(g.heroStyle, { kompakt: 'kompakt', dold: 'dold' })); satt('lampor', v(g.lightStyle, { slider: 'slider', rader: 'rader', kompakt: 'rader', runda: 'runda' }));
    satt('termostat', v(g.thermostatStyle, { kompakt: 'kompakt', linjar: 'linjar' })); satt('vaxel', v(g.switchStyle, { punkt: 'punkt', varde: 'varde' })); satt('scener', v(g.sceneStyle, { chips: 'chips', rader: 'rader' })); satt('energi', v(g.energyStyle, { kompakt: 'kompakt', detaljerad: 'detaljerad' }));
    if (g.roomTabs === 'dolj') o.rumStil = 'dold'; if (g.navStyle === 'etiketter') o.navInne = 'bada'; else if (g.navStyle === 'kompakt') o.navTathet = 'kompakt'; if (g.smartTips === 'dolj') o.dolda = ['hem/forslag'];
    if (Array.isArray(g.hiddenTabs)) { const d = g.hiddenTabs.map((x) => FLIKAR[x]).filter(Boolean); if (d.length) o.sidDolda = d; }
    if (g.chartCurve === 'steg') o.diagram = 'steg'; else if (g.chartCurve === 'rak') o.kurva = 'rak'; satt('linje', v(g.chartStroke, { tunn: 1.5, tjock: 3.5 }));
    if (g.chartFill === 'av') o.fyll = 0; else if (g.chartFill === 'platt') o.fyllSort = 'platt'; satt('rutnat', v(g.chartGrid, { av: 'av', tydligt: 'tydligt' })); satt('punkter', v(g.chartDots, { toppar: 'toppar', alla: 'alla' }));
    satt('fuktMatare', v(g.gaugeStyle, { ring: 'ring', stapel: 'stapel' })); satt('matarfarg', v(g.gaugeColor, { status: 'status', neutral: 'neutral' })); if (g.gaugeScale === 'av') o.matarskala = false;
    return o;
  };

  // ───────────── Vilket utseende gäller just nu? ─────────────
  const minuter = (t) => { const [h, m] = String(t).split(':'); return +h * 60 + +m; };
  const inomTid = (fran, till, nu) => { const a = minuter(fran), b = minuter(till), n = nu.getHours() * 60 + nu.getMinutes(); return a <= b ? n >= a && n < b : n >= a || n < b; };
  const arMorkt = (s, hass, nu) => {
    if (s.lage === 'ljus') return false; if (s.lage === 'mork') return true;
    if (s.lage === 'auto') { if (hass && hass.themes && typeof hass.themes.darkMode === 'boolean') return hass.themes.darkMode; return !!(typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches); }
    if (s.lage === 'sol') { const x = hass && hass.states && hass.states['sun.sun']; return x ? x.state === 'below_horizon' : inomTid('20:00', '07:00', nu); }
    if (s.lage === 'tid') return inomTid(s.nattFran, s.dagFran, nu);
    return null;
  };
  // dash = temat som står i dashboarden (_tema) – gäller tills man valt något annat
  const aktuell = (s, hass, dash, nu = new Date()) => {
    const d = TEMAN[dash] || TEMAN.ljus, m = arMorkt(s, hass, nu); let id = s.palett || d[0];
    const ljus = m == null ? (s.palett ? (paletten(s, id) || {}).sig !== 'mork' : !!d[1]) : !m;
    if (!ljus && s.nattPalett && ['auto', 'sol', 'tid'].includes(s.lage)) id = s.nattPalett;
    return farger(s, id, ljus);
  };
  const arLjus = (tema) => !tema || tema === 'ljus' || tema === 'linne' || /-ljus$/.test(tema);
  const klass = (tema) => ({ noir: 'mork noir', glas: 'mork noir glas', aurora: 'mork noir glas aurora', linne: 'ljus linne', ljus: 'ljus', mork: 'mork' }[tema]) || (tema === 'glas-ljus' ? 'ljus glasdag' : tema === 'aurora-ljus' ? 'ljus glasdag auroradag' : arLjus(tema) ? 'ljus palett' : 'mork palett');
  // Närmaste ursprungliga tema, för sidor som bara kan de sex
  const gammaltTema = (t) => t.nativ || (t.id === 'glas' ? 'ljus' : t.id === 'aurora' ? 'ljus' : t.ljus ? 'ljus' : tillOk(t.yta)[1] > 0.012 && tillOk(t.yta)[2] > 220 && tillOk(t.yta)[2] < 320 ? 'mork' : 'noir');

  const TYPSNITT = {
    manrope: ["'Manrope',ui-sans-serif,system-ui,-apple-system,sans-serif", ''], inter: ["'Inter',ui-sans-serif,system-ui,sans-serif", 'Inter:wght@200..900'], nunito: ["'Nunito',ui-rounded,system-ui,sans-serif", 'Nunito:wght@200..900'], outfit: ["'Outfit',ui-sans-serif,system-ui,sans-serif", 'Outfit:wght@200..900'],
    grotesk: ["'Space Grotesk',ui-sans-serif,system-ui,sans-serif", 'Space+Grotesk:wght@300..700'], lexend: ["'Lexend',ui-sans-serif,system-ui,sans-serif", 'Lexend:wght@200..900'], fraunces: ["'Manrope',ui-sans-serif,system-ui,sans-serif", 'Fraunces:opsz,wght@9..144,300..800'], system: ["ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif", ''],
  };
  const typsnittLank = (s) => (TYPSNITT[s.typsnitt] || TYPSNITT.manrope)[1];
  const radieFaktor = (r) => (r <= 20 ? r / 20 : 1 + (r - 20) / 20 * 0.6);
  const KNAPP = { pill: '999px', mjuk: '13px', skarp: '7px', fyrkant: '2px' };

  // ───────────── CSS för alla val ─────────────
  const reglageCss = (sel, s) => {
    const t = sel.map((x) => x + '::-webkit-slider-thumb').join(','), m = sel.map((x) => x + '::-moz-range-thumb').join(','), i = sel.join(',');
    const bada = (regler) => `${t} { ${regler} } ${m} { ${regler} }`; let ut = '';
    if (s.reglage === 'linjal') ut += `${i} { height:44px !important; border-radius:0 !important; box-shadow:none !important; background:linear-gradient(90deg, transparent var(--v, 0%), color-mix(in srgb, var(--rb, var(--yta)) 74%, transparent) var(--v, 0%)), repeating-linear-gradient(90deg, var(--acc) 0 2.5px, transparent 2.5px max(10%, 30px)) center / 100% 62% no-repeat, repeating-linear-gradient(90deg, var(--acc) 0 1.5px, transparent 1.5px max(2%, 6px)) center / 100% 32% no-repeat !important; }`;
    if (s.reglage === 'stapel') ut += `${i} { height:14px !important; border-radius:99px !important; background:linear-gradient(90deg, var(--acc2), var(--acc) var(--v, 0%), var(--yta3) var(--v, 0%)) !important; }`;
    if (s.reglage === 'vatska') ut += `${i} { height:34px !important; border-radius:99px !important; box-shadow:inset 0 2px 6px rgba(0,0,0,.18), inset 0 0 0 1px var(--kant) !important; background:linear-gradient(180deg, rgba(255,255,255,.34), transparent 44%) 0 0 / var(--v, 0%) 100% no-repeat, linear-gradient(90deg, transparent var(--v, 0%), var(--yta3) var(--v, 0%)), linear-gradient(90deg, transparent var(--v, 0%), var(--bg) var(--v, 0%)), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 52 34' preserveAspectRatio='none'%3E%3Cpath d='M0 19q13 -9 26 0t26 0V34H0z' fill='%23fff' fill-opacity='.24'/%3E%3Cpath d='M0 24q13 8 26 0t26 0V34H0z' fill='%23000' fill-opacity='.09'/%3E%3C/svg%3E") 0 0 / 52px 100% repeat-x, linear-gradient(90deg, var(--acc), color-mix(in srgb, var(--acc) 72%, var(--acc2))) !important; animation:reglageVag ${{ lag: 9, medel: 6, hog: 3.4 }[s.vagor]}s linear infinite; }
      @keyframes reglageVag { to { background-position:0 0, 0 0, 0 0, 52px 0, 0 0; } }`;
    if (s.reglage === 'fyll') ut += `${i} { height:46px !important; border-radius:calc(14px * var(--rk, 1)) !important; overflow:hidden; background:linear-gradient(90deg, color-mix(in srgb, var(--acc) 88%, transparent) var(--v, 0%), var(--yta3) var(--v, 0%)) !important; }`;
    const hojd = { linjal: 40, stapel: 26, vatska: 34, fyll: 46 }[s.reglage], topp = s.reglage === 'stapel' ? '' : '';
    if (s.reglageKnopp === 'visare') ut += bada(`width:5px !important; height:${hojd || 26}px !important; border-radius:3px !important; border:0 !important; background:${s.reglage === 'fyll' ? '#fff' : 'var(--text)'} !important; box-shadow:0 1px 5px rgba(0,0,0,.35) !important;${topp}`);
    else if (s.reglageKnopp === 'ingen') ut += bada('width:1px !important; opacity:0 !important; box-shadow:none !important;');
    else if (s.reglage === 'linjal') ut += bada('width:26px !important; height:26px !important; border-radius:50% !important; border:0 !important; background:#fff !important; box-shadow:0 0 0 5px color-mix(in srgb, var(--acc) 30%, transparent), 0 3px 10px rgba(0,0,0,.3) !important;');
    else if (hojd) ut += bada(`width:${{ stapel: 24, vatska: 28, fyll: 10 }[s.reglage]}px !important; height:${{ stapel: 24, vatska: 28, fyll: 34 }[s.reglage]}px !important; border-radius:${s.reglage === 'fyll' ? 6 : 50}px !important; border:0 !important; background:#fff !important; box-shadow:0 2px 8px rgba(0,0,0,.3) !important;`);
    return ut;
  };
  // Strömbrytarnas utseende. V(tillägg) ger selektorn, så att Anpassa Aura kan rita samma knappar i smått
  const vaxelCss = (V, s) => { const ut = [];
    if (s.vaxel === 'smal') ut.push(`${V()} { box-sizing:border-box; width:42px; height:24px; border:solid transparent; border-width:6px 2px; background:var(--tog) padding-box !important; border-radius:8px / 12px; box-shadow:none !important; } ${V('::after')} { top:-5px; left:-2px; width:22px; height:22px; } ${V('.pa')} { background:color-mix(in srgb, var(--acc) 48%, transparent) padding-box !important; } ${V('.pa::after')} { background:var(--acc); transform:translateX(20px); }`);
    if (s.vaxel === 'kontur') ut.push(`${V()} { background:transparent !important; box-shadow:inset 0 0 0 2px color-mix(in srgb, var(--text) 30%, transparent) !important; } ${V('::after')} { top:5px; left:5px; width:16px; height:16px; background:color-mix(in srgb, var(--text) 46%, transparent); box-shadow:none; } ${V('.pa')} { box-shadow:inset 0 0 0 2px var(--acc) !important; } ${V('.pa::after')} { background:var(--acc); }`);
    const KRAFT = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.3' stroke-linecap='round'%3E%3Cpath d='M12 4v7.5M7.4 7a7 7 0 1 0 9.2 0'/%3E%3C/svg%3E")`;
    if (s.vaxel === 'knapp') ut.push(`${V()} { width:34px; height:34px; border-radius:min(50%, calc(50% * var(--rk, 1))); } ${V('::after')} { inset:8px; top:8px; left:8px; width:18px; height:18px; border-radius:0; background:var(--dim); box-shadow:none; -webkit-mask:${KRAFT} center/contain no-repeat; mask:${KRAFT} center/contain no-repeat; transform:none !important; } ${V(':active::after')} { width:18px; } ${V('.pa::after')} { background:var(--acc-ink); }`);
    if (s.vaxel === 'punkt') ut.push(`${V()} { width:26px; height:26px; background:none !important; box-shadow:none !important; } ${V('::after')} { top:7px; left:7px; width:12px; height:12px; background:color-mix(in srgb, var(--text) 24%, transparent); box-shadow:none; transform:none !important; } ${V('.pa::after')} { background:var(--ok); box-shadow:0 0 0 4px color-mix(in srgb, var(--ok) 26%, transparent); }`);
    if (s.vaxel === 'varde') ut.push(`${V()} { width:auto; min-width:40px; height:26px; padding:0 10px; display:inline-grid; place-items:center; background:var(--tog) !important; box-shadow:none !important; border-radius:var(--rp); } ${V('::after')} { position:static; width:auto; height:auto; background:none; box-shadow:none; content:'Av'; font-size:12px; font-weight:800; color:var(--dim); transform:none !important; } ${V('.pa')} { background:color-mix(in srgb, var(--acc) 22%, transparent) !important; } ${V('.pa::after')} { content:'På'; color:var(--acc); }`);
    return ut.join('\n'); };
  const DIA_CSS = (r) => `
    ${r} .dia { position:absolute; inset:0; --df:var(--acc); } ${r} .dia-svg { position:absolute; inset:0; width:100%; height:100%; overflow:visible; }
    ${r} .dia-sk { filter:blur(4px); opacity:.34; transform:translateY(var(--ds, 5px)); }
    ${r} .dia-p { position:absolute; width:6px; height:6px; margin:-3px 0 0 -3px; border-radius:50%; background:var(--df); box-shadow:0 0 0 2px var(--dbg, var(--yta)); } ${r} .dia-p.min { background:#5BA8F0; } ${r} .dia-p.max { background:#E8694A; }
    ${r} .dia-slut { position:absolute; width:10px; height:10px; margin:-5px 0 0 -5px; border-radius:50%; background:var(--df); box-shadow:0 0 0 3px var(--dbg, var(--yta)), 0 0 0 6px color-mix(in srgb, var(--df) 30%, transparent); } ${r} .dia-slut.prick { width:7px; height:7px; margin:-3.5px 0 0 -3.5px; box-shadow:none; }
    ${r} .dia-nu { position:absolute; top:-2px; bottom:-2px; width:0; border-left:1.5px dashed color-mix(in srgb, var(--text) 42%, transparent); }
    ${r} .dia-st { position:absolute; inset:0; display:flex; align-items:stretch; gap:var(--dg, 2px); } ${r} .dia-st > i { position:relative; flex:1 1 0; min-width:0; border-radius:var(--dr, 4px 4px 1px 1px); overflow:hidden; } ${r} .dia-st > i::after { content:''; position:absolute; left:0; right:0; bottom:0; height:var(--h); border-radius:var(--dr, 4px 4px 1px 1px); background:linear-gradient(180deg, color-mix(in srgb, var(--sf, var(--df)) 84%, #fff), var(--sf, var(--df))); opacity:.62; transition:height .6s cubic-bezier(.22,1,.36,1); }
    ${r} .dia-st > i.nu::after { opacity:1; } ${r} .dia-kolumner .dia-st > i { background:var(--yta3); } ${r} .dia-kolumner .dia-st > i::after { opacity:.9; }
    ${r} .dia.ror .dia-l { stroke-dasharray:1; stroke-dashoffset:0; animation:diaRita 1.3s cubic-bezier(.65,0,.35,1) both; } @keyframes diaRita { from { stroke-dashoffset:1; } } ${r} .dia.ror .dia-y { animation:diaTona .9s ease .35s both; } @keyframes diaTona { from { opacity:0; } } ${r} .dia.ror .dia-st > i::after { animation:diaVaxa .8s cubic-bezier(.22,1,.36,1) both; animation-delay:calc(var(--j, 0) * 14ms); } @keyframes diaVaxa { from { height:0; } }
    ${r} .dia.ror .dia-slut:not(.prick) { animation:diaPuls 2.6s ease-in-out 1.2s infinite; } @keyframes diaPuls { 50% { box-shadow:0 0 0 3px var(--dbg, var(--yta)), 0 0 0 9px color-mix(in srgb, var(--df) 14%, transparent); } }
    ${r} .mt { display:block; width:100%; height:100%; overflow:visible; font-family:inherit; } ${r} .mt text { fill:var(--text); font-variant-numeric:tabular-nums; letter-spacing:-.04em; } ${r} .mt .mt-e { fill:var(--dim); letter-spacing:0; }
    ${r} .mt-vag { animation:mtVag var(--mv, 4s) linear infinite; } ${r} .mt-vag.b { animation-duration:calc(var(--mv, 4s) * 1.6); animation-direction:reverse; } @keyframes mtVag { to { transform:translateX(-60px); } }
    ${r} .mt-ekg { stroke-dasharray:.34 .66; animation:mtEkg 2.4s linear infinite; } @keyframes mtEkg { from { stroke-dashoffset:1; } to { stroke-dashoffset:0; } } ${r} .mt-korn { animation:mtKorn var(--kt, 7s) ease-in-out infinite alternate; } @keyframes mtKorn { from { transform:translate(0, 0); } to { transform:translate(var(--kx, 6px), var(--ky, -6px)); } } ${r} .mt-stralar { transform-origin:60px 60px; animation:mtSnurr 60s linear infinite; } @keyframes mtSnurr { to { transform:rotate(360deg); } }
    ${r} .mt.stilla * { animation:none !important; }
    @media (prefers-reduced-motion: reduce) { ${r} .dia *, ${r} .mt * { animation:none !important; } }`;

  // o.aktiv = väljarna för den valda sidan i menyn, e = enhetens egna val
  const css = (s, t, o = {}) => {
    const e = o.enhet || normEnhet({}), R = '.aura.aura.aura.aura', ut = [], k = (x) => ut.push(x), latt = o.latt;
    const KORT = `${R} .kort:not(.hero):not(.forslag)`, kol = (sel) => sel.split(',').map((x) => `${R} ${x.trim()}`).join(', ');
    k(DIA_CSS('.aura'));
    // Färger: de ursprungliga temana är orörda, allt annat får sina färger härifrån
    if (!t.nativ) {
      k(`${R} { ${tokCss(t)} }`);
      if (t.glas) {
        k(`${R}.glasdag .bg { background:${t.bg}; } ${R}.glasdag .bg::before { content:''; position:absolute; inset:-80px; width:auto; height:auto; border-radius:0; opacity:1; background:${t.id === 'aurora' ? `radial-gradient(40% 44% at 20% 24%, #9FE7D6, transparent 64%), radial-gradient(44% 48% at 80% 18%, #CBBBF6, transparent 64%), radial-gradient(46% 50% at 58% 92%, #F6C4D8, transparent 64%), radial-gradient(34% 34% at 92% 72%, #B7D5F8, transparent 64%), ${t.bg}` : `var(--glasbild, radial-gradient(70% 60% at 30% 20%, #F4EFE6, #CBD5DE 70%)) center/cover`}; filter:blur(${t.id === 'aurora' ? 46 : 54}px) saturate(${t.id === 'aurora' ? 108 : 125}%) brightness(${t.id === 'aurora' ? 1 : 1.12}); }
          ${R}.glasdag .bg::after { content:''; position:absolute; inset:0; width:auto; height:auto; right:0; bottom:0; border-radius:0; filter:none; opacity:1; background:linear-gradient(180deg, rgba(255,255,255,.34), rgba(255,255,255,.2)); animation:none; }
          ${R}.glasdag .kort:not(.hero):not(.forslag) { background:linear-gradient(160deg, rgba(255,255,255,.82), rgba(255,255,255,.56) 55%, rgba(255,255,255,.5)); border:1px solid rgba(255,255,255,.72); backdrop-filter:blur(30px) saturate(160%); -webkit-backdrop-filter:blur(30px) saturate(160%); box-shadow:inset 0 1px 0 #fff, 0 22px 50px -30px ${genom(t.text, 0.42)}; }
          ${R}.glasdag .chip, ${R}.glasdag .flikar { background:rgba(255,255,255,.6); backdrop-filter:blur(22px); -webkit-backdrop-filter:blur(22px); border-color:rgba(255,255,255,.72); }`);
      } else {
        k(t.ljus ? `${R} .bg::before { background:radial-gradient(60% 50% at 15% 0%, ${t.g1}, transparent 60%), radial-gradient(50% 50% at 100% 100%, ${t.g2}, transparent 60%); }`
          : `${R} .bg::before { background:radial-gradient(circle, color-mix(in srgb, ${t.g1} 45%, transparent), transparent 60%); opacity:.34; } ${R} .bg::after { background:radial-gradient(circle, ${t.g2}, transparent 60%); opacity:.3; }`);
        if (!t.ljus) k(`${R} .hero-utan { background:radial-gradient(80% 90% at 85% 0%, color-mix(in srgb, var(--acc) 48%, ${t.yta}), ${t.bg} 75%); }`);
      }
      const [L, C, H] = tillOk(t.acc);
      k(t.ljus ? `${R} .forslag { background:linear-gradient(135deg, ${franOk(Math.min(L + 0.06, 0.68), C, H)}, ${franOk(Math.min(L, 0.56), C, H)} 70%); }` : `${R} .forslag { background:linear-gradient(135deg, ${franOk(0.33, C * 0.55, H)}, ${franOk(0.5, C * 0.9, H)} 62%, ${franOk(0.62, C, H)}); }`);
    } else if (t.egen || t.status) {
      k(`${R} { --acc:${t.acc};--acc2:${t.acc2};--acc-ink:${t.ink};--ok:${t.ok};--varn:${t.varn};--fel:${t.fel};--info:${t.info}; }`);
      if (t.egen) { const [L, C, H] = tillOk(t.acc);
        k(`${R} .nav-logo { background:linear-gradient(145deg, var(--acc2), var(--acc) 58%, color-mix(in srgb, var(--acc) 82%, #000)); color:var(--acc-ink); }`);
        k(t.glas ? `${R} .forslag { background:linear-gradient(150deg, color-mix(in srgb, var(--acc) 42%, transparent), color-mix(in srgb, var(--acc) 13%, transparent)); border-color:color-mix(in srgb, var(--acc) 35%, transparent); }` : `${R} .forslag { background:linear-gradient(135deg, ${franOk(t.ljus ? Math.min(L + 0.06, 0.68) : 0.34, t.ljus ? C : C * 0.6, H)}, ${franOk(t.ljus ? Math.min(L, 0.56) : 0.56, C, H)} 70%); }`); }
    }
    if (s.fyllning === 'slat') k(`${kol('.knapp.prim, .vxl.pa, .flik.pa, .glid, .nav-logo, .mm-spela')} { background-image:none !important; background-color:var(--acc) !important; } ${kol('.nav > .glid')} { background-color:var(--yta) !important; } ${kol('.nav-logo::after')} { display:none; } ${kol('.knapp')} { background-image:none; background-color:var(--yta2); } ${kol('.knapp.prim')} { background-color:var(--acc); }`);
    if (s.fyllning === 'tonad') k(`${kol('.knapp.prim, .flik.pa, .flikar > .glid, .mm-spela')} { background:color-mix(in srgb, var(--acc) 20%, var(--yta)) !important; color:var(--acc) !important; box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--acc) 38%, transparent) !important; } ${kol('.flikar.medglid > .flik.pa')} { color:var(--acc) !important; box-shadow:none !important; }`);

    // Form
    const rk = radieFaktor(s.radie); k(`${R} { --r:${s.radie}px; --rk:${f1(rk * 100) / 100}; --rp:${KNAPP[s.knappform]}; }`);
    if (s.ikonform === 'mjuk') k(`${kol('.kh-ik, .enh-ik, .chip-ik, .ikk, .rund')} { border-radius:calc(11px * var(--rk)) !important; }`);
    if (s.ikonform === 'utan') k(`${kol('.kh-ik')} { background:none !important; box-shadow:none !important; width:20px; } ${kol('.kh-ik ha-icon')} { --mdc-icon-size:18px !important; width:18px !important; height:18px !important; } ${kol('.enh:not(.pa) .enh-ik, .chip:not(.gnchip) .chip-ik, .scen:not(.pa) .scen-ik')} { background:none !important; box-shadow:none !important; }`);

    // Kortens yta
    const bas = t.yta, fast = latt && t.glas && s.opacitet == null && s.yta !== 'kontur';
    if (s.yta === 'fylld' || fast) k(`${KORT} { background:${fast ? genom(bas, t.ljus ? 0.94 : 0.9) : bas}; backdrop-filter:none; -webkit-backdrop-filter:none; }`);
    if (s.yta === 'platt') k(`${KORT} { background:${t.glas ? 'var(--yta2)' : t.yta2}; box-shadow:none; }`);
    if (s.yta === 'kontur') k(`${KORT} { background:transparent; box-shadow:none; border:1.5px solid color-mix(in srgb, var(--text) 17%, transparent); backdrop-filter:none; -webkit-backdrop-filter:none; }`);
    if (s.yta === 'glas' && !latt) k(`${KORT} { background:linear-gradient(160deg, ${genom(bas, t.ljus ? 0.8 : 0.66)}, ${genom(bas, t.ljus ? 0.56 : 0.42)}); backdrop-filter:blur(26px) saturate(165%); -webkit-backdrop-filter:blur(26px) saturate(165%); border-color:${t.ljus ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.13)'}; box-shadow:inset 0 1px 0 ${t.ljus ? '#fff' : 'rgba(255,255,255,.16)'}, var(--skugga); }`);
    if (s.opacitet != null) k(`${KORT}, ${kol('.chip:not(.gnchip), .flikar')} { background:${genom(bas, s.opacitet / 100)} !important; }`);
    if (s.oskarpa != null && !latt) k(`${KORT}, ${kol('.chip:not(.gnchip), .flikar')} { backdrop-filter:${s.oskarpa ? `blur(${s.oskarpa}px) saturate(150%)` : 'none'}; -webkit-backdrop-filter:${s.oskarpa ? `blur(${s.oskarpa}px) saturate(150%)` : 'none'}; }`);
    const sk = { av: 'none', mjuk: t.ljus ? `0 10px 30px -20px ${genom(t.text, 0.3)}` : '0 16px 36px -24px rgba(0,0,0,.7)', djup: t.ljus ? `0 2px 6px ${genom(t.text, 0.06)}, 0 34px 60px -28px ${genom(t.text, 0.5)}` : '0 2px 8px rgba(0,0,0,.3), 0 40px 70px -26px #000' }[s.skugga];
    if (sk) k(`${R} { --skugga:${sk}; } ${KORT} { box-shadow:${sk}; }`);
    if (s.kant === 'av') k(`${KORT}, ${kol('.chip, .flikar')} { border-color:transparent !important; ${sk ? '' : 'box-shadow:var(--skugga);'} }`);
    if (s.kant === 'tunn') k(`${KORT} { border:1px solid color-mix(in srgb, var(--text) 9%, transparent); }`);
    if (s.kant === 'tydlig') k(`${KORT}, ${kol('.chip, .flikar')} { border:1px solid color-mix(in srgb, var(--text) 20%, transparent); }`);
    if (s.kant === 'accent') k(`${KORT}, ${kol('.chip:not(.gnchip), .flikar')} { border:1px solid color-mix(in srgb, var(--acc) 44%, transparent); }`);
    if (s.tathet === 'kompakt') k(`${R} { --gap:11px; } ${KORT} { padding:13px 14px; } ${kol('.kh')} { margin-bottom:9px; } ${kol('.enheter')} { gap:8px; }`);
    if (s.tathet === 'luftig') k(`${R} { --gap:20px; } ${KORT} { padding:22px; } ${kol('.enheter')} { gap:16px; }`);
    if (s.gap) k(`${R} { --gap:${s.gap}px; } ${kol('.enheter')} { gap:${Math.max(6, Math.round(s.gap * 0.75))}px; }`);
    if (s.rubrik === 'vanlig') k(`${kol('.kh-t')} { text-transform:none; letter-spacing:-.01em; font-size:14px; font-weight:700; color:var(--text); }`);
    if (s.rubrik === 'stor') k(`${kol('.kh-t')} { text-transform:none; letter-spacing:-.025em; font-size:17px; font-weight:700; color:var(--text); } ${kol('.forslag .kh-t')} { color:#fff; }`);

    // Bakgrund
    const bgCss = (sel, b) => {
      if (b.farg) return `${sel} { background:${b.farg} !important; } ${sel}::before, ${sel}::after { display:none !important; }`;
      return `${sel} { background:${t.bg} !important; } ${sel}::before { content:'' !important; display:block !important; position:absolute !important; inset:-${Math.round(s.bgOskarpa * 1.6)}px !important; left:-${Math.round(s.bgOskarpa * 1.6)}px !important; top:-${Math.round(s.bgOskarpa * 1.6)}px !important; width:auto !important; height:auto !important; border-radius:0 !important; opacity:1 !important; animation:none !important; background:${b.bild} center/cover !important; filter:${s.bgOskarpa && !latt ? `blur(${s.bgOskarpa}px)` : 'none'} !important; }
        ${sel}::after { content:'' !important; display:block !important; position:absolute !important; inset:0 !important; width:auto !important; height:auto !important; border-radius:0 !important; filter:none !important; opacity:1 !important; animation:none !important; background:${genom(t.ljus ? t.bg : '#000000', s.bgMork / 100)} !important; }`;
    };
    const url = (x) => `url("${String(x).replace(/["\\\n]/g, '')}")`;
    if (s.bg === 'farg' && s.bgFarg) k(bgCss(`${R} .bg`, { farg: s.bgFarg }));
    if (s.bg === 'toning') k(bgCss(`${R} .bg`, { farg: `linear-gradient(${s.bgVinkel}deg, ${s.bgFarg || t.bg}, ${s.bgFarg2 || blanda(t.bg, t.acc, 0.35)})` }));
    if (s.bg === 'bild') k(bgCss(`${R} .bg`, { bild: s.bgBild ? url(s.bgBild) : `var(--glasbild, linear-gradient(160deg, ${t.bg}, ${t.g2}))` }));
    for (const [sida, b] of Object.entries(s.bgSidor)) k(bgCss(`${R}[data-sida="${sida}"] .bg`, b.farg ? b : { bild: url(b.bild) }));
    if (s.bgRum) k(bgCss(`${R}.harrumbild[data-sida="hem"] .bg`, { bild: 'var(--rumbild)' }));

    // Meny
    const A = o.aktiv || '.navk.pa', TEL = '@media not all and (min-width:1000px) and (min-height:580px)', BORD = '@media (min-width:1000px) and (min-height:580px)';
    if (s.navInne === 'ikoner') k(`${kol('.navk span')} { display:none; } ${BORD} { ${kol('.navk')} { height:52px; } }`);
    if (s.navInne === 'namn') k(`${kol('.navk svg, .navk ha-icon')} { display:none; } ${kol('.navk span')} { display:block; font-size:11.5px; } ${BORD} { ${kol('.navk')} { width:76px; height:38px; } }`);
    if (s.navInne === 'bada' || s.navInne === 'namn') k(`${TEL} { ${kol('.nav')} { overflow-x:auto; justify-content:flex-start; scrollbar-width:none; gap:2px; } ${kol('.nav::-webkit-scrollbar')} { display:none; } ${kol('.navk')} { flex:1 0 auto; width:auto; min-width:58px; padding:0 9px; height:52px; } ${kol('.navk span')} { display:block; font-size:${s.navInne === 'namn' ? 12.5 : 9.5}px; } }`);
    const AR = A.split(',').map((x) => `${R}${x.trim().replace(/^\.aura/, '')}`).join(', ');
    if (s.navMark === 'fylld') k(`${kol('.nav > .glid')} { background:${s.fyllning === 'slat' ? 'var(--acc)' : 'linear-gradient(140deg, var(--acc2), var(--acc) 64%)'} !important; box-shadow:0 10px 22px -10px color-mix(in srgb, var(--acc) 85%, transparent) !important; } ${AR} { color:var(--acc-ink) !important; }`);
    if (s.navMark === 'streck') k(`${kol('.nav > .glid')} { background:linear-gradient(var(--acc), var(--acc)) 0 50% / 3.5px 46% no-repeat !important; box-shadow:none !important; border-radius:0 !important; } ${TEL} { ${kol('.nav > .glid')} { background:linear-gradient(var(--acc), var(--acc)) 50% 100% / 44% 3px no-repeat !important; } }`);
    if (s.navMark === 'prick') k(`${kol('.nav > .glid')} { background:radial-gradient(circle at 50% calc(100% - 4px), var(--acc) 0 2.6px, transparent 3.2px) !important; box-shadow:none !important; border-radius:0 !important; }`);
    if (s.navForm === 'fast') k(`${TEL} { ${kol('.nav')} { left:0; right:0; bottom:0; height:calc(62px + env(safe-area-inset-bottom, 0px)); padding:0 8px env(safe-area-inset-bottom, 0px); border-radius:0; border-width:1px 0 0; box-shadow:none; } ${kol('.main')} { padding-bottom:calc(82px + env(safe-area-inset-bottom, 0px)); } }`);
    if (s.navTathet === 'kompakt') k(`${kol('.nav')} { gap:0; } ${BORD} { ${R} { grid-template-columns:72px minmax(0, 1fr); } ${kol('.navk')} { width:54px; height:46px; } } ${TEL} { ${kol('.nav')} { height:56px; } ${kol('.navk')} { height:42px; width:40px; } }`);
    if (!s.navLogga) k(`${kol('.nav-logo')} { display:none; }`);
    if (s.navAvdelare) k(`${BORD} { ${kol('.nav')} { border-right:1px solid var(--rad); } ${R} .main { padding-left:20px; } }`);
    // Rumsflikar
    if (s.rumStil === 'piller') k(`${kol('.topp .flikar')} { background:none !important; border-color:transparent !important; box-shadow:none !important; padding:0; gap:8px; backdrop-filter:none !important; -webkit-backdrop-filter:none !important; } ${kol('.topp .flik:not(.pa)')} { background:var(--yta); box-shadow:inset 0 0 0 1px var(--kant); }`);
    if (s.rumStil === 'streck') k(`${kol('.topp .flikar')} { background:none !important; border-color:transparent !important; box-shadow:none !important; border-radius:0; padding:0; gap:2px; backdrop-filter:none !important; -webkit-backdrop-filter:none !important; } ${kol('.topp .flikar > .glid')} { border-radius:0; box-shadow:none !important; background:linear-gradient(var(--acc), var(--acc)) 50% 100% / calc(100% - 24px) 3px no-repeat !important; } ${kol('.topp .flikar.medglid > .flik.pa, .topp .flik.pa')} { color:var(--text) !important; background:none !important; box-shadow:none !important; }`);
    if (s.rumStil === 'dold') k(`${kol('.topp .flikar')} { display:none !important; }`);
    if (s.toppSamla) k(`${kol('.topp-h')} { position:relative; } ${kol('.topp-h .samlade')} { position:absolute; right:0; top:calc(100% + 8px); z-index:40; display:none; flex-direction:column; align-items:stretch; gap:6px; padding:8px; min-width:190px; border-radius:calc(20px * var(--rk)); background:${genom(bas, 0.97)}; border:1px solid var(--kant); box-shadow:0 30px 60px -20px rgba(0,0,0,.45); } ${kol('.topp-h .samlade.oppen')} { display:flex; animation:samlaIn .28s cubic-bezier(.22,1,.36,1); } @keyframes samlaIn { from { opacity:0; transform:translateY(-8px) scale(.97); } } ${kol('.topp-h .samlade .chip')} { width:100% !important; height:auto !important; justify-content:flex-start !important; padding:6px 14px 6px 6px !important; background:var(--yta2) !important; box-shadow:none !important; border-radius:calc(14px * var(--rk)) !important; } ${kol('.topp-h .samlade .chip .txt, .topp-h .samlade .chip small')} { display:inline !important; }`);

    // Text
    if (s.typsnitt !== 'manrope') { k(`${R} { font-family:${TYPSNITT[s.typsnitt][0]}; }`); if (s.typsnitt === 'fraunces') k(`${kol('h1, h2, .hero-namn, .forslag-t, .kl-temp, .vk-temp, .jatte, .klocka')} { font-family:'Fraunces',Georgia,serif; letter-spacing:-.03em; }`); }

    // Fält
    const FALT = kol('.sokfalt, .todo-ny, label.todo-ny');
    if (s.falt === 'kontur') k(`${FALT} { background:none; box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--text) 22%, transparent); }`);
    if (s.falt === 'fylld') k(`${FALT} { background:var(--yta3); box-shadow:inset 0 -2px 0 color-mix(in srgb, var(--acc) 60%, transparent); }`);
    if (s.falt === 'linje') k(`${FALT} { background:none; border-radius:0; padding-inline:4px; box-shadow:inset 0 -1.5px 0 color-mix(in srgb, var(--text) 26%, transparent); }`);
    if (s.falt !== 'mjuk') k(`${FALT.split(', ').map((x) => x + ':focus-within').join(', ')} { box-shadow:inset 0 ${s.falt === 'kontur' ? '0 0 2px' : '-2px 0'} var(--acc); }`);

    // Enheternas rutor
    if (s.enhetBild === 'utan') k(`${kol('.enh .produkt')} { display:none; } ${kol('.enheter, .tiles')} { grid-auto-rows:minmax(118px, auto); }`);
    if (s.lampfarg === 'accent') k(`${kol('.enh')} { --c:${delar(t.acc).join(',')} !important; }`);
    if (s.lampfarg === 'aldrig') k(`${kol('.enh')} { --c:${delar(t.text).join(',')} !important; }`);
    const C = 'rgb(var(--c, 255,190,110))';
    if (s.tillstand === 'aldrig') k(`${kol('.enh.pa')} { background:var(--yta2); box-shadow:none; }`);
    if (s.tillstand === 'alltid') k(`${kol('.enh:not(.pa):not(.av)')} { background:color-mix(in srgb, var(--acc) 8%, var(--yta2)); box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--acc) 16%, transparent); }`);
    if (s.tillstand !== 'aldrig' && s.tillstandSom === 'kant') k(`${kol('.enh.pa')} { background:var(--yta2); box-shadow:inset 0 0 0 2px ${C}; }`);
    if (s.tillstand !== 'aldrig' && s.tillstandSom === 'fylld') k(`${kol('.enh.pa')} { --acc:#17130D; --acc2:#3A3226; --acc-ink:#fff; --tog:rgba(23,19,13,.24); background:linear-gradient(160deg, color-mix(in srgb, ${C} 88%, #fff), ${C}); color:#17130D; box-shadow:0 16px 30px -18px ${C}; } ${kol('.enh.pa .enh-sub, .enh.pa .enh-watt')} { color:rgba(23,19,13,.68); } ${kol('.enh.pa .enh-txt')} { text-shadow:none; } ${kol('.enh.pa .enh-ik')} { background:rgba(255,255,255,.5); color:#17130D; } ${kol('.enh.pa .vxl.pa')} { background:rgba(23,19,13,.32); box-shadow:none; } ${kol('.enh.pa .enh-bar')} { background:rgba(23,19,13,.18); } ${kol('.enh.pa .enh-bar i')} { background:#17130D; }`);
    if (s.tillstand !== 'aldrig' && s.tillstandSom === 'knapp') k(`${kol('.enh.pa')} { background:var(--yta2); box-shadow:none; } ${kol('.enh.pa .enh-ik')} { background:${C}; color:#17130D; box-shadow:0 8px 18px -8px ${C}; }`);
    if (s.ikonVila === 'accent') k(`${kol('.enh .enh-ik, .kh-ik')} { color:var(--acc); } ${kol('.forslag .kh-ik')} { color:#fff; }`);
    if (s.ikonNiva) k(`${kol('.enh.dim.pa .enh-ik')} { background:radial-gradient(circle, ${t.glas ? t.yta : 'var(--yta)'} 0 61%, transparent 63%), conic-gradient(${C} var(--fyll), color-mix(in srgb, var(--text) 14%, transparent) 0); } ${kol('.enh.dim.pa button.enh-ik::after')} { display:none; }`);
    if (s.otillganglig === 'streckad') k(`${kol('.enh.av')} { opacity:.82; background:transparent; box-shadow:none; outline:1.5px dashed color-mix(in srgb, var(--text) 30%, transparent); outline-offset:-1.5px; }`);
    if (s.otillganglig === 'somav') k(`${kol('.enh.av')} { opacity:1; }`);
    if (s.lampor === 'rader') k(`${kol('.enheter, .tiles')} { grid-template-columns:1fr !important; grid-auto-rows:auto !important; gap:6px !important; align-content:start; } ${kol('.enh')} { flex-direction:row; align-items:center; justify-content:flex-start; gap:12px; min-height:56px; padding:9px 12px; border-radius:calc(16px * var(--rk)); } ${kol('.enh-topp')} { display:contents; } ${kol('.enh .vxl')} { order:3; } ${kol('.enh .enh-sl')} { display:none; } ${kol('.enh .enh-txt')} { flex:1; min-width:0; margin:0; } ${kol('.enh .enh-namn')} { -webkit-line-clamp:1; } ${kol('.enh .produkt')} { display:none; } ${kol('.enh .enh-bar')} { left:0; right:0; bottom:0; width:100%; height:3px; border-radius:0; } ${kol('.enh .enh-foto, .enh.foto::before')} { display:none; } ${kol('.enh-plugg .enh-txt')} { max-width:none; } ${BORD} { ${kol('.ljuslay .rumsek')} { flex:none; min-height:0; margin-bottom:18px; } ${kol('.ljuslay .tiles')} { flex:none; min-height:0; grid-template-columns:repeat(2, minmax(0, 1fr)) !important; grid-template-rows:none !important; } }`);
    if (s.lampor === 'runda') k(`${kol('.enh')} { align-items:center; justify-content:center; gap:8px; text-align:center; } ${kol('.enh .enh-topp')} { justify-content:center; } ${kol('.enh .enh-topp .vxl')} { display:none; } ${kol('.enh .enh-ik')} { width:58px; height:58px; } ${kol('.enh .enh-ik ha-icon')} { --mdc-icon-size:26px !important; width:26px !important; height:26px !important; } ${kol('.enh.pa .enh-ik')} { background:${C}; color:#17130D; box-shadow:0 12px 26px -10px ${C}; } ${kol('.enh .produkt')} { display:none; } ${kol('.enh .enh-bar')} { left:28%; width:44%; } ${kol('.enh-plugg .enh-txt')} { max-width:none; } ${BORD} { ${kol('.ljuslay .rumsek')} { flex:none; min-height:0; margin-bottom:18px; } ${kol('.ljuslay .tiles')} { flex:none; min-height:0; grid-template-columns:repeat(auto-fill, minmax(138px, 1fr)) !important; grid-template-rows:none !important; grid-auto-rows:138px !important; } }`);
    if (s.lampor === 'slider') k(`${kol('.enh.dim .enh-bar')} { left:14px; width:calc(100% - 28px); bottom:12px; height:8px; border-radius:99px; } ${kol('.enh.dim .enh-txt')} { margin-bottom:16px; } ${kol('.enh-sl')} { position:absolute; left:10px; right:10px; bottom:2px; width:calc(100% - 20px); height:28px !important; opacity:.001; cursor:ew-resize; z-index:3; }`);
    k(`@media (max-width:639px) { ${s.mobilkol !== 2 ? `${kol('.enheter')} { grid-template-columns:repeat(${s.mobilkol}, minmax(0, 1fr)) !important; }` : ''} ${s.mobilkol === 3 ? `${kol('.enh')} { padding:10px; } ${kol('.enh .enh-namn')} { font-size:12.5px; } ${kol('.enh .vxl')} { transform:scale(.82); transform-origin:100% 0; }` : ''} }`);
    // Strömbrytare
    k(vaxelCss((x = '') => kol(`.vxl${x}`), s));

    // Kort för kort
    if (s.hjalte === 'kompakt') k(`${kol('.kort.hero')} { min-height:150px !important; flex:0 0 150px !important; } ${kol('.hero .hero-namn')} { font-size:26px; }`);
    if (s.hjalte === 'dold') k(`${kol('.kort.hero')} { display:none !important; }`);
    if (s.termostat === 'kompakt') k(`${kol('.vmkort .vm-bild')} { display:none; } ${kol('.vmkort .vm-topp')} { flex-direction:row; align-items:center; } ${kol('.vmkort .vm-nu b')} { font-size:34px; } ${kol('.vmkort .vm-mal')} { padding:4px; } ${kol('.vmkort .vm-mal button')} { width:38px; height:38px; } ${kol('.vmkort .vm-mal b')} { font-size:19px; } ${kol('.vmkort .vm-chips.pre')} { display:none; } ${BORD} { ${kol('.vmlay')} { grid-auto-rows:154px; align-content:start; } ${kol('.vmlay > .met-kompakt')} { overflow-y:auto; } }`);
    if (s.termostat === 'linjar' || s.termostat === 'matare') k(`${kol('.vmkort .vm-bild')} { display:none; }`);
    k(`.vm-linje { position:relative; width:100%; height:9px; margin:16px 0 12px; border-radius:99px; background:linear-gradient(90deg, #5BA8F0, #7FC4C0 34%, #D9B25F 56%, #EE9A4A 76%, #E8694A); } .vm-linje i { position:absolute; top:50%; left:var(--nu); width:20px; height:20px; margin:-10px 0 0 -10px; border-radius:50%; background:#fff; box-shadow:0 0 0 4px var(--yta), 0 6px 14px rgba(0,0,0,.35); transition:left .8s cubic-bezier(.22,1,.36,1); } .vm-linje u { position:absolute; top:-7px; bottom:-7px; left:var(--mal); width:3px; margin-left:-1.5px; border-radius:3px; background:var(--text); transition:left .5s cubic-bezier(.22,1,.36,1); } .vm-matare { width:min(168px, 100%); aspect-ratio:1; margin:-4px auto -8px; flex:none; } @container vm (max-height:290px) { .vm-matare { width:104px; margin:-8px 0; } .vm-topp:has(.vm-matare) .vm-nu b, .vm-topp:has(.vm-matare) .vm-nu small { display:none; } .vm-topp:has(.vm-linje) { flex-direction:column; align-items:stretch; gap:0; } .vm-linje { margin:12px 0 8px; } }`);
    // Scener. Kolumnerna räknas på kortets egen bredd: så många man valt, men färre när en ruta annars blir för smal
    const SL = '[data-s="scener"] .scenlista', SC = SL + ' > .scen', KP = { kompakt: 14, luftig: 22 }[s.tathet] || 18, spalter = (mal, minst, gap) => `repeat(auto-fill, minmax(${mal ? `max(${minst}px, calc((100% - ${(mal - 1) * gap}px) / ${mal}))` : minst + 'px'}, 1fr))`;
    if (s.scener === 'brickor' && s.scenKol > 1) k(`${kol(SL)} { display:grid; grid-template-columns:${spalter(2, 132, 8)}; } ${kol(SC)} { gap:10px; padding:9px; font-size:13.5px; } ${kol(SC + ' > div')} { min-width:0; hyphens:auto; overflow-wrap:anywhere; } ${kol(SC + ' .scen-ik')} { width:36px; height:36px; border-radius:12px; }`);
    if (s.scener === 'rutnat') k(`${kol(SL)} { display:grid; grid-template-columns:${spalter(s.scenKol, s.scenKol > 3 ? 74 : s.scenKol > 2 ? 80 : 94, 8)}; } ${kol(SC)} { flex-direction:column; align-items:flex-start; justify-content:space-between; gap:12px; min-height:92px; padding:${s.scenKol > 3 ? '10px 8px' : '11px 10px'}; font-size:${s.scenKol > 3 ? 11.5 : 13}px; line-height:1.18; text-align:left; } ${kol(SC + ' > div')} { width:100%; min-width:0; hyphens:auto; overflow-wrap:anywhere; } ${kol(SC + ' small')} { display:none; }${s.scenKol > 2 ? ` ${BORD} { ${kol('.ljuslay:not(.fritt) ' + SC)} { padding:10px 8px; font-size:11.5px; } }` : ''}`);
    if (s.scener === 'ikoner') k(`${kol(SL)} { display:grid; grid-template-columns:${spalter(s.scenKol, s.scenKol > 4 ? 54 : 68, 6)}; gap:14px 6px; } ${kol(SC)} { flex-direction:column; justify-content:flex-start; gap:7px; padding:2px 0; font-size:12px; line-height:1.2; text-align:center; background:none; box-shadow:none; overflow:visible; } ${kol(SC + '.pa')} { background:none; box-shadow:none; } ${kol(SC + '.pa::after')} { display:none; } ${kol(SC + ' > div')} { width:100%; min-width:0; hyphens:auto; overflow-wrap:anywhere; } ${kol(SC + ' small')} { display:none; } ${kol(SC + ' .scen-ik')} { width:54px; height:54px; border-radius:50%; } ${kol(SC + ' .scen-ik ha-icon')} { --mdc-icon-size:24px !important; width:24px !important; height:24px !important; }`);
    if (s.scener === 'band') k(`${kol(SL)} { flex-direction:row; align-items:stretch; overflow-x:auto; overscroll-behavior-x:contain; scroll-snap-type:x proximity; scrollbar-width:none; margin-inline:-${KP}px; padding-inline:${KP}px; scroll-padding-inline:${KP}px; } ${kol(SL + '::-webkit-scrollbar')} { display:none; } ${kol(SC)} { flex:0 0 106px; width:106px; flex-direction:column; align-items:flex-start; justify-content:space-between; gap:12px; min-height:96px; padding:11px; font-size:13px; line-height:1.18; text-align:left; scroll-snap-align:start; } ${kol(SC + ' > div')} { width:100%; min-width:0; hyphens:auto; overflow-wrap:anywhere; } ${kol(SC + ' small')} { display:none; }
      ${BORD} { ${kol('.ljuslay:not(.fritt)')} { grid-template-columns:minmax(0, 1fr) !important; grid-template-rows:${s.scenPlats === 'sist' ? 'minmax(0, 1fr) auto' : 'auto minmax(0, 1fr)'}; } ${kol('.ljuslay:not(.fritt) > [data-s="ljusrum"]')} { opacity:.999; /* Chrome målar annars svarta hörn */ } ${kol('.ljuslay:not(.fritt) ' + SL)} { flex-wrap:wrap; overflow:visible; margin-inline:0; padding-inline:0; } ${kol('.ljuslay:not(.fritt) ' + SC)} { flex:1 0 118px; max-width:200px; min-height:88px; } }`);
    if (s.scener === 'chips') k(`${kol(SL)} { flex-direction:row; flex-wrap:wrap; } ${kol('[data-s="scener"] .scen')} { width:auto; flex:0 1 auto; border-radius:var(--rp); padding:6px 16px 6px 6px; } ${kol('[data-s="scener"] .scen small')} { display:none; } ${kol('[data-s="scener"] .scen-ik')} { width:32px; height:32px; border-radius:50%; }`);
    if (s.scener === 'rader') k(`${kol(SL)} { gap:0; } ${kol('[data-s="scener"] .scen')} { border-radius:0; background:none; padding:11px 4px; box-shadow:inset 0 -1px 0 var(--rad); } ${kol('[data-s="scener"] .scen-ik')} { width:32px; height:32px; }`);
    if (!s.scenText) k(`${kol(SL + '.scenval > .scen:not(.pa) small')} { display:none; }`);
    if (s.scenPlats === 'sist') k(`${kol('.ljuslay > [data-s="scener"]')} { order:2; } ${BORD} { ${kol('.ljuslay:not(.fritt)')} { grid-template-columns:minmax(0, 1fr) 300px; } }`);
    if (s.energi === 'kompakt') k(`${kol('.eh-brk, .met-kompakt .vd-fot')} { display:none; } ${kol('.eh-staplar')} { height:84px !important; } ${kol('.eh-kpi b')} { font-size:16px; }`);
    if (s.energi === 'detaljerad') k(`${kol('.eh-brk')} { gap:12px; } ${kol('.eh-kpi b')} { font-size:22px; } ${kol('.eh-brk-bar, .tl-bar')} { height:9px; border-radius:5px; }`);
    k(`${BORD} { ${R} .hem.egna > .kol { overflow-y:auto; scrollbar-width:none; } ${R} .hem.egna > .kol::-webkit-scrollbar { display:none; } ${R} .hem.egna > .kol > .kort { flex-shrink:0; flex-basis:auto; } ${R} .hem.egna > .kol > .enheter-kort { min-height:300px; } ${R} .hem.egna > .kol > .hero { min-height:170px; } ${R} .hem.egna > .kol > .forslag { flex-grow:.25; } }`);
    s.ordning.forEach((n, i) => k(`${R} .hem [data-s="${n}"] { order:${i + 1}; }`));

    // Staplar och mätare i hela Aura
    const stapR = { topp: '7px 7px 3px 3px', bada: '99px', rak: '1px' }[s.stapelform];
    if (s.stapelform !== 'topp') k(`${kol('.stapel i, .eh-stapel i, .minibars i')} { border-radius:${stapR} !important; }`);
    k(`${R} { --dr:${{ topp: '5px 5px 1px 1px', bada: '99px', rak: '1px' }[s.stapelform]}; }`);
    if (!s.matarskala) k(`${kol('.kl-mm small, .axel, .eh-axel')} { display:none; }`);
    if (s.rutnat === 'av') k(`${kol('.kl-graf .kl-band')} { opacity:0; }`);
    if (s.matarfarg === 'status') k(`${kol('.eb-bar > i, .tl-bar i, .eh-stapel i, .kl-gauge-bar > i')} { background:linear-gradient(90deg, var(--ok), color-mix(in srgb, var(--varn) 55%, var(--ok)), var(--fel)) !important; } ${kol('.eh-stapel i')} { background:linear-gradient(0deg, var(--ok), color-mix(in srgb, var(--varn) 55%, var(--ok)), var(--fel)) !important; } ${kol('.kl-ring .kl-ring-v')} { stroke:var(--ok); }`);
    if (s.matarfarg === 'neutral') k(`${kol('.eb-bar > i, .tl-bar i, .eh-stapel i, .kl-gauge-bar > i')} { background:color-mix(in srgb, var(--text) 42%, var(--yta3)) !important; } ${kol('.kl-ring .kl-ring-v')} { stroke:var(--dim); }`);
    if (s.serier !== 'tema') serier(s, t).forEach((f, i) => k(`${kol(`.tl-lista > :nth-child(6n + ${i + 1}) .tl-bar i, .eh-brk > :nth-child(6n + ${i + 1}) .eh-brk-bar i`)} { background:${f} !important; } ${kol(`.eh-brk > :nth-child(6n + ${i + 1}) b`)} { color:${f}; }`));
    k(reglageCss([`${R} input[type=range]:not(.enh-sl)`], s));
    k('.kl-gauge-stapel { display:inline-flex; align-items:center; gap:6px; } .kl-gauge-bar { display:inline-block; width:40px; height:5px; border-radius:3px; background:var(--yta3); vertical-align:middle; position:relative; } .kl-gauge-bar > i { position:absolute; left:0; top:0; bottom:0; border-radius:3px; background:linear-gradient(90deg, var(--acc2), var(--acc)); } .kl-ring.full { transform:rotate(-90deg); }');

    // Den här skärmen: storlek, natt, rörelse och prestanda
    if (e.storlek !== 100) k(`${R} { zoom:${e.storlek / 100}; min-height:calc(100dvh / ${e.storlek / 100}); } ${BORD} { ${R} { height:calc(var(--h, 100dvh) / ${e.storlek / 100}); min-height:0; } ${e.storlek > 100 ? `${R} .hem > .kol { overflow-y:auto; scrollbar-width:none; } ${R} .hem > .kol > .kort { flex-shrink:0; }` : ''} }`);
    k(`.aura > .nattdim { position:fixed; inset:0; z-index:9000; background:#000; opacity:0; pointer-events:none; transition:opacity 2.5s ease; } .aura.nattnu > .nattdim { opacity:${e.nattDim / 100}; }`);
    if (!s.diaRorelse || e.rorelse !== 'full' || latt) k(`${kol('.dia *, .mt *, .kl-graf svg, .kl-pkt, .stapel i, .minibars i')} { animation:none !important; }`);
    if (e.rorelse === 'lugn' || latt) k(`${kol('.bg::before, .bg::after, .hero-bild, .kl-bg, .fs-sym, .nav-logo::after, .mm-hero, .gnk-o::before, .mm-bild')} { animation:none !important; }`);
    if (e.rorelse === 'av') k(`${R} *, ${R} *::before, ${R} *::after { animation-duration:.001s !important; animation-delay:0s !important; animation-iteration-count:1 !important; transition-duration:.001s !important; }`);
    if (latt) k(`${R} *, ${R} *::before { backdrop-filter:none !important; -webkit-backdrop-filter:none !important; } ${kol('.nav, .chip:not(.gnchip), .flikar')} { background:${genom(bas, 0.96)} !important; } ${kol('.mm-bg')} { display:none; }`);
    return ut.join('\n');
  };

  // Runda hörn och textvikt sitter på hundratals ställen i Auras CSS: skrivs om när man valt något annat än standard
  const formCss = (text, s) => {
    const rk = radieFaktor(s.radie), rund = rk !== 1 || s.knappform !== 'pill', vikt = s.textvikt !== 'normal' || s.siffror !== 'tunna'; if (!rund && !vikt) return text;
    const ror = /\.vxl|-vxl|range|bar\b|prog|prick|dot|pkt|-p\b|\.eq|knopp|thumb|\.dia|\.mt/;
    const W = { latt: { 900: 750, 800: 640, 700: 560, 600: 500 }, normal: {}, kraftig: { 600: 700, 700: 800, 500: 600 } }[s.textvikt], S = { tunna: {}, normala: { 200: 460, 300: 520 }, feta: { 200: 760, 300: 760, 400: 700 } }[s.siffror];
    return text.replace(/([^{}]+)\{([^{}]*)\}/g, (hela, sel, kropp) => {
      let b = kropp;
      if (rund && b.includes('border-radius') && !ror.test(sel)) b = b.replace(/border-radius:([^;}]+)/g, (m, v) => 'border-radius:' + v.replace(/\b(\d+(?:\.\d+)?)px/g, (x, n) => (+n >= 90 ? 'var(--rp, 999px)' : +n >= 7 && +n <= 42 && rk !== 1 ? `calc(${n}px * var(--rk, 1))` : x)));
      if (vikt && b.includes('font-weight')) b = b.replace(/font-weight:(\d+)/g, (m, n) => `font-weight:${W[n] || S[n] || n}`);
      return b === kropp ? hela : `${sel}{${b}}`;
    });
  };
  // Fönster som ligger utanför dashboarden (lampor, larm, detaljer) och – om man vill – Home Assistants egna
  const ytterCss = (s, t, e, latt) => {
    const P = ':is([id^="aura-"])', ut = [`${P} { ${tokCss(t.glas ? { ...t, glas: false } : t)} --rk:${f1(radieFaktor(s.radie) * 100) / 100}; --rp:${KNAPP[s.knappform]}; --dr:${{ topp: '5px 5px 1px 1px', bada: '99px', rak: '1px' }[s.stapelform]}; }`];
    if (s.typsnitt !== 'manrope') ut.push(`${P}, ${P} button, ${P} input { font-family:${TYPSNITT[s.typsnitt][0]} !important; }`);
    ut.push(reglageCss(['#aura-ljus .lp-r.ljus', '#aura-port .pp-r'], s), DIA_CSS(P));
    if (s.fonster === 'glas' && !latt) ut.push(`#aura-ljus .lp, #aura-detalj .ad { background:${genom(t.yta, t.ljus ? 0.72 : 0.62)} !important; backdrop-filter:blur(34px) saturate(170%); -webkit-backdrop-filter:blur(34px) saturate(170%); box-shadow:inset 0 1px 0 ${genom('#FFFFFF', t.ljus ? 0.8 : 0.16)}, 0 40px 100px rgba(0,0,0,.4) !important; }`);
    if (e.blad === 'full') ut.push('@media (min-width:601px) { #aura-ljus, #aura-detalj { place-items:end stretch !important; } #aura-ljus .lp, #aura-detalj .ad { width:100vw !important; max-width:none !important; border-radius:32px 32px 0 0 !important; } }');
    if (latt) ut.push(`${P} { backdrop-filter:none !important; -webkit-backdrop-filter:none !important; }`);
    if (e.rorelse === 'av') ut.push(`${P}, ${P} * { animation-duration:.001s !important; transition-duration:.001s !important; }`);
    return ut.join('\n');
  };
  const haCss = (t) => `html { --primary-color:${t.acc} !important; --accent-color:${t.acc2} !important; --text-primary-color:${t.ink} !important; --primary-background-color:${t.bg} !important; --secondary-background-color:${t.yta2} !important; --card-background-color:${t.yta} !important; --ha-card-background:${t.yta} !important; --dialog-surface:${t.yta}; --ha-dialog-surface-background:${t.yta} !important; --mdc-theme-surface:${t.yta} !important; --mdc-theme-primary:${t.acc} !important; --primary-text-color:${t.text} !important; --secondary-text-color:${t.dim} !important; --disabled-text-color:${t.svag} !important; --divider-color:${t.rad} !important; --sidebar-background-color:${t.bg} !important; --sidebar-text-color:${t.text} !important; --sidebar-icon-color:${t.dim} !important; --sidebar-selected-icon-color:${t.acc} !important; --sidebar-selected-text-color:${t.acc} !important; --app-header-background-color:${t.bg} !important; --app-header-text-color:${t.text} !important; --state-active-color:${t.acc} !important; --success-color:${t.ok} !important; --warning-color:${t.varn} !important; --error-color:${t.fel} !important; --info-color:${t.info} !important; --switch-checked-color:${t.acc} !important; }`;

  // ───────────── Diagram ─────────────
  // Mjuk kurva som aldrig slår över mätvärdena (monoton kubisk)
  const kurvD = (p, form) => {
    const q = (x) => x.toFixed(1); if (!p.length) return '';
    if (form === 'steg') return p.reduce((d, b, i) => d + (i ? `H${q(b[0])}V${q(b[1])}` : `M${q(b[0])} ${q(b[1])}`), '');
    if (form === 'rak' || p.length < 3) return p.map((b, i) => `${i ? 'L' : 'M'}${q(b[0])} ${q(b[1])}`).join('');
    const n = p.length, dx = [], m = [], k = []; for (let i = 0; i < n - 1; i++) { dx[i] = Math.max(1e-6, p[i + 1][0] - p[i][0]); m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
    k[0] = m[0]; k[n - 1] = m[n - 2]; for (let i = 1; i < n - 1; i++) k[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    let d = `M${q(p[0][0])} ${q(p[0][1])}`; for (let i = 0; i < n - 1; i++) d += `C${q(p[i][0] + dx[i] / 3)} ${q(p[i][1] + k[i] * dx[i] / 3)} ${q(p[i + 1][0] - dx[i] / 3)} ${q(p[i + 1][1] - k[i + 1] * dx[i] / 3)} ${q(p[i + 1][0])} ${q(p[i + 1][1])}`;
    return d;
  };
  const fack = (p, t0, t1, n) => { const ut = Array.from({ length: n }, () => []); p.forEach((x) => { const i = Math.floor((x.t - t0) / (t1 - t0) * n); if (i >= 0 && i <= n) ut[Math.min(n - 1, i)].push(x.v); }); let sist = (p.find((x) => x.t >= t0) || p[0] || { v: 0 }).v;
    return ut.map((l, i) => { if (!l.length) l = [sist]; sist = l[l.length - 1]; return { t: t0 + (i + 0.5) / n * (t1 - t0), v: l.reduce((a, b) => a + b, 0) / l.length, lo: Math.min(...l), hi: Math.max(...l) }; }); };
  /* p = [{t, v}], t0–t1 = tiden som visas, lo–hi = värdeskalan. band = [från, till, färg], linjer = värden, lodrat = tider, nu = tiden just nu.
     Ger ett färdigt <div class="dia"> som fyller sin ruta. staplar = antal staplar, annars räknas det fram */
  const diagram = (o) => {
    const s = o.s, p = o.p.filter((x) => x && isFinite(x.v)); if (p.length < 2) return '';
    const t0 = o.t0 ?? p[0].t, t1 = o.t1 ?? p[p.length - 1].t, farg = o.farg || 'var(--acc)', id = o.id || 'dia', still = o.stilla || !s.diaRorelse, lo = o.lo ?? Math.min(...p.map((x) => x.v)), hi = o.hi ?? Math.max(...p.map((x) => x.v));
    const X = (t) => klamp((t - t0) / (t1 - t0 || 1), 0, 1) * 1000, Y = (v) => 1000 - klamp((v - lo) / (hi - lo || 1), 0, 1) * 1000, typ = s.diagram, pr = (v) => (v / 10).toFixed(2) + '%';
    let grund = '', linje = '', skugga = '', html = '', sk = 0;
    const ruta = { av: 0, harstreck: 0.16, subtilt: 0.3, tydligt: 0.5 }[s.rutnat], streck = s.rutnat === 'harstreck' ? '' : ' stroke-dasharray="2 4"';
    if (o.band) grund += `<rect x="0" y="${f1(Y(o.band[1]))}" width="1000" height="${f1(Math.max(0, Y(o.band[0]) - Y(o.band[1])))}" fill="${o.band[2]}" opacity=".09"/>`;
    if (ruta && typ !== 'minimal') { (o.linjer || []).forEach((v) => { grund += `<path d="M0 ${f1(Y(v))}H1000" stroke="${o.band ? o.band[2] : 'var(--text)'}" stroke-opacity="${o.band ? ruta : ruta * 0.6}"${streck} vector-effect="non-scaling-stroke"/>`; }); (o.lodrat || []).forEach((t) => { const x = X(t); if (x > 12 && x < 988) grund += `<path d="M${f1(x)} 0V1000" stroke="var(--text)" stroke-opacity="${ruta * 0.5}"${streck} vector-effect="non-scaling-stroke"/>`; }); }
    if (typ === 'staplar' || typ === 'kolumner') {
      const n = o.staplar || (typ === 'kolumner' ? 18 : 24), f = fack(p, t0, t1, n), iNu = o.nu != null ? klamp(Math.floor((o.nu - t0) / (t1 - t0) * n), 0, n - 1) : n - 1;
      html += `<div class="dia-st" style="--dg:${typ === 'kolumner' ? 3 : 2}px">${f.map((x, i) => `<i class="${i === iNu ? 'nu' : ''}" style="--h:${Math.max(4, 100 - Y(x.v) / 10).toFixed(1)}%;--j:${i}"></i>`).join('')}</div>`;
    } else {
      const form = typ === 'steg' ? 'steg' : s.kurva, glest = typ === 'mjuk' || typ === 'band' || p.length > 160 ? fack(p, t0, t1, Math.min(typ === 'mjuk' ? 20 : typ === 'band' ? 32 : 120, Math.max(8, p.length))) : null;
      const kalla = glest ? [{ t: p[0].t, v: p[0].v }, ...glest.slice(1, -1), { t: p[p.length - 1].t, v: p[p.length - 1].v }] : p, pt = kalla.map((x) => [X(x.t), Y(x.v)]), d = kurvD(pt, form), slut = pt[pt.length - 1];
      const b = s.linje * (typ === 'minimal' ? 0.7 : typ === 'mjuk' ? 1.2 : 1), join = form === 'mjuk' ? 'round' : 'miter', drag = (w, op, extra = '') => `<path d="${d}" fill="none" stroke="${farg}" stroke-width="${f1(w)}" stroke-opacity="${op}" stroke-linejoin="${join}" stroke-linecap="round" vector-effect="non-scaling-stroke"${extra}/>`;
      if (typ === 'band') { const g = glest, opp = kurvD(g.map((x) => [X(x.t), Y(x.hi)]), 'mjuk'), ner = kurvD(g.map((x) => [X(x.t), Y(x.lo)]).reverse().map((q) => [-q[0], q[1]]), 'mjuk').replace(/(-?\d+\.\d) (-?\d+\.\d)/g, (m, x, y) => `${f1(-x)} ${y}`);
        grund += `<path class="dia-y" d="${opp}${ner.replace(/^M/, 'L')}Z" fill="${farg}" fill-opacity="${Math.max(0.12, s.fyll / 100 * 0.55).toFixed(2)}"/>`; }
      else if (s.fyll > 0 && typ !== 'minimal') { const a = s.fyll / 100 * (typ === 'mjuk' ? 0.8 : 1);
        grund += s.fyllSort === 'platt' ? '' : `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${farg}" stop-opacity="${a.toFixed(2)}"/><stop offset=".7" stop-color="${farg}" stop-opacity="${(a * 0.16).toFixed(3)}"/><stop offset="1" stop-color="${farg}" stop-opacity="0"/></linearGradient></defs>`;
        grund += `<path class="dia-y" d="${d}L${f1(slut[0])} 1000L${f1(pt[0][0])} 1000Z" fill="${s.fyllSort === 'platt' ? farg : `url(#${id})`}"${s.fyllSort === 'platt' ? ` fill-opacity="${(a * 0.4).toFixed(2)}"` : ''}/>`; }
      if (typ === 'glod') linje += drag(b * 7, 0.07) + drag(b * 4.4, 0.11) + drag(b * 2.6, 0.2);
      else if (typ === 'klassisk' || typ === 'steg') linje += drag(b * 2.6, 0.16);
      // Utan eget val har bara den mjuka stilen en skugga
      sk = s.diaSkugga == null ? (typ === 'mjuk' ? 5 : 0) : s.diaSkugga;
      if (sk) skugga = `<svg class="dia-svg dia-sk" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${drag(b * 1.15, 1)}</svg>`;
      linje += drag(b, 1, ' class="dia-l" pathLength="1"');
      if (typ === 'glod') linje += `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="${f1(Math.max(0.6, b * 0.32))}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
      if (s.punkter === 'alla') { const steg = Math.max(1, Math.ceil(pt.length / 26)); html += pt.filter((x, i) => i % steg === 0).map((q) => `<i class="dia-p" style="left:${pr(q[0])};top:${pr(q[1])}"></i>`).join(''); }
      if (s.punkter === 'toppar') { const v = p.map((x) => x.v), a = v.indexOf(Math.min(...v)), c = v.indexOf(Math.max(...v)); html += [[a, 'min'], [c, 'max']].map(([i, kl]) => `<i class="dia-p ${kl}" style="left:${pr(X(p[i].t))};top:${pr(Y(p[i].v))}"></i>`).join(''); }
      if (s.slut !== 'ingen' && o.slut !== false) html += `<i class="dia-slut ${s.slut === 'prick' || typ === 'minimal' ? 'prick' : ''}" style="left:${pr(slut[0])};top:${pr(slut[1])}"></i>`;
    }
    if (o.nu != null && s.nuMark === 'linje') html += `<i class="dia-nu" style="left:${pr(X(o.nu))}"></i>`;
    return `<div class="dia dia-${typ} ${still ? '' : 'ror'}" style="--df:${farg}${o.bg ? `;--dbg:${o.bg}` : ''}${sk ? `;--ds:${f1(sk * (o.ds || 1))}px` : ''}">${skugga}<svg class="dia-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${grund}${linje}</svg>${html}</div>`;
  };

  // ───────────── Mätare ─────────────
  const pol = (r, g, cx = 60, cy = 60) => [cx + r * Math.cos((g - 90) * Math.PI / 180), cy + r * Math.sin((g - 90) * Math.PI / 180)];
  const bage = (r, a, b, cx = 60, cy = 60) => { const p = pol(r, a, cx, cy), q = pol(r, b, cx, cy); return `M${f1(p[0])} ${f1(p[1])}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${f1(q[0])} ${f1(q[1])}`; };
  const MATARNAMN = { streck: 'Streck', tavla: 'Visare', bage: 'Båge', ring: 'Ring', linjal: 'Linjal', stapel: 'Stapel', vatska: 'Vätska', tank: 'Tank', batteri: 'Batteri', puls: 'Puls', luft: 'Luft', sol: 'Sol', himmel: 'Himmel', termometer: 'Termometer' };
  /* o: { v, min, max, text, enhet, farg, s, id, zoner: [[till, färg], …], stilla } */
  const matare = (typ, o) => {
    const s = o.s, min = o.min ?? 0, max = o.max ?? 100, a = o.v == null || isNaN(o.v) ? 0 : klamp((o.v - min) / (max - min || 1), 0, 1), id = o.id || 'mt', T = o.text ?? (o.v == null ? '–' : f1(o.v)), E = o.enhet || '', svag = 'var(--yta3)';
    const zon = (o.zoner || []).find((z) => o.v != null && o.v <= z[0]), F = s.matarfarg === 'neutral' ? 'var(--dim)' : s.matarfarg === 'status' ? (zon ? zon[1] : a > 0.85 ? 'var(--fel)' : a > 0.6 ? 'var(--varn)' : 'var(--ok)') : o.farg || 'var(--acc)';
    const str = (y, px, v = 300) => `<text x="60" y="${y}" text-anchor="middle" style="font-size:${T.length > 5 ? px * 0.78 : px}px;font-weight:${v}">${esc(T)}${E[0] === '°' ? '<tspan dx="-.5">°</tspan>' : E ? `<tspan class="mt-e" dx="1.5" style="font-size:${Math.max(8, px * 0.4)}px;font-weight:700">${esc(E)}</tspan>` : ''}</text>`;
    const skala = (y, x0 = 22, x1 = 98) => (s.matarskala ? `<text class="mt-e" x="${x0}" y="${y}" text-anchor="middle" style="font-size:7.5px;font-weight:700">${esc(f1(min))}</text><text class="mt-e" x="${x1}" y="${y}" text-anchor="middle" style="font-size:7.5px;font-weight:700">${esc(f1(max))}</text>` : '');
    const vag = (amp) => { let d = `M-60 0`; for (let i = -60; i < 240; i += 30) d += `q7.5 ${-amp} 15 0t15 0`; return d + 'V140H-60Z'; }, amp = { lag: 1.8, medel: 4, hog: 7.5 }[s.vagor], mv = { lag: 7, medel: 4.5, hog: 2.6 }[s.vagor];
    const vatten = (y) => `<g transform="translate(0 ${f1(y)})"><path class="mt-vag b" d="${vag(amp * 0.8)}" fill="${F}" opacity=".35"/><path class="mt-vag" d="${vag(amp)}" fill="${F}" opacity=".82"/></g>`;
    let g = '';
    if (typ === 'streck') { const n = 46; for (let i = 0; i < n; i++) { const b = i / (n - 1), v = -135 + b * 270, pa = b <= a + 0.001, h = Math.abs(b - a) < 0.5 / n * 1.1, p = pol(h ? 39 : 43, v), q = pol(53, v); g += `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}" stroke="${pa ? F : svag}" stroke-width="${h ? 3.4 : 2.3}" stroke-linecap="round"/>`; } g += str(69, 27) + skala(107, 27, 93); }
    else if (typ === 'tavla') { const v = -125 + a * 250; for (let i = 0; i <= 25; i++) { const w = -125 + i * 10, st = i % 5 === 0, p = pol(st ? 42 : 45, w), q = pol(49, w); g += `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}" stroke="var(--text)" stroke-opacity="${st ? 0.55 : 0.24}" stroke-width="${st ? 1.8 : 1.1}" stroke-linecap="round"/>`; }
      g = `<path d="${bage(54, -125, 125)}" fill="none" stroke="${svag}" stroke-width="4" stroke-linecap="round"/>${a > 0.01 ? `<path d="${bage(54, -125, v)}" fill="none" stroke="${F}" stroke-width="4" stroke-linecap="round"/>` : ''}${g}<g transform="rotate(${f1(v)} 60 60)"><path d="M58.3 64L60 20L61.7 64Z" fill="${F}"/></g><circle cx="60" cy="60" r="5.5" fill="${F}"/><circle cx="60" cy="60" r="2" fill="var(--dbg, var(--yta))"/>${str(94, 19, 600)}`; }
    else if (typ === 'bage') g = `<path d="${bage(48, -120, 120)}" fill="none" stroke="${svag}" stroke-width="10" stroke-linecap="round"/>${a > 0.005 ? `<path d="${bage(48, -120, -120 + a * 240)}" fill="none" stroke="${F}" stroke-width="10" stroke-linecap="round"/>` : ''}${str(69, 28)}${skala(100, 24, 96)}`;
    else if (typ === 'ring') g = `<circle cx="60" cy="60" r="49" fill="none" stroke="${svag}" stroke-width="9"/><circle cx="60" cy="60" r="49" fill="none" stroke="${F}" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="${f1(a * 100)} 100" transform="rotate(-90 60 60)"/>${str(69, 27)}`;
    else if (typ === 'linjal') { for (let i = 0; i <= 30; i++) { const x = 10 + i * (100 / 30), st = i % 5 === 0, pa = i / 30 <= a; g += `<path d="M${f1(x)} ${st ? 66 : 71}V84" stroke="${pa ? F : 'var(--text)'}" stroke-opacity="${pa ? 1 : 0.2}" stroke-width="${st ? 2.2 : 1.4}" stroke-linecap="round"/>`; } const x = 10 + a * 100; g += `<path d="M${f1(x)} 60V90" stroke="var(--text)" stroke-width="3" stroke-linecap="round"/><path d="M${f1(x - 5)} 54h10l-5 6.5z" fill="var(--text)"/>${str(44, 27)}${skala(100, 13, 107)}`; }
    else if (typ === 'stapel') g = `<rect x="8" y="68" width="104" height="14" rx="7" fill="${svag}"/><rect x="8" y="68" width="${f1(Math.max(14, a * 104))}" height="14" rx="7" fill="${F}"/>${str(54, 29)}${skala(98, 13, 107)}`;
    else if (typ === 'vatska') g = `<defs><clipPath id="${id}-c"><circle cx="60" cy="60" r="49"/></clipPath></defs><circle cx="60" cy="60" r="49" fill="${svag}" opacity=".7"/><g clip-path="url(#${id}-c)" style="--mv:${mv}s">${vatten(109 - a * 98)}<ellipse cx="42" cy="30" rx="17" ry="8" fill="#fff" opacity=".14" transform="rotate(-28 42 30)"/></g><circle cx="60" cy="60" r="53.5" fill="none" stroke="${F}" stroke-opacity=".5" stroke-width="2"/>${str(69, 27, 600)}`;
    else if (typ === 'tank') g = `<defs><clipPath id="${id}-c"><rect x="14" y="10" width="46" height="100" rx="13"/></clipPath></defs><rect x="14" y="10" width="46" height="100" rx="13" fill="${svag}" opacity=".7"/><g clip-path="url(#${id}-c)" style="--mv:${mv}s">${vatten(110 - a * 98)}<rect x="19" y="16" width="5" height="88" rx="2.5" fill="#fff" opacity=".16"/></g><rect x="14" y="10" width="46" height="100" rx="13" fill="none" stroke="${F}" stroke-opacity=".45" stroke-width="2"/>${s.matarskala ? [0, 25, 50, 75, 100].map((x) => `<path d="M64 ${110 - x}h${x % 50 ? 4 : 7}" stroke="var(--text)" stroke-opacity=".3" stroke-width="1.4" stroke-linecap="round"/>`).join('') : ''}<text x="92" y="66" text-anchor="middle" style="font-size:${T.length > 3 ? 15 : 21}px;font-weight:500">${esc(T)}${E === '°' ? '°' : ''}</text>${E === '°' ? '' : `<text class="mt-e" x="92" y="79" text-anchor="middle" style="font-size:9px;font-weight:700">${esc(E)}</text>`}`;
    else if (typ === 'batteri') { const n = 5, fylld = Math.max(a > 0 ? 1 : 0, Math.round(a * n)); g = `<rect x="11" y="26" width="90" height="46" rx="12" fill="none" stroke="var(--text)" stroke-opacity=".34" stroke-width="3"/><path d="M106 41v16" stroke="var(--text)" stroke-opacity=".34" stroke-width="5" stroke-linecap="round"/>${Array.from({ length: n }, (_, i) => `<rect x="${17.5 + i * 15.6}" y="32.5" width="13" height="33" rx="5" fill="${i < fylld ? F : svag}"/>`).join('')}${str(103, 25)}`; }
    else if (typ === 'puls') { const h = 8 + a * 26; g = `<path d="M6 52h24l5 -5 5 5h8l5 ${f1(h * 0.5)} 7 ${f1(-h * 1.5)} 7 ${f1(h * 1.35)} 5 ${f1(-h * 0.35)}h8l6 -6 6 6h22" fill="none" stroke="${svag}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><path class="mt-ekg" pathLength="1" d="M6 52h24l5 -5 5 5h8l5 ${f1(h * 0.5)} 7 ${f1(-h * 1.5)} 7 ${f1(h * 1.35)} 5 ${f1(-h * 0.35)}h8l6 -6 6 6h22" fill="none" stroke="${F}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" style="animation-duration:${f1(3.4 - a * 2.2)}s"/>${str(101, 25)}`; }
    else if (typ === 'luft') { const n = Math.round(6 + a * 40); let r = 7; const sl = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const v = sl() * 360, R = Math.sqrt(sl()) * 45, p = pol(R, v); g += `<circle class="mt-korn" cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(1.1 + sl() * 2.2)}" fill="${F}" opacity="${f1(0.35 + sl() * 0.6)}" style="--kt:${f1(5 + sl() * 6)}s;--kx:${f1((sl() - 0.5) * 16)}px;--ky:${f1((sl() - 0.5) * 16)}px"/>`; } g = `<circle cx="60" cy="60" r="53" fill="${F}" opacity=".08"/><circle cx="60" cy="60" r="53" fill="none" stroke="${F}" stroke-opacity=".4" stroke-width="2"/>${g}<text x="60" y="69" text-anchor="middle" style="font-size:${T.length > 4 ? 21 : 27}px;font-weight:600;paint-order:stroke;stroke:var(--dbg, var(--yta));stroke-width:5px;stroke-linejoin:round">${esc(T)}<tspan class="mt-e" dx="1.5" style="font-size:9px;font-weight:700">${esc(E)}</tspan></text>`; }
    else if (typ === 'sol') { const n = 16; let st = ''; for (let i = 0; i < n; i++) { const v = i * 360 / n, pa = i / n < a || (a > 0 && i === 0), p = pol(39, v), q = pol(pa ? 53 : 47, v); st += `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}" stroke="${pa ? F : svag}" stroke-width="4.4" stroke-linecap="round"/>`; } g = `<g>${st}</g><circle cx="60" cy="60" r="31" fill="${F}" opacity="${f1(0.14 + a * 0.3)}"/><circle cx="60" cy="60" r="31" fill="none" stroke="${F}" stroke-opacity=".55" stroke-width="1.6"/>${str(67, 20, 600)}`; }
    else if (typ === 'himmel') { const v = -90 + a * 180, p = pol(44, v, 60, 72); g = `<defs><linearGradient id="${id}-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${F}" stop-opacity=".34"/><stop offset="1" stop-color="${F}" stop-opacity="0"/></linearGradient></defs><path d="M16 72a44 44 0 0 1 88 0z" fill="url(#${id}-h)"/><path d="${bage(44, -90, 90, 60, 72)}" fill="none" stroke="var(--text)" stroke-opacity=".28" stroke-width="1.8" stroke-dasharray="2 4.5" stroke-linecap="round"/><path d="M6 72h108" stroke="var(--text)" stroke-opacity=".3" stroke-width="1.8" stroke-linecap="round"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="13" fill="${F}" opacity=".24"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="7.5" fill="${F}"/>${str(101, 22)}`; }
    else { const y = 84 - a * 62; g = `<rect x="29" y="10" width="18" height="86" rx="9" fill="${svag}"/><circle cx="38" cy="96" r="15" fill="${svag}"/><circle cx="38" cy="96" r="10" fill="${F}"/><rect x="33.5" y="${f1(y)}" width="9" height="${f1(96 - y)}" rx="4.5" fill="${F}"/>${s.matarskala ? [0, 1, 2, 3, 4].map((i) => `<path d="M52 ${84 - i * 15.5}h${i % 2 ? 4 : 7}" stroke="var(--text)" stroke-opacity=".34" stroke-width="1.5" stroke-linecap="round"/>`).join('') : ''}<text x="88" y="62" text-anchor="middle" style="font-size:${T.length > 4 ? 20 : 25}px;font-weight:300">${esc(T)}${E === '°' ? '°' : ''}</text>${E === '°' ? '' : `<text class="mt-e" x="88" y="76" text-anchor="middle" style="font-size:10px;font-weight:700">${esc(E)}</text>`}`; }
    return `<svg class="mt mt-${typ} ${o.stilla || !s.diaRorelse ? 'stilla' : ''}" viewBox="0 0 120 120" role="img" aria-label="${esc(T + ' ' + E)}">${g}</svg>`;
  };
  const matareFor = (s, sort) => s.matare[sort] || SORTER[sort] || 'bage';

  // ───────────── Lagring: hela huset (Home Assistant), den här skärmen (webbläsaren) ─────────────
  const LS = { hus: NYCKEL + '.stil', enhet: NYCKEL + '.enhet', prov: NYCKEL + '.prov' };
  const Lager = ({ ls, hamtaHass, andrad }) => {
    const las = (n) => { try { const x = JSON.parse(ls.getItem(n) || 'null'); return x && typeof x === 'object' ? x : null; } catch (e) { return null; } };
    const skriv = (n, v) => { try { if (v == null) ls.removeItem(n); else ls.setItem(n, JSON.stringify(v)); return true; } catch (e) { return false; } };
    const txt = (n) => { try { return ls.getItem(n) || ''; } catch (e) { return ''; } };
    const L = { kalla: 'enhet', utkast: null, last: false };
    const gammalt = () => { let g = null, t = txt('aura.tema'); try { g = JSON.parse(txt('aura_custom_ui_v1') || 'null'); } catch (e) {} if (!t) { const d = las('aura_shared_theme_v1'); t = (d && d.mode) || ''; } return bara(franGammal(g, String(t))); };
    const start = () => { const h = las(LS.hus); return h && h.u ? { t: +h.t || 0, u: h.u } : { t: 0, u: gammalt() }; };
    L.hus = start(); L.enhet = las(LS.enhet) || {};
    // Egna namn gäller alltid hela hemmet, också på en skärm med eget utseende
    const utanNamn = ({ namn, ...u }) => u, egen = () => (L.enhet.eget && L.enhet.u ? { ...L.enhet.u, namn: L.hus.u.namn } : L.hus.u);
    // Provet har egna namn bara om man ändrat några i det, annars följer det husets
    L.provar = () => { const p = las(LS.prov); return p && p.u && Date.now() - p.t < 30 * 6e4 ? { ...p, u: { ...p.u, namn: p.namn || L.hus.u.namn } } : null; };
    // Det som gäller på den här skärmen just nu: utkast (studions förhandsvisning) → prov → egen skärm → huset
    L.gallande = () => norm(L.utkast || (L.provar() || {}).u || egen());
    L.sparat = () => norm(egen());
    L.enhetVal = () => normEnhet(L.utkastEnhet || L.enhet.v);
    const ta = (v, kalla) => { if (!v || v.v !== VERSION || !v.u || typeof v.u !== 'object') return; const t = +v.t || 0; L.kalla = kalla; if (t <= L.hus.t && lika(v.u, L.hus.u)) return; if (t < L.hus.t) return; L.hus = { t, u: bara(v.u) }; skriv(LS.hus, { v: VERSION, ...L.hus }); andrad(); };
    L.koppla = () => { const h = hamtaHass(); if (!h || !h.connection || !h.connection.subscribeMessage || L._ansl === h.connection) return; L._ansl = h.connection;
      const pren = (typ, kalla) => { try { Promise.resolve(h.connection.subscribeMessage((m) => ta(m && m.value, kalla), { type: typ, key: NYCKEL })).catch(() => {}); } catch (e) {} };
      pren('frontend/subscribe_system_data', 'hus'); pren('frontend/subscribe_user_data', 'person'); };
    // Sparar för alla skärmar. Går det inte (bara administratörer får ändra för huset) sparas valet på den egna inloggningen
    const husets = async (u) => { const v = { v: VERSION, t: Date.now(), u: bara(u) }, h = hamtaHass(); L.hus = { t: v.t, u: v.u }; skriv(LS.hus, v); andrad();
      if (!h || !h.callWS) return 'enhet';
      try { await h.callWS({ type: 'frontend/set_system_data', key: NYCKEL, value: v }); L.kalla = 'hus'; return 'hus'; } catch (e) {}
      try { await h.callWS({ type: 'frontend/set_user_data', key: NYCKEL, value: v }); L.kalla = 'person'; return 'person'; } catch (e) { return 'enhet'; } };
    L.sparaHus = (u) => { skriv(LS.prov, null); return husets(u); };
    L.sparaSkarm = async (u) => { const n = norm(u).namn; L.enhet = { ...L.enhet, eget: true, u: utanNamn(bara(u)) }; skriv(LS.enhet, L.enhet); skriv(LS.prov, null); if (lika(n, norm(L.hus.u).namn)) andrad(); else await husets({ ...L.hus.u, namn: n }); return 'enhet'; };
    L.egenSkarm = (pa) => { L.enhet = { ...L.enhet, eget: !!pa, u: pa ? L.enhet.u || utanNamn(L.hus.u) : undefined }; skriv(LS.enhet, L.enhet); andrad(); };
    L.spara = (u) => (L.enhet.eget ? L.sparaSkarm(u) : L.sparaHus(u));
    // Byter ett namn direkt, utan att röra det man just nu har på prov. Tomt namn = tillbaka till det ursprungliga
    L.bytNamn = (n, x) => { const satt = (o) => ({ ...o, namn: { ...o.namn, [n]: x || '' } }), p = las(LS.prov); if (p && p.namn) skriv(LS.prov, satt(p)); return husets(satt(L.hus.u)); };
    L.sparaEnhet = (v) => { L.enhet = { ...L.enhet, v: baraEnhet(v) }; skriv(LS.enhet, L.enhet); andrad(); };
    L.prova = (u) => { const n = norm(u).namn; skriv(LS.prov, u ? { t: Date.now(), u: utanNamn(bara(u)), ...(lika(n, norm(L.hus.u).namn) ? {} : { namn: n }) } : null); andrad(); };
    L.synk = (n) => { if (n && !Object.values(LS).includes(n)) return; const h = las(LS.hus); if (h && h.u) L.hus = { t: +h.t || 0, u: h.u }; L.enhet = las(LS.enhet) || {}; andrad(); };
    return L;
  };
  // Lätt läge på svaga skärmar (äldre väggplattor): ingen oskärpa, mindre rörelse
  const arLatt = (e) => { if (e.prestanda === 'latt') return true; if (e.prestanda === 'full') return false; const n = typeof navigator !== 'undefined' ? navigator : {}; return !!((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2)); };

  return { VERSION, NYCKEL, RYMD, LS, PALETTER, PAL, TEMAN, SERIER, SORTER, SORTNAMN, SIDOR, KORT, LANA, HEMKORT, HEMSTD, MATARE, MATARNAMN, SCHEMA, ENHET, TYPSNITT, BASTON, HEX, klamp, esc, norm, normEnhet, bara, baraEnhet, lika, scenOrdna, franGammal, paletten, farger, tokCss, aktuell, arMorkt, arLjus, klass, gammaltTema, inomTid, serier, seriefarg, css, formCss, ytterCss, haCss, reglageCss, vaxelCss, DIA_CSS, diagram, kurvD, fack, matare, matareFor, typsnittLank, radieFaktor, KNAPP, Lager, arLatt, blanda, genom, kontrast, passa, blackPa, tillOk, franOk };
})();
