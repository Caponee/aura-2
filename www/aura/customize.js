/* ═══════════════════════════════════════════════════════════════════════════
   AURA 2 · Anpassa (Customize Studio) v3
   Mount: custom:button-card → window.AuraCustomize.render(el, hass, vars)
   ═══════════════════════════════════════════════════════════════════════════ */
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

/* Anpassa Studio v3 — Aura 2 design system (shadow DOM) */
const VER = '3.0.1';
const SHARED_THEME_KEY = 'aura_shared_theme_v1';
const CU_TAB_KEY = 'cu_studio_tab_v1';
const CU_PREV_KEY = 'cu_preview_open_v1';
const THEME_CARDS = [
  ['ljus', 'Ljus', 'Kräm & brons', '#F2EDE5', '#B07D3A'],
  ['mork', 'Mörk', 'Marin & indigo', '#151933', '#7568FF'],
  ['noir', 'Noir', 'Svart & champagne', '#16130F', '#D4AF7A'],
  ['glas', 'Glas', 'Foto & frostat glas', '#3A3029', '#F3D7A4'],
  ['linne', 'Linne', 'Ljust & salvia', '#F1F3EC', '#6F8F6A'],
  ['aurora', 'Aurora', 'Norrsken & glas', '#1A2448', '#8FE3CF'],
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
const UI_TAB_MAP = { belysning: 'ljus', klimat: 'varme', media: 'media', energi: 'energi', vader: 'vader', rutiner: 'hushall' };
const NAV_ROWS = [
  ['hem', 'Hem'],
  ['ljus', 'Ljus', 'belysning'],
  ['varme', 'Värme', 'klimat'],
  ['media', 'Media', 'media'],
  ['energi', 'Energi', 'energi'],
  ['vader', 'Väder', 'vader'],
  ['hushall', 'Hushåll', 'rutiner'],
  ['system', 'System'],
];
const NAVIK = {
  hem: { f: 'M4.5 10.6 12 4.5l7.5 6.1V19a1.6 1.6 0 0 1-1.6 1.6H14.6v-5.2H9.4v5.2H6.1A1.6 1.6 0 0 1 4.5 19z', l: 'M3.2 11.6 12 4.4l8.8 7.2M4.5 10.6V19a1.6 1.6 0 0 0 1.6 1.6h3.3v-5.2h5.2v5.2h3.3a1.6 1.6 0 0 0 1.6-1.6v-8.4' },
  ljus: { f: 'M12 3.2a6.2 6.2 0 0 0-3.7 11.2c.6.5 1 1.2 1 2v.3h5.4v-.3c0-.8.4-1.5 1-2A6.2 6.2 0 0 0 12 3.2z', l: 'M12 3.2a6.2 6.2 0 0 0-3.7 11.2c.6.5 1 1.2 1 2v.3h5.4v-.3c0-.8.4-1.5 1-2A6.2 6.2 0 0 0 12 3.2zM9.6 19.5h4.8M10.6 22h2.8' },
  varme: { f: 'M10 14.6V5.4a2 2 0 1 1 4 0v9.2a4.1 4.1 0 1 1-4 0z', l: 'M10 14.6V5.4a2 2 0 1 1 4 0v9.2a4.1 4.1 0 1 1-4 0zM12 10.2v7.6M16.8 6.5h2M16.8 9.5h1.6' },
  media: { f: 'M7 16a2.6 2.6 0 1 0 0 5.2A2.6 2.6 0 0 0 7 16zM17 14a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z', l: 'M9.6 18.6V6.3l10-2.2v12.5M9.6 9.6l10-2.2M7 16a2.6 2.6 0 1 0 0 5.2A2.6 2.6 0 0 0 7 16zM17 14a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z' },
  energi: { f: 'M13.2 2.8 5 13.6h6.2l-1.4 7.6 8.2-10.8h-6.2z', l: 'M13.2 2.8 5 13.6h6.2l-1.4 7.6 8.2-10.8h-6.2z' },
  vader: { f: 'M7.4 19.6h9.8a3.9 3.9 0 0 0 .5-7.8 5 5 0 0 0-9.7 1.1 3.4 3.4 0 0 0-.6 6.7z', l: 'M7.4 19.6h9.8a3.9 3.9 0 0 0 .5-7.8 5 5 0 0 0-9.7 1.1 3.4 3.4 0 0 0-.6 6.7zM8.6 3.4v1.2M3.9 5.4l.9.9M2.6 9.8h1.2M5.9 10.4A3.3 3.3 0 0 1 11 6.6' },
  hushall: { f: 'M5 9.4h11v4.8a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z', l: 'M5 9.4h11v4.8a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11.2h1.4a2.5 2.5 0 0 1 0 5H15.3M8.2 3.4c0 1.1.9 1.1.9 2.1s-.9 1.1-.9 2.1M12 3.4c0 1.1.9 1.1.9 2.1s-.9 1.1-.9 2.1M4 21.4h13' },
  system: { f: 'M15 4.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zM9 14.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z', l: 'M3.8 7h8.8M17.4 7h2.8M3.8 17h2.8M11.4 17h8.8M15 4.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zM9 14.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z' },
};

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
    prev: { lights: [true, false], bri: [78, 0] },
  });

  const esc = (t) =>
    String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ik = (i, px = 20) =>
    `<ha-icon icon="${esc(i)}" style="--mdc-icon-size:${px}px;width:${px}px;height:${px}px;display:inline-flex;flex:none"></ha-icon>`;
  const kh = (ikon, titel, hoger = '') =>
    `<div class="kh"><div class="kh-t"><span class="kh-ik">${ik(ikon, 17)}</span>${esc(titel)}</div>${hoger}</div>`;
  const nik = (id) => {
    const x = NAVIK[id];
    if (!x) return '';
    return `<svg class="nik" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="nik-f" d="${x.f}" stroke="none" fill="currentColor"/><path d="${x.l}"/></svg>`;
  };

  AC.temaKlass = (t) => (t === 'noir' ? 'mork noir' : t === 'glas' ? 'mork noir glas' : t === 'aurora' ? 'mork noir glas aurora' : t === 'linne' ? 'ljus linne' : t);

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
      ['aurora', 'aurora'], ['linne', 'linne'], ['glas', 'glas'], ['glass', 'glas'], ['noir', 'noir'],
      ['mörk', 'mork'], ['mork', 'mork'], ['dark', 'mork'], ['ljus', 'ljus'], ['light', 'ljus'],
    ];
    for (const [needle, id] of pairs) if (v.includes(needle)) return id;
    return null;
  };

  AC.storedMotorMode = () => {
    const sh = AC.sharedThemeRead();
    const m = sh && sh.mode ? String(sh.mode) : '';
    return THEME_CARDS.some((t) => t[0] === m) ? m : '';
  };

  AC.themePillActive = () => AC.storedMotorMode() || AC.motorModeFromVars() || '';

  AC.effectiveMotorMode = () => AC.themePillActive() || AC.motorModeFromVars() || 'ljus';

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
      const map = {
        ljus: ['#B07D3A', '#D9B072'], mork: ['#7568FF', '#A69EFF'], noir: ['#D4AF7A', '#F0D9AE'],
        glas: ['#F3D7A4', '#FFF1D6'], linne: ['#6F8F6A', '#A9C49B'], aurora: ['#8FE3CF', '#D3FFF3'],
      };
      const p = map[AC.effectiveMotorMode()] || map.ljus;
      acc = p[0];
      acc2 = p[1];
    }
    return { acc, acc2, ink: AC.hexInk(acc2) };
  };

  AC.gaugeBarBg = () => {
    const gc = AC.cfg.gaugeColor;
    if (gc === 'status') return 'linear-gradient(90deg, var(--ok), color-mix(in srgb, var(--varn) 55%, var(--ok)), var(--fel))';
    if (gc === 'neutral') return 'color-mix(in srgb, var(--dim) 42%, var(--yta3))';
    return 'linear-gradient(90deg, var(--acc2), var(--acc))';
  };

  AC.applyAuraRoot = (app) => {
    if (!app) return;
    app.className = `cu-app aura ha-chrome-off ${AC.temaKlass(AC.effectiveMotorMode())}`;
    const rad = { skarp: '10px', normal: '20px', mjuk: '26px', rund: '32px' }[AC.cfg.radius] || '20px';
    app.style.setProperty('--r', rad);
    const pair = AC.accentPair();
    if (AC.cfg.accent && ACNorm.HEX.test(AC.cfg.accent)) {
      app.style.setProperty('--acc', pair.acc);
      app.style.setProperty('--acc2', pair.acc2);
      app.style.setProperty('--acc-ink', pair.ink);
    } else {
      app.style.removeProperty('--acc');
      app.style.removeProperty('--acc2');
      app.style.removeProperty('--acc-ink');
    }
  };

  AC.prevAttrs = () => {
    const c = AC.cfg;
    const d = ACNorm.defaults();
    const attrs = [];
    const add = (k, v, def) => { if (v != null && String(v) !== String(def)) attrs.push(`${k}="${esc(v)}"`); };
    add('data-ui-card', c.cardStyle, d.cardStyle);
    add('data-ui-border', c.border, d.border);
    add('data-ui-density', c.density, d.density);
    add('data-ui-hero', c.heroStyle, d.heroStyle);
    add('data-ui-light', c.lightStyle, d.lightStyle);
    add('data-ui-therm', c.thermostatStyle, d.thermostatStyle);
    add('data-ui-switch', c.switchStyle, d.switchStyle);
    add('data-ui-scene', c.sceneStyle, d.sceneStyle);
    add('data-ui-energy', c.energyStyle, d.energyStyle);
    add('data-ui-chart-curve', c.chartCurve, d.chartCurve);
    add('data-ui-chart-stroke', c.chartStroke, d.chartStroke);
    add('data-ui-chart-fill', c.chartFill, d.chartFill);
    add('data-ui-chart-grid', c.chartGrid, d.chartGrid);
    add('data-ui-chart-dots', c.chartDots, d.chartDots);
    add('data-ui-gauge-style', c.gaugeStyle, d.gaugeStyle);
    add('data-ui-gauge-color', c.gaugeColor, d.gaugeColor);
    add('data-ui-gauge-scale', c.gaugeScale, d.gaugeScale);
    add('data-ui-nav', c.navStyle, d.navStyle);
    if (c.mobileCols === 1) attrs.push('data-ui-cols="1"');
    return attrs.join(' ');
  };

  AC.syncControls = (el) => {
    const app = AC.rot(el);
    if (!app) return;
    const mode = AC.themePillActive();
    app.querySelectorAll('.tv[data-a="set"][data-k="motorMode"]').forEach((btn) => {
      btn.classList.toggle('pa', btn.dataset.v === mode);
    });
    app.querySelectorAll('[data-a="set"]').forEach((btn) => {
      const k = btn.dataset.k;
      const v = btn.dataset.v;
      if (k === 'motorMode') return;
      if (k === 'mobileCols') btn.classList.toggle('pa', +AC.cfg[k] === +v);
      else if (Object.prototype.hasOwnProperty.call(AC.cfg, k)) btn.classList.toggle('pa', String(AC.cfg[k]) === String(v));
    });
    app.querySelectorAll('[data-a="accent"]').forEach((btn) => {
      const hex = btn.dataset.v;
      const på = (!hex && !AC.cfg.accent) || (hex && AC.cfg.accent && hex.toLowerCase() === AC.cfg.accent.toLowerCase());
      btn.classList.toggle('pa', på);
    });
    const pick = app.querySelector('[data-a="accent-pick"]');
    if (pick) {
      const custom = AC.cfg.accent && !SWATCHES.some(([h]) => h && h.toLowerCase() === String(AC.cfg.accent).toLowerCase());
      pick.classList.toggle('pa', !!custom);
      if (custom && ACNorm.HEX.test(AC.cfg.accent)) pick.style.background = AC.cfg.accent;
    }
    app.querySelectorAll('button[data-a="toggleTab"]').forEach((btn) => {
      btn.classList.toggle('pa', !AC.cfg.hiddenTabs.includes(btn.dataset.v));
    });
    app.querySelectorAll('.cu-studio-tabs .flik').forEach((btn) => {
      btn.classList.toggle('pa', btn.dataset.v === AC.tab);
    });
    AC.applyAuraRoot(app);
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
        try { t.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true })); } catch (e) {}
      });
  };

  AC.hemNav = () => {
    const url = (AC.vars && AC.vars._hem_url) || '/hem-aura2';
    try {
      history.pushState(null, '', url);
      window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
    } catch (e) { location.href = url; }
  };

  AC.rot = (el) => el && el.shadowRoot && el.shadowRoot.querySelector('#cu-app');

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

  AC.navPreviewItems = () => {
    const hide = new Set(AC.cfg.hiddenTabs || []);
    return NAV_ROWS.filter((row) => {
      const key = row[2];
      if (!key) return true;
      return !hide.has(key);
    });
  };

  AC.previewLightTiles = () => {
    const c = AC.cfg;
    const rooms = ['Vardagsrum', 'Kök'];
    const tiles = rooms.map((namn, i) => {
      const on = AC.prev.lights[i];
      const bri = on ? AC.prev.bri[i] : 0;
      const pct = on && bri ? Math.round((bri / 255) * 100) : 0;
      const sub = on ? (pct ? `Tänd · ${pct} %` : 'På') : 'Av';
      const sw =
        c.switchStyle === 'punkt'
          ? `<span class="vxl ${on ? 'pa' : ''}" aria-label="${esc(namn)}"></span>`
          : c.switchStyle === 'varde'
            ? `<span class="vxl ${on ? 'pa' : ''}" aria-label="${on ? 'På' : 'Av'}"></span>`
            : `<button type="button" class="vxl ${on ? 'pa' : ''}" data-a="prev-light" data-i="${i}" aria-label="Växla"></button>`;
      const dim = on && c.lightStyle === 'slider';
      return `<div class="enh ${on ? 'pa' : ''} ${dim ? 'dim' : ''}" data-a="prev-light" data-i="${i}" style="--c:255,190,110;--fyll:${pct}%">
        <div class="enh-topp"><span class="enh-ik">${ik(on ? 'mdi:lightbulb-on-outline' : 'mdi:lightbulb-outline', 18)}</span>${sw}</div>
        <div class="enh-txt"><span class="enh-namn">${esc(namn)}</span><span class="enh-sub">${esc(sub)}</span></div>
        ${dim ? '<div class="enh-bar"><i></i></div>' : ''}
      </div>`;
    }).join('');
    return tiles;
  };

  AC.previewHtml = () => {
    const c = AC.cfg;
    const mode = AC.effectiveMotorMode();
    const heroName = 'Mitt hem';
    const onCount = AC.prev.lights.filter(Boolean).length;
    const heroHidden = c.heroStyle === 'dold';
    const heroCls = c.heroStyle === 'kompakt' ? ' hero-kompakt' : '';
    const lampChip = onCount === 1 ? '1 lampa tänd' : `${onCount} lampor tända`;
    const heroFixed = heroHidden
      ? ''
      : `<div class="kort hero${heroCls}">
      <div class="hero-utan"></div>
      <div class="hero-wm">${ik('mdi:home-variant', 56)}</div>
      <div class="hero-in"><span class="hero-namn">${esc(heroName)}</span><span class="hero-chips">
        <span class="hc">${ik('mdi:thermometer', 13)}21,4° inne</span>
        <span class="hc">${ik('mdi:lightbulb-outline', 13)}${esc(lampChip)}</span>
      </span></div></div>`.replace(/<motion\.div/g, '<div').replace(/<\/motion\.div>/g, '</div>');

    const pts = [
      [8, 54], [34, 48], [58, 50], [82, 42], [106, 44], [130, 36], [154, 38], [178, 28], [202, 30], [238, 20], [272, 24],
    ];
    const chartH = 78;
    const sw = { tunn: 1.6, normal: 2.4, tjock: 3.4 }[c.chartStroke] || 2.4;
    const d = AC.chartLineD(pts, c.chartCurve);
    const gid = 'cu-pg-' + Math.random().toString(36).slice(2, 8);
    const fillClose = ` L272 ${chartH - 6} L8 ${chartH - 6} Z`;
    const fill =
      c.chartFill === 'av' ? ''
        : c.chartFill === 'platt' ? `<path d="${d}${fillClose}" fill="var(--acc)" opacity=".2"/>`
          : `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".42"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient></defs><path d="${d}${fillClose}" fill="url(#${gid})"/>`;
    const grid =
      c.chartGrid === 'av' ? ''
        : `<path class="kl-band" d="M8 32H272M8 52H272" stroke="var(--dim)" stroke-opacity="${c.chartGrid === 'tydligt' ? '.4' : '.22'}" stroke-dasharray="2 4"/>`;
    const vals = pts.map((p) => p[1]);
    const imin = vals.indexOf(Math.min(...vals));
    const imax = vals.indexOf(Math.max(...vals));
    let dots = '';
    if (c.chartDots === 'alla') dots = pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.5" fill="var(--acc)"/>`).join('');
    else if (c.chartDots === 'toppar') dots = `<circle cx="${pts[imin][0]}" cy="${pts[imin][1]}" r="3" fill="#5BA8F0"/><circle cx="${pts[imax][0]}" cy="${pts[imax][1]}" r="3" fill="#E8694A"/>`;

    const gStroke = c.gaugeColor === 'status' ? 'var(--ok)' : c.gaugeColor === 'neutral' ? 'color-mix(in srgb, var(--dim) 70%, transparent)' : 'var(--acc)';
    const gaugeTicks =
      c.gaugeScale === 'pa'
        ? '<motion.div class="cu-gauge-ticks"><span>0</span><span>50</span><span>100</span></motion.div>'.replace(/<motion\.div/g, '<div').replace(/<\/motion\.div>/g, '</div>')
        : '';
    const gauge =
      c.gaugeStyle === 'stapel'
        ? `<span class="kl-gauge-stapel cu-gauge-stapel"><span class="kl-gauge-bar"><i style="width:62%;background:${AC.gaugeBarBg()}"></i></span><b>62 %</b></span>`
        : c.gaugeStyle === 'ring'
          ? `<motion.div class="cu-gauge-box"><svg class="cu-gauge-svg ring" viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="none" stroke="var(--yta3)" stroke-width="5"/><circle cx="32" cy="32" r="22" fill="none" stroke="${gStroke}" stroke-width="5" stroke-dasharray="69 138" transform="rotate(-90 32 32)" stroke-linecap="round"/><text x="32" y="36" text-anchor="middle" font-size="12" font-weight="800" fill="var(--text)">64%</text></svg>${gaugeTicks}</motion.div>`
          : `<motion.div class="cu-gauge-box"><svg class="cu-gauge-svg arc" viewBox="0 0 80 52"><path d="M8 44 A32 32 0 0 1 72 44" fill="none" stroke="var(--yta3)" stroke-width="5" stroke-linecap="round"/><path d="M8 44 A32 32 0 0 1 72 44" fill="none" stroke="${gStroke}" stroke-width="5" stroke-dasharray="50.3 100.5" stroke-linecap="round"/><text x="40" y="40" text-anchor="middle" font-size="11" font-weight="800" fill="var(--text)">64%</text></svg>${gaugeTicks}</motion.div>`;
    const gaugeHtml = gauge.replace(/<motion\.div/g, '<div').replace(/<\/motion\.div>/g, '</div>');

    const navItems = AC.navPreviewItems();
    const nav = `<nav class="nav cu-prev-nav">${navItems
      .map((row, idx) => {
        const id = row[0];
        const lbl = row[1];
        const pa = id === 'hem' ? ' pa' : '';
        return `<button type="button" class="navk${pa}" aria-hidden="true">${nik(id)}<span>${esc(lbl)}</span></button>`;
      })
      .join('')}</nav>`;

    const enheter = AC.previewLightTiles();
    const gridCols = c.mobileCols === 1 ? ' style="grid-template-columns:1fr"' : '';

    return `<div class="cu-phone-frame">
      <p class="cu-phone-lbl">FÖRHANDSVISNING · LIVE</p>
      <div class="cu-phone-bezel">
        <div class="aura cu-prev-aura ${AC.temaKlass(mode)}" ${AC.prevAttrs()}>
          <div class="bg"></div>
          <div class="cu-prev-scroll">
            ${heroFixed}
            <div class="kort">
              ${kh('mdi:lightbulb-group-outline', 'Belysning')}
              <div class="enheter"${gridCols}>${enheter}</div>
            </div>
            <div class="kort klimat">
              ${kh('mdi:thermostat', 'Klimat', '<span class="pill acc">21,5°</span>')}
              <div class="vmkort rm-term">
                <div class="vp-rad"><b class="vp-tal">21,5°</b><span class="vp-sp"></span><span class="vp-steg">− / +</span></div>
              </div>
              <svg class="kl-graf ui-chart-svg" viewBox="0 0 280 78" preserveAspectRatio="none">${fill}${grid}<path d="${d}" fill="none" stroke="var(--acc)" stroke-width="${sw}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>${dots}</svg>
              <div class="matare kl-mm">${gaugeHtml}</div>
            </div>
            ${nav}
          </div>
        </div>
      </div>
    </div>`;
  };

  AC.css = () => `
:host { display:block; }
#cu-app, #cu-app *, #cu-app *::before, #cu-app *::after { box-sizing: border-box; }
.cu-app.aura { --ease:cubic-bezier(.22,1,.36,1); --fjader:cubic-bezier(.34,1.56,.64,1); --gap:14px; --inset:var(--yta2); --text2:var(--dim); --lin2:var(--kant);
  font-family:Manrope,system-ui,sans-serif; color:var(--text); min-height:100dvh; position:relative; letter-spacing:-.01em; }
.cu-app.aura { --pill-act-bg:linear-gradient(135deg, var(--acc2), var(--acc) 62%); --pill-act-fg:var(--acc-ink); }
.cu-app.aura.ljus { --bg:#ECE6DD; --yta:#FBF9F5; --yta2:#F2EDE5; --yta3:#E7E0D5; --text:#1E1A15; --dim:rgba(30,26,21,.56); --svag:rgba(30,26,21,.34);
  --kant:rgba(60,45,25,.07); --acc:#B07D3A; --acc2:#D9B072; --acc-ink:#fff; --tog:#DDD5C9; --ok:#3E9A62; --varn:#C68A1A; --fel:#D0503F; --info:#3B7DD8;
  --skugga:0 1px 2px rgba(60,40,10,.05), 0 20px 44px -26px rgba(80,55,20,.35); }
.cu-app.aura.mork { --bg:#080A15; --yta:#111427; --yta2:#181C34; --yta3:#222744; --text:#EEF0FF; --dim:rgba(238,240,255,.58); --svag:rgba(238,240,255,.34);
  --kant:rgba(255,255,255,.06); --acc:#7568FF; --acc2:#A69EFF; --acc-ink:#fff; --tog:rgba(255,255,255,.14); --ok:#4ADE80; --varn:#FBBF24; --fel:#FB7185; --info:#60A5FA;
  --skugga:inset 0 1px 0 rgba(255,255,255,.04), 0 24px 50px -28px rgba(0,0,0,.9); }
.cu-app.aura.noir { --bg:#0D0B09; --yta:#1B1815; --yta2:#25211D; --yta3:#332E28; --text:#F7F1E8; --dim:rgba(247,241,232,.68); --svag:rgba(247,241,232,.46);
  --kant:rgba(255,236,210,.12); --acc:#D4AF7A; --acc2:#F0D9AE; --acc-ink:#1B150D; --tog:rgba(255,236,210,.14); --ok:#7CC9A0; --varn:#E8B85C; --fel:#E3806F; }
.cu-app.aura.glas { --bg:#07080A; --yta:rgba(255,255,255,.075); --yta2:rgba(255,255,255,.09); --yta3:rgba(255,255,255,.14); --text:#FFFFFF; --dim:rgba(255,255,255,.7);
  --kant:rgba(255,255,255,.14); --acc:#F3D7A4; --acc2:#FFF1D6; --acc-ink:#1D150A; --tog:rgba(255,255,255,.2); }
.cu-app.aura.linne { --bg:#E9ECE4; --yta:#FBFCF8; --yta2:#F0F3EB; --yta3:#E2E7DA; --text:#1B211C; --dim:rgba(27,33,28,.58);
  --kant:rgba(40,62,40,.08); --acc:#6F8F6A; --acc2:#A9C49B; --acc-ink:#fff; --tog:#D5DCCD; }
.cu-app.aura.aurora { --acc:#8FE3CF; --acc2:#D3FFF3; --acc-ink:#062B24; --kant:rgba(200,255,240,.14); }
.cu-app > .bg { position:fixed; inset:0; z-index:0; pointer-events:none; background:var(--bg); overflow:hidden; }
.cu-app.mork .bg::before { content:''; position:absolute; width:70vmax; height:70vmax; left:-20vmax; top:-30vmax; border-radius:50%; filter:blur(90px);
  background:radial-gradient(circle, color-mix(in srgb, var(--acc) 45%, transparent), transparent 60%); opacity:.45; }
.cu-app.ljus .bg::before { content:''; position:absolute; inset:-20%; background:radial-gradient(60% 50% at 15% 0%, #F7F2EA, transparent 60%), radial-gradient(50% 50% at 100% 100%, #E2D6C4, transparent 60%); }
.cu-app.glas .bg::before { content:''; position:absolute; inset:-40px; background:radial-gradient(70% 60% at 30% 20%, #5A4632, #14100C 70%); filter:blur(50px) brightness(.4); }
.cu-app.aurora .bg::before { content:''; position:absolute; inset:-20%; background:radial-gradient(38% 42% at 22% 28%, #18A88E, transparent 62%), radial-gradient(42% 48% at 78% 22%, #6A47D6, transparent 62%), #04060D; filter:blur(40px); opacity:.85; }
.cu-studio { position:relative; z-index:1; }
.cu-app.ha-chrome-off .cu-studio { padding-top:calc(env(safe-area-inset-top, 0px) + 2px); }
.cu-hdr { display:flex; flex-wrap:nowrap; align-items:center; gap:10px; padding:10px 14px 10px; border-bottom:1px solid var(--kant);
  background:color-mix(in srgb, var(--bg) 92%, transparent); backdrop-filter:blur(14px); }
.chip { display:inline-flex; align-items:center; justify-content:center; border:1px solid var(--kant); background:var(--yta); box-shadow:var(--skugga); font:inherit; }
.chip.ha-meny { width:40px; height:40px; min-height:40px; padding:0; border-radius:50%; font-size:20px; font-weight:800; flex:none; }
.cu-hdr-tit { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
.cu-ey { font-size:11px; font-weight:800; letter-spacing:.14em; color:var(--dim); text-transform:uppercase; }
.cu-hdr-tit b { font-size:20px; font-weight:800; letter-spacing:-.02em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.1; }
.cu-hem { flex:none; height:40px; padding:0 14px; border-radius:999px; font-size:13px; font-weight:800; background:var(--yta); box-shadow:var(--skugga); border:1px solid var(--kant); }
.cu-studio-tabs { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:3px; padding:4px; margin:12px 14px 0; border-radius:999px; background:var(--yta2); box-shadow:var(--skugga); border:1px solid var(--kant); }
.cu-studio-tabs .flik, .cu-studio-tabs .cu-tab { padding:9px 2px; border-radius:999px; font-size:11px; font-weight:800; color:var(--text2); background:transparent; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; border:0; }
.cu-studio-tabs .flik.pa, .cu-studio-tabs .cu-tab.on { background:var(--acc); color:var(--acc-ink); box-shadow:inset 0 1px 0 rgba(255,255,255,.28), 0 6px 16px -8px color-mix(in srgb, var(--acc) 75%, transparent); }
.cu-layout { display:flex; flex-direction:column; gap:14px; width:100%; max-width:1180px; margin:0 auto; padding:14px 14px calc(22px + env(safe-area-inset-bottom)); }
.cu-col-settings { flex:1; min-width:0; display:flex; flex-direction:column; gap:14px; }
.cu-col-preview { width:100%; }
.cu-prev-toggle { border:0; background:transparent; color:var(--text); font:inherit; font-weight:800; font-size:14px; padding:6px 2px 10px; cursor:pointer; width:100%; text-align:left; }
.cu-prev-panel { display:block; }
.cu-prev-panel.stangd { display:none; }
@media (max-width:959px) { .cu-prev-toggle { display:block; } }
@media (min-width:960px) {
  .cu-layout { flex-direction:row; align-items:flex-start; }
  .cu-col-settings { order:1; }
  .cu-col-preview { order:2; width:380px; flex:none; position:sticky; top:calc(env(safe-area-inset-top, 0px) + 108px); max-height:calc(100dvh - 120px); overflow:auto; }
  .cu-prev-toggle { display:none !important; }
  .cu-prev-panel.stangd { display:block !important; }
}
.cu-kort { margin:0; }
.cu-seg { display:flex; gap:3px; padding:3px; border-radius:999px; background:var(--inset); margin-top:8px; }
.cu-seg button { flex:1; min-width:0; border:0; border-radius:999px; padding:8px 6px; font:inherit; font-size:11.5px; font-weight:800; color:var(--dim); background:transparent; cursor:pointer; }
.cu-seg button.pa { background:linear-gradient(135deg, var(--acc2), var(--acc) 62%); color:var(--acc-ink); box-shadow:inset 0 1px 0 rgba(255,255,255,.32), 0 6px 14px -8px color-mix(in srgb, var(--acc) 75%, transparent); }
.cu-sub { margin:14px 0 0; font-size:12px; font-weight:800; color:var(--dim); }
.temaval { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; margin-top:8px; }
.tv { padding:8px 6px; border-radius:16px; background:var(--yta2); text-align:center; box-shadow:inset 0 0 0 1.5px transparent; min-width:0; cursor:pointer; font:inherit; color:inherit; }
.tv.pa { box-shadow:inset 0 0 0 1.5px var(--acc); }
.tv-p { display:block; height:30px; border-radius:10px; margin-bottom:6px; background:linear-gradient(135deg, var(--a) 56%, var(--b) 56%); box-shadow:inset 0 0 0 1px rgba(128,128,128,.25); }
.tv b { display:block; font-size:12.5px; font-weight:800; } .tv small { display:block; font-size:10.5px; color:var(--dim); font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.cu-farg { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:8px; }
.cu-swatch { width:36px; height:36px; border-radius:50%; border:2px solid var(--kant); cursor:pointer; position:relative; padding:0; flex:none; }
.cu-swatch.på { box-shadow:inset 0 0 0 2px var(--yta), 0 0 0 2px var(--acc); }
.cu-swatch.std { background:linear-gradient(135deg, #e8e4dc, #c9c2b8); }
.cu-swatch.pick { background:conic-gradient(from 120deg, #f66, #fd6, #6f6, #6ff, #66f, #f6f, #f66); }
.cu-swatch.pick::after { content:'◐'; position:absolute; inset:0; display:grid; place-items:center; font-size:15px; color:#fff; text-shadow:0 1px 2px rgba(0,0,0,.35); }
.cu-color-hid { position:absolute; width:1px; height:1px; opacity:0; pointer-events:none; }
.cu-vxl { display:flex; align-items:center; justify-content:space-between; padding:10px 2px; border-top:1px solid var(--kant); font-weight:700; font-size:14px; }
.cu-vxl:first-of-type { border-top:0; }
.cu-flik-vxl { width:44px; height:24px; background:var(--yta3); box-shadow:inset 0 1px 2px rgba(0,0,0,.18); }
.cu-flik-vxl::after { width:18px; height:18px; top:3px; left:3px; }
.cu-flik-vxl.pa { background:linear-gradient(135deg, var(--acc2), var(--acc) 70%); }
.cu-flik-vxl.pa::after { transform:translateX(20px); }
.cu-rad { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
.cu-rad .knapp.prim { flex:1; }
#cu-toast { position:fixed; bottom:calc(16px + env(safe-area-inset-bottom)); left:50%; transform:translateX(-50%) translateY(120%); background:#1A1A1E; color:#fff; padding:12px 20px; border-radius:14px; font-weight:700; z-index:9999; opacity:0; transition:.3s; }
#cu-toast.syns { transform:translateX(-50%) translateY(0); opacity:1; }
.cu-modal-bg { position:fixed; inset:0; z-index:50; background:rgba(0,0,0,.62); display:none; align-items:flex-end; justify-content:center; padding:16px; }
.cu-modal-bg.syns { display:flex; }
.cu-modal { background:var(--yta); border-radius:22px 22px 18px 18px; padding:16px; width:min(420px,100%); max-height:70dvh; overflow:auto; border:1px solid var(--lin2); box-shadow:0 20px 60px rgba(0,0,0,.55); }
.cu-modal textarea { width:100%; min-height:120px; border-radius:12px; border:1px solid var(--kant); padding:10px; font-family:ui-monospace,monospace; font-size:12px; background:var(--yta2); color:var(--text); }
.cu-tabpanel { display:none; } .cu-tabpanel.på { display:flex; flex-direction:column; gap:14px; }
.cu-phone-lbl { margin:0 0 10px; font-size:11px; font-weight:800; letter-spacing:.1em; text-transform:uppercase; color:var(--dim); }
.cu-phone-bezel { border-radius:28px; padding:10px; background:var(--yta2); border:1px solid var(--kant); box-shadow:var(--skugga); }
.cu-prev-aura { --gap:8px; --r:18px; border-radius:22px; overflow:hidden; position:relative; isolation:isolate; min-height:420px; }
.cu-prev-aura > .bg { position:absolute; inset:0; z-index:0; pointer-events:none; background:var(--bg); overflow:hidden; }
.cu-prev-aura > :not(.bg) { position:relative; z-index:1; }
.cu-prev-scroll { padding:8px 8px 62px; min-height:400px; }
.cu-prev-aura .kort { padding:12px; border-radius:var(--r); }
.cu-prev-aura .hero { min-height:108px !important; margin-bottom:8px; padding:0; color:#fff; border:0; overflow:hidden; }
.cu-prev-aura .hero.hero-kompakt { min-height:72px !important; }
.cu-prev-aura .hero-namn { font-size:18px !important; }
.cu-prev-aura .hc { font-size:10px; padding:5px 8px; gap:4px; }
.cu-prev-aura .enheter { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:8px; grid-auto-rows:minmax(76px, auto); }
.cu-prev-aura .enh { border-radius:16px; background:var(--yta2); padding:10px; position:relative; cursor:pointer; }
.cu-prev-aura .enh.pa { background:linear-gradient(160deg, color-mix(in srgb, rgb(var(--c)) 18%, var(--yta)), var(--yta2) 75%); }
.cu-prev-aura .enh-topp { display:flex; justify-content:space-between; align-items:flex-start; }
.cu-prev-aura .enh-ik { display:grid; place-items:center; }
.cu-prev-aura .enh-namn { display:block; font-size:11px; font-weight:800; } .cu-prev-aura .enh-sub { display:block; font-size:10px; color:var(--dim); font-weight:700; }
.cu-prev-aura .enh-bar { position:absolute; left:10px; right:10px; bottom:8px; height:4px; border-radius:2px; background:var(--yta3); }
.cu-prev-aura .enh-bar i { display:block; height:100%; width:var(--fyll,0%); background:var(--acc); border-radius:2px; }
.cu-prev-aura .vxl { width:32px; height:18px; } .cu-prev-aura .vxl::after { width:14px; height:14px; } .cu-prev-aura .vxl.pa::after { transform:translateX(14px); }
.cu-prev-aura .kl-graf { width:100%; height:78px; display:block; margin-top:8px; }
.cu-prev-aura .matare { margin-top:10px; display:flex; align-items:center; justify-content:center; gap:10px; flex-wrap:wrap; }
.cu-prev-aura .cu-gauge-box { display:flex; flex-direction:column; align-items:center; gap:6px; }
.cu-prev-aura .cu-gauge-svg { display:block; }
.cu-prev-aura .cu-gauge-ticks { display:flex; justify-content:space-between; width:72px; font-size:8px; font-weight:800; color:var(--dim); letter-spacing:-.02em; }
.cu-prev-aura .cu-gauge-stapel { gap:8px; }
.cu-prev-aura .cu-gauge-stapel .kl-gauge-bar { width:100%; min-width:120px; height:8px; border-radius:4px; background:var(--yta3); position:relative; display:block; }
.cu-prev-aura .cu-gauge-stapel .kl-gauge-bar > i { position:absolute; left:0; top:0; bottom:0; border-radius:4px; }
.cu-prev-aura .vp-rad { display:flex; align-items:center; gap:8px; font-weight:800; }
.cu-prev-aura .vp-sp { flex:1; height:5px; border-radius:999px; background:linear-gradient(90deg, #5BA8F0, var(--acc), #E8694A); max-width:120px; }
.cu-prev-aura .nav.cu-prev-nav { position:absolute; left:6px; right:6px; bottom:6px; height:52px; flex-direction:row; justify-content:space-around; padding:0 4px; border-radius:20px;
  background:color-mix(in srgb, var(--yta) 88%, transparent); border:1px solid var(--kant); backdrop-filter:blur(20px); display:flex; align-items:center; z-index:5; }
.cu-prev-aura .navk { width:38px; height:42px; border-radius:14px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:1px; color:var(--svag); border:0; background:transparent; padding:0; }
.cu-prev-aura .navk.pa { color:var(--acc); background:var(--yta2); box-shadow:var(--skugga); }
.cu-prev-aura .navk span { font-size:7.5px; font-weight:800; display:none; }
.cu-prev-aura[data-ui-nav="etiketter"] .navk span { display:inline !important; }
.cu-prev-aura[data-ui-nav="kompakt"] .navk { width:32px; height:36px; }
.cu-prev-aura .nik { width:18px; height:18px; }
.cu-prev-aura .hero-utan { position:absolute; inset:0; z-index:0; background:radial-gradient(80% 90% at 85% 0%, color-mix(in srgb, var(--acc) 70%, #2A2621), #1B1815 75%); }
.cu-prev-aura .hero-wm { position:absolute; right:14px; top:50%; transform:translateY(-50%); width:56px; height:56px; opacity:.08; pointer-events:none; z-index:0; display:grid; place-items:center; color:#fff; }
.cu-prev-aura .hero-wm ha-icon { --mdc-icon-size:56px !important; width:56px !important; height:56px !important; }
.cu-prev-aura .hero-in { position:absolute; inset:0; z-index:2; padding:12px; display:flex; flex-direction:column; justify-content:flex-end; gap:8px; }
.cu-prev-aura .hero-chips { display:flex; flex-wrap:wrap; gap:6px; }
.cu-prev-aura .hero::after { content:''; position:absolute; inset:0; background:linear-gradient(180deg, transparent 30%, rgba(0,0,0,.55)); pointer-events:none; }
.kort { position:relative; background:var(--yta); border-radius:var(--r); padding:16px; box-shadow:var(--skugga); border:1px solid var(--kant); }
.kh { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
.kh-t { display:flex; align-items:center; gap:10px; font-size:11.5px; font-weight:800; letter-spacing:.09em; text-transform:uppercase; color:var(--dim); }
.kh-ik { width:32px; height:32px; flex:none; border-radius:50%; display:grid; place-items:center; background:linear-gradient(150deg, color-mix(in srgb, var(--yta2) 85%, #fff 15%), var(--yta2)); box-shadow:inset 0 1px 0 rgba(255,255,255,.08), 0 0 0 1px var(--kant); }
.kh-ik ha-icon { --mdc-icon-size:15px !important; width:15px !important; height:15px !important; }
.pill { display:inline-flex; align-items:center; gap:6px; padding:5px 10px; border-radius:999px; font-size:11px; font-weight:800; background:var(--yta2); color:var(--dim); }
.pill.acc { background:color-mix(in srgb, var(--acc) 15%, transparent); color:var(--acc); }
.knapp { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:10px 16px; border-radius:999px; font-weight:800; font-size:13px; background:var(--yta2); border:1px solid var(--kant); cursor:pointer; font:inherit; }
.knapp.prim { background:linear-gradient(135deg, var(--acc2), var(--acc) 62%); color:var(--acc-ink); border:0; box-shadow:0 10px 24px -10px color-mix(in srgb, var(--acc) 85%, transparent); }
.knapp.warn { color:var(--fel); border-color:color-mix(in srgb, var(--fel) 35%, var(--kant)); background:transparent; }
.vxl { position:relative; flex:none; width:44px; height:26px; border-radius:999px; background:var(--tog); box-shadow:inset 0 1px 3px rgba(0,0,0,.28); border:0; padding:0; }
.vxl::after { content:''; position:absolute; top:3px; left:3px; width:20px; height:20px; border-radius:999px; background:#fff; box-shadow:0 2px 6px rgba(0,0,0,.3); transition:transform .45s var(--fjader); }
.vxl.pa { background:linear-gradient(135deg, var(--acc2), var(--acc) 70%); }
.vxl.pa::after { transform:translateX(18px); }
.cu-app[data-ui-density="kompakt"] .cu-kort { padding:12px 14px; }
.cu-prev-aura[data-ui-card="platt"] .kort { box-shadow:none; background:var(--yta2); }
.cu-prev-aura[data-ui-card="skugga"] .kort { box-shadow:0 14px 40px -20px rgba(0,0,0,.22), var(--skugga); }
.cu-prev-aura[data-ui-border="av"] .kort { border-color:transparent; }
.cu-prev-aura[data-ui-light="rader"] .enheter { grid-template-columns:1fr !important; }
.cu-prev-aura[data-ui-light="rader"] .enh { display:grid; grid-template-columns:auto 1fr auto; align-items:center; min-height:48px; }
.cu-prev-aura[data-ui-light="runda"] .enh { text-align:center; }
.cu-prev-aura[data-ui-switch="punkt"] .vxl { width:11px; height:11px; border-radius:50%; min-width:11px; }
.cu-prev-aura[data-ui-switch="punkt"] .vxl::after { display:none; }
.cu-prev-aura[data-ui-switch="punkt"] .vxl.pa { background:var(--ok); box-shadow:0 0 0 3px color-mix(in srgb, var(--ok) 28%, transparent); }
.cu-prev-aura[data-ui-hero="dold"] .hero { display:none !important; }
.cu-prev-aura[data-ui-cols="1"] .enheter { grid-template-columns:1fr !important; }
:where(.cu-app button) { font:inherit; color:inherit; -webkit-tap-highlight-color:transparent; cursor:pointer; }
`;

  AC.seg = (key, labels, cur) =>
    `<div class="cu-seg" data-cu="${key}">${labels
      .map(([v, l]) => `<button type="button" data-a="set" data-k="${key}" data-v="${v}" class="${String(cur) === String(v) ? 'pa' : ''}">${esc(l)}</button>`)
      .join('')}</div>`;

  AC.tabUtseende = () => {
    const c = AC.cfg;
    const mode = AC.themePillActive();
    const tema = `<div class="temaval">${THEME_CARDS.map(([id, n, sub, a, b]) =>
      `<button type="button" class="tv ${mode === id ? 'pa' : ''}" data-a="set" data-k="motorMode" data-v="${id}"><span class="tv-p" style="--a:${a};--b:${b}"></span><b>${esc(n)}</b><small>${esc(sub)}</small></button>`
    ).join('')}</div>`;
    return `<section class="kort cu-kort">${kh('mdi:palette-outline', 'Tema & färg')}
      ${tema}
      <p class="cu-sub">Accentfärg</p>
      <div class="cu-farg">${SWATCHES.map(([hex, namn]) => {
        const på = (!hex && !c.accent) || (hex && c.accent && hex.toLowerCase() === c.accent.toLowerCase());
        return hex
          ? `<button type="button" class="cu-swatch ${på ? 'på' : ''}" data-a="accent" data-v="${hex}" title="${esc(namn)}" style="background:${hex}"></button>`
          : `<button type="button" class="cu-swatch std ${på ? 'på' : ''}" data-a="accent" data-v="" title="${esc(namn)}"></button>`;
      }).join('')}
      <button type="button" class="cu-swatch pick ${c.accent && !SWATCHES.some(([h]) => h && h.toLowerCase() === String(c.accent).toLowerCase()) ? 'på' : ''}" data-a="accent-pick" title="Egen färg"></button>
      <input type="color" class="cu-color-hid" data-a="accent-custom" value="${c.accent && ACNorm.HEX.test(c.accent) ? c.accent : '#A67B48'}">
      </div>
    </section>
    <section class="kort cu-kort">${kh('mdi:card-outline', 'Kort & ytor')}
      <p class="cu-sub">Kortstil</p>${AC.seg('cardStyle', [['standard','Standard'],['platt','Platt'],['skugga','Skugga'],['glas','Glas']], c.cardStyle)}
      <p class="cu-sub">Kantlinje</p>${AC.seg('border', [['standard','Standard'],['av','Av'],['tydlig','Tydlig']], c.border)}
      <p class="cu-sub">Hörnradie</p>${AC.seg('radius', [['skarp','Skarp'],['normal','Normal'],['mjuk','Mjuk'],['rund','Rund']], c.radius)}
      <p class="cu-sub">Täthet</p>${AC.seg('density', [['kompakt','Kompakt'],['normal','Normal'],['luftig','Luftig']], c.density)}
    </section>`;
  };

  AC.tabDiagram = () => {
    const c = AC.cfg;
    return `<section class="kort cu-kort">${kh('mdi:chart-line', 'Diagram')}
      <p class="cu-sub">Kurvtyp</p>${AC.seg('chartCurve', [['mjuk','Mjuk'],['rak','Rak'],['steg','Steg']], c.chartCurve)}
      <p class="cu-sub">Linjetjocklek</p>${AC.seg('chartStroke', [['tunn','Tunn'],['normal','Normal'],['tjock','Tjock']], c.chartStroke)}
      <p class="cu-sub">Ytfyllning</p>${AC.seg('chartFill', [['gradient','Gradient'],['platt','Platt'],['av','Av']], c.chartFill)}
      <p class="cu-sub">Rutnät</p>${AC.seg('chartGrid', [['subtilt','Subtilt'],['av','Av'],['tydligt','Tydligt']], c.chartGrid)}
      <p class="cu-sub">Datapunkter</p>${AC.seg('chartDots', [['av','Av'],['toppar','Toppar'],['alla','Alla']], c.chartDots)}
    </section>
    <section class="kort cu-kort">${kh('mdi:gauge', 'Mätare')}
      <p class="cu-sub">Mätarstil</p>${AC.seg('gaugeStyle', [['bage','Båge'],['ring','Ring'],['stapel','Stapel']], c.gaugeStyle)}
      <p class="cu-sub">Mätarfärg</p>${AC.seg('gaugeColor', [['accent','Accent'],['status','Status'],['neutral','Neutral']], c.gaugeColor)}
      <p class="cu-sub">Skalmarkeringar</p>${AC.seg('gaugeScale', [['pa','På'],['av','Av']], c.gaugeScale)}
    </section>`;
  };

  AC.tabKort = () => {
    const c = AC.cfg;
    return `<section class="kort cu-kort">${kh('mdi:tune-variant', 'Komponenter')}
      <p class="cu-sub">Lampkort</p>${AC.seg('lightStyle', [['standard','Standard'],['slider','Slider'],['rader','Rader'],['runda','Runda']], c.lightStyle)}
      <p class="cu-sub">Brytarstil</p>${AC.seg('switchStyle', [['vipp','Vipp'],['punkt','Punkt'],['varde','Värde']], c.switchStyle)}
      <p class="cu-sub">Termostat</p>${AC.seg('thermostatStyle', [['standard','Standard'],['kompakt','Kompakt'],['linjar','Linjär']], c.thermostatStyle)}
      <p class="cu-sub">Scener</p>${AC.seg('sceneStyle', [['brickor','Brickor'],['chips','Chips'],['rader','Rader']], c.sceneStyle)}
      <p class="cu-sub">Energi & drift</p>${AC.seg('energyStyle', [['standard','Standard'],['kompakt','Kompakt'],['detaljerad','Detaljerad']], c.energyStyle)}
    </section>
    <section class="kort cu-kort">${kh('mdi:view-dashboard-outline', 'Layout & navigering')}
      <p class="cu-sub">Hero-kort</p>${AC.seg('heroStyle', [['full','Full'],['kompakt','Kompakt'],['dold','Dold']], c.heroStyle)}
      <p class="cu-sub">Enheter på mobil</p>${AC.seg('mobileCols', [[2,'2 kol'],[1,'1 kol']], c.mobileCols)}
      <p class="cu-sub">Rumsflikar</p>${AC.seg('roomTabs', [['visa','Visa'],['dolj','Dölj']], c.roomTabs)}
      <p class="cu-sub">Bottenbar</p>${AC.seg('navStyle', [['ikoner','Ikoner'],['etiketter','Etiketter'],['kompakt','Kompakt']], c.navStyle)}
      <p class="cu-sub">Smarta förslag</p>${AC.seg('smartTips', [['visa','Visa'],['dolj','Dölj']], c.smartTips)}
    </section>`;
  };

  AC.tabFlikar = () => {
    const tabRows = ACNorm.allow.tabKeys
      .map((id) => {
        const namn = { belysning: 'Belysning', klimat: 'Klimat', media: 'Media', energi: 'Energi', vader: 'Väder', rutiner: 'Rutiner' }[id];
        const on = !AC.cfg.hiddenTabs.includes(id);
        return `<div class="cu-vxl">${esc(namn)}<button type="button" class="vxl cu-flik-vxl ${on ? 'pa' : ''}" data-a="toggleTab" data-v="${id}" aria-label="${esc(namn)}"></button></div>`;
      })
      .join('');
    return `<section class="kort cu-kort">${kh('mdi:tab', 'Synliga flikar')}
      ${tabRows}
      <p style="margin:10px 0 0;font-size:11px;font-weight:700;color:var(--dim)">Hem och System är alltid synliga i bottenbaren.</p>
    </section>
    <section class="kort cu-kort">${kh('mdi:content-save-outline', 'Säkerhetskopia')}
      <div class="cu-rad">
        <button type="button" class="knapp prim" data-a="copy">Kopiera JSON</button>
        <button type="button" class="knapp" data-a="import-open">Importera JSON</button>
      </div>
      <div class="cu-rad"><button type="button" class="knapp warn" data-a="reset-all">Återställ allt till standard</button></div>
    </section>`;
  };

  AC.previewBlock = () => {
    const lbl = AC.previewOpen ? 'Dölj' : 'Förhandsvisning';
    return `<button type="button" class="cu-prev-toggle" data-a="prev-toggle">${esc(lbl)}</button>
      <div class="cu-prev-panel ${AC.previewOpen ? '' : 'stangd'}" data-cu="preview">${AC.previewHtml()}</div>`;
  };

  AC.shell = () => {
    const tabs = [
      ['utseende', 'Utseende'],
      ['diagram', 'Diagram'],
      ['kort', 'Kort'],
      ['flikar', 'Flikar'],
    ];
    return `<style>${AC.css()}</style>
    <div class="cu-app aura ha-chrome-off" id="cu-app">
      <div class="bg"></div>
      <div class="cu-studio">
        <header class="cu-hdr">
          <button type="button" class="chip ha-meny" data-a="meny" aria-label="Meny">≡</button>
          <div class="cu-hdr-tit"><span class="cu-ey">AURA STUDIO</span><b>Anpassa</b></div>
          <button type="button" class="cu-hem" data-a="hem">‹ Hem</button>
        </header>
        <nav class="flikar cu-studio-tabs" aria-label="Studioflikar">${tabs.map(([id, l]) =>
          `<button type="button" class="flik ${AC.tab === id ? 'pa' : ''}" data-a="tab" data-v="${id}">${esc(l)}</button>`
        ).join('')}</nav>
        <div class="cu-layout">
          <div class="cu-col-preview">${AC.previewBlock()}</div>
          <div class="cu-col-settings">
            <div class="cu-tabpanel ${AC.tab === 'utseende' ? 'på' : ''}" data-cu-panel="utseende">${AC.tabUtseende()}</div>
            <div class="cu-tabpanel ${AC.tab === 'diagram' ? 'på' : ''}" data-cu-panel="diagram">${AC.tabDiagram()}</div>
            <div class="cu-tabpanel ${AC.tab === 'kort' ? 'på' : ''}" data-cu-panel="kort">${AC.tabKort()}</div>
            <div class="cu-tabpanel ${AC.tab === 'flikar' ? 'på' : ''}" data-cu-panel="flikar">${AC.tabFlikar()}</div>
          </div>
        </div>
      </div>
      <div class="cu-modal-bg" data-cu="import-modal">
        <div class="cu-modal"><h3 style="margin:0 0 10px;font-weight:800">Importera JSON</h3><textarea data-cu="import-txt" placeholder='{"radius":"mjuk",...}'></textarea>
          <div class="cu-rad"><button type="button" class="knapp prim" data-a="import-do">Importera</button><button type="button" class="knapp" data-a="import-cancel">Avbryt</button></div>
        </div>
      </div>
    </div>`;
  };

  AC.haChrome = {
    header: null, _host: null, _view: null, _klar: false, _mo: null,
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
      if (h && h.isConnected) { h.style.removeProperty('display'); delete h.dataset.auraHdrGomd; }
      AC.haChrome.header = null;
      const host = AC.haChrome._host;
      if (host && host.isConnected) { host.style.removeProperty('--header-height'); delete host.dataset.auraLlGap; }
      AC.haChrome._host = null;
      const view = AC.haChrome._view;
      if (view && view.isConnected) {
        view.style.removeProperty('padding-top'); view.style.removeProperty('margin-top'); view.style.removeProperty('min-height');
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
      AC.kort.forEach((el) => { const r = AC.rot(el); if (r) r.classList.toggle('ha-chrome-off', pa); });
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
    if (btn) btn.textContent = AC.previewOpen ? 'Dölj' : 'Förhandsvisning';
    const panel = AC.rot(el)?.querySelector('.cu-prev-panel');
    if (panel) panel.classList.toggle('stangd', !AC.previewOpen);
  };

  AC.patch = (el) => {
    try {
      let t = localStorage.getItem(CU_TAB_KEY) || 'utseende';
      if (t === 'backup') t = 'flikar';
      AC.tab = t;
      AC.previewOpen = localStorage.getItem(CU_PREV_KEY) !== '0';
    } catch (e) {}
    AC.mount(el);
    const app = AC.rot(el);
    if (!app) return;
    AC.syncControls(el);
  };

  AC.patchAll = () => AC.kort.forEach((el) => AC.patch(el));

  AC.klick = (ev, el) => {
    const t = ev.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a;
    if (a === 'meny') return AC.hameny(el);
    if (a === 'hem') return AC.hemNav();
    if (a === 'prev-light') {
      const i = +t.dataset.i;
      if (!Number.isNaN(i)) {
        AC.prev.lights[i] = !AC.prev.lights[i];
        if (AC.prev.lights[i] && !AC.prev.bri[i]) AC.prev.bri[i] = 78;
        AC.patchPreview(el);
      }
      return;
    }
    if (a === 'prev-toggle') {
      AC.previewOpen = !AC.previewOpen;
      try { localStorage.setItem(CU_PREV_KEY, AC.previewOpen ? '1' : '0'); } catch (e) {}
      AC.patchPreview(el);
      return;
    }
    if (a === 'tab') {
      AC.tab = t.dataset.v || 'utseende';
      try { localStorage.setItem(CU_TAB_KEY, AC.tab); } catch (e) {}
      el._cuVer = '';
      AC.mount(el);
      AC.patch(el);
      return;
    }
    if (a === 'reset-all') {
      if (!confirm('Återställa allt till standard?')) return;
      AC.cfg = ACNorm.write(ACNorm.defaults());
      AC.prev = { lights: [true, false], bri: [78, 0] };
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
    if (a === 'toggleTab') {
      const id = t.dataset.v;
      const set = new Set(AC.cfg.hiddenTabs || []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      AC.cfg.hiddenTabs = [...set];
      AC.persist();
      return;
    }
    if (a === 'accent') { AC.cfg.accent = t.dataset.v || null; AC.persist(); return; }
    if (a === 'accent-pick') { AC.rot(el).querySelector('[data-a="accent-custom"]')?.click(); return; }
    if (a === 'copy') {
      const txt = JSON.stringify(AC.cfg, null, 2);
      navigator.clipboard?.writeText(txt).then(() => AC.toast('JSON kopierad')).catch(() => AC.toast(txt.slice(0, 80) + '…'));
      return;
    }
    if (a === 'import-open') { AC.rot(el).querySelector('[data-cu="import-modal"]')?.classList.add('syns'); return; }
    if (a === 'import-cancel') { AC.rot(el).querySelector('[data-cu="import-modal"]')?.classList.remove('syns'); return; }
    if (a === 'import-do') {
      const ta = AC.rot(el).querySelector('[data-cu="import-txt"]');
      try {
        AC.cfg = ACNorm.normalize(JSON.parse(ta.value || '{}'));
        AC.persist();
        AC.toast('Importerat');
        AC.rot(el).querySelector('[data-cu="import-modal"]')?.classList.remove('syns');
        el._cuVer = '';
        AC.mount(el);
        AC.patch(el);
      } catch (e) { AC.toast('Ogiltig JSON'); }
      return;
    }
  };

  AC.change = (ev) => {
    const t = ev.target;
    if (t.dataset?.a === 'toggleTab') {
      const id = t.dataset.v;
      const set = new Set(AC.cfg.hiddenTabs || []);
      if (t.checked) set.delete(id); else set.add(id);
      AC.cfg.hiddenTabs = [...set];
      AC.persist();
    }
  };

  AC.input = (ev) => {
    const t = ev.target;
    if (t.dataset?.a === 'accent-custom') { AC.cfg.accent = t.value; AC.persist(); }
  };

  AC._cleanup = () => {
    try { AC.haChrome._mo?.disconnect(); AC.haChrome.aterstall(); } catch (e) {}
  };

  AC.render = function (el, hass, vars) {
    AC.hass = hass;
    AC.vars = vars || {};
    AC.cfg = ACNorm.read();
    AC.kort.add(el);
    AC.haChrome.init();
    clearTimeout(el._cuT);
    el._cuT = setTimeout(() => { AC.patch(el); AC.haChrome.sync(); }, 0);
  };
}
