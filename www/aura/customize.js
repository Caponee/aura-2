/* ═══════════════════════════════════════════════════════════════════════════
   AURA 2 · Anpassa (Customize Studio) v2
   Mount: custom:button-card → window.AuraCustomize.render(el, hass, vars)
   ═══════════════════════════════════════════════════════════════════════════ */
const ACNorm = {
  KEY: 'aura_custom_ui_v1',
  HEX: /^#[0-9a-f]{6}$/i,
  defaults() {
    return {
      accent: null,
      radius: 'normal',
      cardStyle: 'standard',
      border: 'standard',
      density: 'normal',
      mobileCols: 2,
      heroStyle: 'full',
      lightStyle: 'standard',
      thermostatStyle: 'standard',
      switchStyle: 'vipp',
      sceneStyle: 'brickor',
      energyStyle: 'standard',
      roomTabs: 'visa',
      navStyle: 'ikoner',
      smartTips: 'visa',
      hiddenTabs: [],
      chartCurve: 'mjuk',
      chartStroke: 'normal',
      chartFill: 'gradient',
      chartGrid: 'subtilt',
      chartDots: 'av',
      gaugeStyle: 'bage',
      gaugeColor: 'accent',
      gaugeScale: 'pa',
    };
  },
  allow: {
    radius: ['skarp', 'normal', 'mjuk', 'rund'],
    cardStyle: ['standard', 'platt', 'skugga', 'glas'],
    border: ['standard', 'av', 'tydlig'],
    density: ['kompakt', 'normal', 'luftig'],
    mobileCols: [1, 2],
    heroStyle: ['full', 'kompakt', 'dold'],
    lightStyle: ['standard', 'slider', 'rader', 'runda'],
    thermostatStyle: ['standard', 'kompakt', 'linjar'],
    switchStyle: ['vipp', 'punkt', 'varde'],
    sceneStyle: ['brickor', 'chips', 'rader'],
    energyStyle: ['standard', 'kompakt', 'detaljerad'],
    roomTabs: ['visa', 'dolj'],
    navStyle: ['ikoner', 'etiketter', 'kompakt'],
    smartTips: ['visa', 'dolj'],
    chartCurve: ['mjuk', 'rak', 'steg'],
    chartStroke: ['tunn', 'normal', 'tjock'],
    chartFill: ['gradient', 'platt', 'av'],
    chartGrid: ['subtilt', 'av', 'tydligt'],
    chartDots: ['av', 'toppar', 'alla'],
    gaugeStyle: ['bage', 'ring', 'stapel'],
    gaugeColor: ['accent', 'status', 'neutral'],
    gaugeScale: ['pa', 'av'],
    tabKeys: ['belysning', 'klimat', 'media', 'energi', 'vader', 'rutiner'],
  },
  pick(v, list, d) {
    return list.includes(v) ? v : d;
  },
  normalize(raw) {
    const d = ACNorm.defaults();
    if (!raw || typeof raw !== 'object') return d;
    const o = { ...d };
    if (raw.accent == null || raw.accent === '') o.accent = null;
    else if (ACNorm.HEX.test(String(raw.accent))) o.accent = String(raw.accent);
    else o.accent = null;
    const pick = ACNorm.pick;
    o.radius = pick(raw.radius, ACNorm.allow.radius, d.radius);
    o.cardStyle = pick(raw.cardStyle, ACNorm.allow.cardStyle, d.cardStyle);
    o.border = pick(raw.border, ACNorm.allow.border, d.border);
    o.density = pick(raw.density, ACNorm.allow.density, d.density);
    o.mobileCols = pick(+raw.mobileCols, ACNorm.allow.mobileCols, d.mobileCols);
    o.heroStyle = pick(raw.heroStyle, ACNorm.allow.heroStyle, d.heroStyle);
    let ls = raw.lightStyle;
    if (ls === 'kompakt') ls = 'rader';
    o.lightStyle = pick(ls, ACNorm.allow.lightStyle, d.lightStyle);
    o.thermostatStyle = pick(raw.thermostatStyle, ACNorm.allow.thermostatStyle, d.thermostatStyle);
    o.switchStyle = pick(raw.switchStyle, ACNorm.allow.switchStyle, d.switchStyle);
    o.sceneStyle = pick(raw.sceneStyle, ACNorm.allow.sceneStyle, d.sceneStyle);
    o.energyStyle = pick(raw.energyStyle, ACNorm.allow.energyStyle, d.energyStyle);
    o.roomTabs = pick(raw.roomTabs, ACNorm.allow.roomTabs, d.roomTabs);
    o.navStyle = pick(raw.navStyle, ACNorm.allow.navStyle, d.navStyle);
    o.smartTips = pick(raw.smartTips, ACNorm.allow.smartTips, d.smartTips);
    o.chartCurve = pick(raw.chartCurve, ACNorm.allow.chartCurve, d.chartCurve);
    o.chartStroke = pick(raw.chartStroke, ACNorm.allow.chartStroke, d.chartStroke);
    o.chartFill = pick(raw.chartFill, ACNorm.allow.chartFill, d.chartFill);
    o.chartGrid = pick(raw.chartGrid, ACNorm.allow.chartGrid, d.chartGrid);
    o.chartDots = pick(raw.chartDots, ACNorm.allow.chartDots, d.chartDots);
    o.gaugeStyle = pick(raw.gaugeStyle, ACNorm.allow.gaugeStyle, d.gaugeStyle);
    o.gaugeColor = pick(raw.gaugeColor, ACNorm.allow.gaugeColor, d.gaugeColor);
    o.gaugeScale = pick(raw.gaugeScale, ACNorm.allow.gaugeScale, d.gaugeScale);
    const ht = Array.isArray(raw.hiddenTabs) ? raw.hiddenTabs : [];
    o.hiddenTabs = [...new Set(ht.map((x) => String(x).toLowerCase()).filter((x) => ACNorm.allow.tabKeys.includes(x)))];
    return o;
  },
  read() {
    try {
      return ACNorm.normalize(JSON.parse(localStorage.getItem(ACNorm.KEY) || 'null'));
    } catch (e) {
      return ACNorm.defaults();
    }
  },
  write(cfg) {
    const n = ACNorm.normalize(cfg);
    localStorage.setItem(ACNorm.KEY, JSON.stringify(n));
    return n;
  },
};

const VER = '2.0.1';
const SHARED_THEME_KEY = 'aura_shared_theme_v1';
const CU_TAB_KEY = 'cu_studio_tab_v1';
const CU_PREV_KEY = 'cu_preview_open_v1';
const MOTOR_THEMES = [
  ['ljus', 'Ljus'],
  ['mork', 'Mörk'],
  ['noir', 'Noir'],
  ['glas', 'Glas'],
  ['linne', 'Linne'],
  ['aurora', 'Aurora'],
];
const SWATCHES = [
  ['', 'Temats standard'],
  ['#A67B48', 'Brons'],
  ['#5C8368', 'Salvia'],
  ['#2E8B6E', 'Smaragd'],
  ['#5B6EE1', 'Indigo'],
  ['#C46A4A', 'Terrakotta'],
  ['#5C6F82', 'Skiffer'],
  ['#C9A66B', 'Champagne'],
  ['#8A5A82', 'Plommon'],
];

if (!document.getElementById('cu-font')) {
  const l = document.createElement('link');
  l.id = 'cu-font';
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@300..800&display=swap';
  document.head.appendChild(l);
}

if (!window.AuraCustomize || window.AuraCustomize.v !== VER) {
  if (window.AuraCustomize && window.AuraCustomize._cleanup) window.AuraCustomize._cleanup();
  const AC = (window.AuraCustomize = {
    v: VER,
    kort: new Set(),
    hass: null,
    vars: {},
    cfg: ACNorm.read(),
    tab: 'utseende',
    previewOpen: true,
  });

  const esc = (t) =>
    String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ik = (i, px = 20) =>
    `<ha-icon icon="${esc(i)}" style="--mdc-icon-size:${px}px;width:${px}px;height:${px}px;display:inline-flex;flex:none"></ha-icon>`;

  AC.sharedThemeRead = () => {
    try {
      const x = JSON.parse(localStorage.getItem(SHARED_THEME_KEY) || 'null');
      return x && typeof x === 'object' ? x : null;
    } catch (e) {
      return null;
    }
  };
  AC.sharedThemeWrite = (mode) => {
    try {
      const cur = AC.sharedThemeRead() || {};
      localStorage.setItem(SHARED_THEME_KEY, JSON.stringify({ mode: mode != null ? mode : cur.mode, t: Date.now() }));
    } catch (e) {}
  };

  AC.motorModeFromVars = () => {
    const v = String((AC.vars && AC.vars._tema) || '').toLowerCase();
    if (!v) return null;
    const pairs = [
      ['aurora', 'aurora'],
      ['linne', 'linne'],
      ['glas', 'glas'],
      ['glass', 'glas'],
      ['noir', 'noir'],
      ['mörk', 'mork'],
      ['mork', 'mork'],
      ['dark', 'mork'],
      ['ljus', 'ljus'],
      ['light', 'ljus'],
    ];
    for (const [needle, id] of pairs) if (v.includes(needle)) return id;
    return null;
  };

  AC.storedMotorMode = () => {
    const sh = AC.sharedThemeRead();
    const m = sh && sh.mode ? String(sh.mode) : '';
    return MOTOR_THEMES.some((t) => t[0] === m) ? m : '';
  };

  AC.themePillActive = () => AC.storedMotorMode() || AC.motorModeFromVars() || '';

  AC.effectiveMotorMode = () => AC.themePillActive() || 'ljus';

  AC.hexInk = (hex) => {
    const h = String(hex).replace('#', '');
    if (h.length < 6) return '#fff';
    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return L > 0.52 ? '#1A140A' : '#FFFFFF';
  };

  AC.accentPair = () => {
    const c = AC.cfg;
    let acc = '#B07D3A';
    let acc2 = '#D9B072';
    if (c.accent && ACNorm.HEX.test(c.accent)) {
      acc = c.accent;
      acc2 = c.accent;
    } else {
      const th = AC.effectiveMotorMode();
      const map = {
        ljus: ['#B07D3A', '#D9B072'],
        mork: ['#7568FF', '#A69EFF'],
        noir: ['#D4AF7A', '#F0D9AE'],
        glas: ['#F3D7A4', '#FFF1D6'],
        linne: ['#6F8F6A', '#A9C49B'],
        aurora: ['#8FE3CF', '#D3FFF3'],
      };
      const p = map[th] || map.ljus;
      acc = p[0];
      acc2 = p[1];
    }
    return { acc, acc2, ink: AC.hexInk(acc2) };
  };

  AC.gaugeBarBg = () => {
    const gc = AC.cfg.gaugeColor;
    if (gc === 'status') return 'linear-gradient(90deg, #3EAF6A, #D9B25F, #E8694A)';
    if (gc === 'neutral') return 'color-mix(in srgb, var(--cu-text) 35%, var(--kant))';
    return 'linear-gradient(90deg, var(--pv-acc2), var(--pv-acc))';
  };

  AC.studioThemeClass = () => {
    const m = AC.effectiveMotorMode();
    return /mork|noir|glas|aurora/.test(m) ? 'mork' : '';
  };

  AC.applyStudioTheme = (app) => {
    if (!app) return;
    const m = AC.effectiveMotorMode();
    const pair = AC.accentPair();
    const studioDark = AC.studioThemeClass() === 'mork';
    app.classList.toggle('mork', studioDark);
    app.classList.toggle('cu-t-ljus', m === 'ljus' || m === 'linne');
    app.style.setProperty('--cu-acc', pair.acc);
    app.style.setProperty('--cu-acc2', pair.acc2);
    app.style.setProperty('--cu-text', studioDark ? '#F2F2F6' : '#1E1A15');
    app.style.setProperty('--cu-dim', studioDark ? 'rgba(242,242,246,.58)' : 'rgba(30,26,21,.55)');
  };

  AC.syncControls = (el) => {
    const app = AC.rot(el);
    if (!app) return;
    app.querySelectorAll('[data-a="set"]').forEach((btn) => {
      const k = btn.dataset.k;
      const v = btn.dataset.v;
      if (k === 'motorMode') btn.classList.toggle('på', String(v) === AC.themePillActive());
      else if (k === 'mobileCols') btn.classList.toggle('på', +AC.cfg[k] === +v);
      else if (Object.prototype.hasOwnProperty.call(AC.cfg, k)) btn.classList.toggle('på', String(AC.cfg[k]) === String(v));
    });
    app.querySelectorAll('[data-a="accent"]').forEach((btn) => {
      const hex = btn.dataset.v;
      const på = (!hex && !AC.cfg.accent) || (hex && AC.cfg.accent && hex.toLowerCase() === AC.cfg.accent.toLowerCase());
      btn.classList.toggle('på', på);
    });
    const pick = app.querySelector('[data-a="accent-pick"]');
    if (pick) {
      const custom = AC.cfg.accent && !SWATCHES.some(([h]) => h && h.toLowerCase() === String(AC.cfg.accent).toLowerCase());
      pick.classList.toggle('på', !!custom);
      if (custom && ACNorm.HEX.test(AC.cfg.accent)) pick.style.background = AC.cfg.accent;
    }
    app.querySelectorAll('input[data-a="toggleTab"]').forEach((inp) => {
      const id = inp.dataset.v;
      inp.checked = !AC.cfg.hiddenTabs.includes(id);
    });
    AC.applyStudioTheme(app);
    AC.patchPreview(el);
  };

  AC.persist = () => {
    AC.cfg = ACNorm.write(AC.cfg);
    AC.kort.forEach((el) => AC.syncControls(el));
  };

  AC.toast = (txt) => {
    const host = [...AC.kort].find((k) => k.isConnected);
    const rot = host && AC.rot(host);
    let t = rot && rot.querySelector('#cu-toast');
    if (!t && rot) {
      t = document.createElement('div');
      t.id = 'cu-toast';
      rot.appendChild(t);
    }
    if (!t) return;
    t.textContent = txt;
    t.classList.add('syns');
    clearTimeout(AC._toastT);
    AC._toastT = setTimeout(() => t.classList.remove('syns'), 2600);
  };

  AC.hameny = (el) => {
    const host = el && el.host ? el.host : el;
    [host, host && host.closest && host.closest('hui-root'), document.querySelector('home-assistant-main'), document.querySelector('home-assistant')]
      .filter(Boolean)
      .forEach((t) => {
        try {
          t.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true }));
        } catch (e) {}
      });
  };

  AC.hemNav = () => {
    const url = (AC.vars && AC.vars._hem_url) || '/hem-aura2';
    try {
      history.pushState(null, '', url);
      window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
    } catch (e) {
      location.href = url;
    }
  };

  AC.rot = (el) => el && el.shadowRoot && el.shadowRoot.querySelector('.cu-app');

  AC.chartLineD = (pts, curve) => {
    if (!pts.length) return '';
    if (curve === 'steg') {
      let s = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) s += ` H${pts[i][0].toFixed(1)} V${pts[i][1].toFixed(1)}`;
      return s;
    }
    if (curve === 'rak') return pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      d += ` Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)} T${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    }
    return d;
  };

  AC.previewVars = () => {
    const c = AC.cfg;
    const rad = { skarp: 10, normal: 20, mjuk: 26, rund: 32 }[c.radius] || 20;
    const { acc, acc2, ink } = AC.accentPair();
    return `--pv-r:${rad}px;--pv-acc:${acc};--pv-acc2:${acc2};--pv-hero-ink:${ink};--pv-gauge-bar:${AC.gaugeBarBg()};`;
  };

  AC.previewHtml = () => {
    const c = AC.cfg;
    const st = AC.previewVars();
    const cardCls = `cu-prev-card ${c.cardStyle} border-${c.border} den-${c.density}`;
    const pts = [
      [6, 38],
      [38, 24],
      [70, 30],
      [110, 14],
    ];
    const sw = { tunn: 1.5, normal: 2.5, tjock: 3.5 }[c.chartStroke] || 2.5;
    const d = AC.chartLineD(pts, c.chartCurve);
    const fill =
      c.chartFill === 'av'
        ? ''
        : c.chartFill === 'platt'
          ? `<path d="${d} L110 42 L6 42 Z" fill="var(--pv-acc)" opacity=".18"/>`
          : `<defs><linearGradient id="cu-pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--pv-acc)" stop-opacity=".45"/><stop offset="1" stop-color="var(--pv-acc)" stop-opacity="0"/></linearGradient></defs><path d="${d} L110 42 L6 42 Z" fill="url(#cu-pg)"/>`;
    const grid =
      c.chartGrid === 'av'
        ? ''
        : `<path d="M0 20H116M0 32H116" stroke="var(--dim)" stroke-opacity="${c.chartGrid === 'tydligt' ? '.35' : '.18'}" stroke-dasharray="2 3"/>`;
    const vals = [24, 30, 28, 14];
    const imin = vals.indexOf(Math.min(...vals));
    const imax = vals.indexOf(Math.max(...vals));
    let dots = '';
    if (c.chartDots === 'alla') dots = pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.2" fill="var(--pv-acc)"/>`).join('');
    else if (c.chartDots === 'toppar') {
      dots = `<circle cx="${pts[imin][0]}" cy="${pts[imin][1]}" r="2.5" fill="#5BA8F0"/><circle cx="${pts[imax][0]}" cy="${pts[imax][1]}" r="2.5" fill="#E8694A"/>`;
    }
    const gaugeStroke =
      c.gaugeColor === 'status' ? '#3EAF6A' : c.gaugeColor === 'neutral' ? 'color-mix(in srgb, var(--cu-text) 45%, var(--kant))' : 'var(--pv-acc)';
    const gaugeArc =
      c.gaugeStyle === 'stapel'
        ? `<div class="cu-prev-bar-g gauge-main"><i style="--w:62%"></i><span class="cu-gauge-lbl">62 %</span></div>`
        : c.gaugeStyle === 'ring'
          ? `<svg class="cu-prev-gauge ring" viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="none" stroke="var(--kant)" stroke-width="4"/><circle cx="20" cy="20" r="14" fill="none" stroke="${gaugeStroke}" stroke-width="4" stroke-dasharray="56 88" transform="rotate(-90 20 20)"/></svg>`
          : `<svg class="cu-prev-gauge arc" viewBox="0 0 48 28"><path d="M6 24 A18 18 0 0 1 42 24" fill="none" stroke="var(--kant)" stroke-width="5" stroke-linecap="round"/><path d="M6 24 A18 18 0 0 1 42 24" fill="none" stroke="${gaugeStroke}" stroke-width="5" stroke-dasharray="28 56" stroke-linecap="round"/>${c.gaugeScale === 'pa' ? '<text x="24" y="22" text-anchor="middle" font-size="7" fill="var(--cu-text)" font-weight="800">0·50·100</text>' : ''}</svg>`;
    const switchHtml =
      c.switchStyle === 'punkt'
        ? `<span class="cu-prev-sw punkt"><i class="pa"></i> Sensor</span>`
        : c.switchStyle === 'varde'
          ? `<span class="cu-prev-sw varde">Port <b>På</b></span>`
          : `<span class="cu-prev-sw vipp"><i class="pa"></i></span>`;
    const scenes =
      c.sceneStyle === 'chips'
        ? `<div class="cu-prev-scen chips"><i>Mys</i><i class="pa">Hemma</i><i>Sov</i></div>`
        : c.sceneStyle === 'rader'
          ? `<div class="cu-prev-scen rader"><span>Hemma</span><span>Mys</span></div>`
          : `<div class="cu-prev-scen brickor"><i class="pa">Hemma</i><i>Mys</i></div>`;
    const heroHidden = c.heroStyle === 'dold';
    const lights =
      c.lightStyle === 'slider'
        ? `<div class="cu-prev-lt slide on">${ik('mdi:lightbulb-on-outline', 14)}<span>Lampa</span><em style="--w:70%"></em></div>`
        : c.lightStyle === 'rader'
          ? `<div class="cu-prev-lt row"><span>${ik('mdi:lightbulb-on-outline', 14)} Lampa 1</span><b>78 %</b></div><div class="cu-prev-lt row"><span>${ik('mdi:lightbulb-outline', 14)} Lampa 2</span><b>Av</b></div>`
          : c.lightStyle === 'runda'
            ? `<div class="cu-prev-lt runda"><i class="pa">${ik('mdi:lightbulb-on-outline', 16)}</i><i>${ik('mdi:lightbulb-outline', 16)}</i></div>`
            : `<div class="cu-prev-grid cols-${c.mobileCols}"><div class="cu-prev-tile on">${ik('mdi:lightbulb-on-outline', 16)}<span>Lampa</span></div><div class="cu-prev-tile">${ik('mdi:lightbulb-outline', 16)}<span>Lampa</span></div></div>`;
    const therm = `<div class="cu-prev-term ${c.thermostatStyle}">${ik('mdi:thermostat', 14)}<span>21,5°</span>${c.thermostatStyle === 'linjar' ? '<em class="lin"></em>' : '<em>− +</em>'}</div>`;
    return `<div class="cu-prev" style="${st}">
      ${heroHidden ? '' : `<div class="cu-prev-hero ${c.heroStyle}" style="color:var(--pv-hero-ink)"><b>Hemma</b><small>21,0° · 2 lampor</small></div>`}
      <div class="${cardCls}">
        ${lights}
        ${therm}
        ${switchHtml}
        ${scenes.replace(/<motion\.div/g, '<div').replace(/<\/motion\.div>/g, '</div>')}
        <div class="cu-prev-chart-wrap"><svg class="cu-prev-chart" viewBox="0 0 116 42">${fill}${grid}<path d="${d}" fill="none" stroke="var(--pv-acc)" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg></div>
        <div class="cu-prev-meters">${gaugeArc}<div class="cu-prev-bar-g thin"><i style="--w:45%"></i></div></div>
        <div class="cu-prev-nav ${c.navStyle}"><i></i><i></i><i class="pa"></i><i></i></div>
      </div>
    </div>`;
  };

  AC.css = () => `
:host, .cu-app { --bg:#F4F1EC; --card:#FFFDF9; --tx:#1E1A15; --cu-text:#1E1A15; --cu-dim:rgba(30,26,21,.55); --cu-acc:#B07D3A; --cu-acc2:#D9B072; --dim:var(--cu-dim); --acc:var(--cu-acc); --kant:rgba(30,26,21,.08);
  font-family:Manrope,system-ui,sans-serif; color:var(--cu-text); }
.cu-app.mork { --bg:#12141A; --card:#1C1F28; --tx:#F2F2F6; --cu-text:#F2F2F6; --cu-dim:rgba(242,242,246,.58); --kant:rgba(255,255,255,.08); }
* { box-sizing:border-box; }
.cu-app { min-height:100dvh; background:var(--bg); }
.cu-app.ha-chrome-off .cu-main { padding-top:calc(env(safe-area-inset-top, 0px) + 2px); }
.cu-hdr { display:flex; flex-wrap:nowrap; align-items:center; gap:8px; padding:10px 14px 8px; padding-top:calc(10px + env(safe-area-inset-top, 0px)); border-bottom:1px solid var(--kant);
  position:sticky; top:0; z-index:30; background:color-mix(in srgb, var(--bg) 94%, transparent); backdrop-filter:blur(12px); }
.cu-meny, .cu-btn { border:1px solid var(--kant); background:var(--card); color:inherit; border-radius:14px; font:inherit; font-weight:700; cursor:pointer; min-height:42px; padding:0 14px; flex:none; }
.cu-meny { width:44px; padding:0; font-size:22px; }
.cu-tit { flex:1; font-size:17px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
.cu-tabs { display:flex; gap:4px; padding:8px 12px; overflow-x:auto; scrollbar-width:none; border-bottom:1px solid var(--kant); background:var(--bg); position:static; z-index:20; }
@media (min-width:960px) { .cu-tabs { position:sticky; top:calc(env(safe-area-inset-top, 0px) + 54px); } }
.cu-tabs::-webkit-scrollbar { display:none; }
.cu-tabs button { flex:none; border:0; background:transparent; padding:8px 12px; border-radius:999px; font:inherit; font-size:12px; font-weight:800; color:var(--cu-dim); cursor:pointer; }
.cu-tabs button.på { background:var(--card); color:var(--cu-text); box-shadow:0 1px 6px rgba(0,0,0,.06); }
.cu-layout { display:flex; flex-direction:column; gap:12px; width:100%; max-width:1160px; margin:0 auto; padding:12px 14px calc(24px + env(safe-area-inset-bottom)); }
.cu-col-settings { flex:1; min-width:0; display:flex; flex-direction:column; gap:12px; }
.cu-col-preview { width:100%; }
.cu-prev-toggle { display:none; width:100%; border:1px solid var(--kant); background:var(--card); color:var(--cu-text); border-radius:16px; padding:12px 14px; font:inherit; font-weight:800; cursor:pointer; text-align:left; }
.cu-prev-panel { display:block; }
.cu-prev-panel.stangd { display:none; }
@media (max-width:959px) {
  .cu-prev-toggle { display:block; }
  .cu-col-preview .cu-prev-panel.stangd + .cu-prev-placeholder { display:none; }
}
@media (min-width:960px) {
  .cu-layout { flex-direction:row; align-items:flex-start; }
  .cu-col-settings { order:1; flex:1; }
  .cu-col-preview { order:2; width:360px; flex:none; position:sticky; top:calc(env(safe-area-inset-top, 0px) + 98px); max-height:calc(100dvh - 110px); overflow:auto; }
  .cu-prev-toggle { display:none !important; }
  .cu-prev-panel.stangd { display:block !important; }
}
.cu-sek { background:var(--card); border-radius:20px; padding:14px; border:1px solid var(--kant); box-shadow:0 2px 14px rgba(0,0,0,.05); }
.cu-sek h2 { margin:0 0 10px; font-size:13px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; color:var(--dim); }
.cu-sek h3 { margin:12px 0 6px; font-size:12px; font-weight:800; color:var(--dim); }
.cu-pills { display:flex; flex-wrap:wrap; gap:6px; }
.cu-pills button { border:1px solid var(--kant); background:var(--bg); border-radius:999px; padding:8px 12px; font-size:12px; font-weight:800; color:var(--dim); cursor:pointer; font-family:inherit; }
.cu-pills button.på { background:color-mix(in srgb, var(--cu-acc) 18%, var(--card)); color:var(--cu-acc); border-color:color-mix(in srgb, var(--cu-acc) 35%, transparent); }
.cu-farg { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
.cu-swatch { width:36px; height:36px; border-radius:50%; border:2px solid var(--kant); cursor:pointer; position:relative; padding:0; }
.cu-swatch.på { outline:2px solid var(--cu-acc); outline-offset:2px; }
.cu-swatch.std { background:linear-gradient(135deg, #ddd, #bbb); }
.cu-swatch.pick { background:conic-gradient(from 120deg, #f66, #fd6, #6f6, #6ff, #66f, #f6f, #f66); box-shadow:inset 0 0 0 2px var(--card); }
.cu-swatch.pick::after { content:'+'; position:absolute; inset:0; display:grid; place-items:center; font-weight:900; font-size:16px; color:#fff; text-shadow:0 1px 2px rgba(0,0,0,.35); }
.cu-color-hid { position:absolute; width:1px; height:1px; opacity:0; pointer-events:none; }
.cu-vxl { display:flex; align-items:center; justify-content:space-between; padding:10px 0; border-top:1px solid var(--kant); font-weight:700; font-size:14px; }
.cu-vxl:first-of-type { border-top:0; }
.cu-vxl input { width:48px; height:28px; accent-color:var(--cu-acc); }
.cu-rad { display:flex; flex-wrap:wrap; gap:8px; margin-top:8px; }
.cu-rad .cu-btn-prim { background:var(--cu-acc); color:var(--cu-text); border:0; flex:1; }
.cu-app:not(.mork) .cu-rad .cu-btn-prim { color:#fff; }
.cu-rad .cu-btn-warn { border-color:#C46A4A; color:#C46A4A; }
#cu-toast { position:fixed; bottom:calc(16px + env(safe-area-inset-bottom)); left:50%; transform:translateX(-50%) translateY(120%); background:#1A1A1E; color:#fff; padding:12px 20px; border-radius:14px; font-weight:700; z-index:9999; opacity:0; transition:.3s; }
#cu-toast.syns { transform:translateX(-50%) translateY(0); opacity:1; }
.cu-modal-bg { position:fixed; inset:0; z-index:50; background:rgba(0,0,0,.4); display:none; align-items:flex-end; justify-content:center; padding:16px; }
.cu-modal-bg.syns { display:flex; }
.cu-modal { background:var(--card); border-radius:22px 22px 18px 18px; padding:16px; width:min(420px,100%); max-height:70dvh; overflow:auto; }
.cu-modal textarea { width:100%; min-height:120px; border-radius:12px; border:1px solid var(--kant); padding:10px; font-family:ui-monospace,monospace; font-size:12px; }
.cu-prev { border-radius:var(--pv-r, 20px); padding:12px; background:linear-gradient(165deg, color-mix(in srgb, var(--pv-acc) 8%, var(--card)), var(--card)); border:1px solid var(--kant); }
.cu-prev-card { border-radius:calc(var(--pv-r, 20px) - 4px); padding:10px; background:var(--bg); border:1px solid var(--kant); display:flex; flex-direction:column; gap:8px; }
.cu-prev-card.platt { box-shadow:none; background:var(--card); }
.cu-prev-card.skugga { box-shadow:0 12px 32px -18px rgba(0,0,0,.22); }
.cu-prev-card.glas { backdrop-filter:blur(16px); background:color-mix(in srgb, var(--card) 72%, transparent); }
.cu-prev-card.border-av { border-color:transparent; }
.cu-prev-card.border-tydlig { border-color:color-mix(in srgb, var(--tx) 18%, var(--kant)); }
.cu-prev-card.den-kompakt { gap:6px; padding:8px; }
.cu-prev-card.den-luftig { gap:12px; padding:14px; }
.cu-prev-hero { border-radius:calc(var(--pv-r, 20px) - 4px); min-height:72px; padding:12px; color:var(--pv-hero-ink); background:linear-gradient(135deg, var(--pv-acc2), var(--pv-acc)); margin-bottom:4px; display:flex; flex-direction:column; justify-content:flex-end; gap:4px; }
.cu-prev-hero.kompakt { min-height:48px; }
.cu-prev-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:8px; }
.cu-prev-grid.cols-1 { grid-template-columns:1fr; }
.cu-prev-tile { border-radius:14px; padding:10px; background:var(--card); border:1px solid var(--kant); font-size:11px; font-weight:800; display:flex; flex-direction:column; gap:6px; }
.cu-prev-tile.on { box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--pv-acc) 45%, transparent); }
.cu-prev-lt.slide { padding:10px; border-radius:14px; background:var(--card); font-size:11px; font-weight:800; }
.cu-prev-lt.slide em { display:block; height:4px; margin-top:6px; border-radius:2px; background:var(--kant); position:relative; }
.cu-prev-lt.slide em::after { content:''; position:absolute; left:0; top:0; bottom:0; width:var(--w,50%); background:var(--pv-acc); border-radius:2px; }
.cu-prev-lt.row { display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid var(--kant); font-size:11px; font-weight:700; }
.cu-prev-lt.runda { display:flex; gap:8px; }
.cu-prev-lt.runda i { width:36px; height:36px; border-radius:50%; display:grid; place-items:center; background:var(--card); border:1px solid var(--kant); }
.cu-prev-lt.runda i.pa { background:color-mix(in srgb, var(--pv-acc) 22%, var(--card)); }
.cu-prev-term { display:inline-flex; align-items:center; gap:8px; padding:8px 12px; border-radius:999px; background:var(--card); font-weight:800; font-size:12px; }
.cu-prev-term.kompakt { padding:5px 10px; font-size:11px; }
.cu-prev-term.linjar { border-radius:12px; flex-direction:column; align-items:flex-start; }
.cu-prev-term.linjar em.lin { display:block; height:4px; width:80px; border-radius:2px; background:linear-gradient(90deg, #5BA8F0, var(--pv-acc), #E8694A); }
.cu-prev-sw.vipp i { display:block; width:36px; height:20px; border-radius:999px; background:var(--kant); position:relative; }
.cu-prev-sw.vipp i.pa::after { content:''; position:absolute; right:2px; top:2px; width:16px; height:16px; border-radius:50%; background:var(--pv-acc); }
.cu-prev-sw.punkt i { width:10px; height:10px; border-radius:50%; background:#888; display:inline-block; }
.cu-prev-sw.punkt i.pa { background:#3EAF6A; box-shadow:0 0 0 3px color-mix(in srgb, #3EAF6A 25%, transparent); }
.cu-prev-scen.brickor { display:flex; gap:6px; }
.cu-prev-scen.brickor i, .cu-prev-scen.chips i { font-style:normal; padding:6px 10px; border-radius:12px; background:var(--card); font-size:10px; font-weight:800; }
.cu-prev-scen.brickor i.pa, .cu-prev-scen.chips i.pa { background:color-mix(in srgb, var(--pv-acc) 20%, var(--card)); }
.cu-prev-scen.chips { display:flex; gap:6px; flex-wrap:wrap; }
.cu-prev-scen.chips i { border-radius:999px; }
.cu-prev-scen.rader span { display:block; font-size:11px; font-weight:700; padding:4px 0; border-bottom:1px solid var(--kant); }
.cu-prev-chart-wrap { margin:4px 0 2px; }
.cu-prev-chart { width:100%; height:56px; display:block; }
.cu-prev-meters { display:flex; flex-direction:column; align-items:stretch; gap:10px; margin-top:4px; }
.cu-prev-meters .cu-prev-gauge, .cu-prev-meters .cu-prev-bar-g.gauge-main { align-self:flex-start; }
.cu-prev-gauge { width:64px; height:40px; flex:none; }
.cu-prev-gauge.ring { width:40px; height:40px; }
.cu-prev-bar-g { flex:none; width:100%; height:8px; border-radius:4px; background:var(--kant); position:relative; }
.cu-prev-bar-g i { position:absolute; left:0; top:0; bottom:0; width:var(--w,50%); background:var(--pv-gauge-bar); border-radius:4px; }
.cu-prev-bar-g.gauge-main { height:10px; margin-top:2px; }
.cu-prev-bar-g .cu-gauge-lbl { display:block; margin-top:6px; font-size:10px; font-weight:800; color:var(--cu-text); }
.cu-prev-bar-g.thin { max-width:100%; }
.cu-prev-nav { display:flex; gap:8px; justify-content:center; padding:8px; border-radius:16px; background:var(--card); }
.cu-prev-nav i { width:28px; height:28px; border-radius:10px; background:var(--kant); }
.cu-prev-nav i.pa { background:var(--pv-acc); }
.cu-prev-nav.etiketter { gap:10px; }
.cu-prev-nav.kompakt i { width:22px; height:22px; }
.cu-tabpanel { display:none; }
.cu-tabpanel.på { display:block; }
`;

  AC.sectionPills = (key, labels, cur) =>
    `<div class="cu-pills" data-cu="${key}">${labels
      .map(([v, l]) => `<button type="button" data-a="set" data-k="${key}" data-v="${v}" class="${String(cur) === String(v) ? 'på' : ''}">${esc(l)}</button>`)
      .join('')}</div>`;

  AC.tabUtseende = () => {
    const c = AC.cfg;
    const pillMode = AC.themePillActive();
    return `<section class="cu-sek"><h2>Tema</h2>
      ${AC.sectionPills('motorMode', MOTOR_THEMES.map((t) => [t[0], t[1]]), pillMode)}
      <h3>Accentfärg</h3>
      <div class="cu-farg">${SWATCHES.map(([hex, namn]) => {
        const på = (!hex && !c.accent) || (hex && c.accent && hex.toLowerCase() === c.accent.toLowerCase());
        return hex
          ? `<button type="button" class="cu-swatch ${på ? 'på' : ''}" data-a="accent" data-v="${hex}" title="${esc(namn)}" style="background:${hex}"></button>`
          : `<button type="button" class="cu-swatch std ${på ? 'på' : ''}" data-a="accent" data-v="" title="${esc(namn)}"></button>`;
      }).join('')}
      <button type="button" class="cu-swatch pick ${c.accent && !SWATCHES.some(([h]) => h && h.toLowerCase() === String(c.accent).toLowerCase()) ? 'på' : ''}" data-a="accent-pick" title="Egen färg" style="${c.accent && ACNorm.HEX.test(c.accent) ? `background:${c.accent}` : ''}"></button>
      <input type="color" class="cu-color-hid" data-a="accent-custom" value="${c.accent && ACNorm.HEX.test(c.accent) ? c.accent : '#A67B48'}">
      </div>
      <h3>Kortstil</h3>${AC.sectionPills('cardStyle', [['standard', 'Standard'], ['platt', 'Platt'], ['skugga', 'Skugga'], ['glas', 'Glas']], c.cardStyle)}
      <h3>Kantlinje</h3>${AC.sectionPills('border', [['standard', 'Standard'], ['av', 'Av'], ['tydlig', 'Tydlig']], c.border)}
      <h3>Hörnradie</h3>${AC.sectionPills('radius', [['skarp', 'Skarp'], ['normal', 'Normal'], ['mjuk', 'Mjuk'], ['rund', 'Rund']], c.radius)}
      <h3>Täthet</h3>${AC.sectionPills('density', [['kompakt', 'Kompakt'], ['normal', 'Normal'], ['luftig', 'Luftig']], c.density)}
    </section>`;
  };

  AC.tabDiagram = () => {
    const c = AC.cfg;
    return `<section class="cu-sek"><h2>Diagram</h2>
      <h3>Kurvtyp</h3>${AC.sectionPills('chartCurve', [['mjuk', 'Mjuk'], ['rak', 'Rak'], ['steg', 'Steg']], c.chartCurve)}
      <h3>Linjetjocklek</h3>${AC.sectionPills('chartStroke', [['tunn', 'Tunn'], ['normal', 'Normal'], ['tjock', 'Tjock']], c.chartStroke)}
      <h3>Ytfyllning</h3>${AC.sectionPills('chartFill', [['gradient', 'Gradient'], ['platt', 'Platt'], ['av', 'Av']], c.chartFill)}
      <h3>Rutnät</h3>${AC.sectionPills('chartGrid', [['subtilt', 'Subtilt'], ['av', 'Av'], ['tydligt', 'Tydligt']], c.chartGrid)}
      <h3>Datapunkter</h3>${AC.sectionPills('chartDots', [['av', 'Av'], ['toppar', 'Toppar'], ['alla', 'Alla']], c.chartDots)}
    </section>
    <section class="cu-sek"><h2>Mätare</h2>
      <h3>Mätarstil</h3>${AC.sectionPills('gaugeStyle', [['bage', 'Båge'], ['ring', 'Ring'], ['stapel', 'Stapel']], c.gaugeStyle)}
      <h3>Mätarfärg</h3>${AC.sectionPills('gaugeColor', [['accent', 'Accent'], ['status', 'Status'], ['neutral', 'Neutral']], c.gaugeColor)}
      <h3>Skalmarkeringar</h3>${AC.sectionPills('gaugeScale', [['pa', 'På'], ['av', 'Av']], c.gaugeScale)}
    </section>`;
  };

  AC.tabKort = () => {
    const c = AC.cfg;
    return `<section class="cu-sek"><h2>Kort &amp; komponenter</h2>
      <h3>Lampkort</h3>${AC.sectionPills('lightStyle', [['standard', 'Standard'], ['slider', 'Slider'], ['rader', 'Rader'], ['runda', 'Runda']], c.lightStyle)}
      <h3>Brytarstil</h3>${AC.sectionPills('switchStyle', [['vipp', 'Vipp'], ['punkt', 'Punkt'], ['varde', 'Värde']], c.switchStyle)}
      <h3>Termostat</h3>${AC.sectionPills('thermostatStyle', [['standard', 'Standard'], ['kompakt', 'Kompakt'], ['linjar', 'Linjär']], c.thermostatStyle)}
      <h3>Scener</h3>${AC.sectionPills('sceneStyle', [['brickor', 'Brickor'], ['chips', 'Chips'], ['rader', 'Rader']], c.sceneStyle)}
      <h3>Energi &amp; drift</h3>${AC.sectionPills('energyStyle', [['standard', 'Standard'], ['kompakt', 'Kompakt'], ['detaljerad', 'Detaljerad']], c.energyStyle)}
      <h3>Hero-kort</h3>${AC.sectionPills('heroStyle', [['full', 'Full'], ['kompakt', 'Kompakt'], ['dold', 'Dold']], c.heroStyle)}
      <h3>Enheter på mobil</h3>${AC.sectionPills('mobileCols', [[2, '2 kolumner'], [1, '1 kolumn']], c.mobileCols)}
      <h3>Rumsflikar</h3>${AC.sectionPills('roomTabs', [['visa', 'Visa'], ['dolj', 'Dölj']], c.roomTabs)}
      <h3>Bottenbar</h3>${AC.sectionPills('navStyle', [['ikoner', 'Ikoner'], ['etiketter', 'Etiketter'], ['kompakt', 'Kompakt']], c.navStyle)}
      <h3>Smarta förslag</h3>${AC.sectionPills('smartTips', [['visa', 'Visa'], ['dolj', 'Dölj']], c.smartTips)}
    </section>`;
  };

  AC.tabBackup = () => {
    const c = AC.cfg;
    const tabRows = ACNorm.allow.tabKeys
      .map((id) => {
        const namn = { belysning: 'Belysning', klimat: 'Klimat', media: 'Media', energi: 'Energi', vader: 'Väder', rutiner: 'Rutiner' }[id];
        const on = !c.hiddenTabs.includes(id);
        return `<label class="cu-vxl">${esc(namn)}<input type="checkbox" data-a="toggleTab" data-v="${id}" ${on ? 'checked' : ''}></label>`;
      })
      .join('');
    return `<section class="cu-sek"><h2>Flikar i bottenbaren</h2>${tabRows}<small style="color:var(--dim);font-size:11px">Hem och System är alltid synliga.</small></section>
    <section class="cu-sek"><h2>Säkerhetskopia</h2>
      <div class="cu-rad">
        <button type="button" class="cu-btn cu-btn-prim" data-a="copy">Kopiera JSON</button>
        <button type="button" class="cu-btn" data-a="import-open">Importera JSON</button>
      </div>
      <div class="cu-rad">
        <button type="button" class="cu-btn cu-btn-warn" data-a="reset-all">Återställ allt till standard</button>
      </div>
    </section>`;
  };

  AC.previewBlock = () => {
    const lbl = AC.previewOpen ? 'Dölj' : 'Förhandsvisning ▾';
    return `<button type="button" class="cu-prev-toggle" data-a="prev-toggle">${esc(lbl)}</button>
      <div class="cu-prev-panel ${AC.previewOpen ? '' : 'stangd'}" data-cu="preview">${AC.previewHtml()}</div>`;
  };

  AC.shell = () => {
    const tabs = [
      ['utseende', 'Utseende'],
      ['diagram', 'Diagram & mätare'],
      ['kort', 'Kort & layout'],
      ['backup', 'Flikar & backup'],
    ];
    return `<style>${AC.css()}</style>
    <div class="cu-app ha-chrome-off" id="cu-app">
      <header class="cu-hdr">
        <button type="button" class="cu-meny" data-a="meny" aria-label="Meny">≡</button>
        <span class="cu-tit">Anpassa Aura</span>
        <button type="button" class="cu-btn" data-a="hem">‹ Hem</button>
      </header>
      <nav class="cu-tabs">${tabs.map(([id, l]) => `<button type="button" data-a="tab" data-v="${id}" class="${AC.tab === id ? 'på' : ''}">${esc(l)}</button>`).join('')}</nav>
      <div class="cu-layout">
        <div class="cu-col-preview">${AC.previewBlock()}</div>
        <div class="cu-col-settings">
          <div class="cu-tabpanel ${AC.tab === 'utseende' ? 'på' : ''}" data-cu-panel="utseende">${AC.tabUtseende()}</div>
          <div class="cu-tabpanel ${AC.tab === 'diagram' ? 'på' : ''}" data-cu-panel="diagram">${AC.tabDiagram()}</div>
          <div class="cu-tabpanel ${AC.tab === 'kort' ? 'på' : ''}" data-cu-panel="kort">${AC.tabKort()}</div>
          <div class="cu-tabpanel ${AC.tab === 'backup' ? 'på' : ''}" data-cu-panel="backup">${AC.tabBackup()}</div>
        </div>
      </div>
      <div class="cu-modal-bg" data-cu="import-modal">
        <motion.div class="cu-modal"><h3 style="margin:0 0 10px">Importera JSON</h3><textarea data-cu="import-txt" placeholder='{"radius":"mjuk",...}'></textarea>
          <motion.div class="cu-rad" style="margin-top:10px"><button type="button" class="cu-btn cu-btn-prim" data-a="import-do">Importera</button><button type="button" class="cu-btn" data-a="import-cancel">Avbryt</button></motion.div>
        </motion.div>
      </div>
    </div>`
      .replace(/<motion\.div/g, '<div')
      .replace(/<\/motion\.div>/g, '</div>')
      .replace(/<CustomerReplace>\s*/, '');
  };

  AC.haChrome = {
    header: null,
    _host: null,
    _view: null,
    _klar: false,
    init() {
      if (AC.haChrome._klar) return;
      AC.haChrome._klar = true;
      const synk = () => AC.haChrome.sync();
      window.addEventListener('location-changed', synk);
      window.addEventListener('popstate', synk);
      AC.haChrome._mo = new MutationObserver(() => synk());
      AC.haChrome._mo.observe(document.body, { childList: true, subtree: true });
    },
    llRoot() {
      const ha = document.querySelector('home-assistant');
      const stega = (root, d) => {
        if (!root || d > 14) return null;
        const hr = root.querySelector && root.querySelector('hui-root');
        if (hr && hr.shadowRoot) return hr.shadowRoot;
        const barn = root.querySelectorAll ? root.querySelectorAll('*') : [];
        for (let i = 0; i < barn.length; i++) {
          if (barn[i].shadowRoot) {
            const r = stega(barn[i].shadowRoot, d + 1);
            if (r) return r;
          }
        }
        return null;
      };
      return ha && ha.shadowRoot ? stega(ha.shadowRoot, 0) : null;
    },
    redigera(ll) {
      if (/[?&]edit(?:=1|=true)?(?:&|$)/i.test(location.search)) return true;
      try {
        const host = ll && ll.host;
        if (host && (host.hasAttribute('edit-mode') || host.editMode)) return true;
        const ha = document.querySelector('home-assistant');
        const hr = ha && ha.shadowRoot && ha.shadowRoot.querySelector('hui-root');
        if (hr && (hr.hasAttribute('edit-mode') || hr.editMode)) return true;
      } catch (e) {}
      return false;
    },
    auraSynlig(ll) {
      if (!ll || !ll.host) return false;
      const hr = ll.host;
      for (const el of AC.kort) {
        if (!el.isConnected) continue;
        const r = el.getBoundingClientRect();
        if (r.height <= 0 || r.width <= 0) continue;
        let n = el;
        for (let d = 0; d < 48 && n; d++) {
          if (n === hr) return true;
          const root = n.getRootNode && n.getRootNode();
          n = root && root.host ? root.host : n.parentElement || n.parentNode;
        }
      }
      return false;
    },
    dolj(ll) {
      if (!ll || !ll.host) return;
      const h = ll.querySelector('.header') || ll.querySelector('app-header');
      if (h && AC.haChrome.header !== h) {
        AC.haChrome.aterstall();
        h.dataset.auraHdrGomd = '1';
        h.style.setProperty('display', 'none', 'important');
        AC.haChrome.header = h;
      } else if (!h && !AC.haChrome.header) AC.haChrome.aterstall();
      const host = ll.host;
      AC.haChrome._host = host;
      host.dataset.auraLlGap = '1';
      host.style.setProperty('--header-height', '0px');
      const view = ll.querySelector('#view');
      AC.haChrome._view = view;
      if (view) {
        view.dataset.auraLlGap = '1';
        view.style.setProperty('padding-top', '0px', 'important');
        view.style.setProperty('margin-top', '0px', 'important');
        view.style.setProperty('min-height', '100vh');
      }
    },
    aterstall() {
      const h = AC.haChrome.header;
      if (h && h.isConnected) {
        h.style.removeProperty('display');
        delete h.dataset.auraHdrGomd;
      }
      AC.haChrome.header = null;
      const host = AC.haChrome._host;
      if (host && host.isConnected) {
        host.style.removeProperty('--header-height');
        delete host.dataset.auraLlGap;
      }
      AC.haChrome._host = null;
      const view = AC.haChrome._view;
      if (view && view.isConnected) {
        view.style.removeProperty('padding-top');
        view.style.removeProperty('margin-top');
        view.style.removeProperty('min-height');
        delete view.dataset.auraLlGap;
      }
      AC.haChrome._view = null;
    },
    sync() {
      const ll = AC.haChrome.llRoot();
      const synlig = AC.haChrome.auraSynlig(ll);
      const edit = AC.haChrome.redigera(ll);
      if (synlig && ll && !edit) AC.haChrome.dolj(ll);
      else AC.haChrome.aterstall();
      const pa = synlig && !edit;
      AC.kort.forEach((el) => {
        const r = AC.rot(el);
        if (r) r.classList.toggle('ha-chrome-off', pa);
      });
    },
  };

  AC.bindTouch = (root) => {
    if (!root || root._cuTouch) return;
    root._cuTouch = true;
    ['touchstart', 'touchend', 'touchcancel'].forEach((ev) => {
      root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    });
  };

  AC.mount = (el) => {
    const sr = el.shadowRoot;
    if (!sr) return;
    if (el._cuVer !== VER) {
      el._cuVer = VER;
      sr.innerHTML = AC.shell();
      const app = sr.querySelector('#cu-app');
      AC.bindTouch(app);
      app.addEventListener('click', (ev) => AC.klick(ev, el));
      app.addEventListener('change', (ev) => AC.change(ev));
      app.addEventListener('input', (ev) => AC.input(ev));
    }
  };

  AC.patchPreview = (el) => {
    const box = AC.rot(el)?.querySelector('[data-cu="preview"]');
    if (box) box.innerHTML = AC.previewHtml();
    const btn = AC.rot(el)?.querySelector('.cu-prev-toggle');
    if (btn) btn.textContent = AC.previewOpen ? 'Dölj' : 'Förhandsvisning ▾';
    const panel = AC.rot(el)?.querySelector('.cu-prev-panel');
    if (panel) panel.classList.toggle('stangd', !AC.previewOpen);
  };

  AC.patch = (el) => {
    try {
      AC.tab = localStorage.getItem(CU_TAB_KEY) || 'utseende';
      AC.previewOpen = localStorage.getItem(CU_PREV_KEY) !== '0';
    } catch (e) {}
    AC.mount(el);
    const app = AC.rot(el);
    if (!app) return;
    AC.applyStudioTheme(app);
    AC.patchPreview(el);
  };

  AC.patchAll = () => AC.kort.forEach((el) => AC.patch(el));

  AC.klick = (ev, el) => {
    const t = ev.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a;
    if (a === 'meny') return AC.hameny(el);
    if (a === 'hem') return AC.hemNav();
    if (a === 'prev-toggle') {
      AC.previewOpen = !AC.previewOpen;
      try {
        localStorage.setItem(CU_PREV_KEY, AC.previewOpen ? '1' : '0');
      } catch (e) {}
      AC.patchPreview(el);
      return;
    }
    if (a === 'tab') {
      AC.tab = t.dataset.v || 'utseende';
      try {
        localStorage.setItem(CU_TAB_KEY, AC.tab);
      } catch (e) {}
      el._cuVer = '';
      AC.mount(el);
      AC.patch(el);
      return;
    }
    if (a === 'reset-all') {
      if (!confirm('Återställa allt till standard?')) return;
      AC.cfg = ACNorm.write(ACNorm.defaults());
      AC.toast('Återställt till standard');
      el._cuVer = '';
      AC.mount(el);
      AC.patch(el);
      return;
    }
    if (a === 'set') {
      const k = t.dataset.k;
      let v = t.dataset.v;
      if (k === 'motorMode') {
        AC.sharedThemeWrite(v);
        AC.patch(el);
        AC.persist();
        return;
      }
      if (k === 'mobileCols') v = +v;
      if (Object.prototype.hasOwnProperty.call(AC.cfg, k)) {
        AC.cfg[k] = k === 'mobileCols' ? +v : v;
        AC.persist();
      }
      return;
    }
    if (a === 'accent') {
      AC.cfg.accent = t.dataset.v || null;
      AC.persist();
      return;
    }
    if (a === 'accent-pick') {
      AC.rot(el).querySelector('[data-a="accent-custom"]')?.click();
      return;
    }
    if (a === 'copy') {
      const txt = JSON.stringify(AC.cfg, null, 2);
      navigator.clipboard?.writeText(txt).then(() => AC.toast('JSON kopierad')).catch(() => AC.toast(txt.slice(0, 80) + '…'));
      return;
    }
    if (a === 'import-open') {
      AC.rot(el).querySelector('[data-cu="import-modal"]')?.classList.add('syns');
      return;
    }
    if (a === 'import-cancel') {
      AC.rot(el).querySelector('[data-cu="import-modal"]')?.classList.remove('syns');
      return;
    }
    if (a === 'import-do') {
      const ta = AC.rot(el).querySelector('[data-cu="import-txt"]');
      try {
        AC.cfg = ACNorm.normalize(JSON.parse(ta.value || '{}'));
        AC.persist();
        AC.toast('Importerat');
        AC.rot(el).querySelector('[data-cu="import-modal"]')?.classList.remove('syns');
      } catch (e) {
        AC.toast('Ogiltig JSON');
      }
      return;
    }
  };

  AC.change = (ev) => {
    const t = ev.target;
    if (t.dataset?.a === 'toggleTab') {
      const id = t.dataset.v;
      const set = new Set(AC.cfg.hiddenTabs || []);
      if (t.checked) set.delete(id);
      else set.add(id);
      AC.cfg.hiddenTabs = [...set];
      AC.persist();
    }
  };

  AC.input = (ev) => {
    const t = ev.target;
    if (t.dataset?.a === 'accent-custom') {
      AC.cfg.accent = t.value;
      AC.persist();
    }
  };

  AC._cleanup = () => {
    try {
      AC.haChrome._mo?.disconnect();
      AC.haChrome.aterstall();
    } catch (e) {}
  };

  AC.render = function (el, hass, vars) {
    AC.hass = hass;
    AC.vars = vars || {};
    AC.cfg = ACNorm.read();
    AC.kort.add(el);
    AC.haChrome.init();
    clearTimeout(el._cuT);
    el._cuT = setTimeout(() => {
      AC.patch(el);
      AC.haChrome.sync();
    }, 0);
  };
}