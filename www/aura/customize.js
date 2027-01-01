/* ═══════════════════════════════════════════════════════════════════════════
   AURA 2 · Anpassa (Customize Studio)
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
      roomTabs: 'visa',
      navStyle: 'ikoner',
      smartTips: 'visa',
      hiddenTabs: [],
    };
  },
  allow: {
    radius: ['skarp', 'normal', 'mjuk', 'rund'],
    cardStyle: ['standard', 'platt', 'skugga', 'glas'],
    border: ['standard', 'av', 'tydlig'],
    density: ['kompakt', 'normal', 'luftig'],
    mobileCols: [1, 2],
    heroStyle: ['full', 'kompakt', 'dold'],
    lightStyle: ['standard', 'slider', 'kompakt'],
    thermostatStyle: ['standard', 'kompakt'],
    roomTabs: ['visa', 'dolj'],
    navStyle: ['ikoner', 'etiketter', 'kompakt'],
    smartTips: ['visa', 'dolj'],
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
    o.radius = ACNorm.pick(raw.radius, ACNorm.allow.radius, d.radius);
    o.cardStyle = ACNorm.pick(raw.cardStyle, ACNorm.allow.cardStyle, d.cardStyle);
    o.border = ACNorm.pick(raw.border, ACNorm.allow.border, d.border);
    o.density = ACNorm.pick(raw.density, ACNorm.allow.density, d.density);
    o.mobileCols = ACNorm.pick(+raw.mobileCols, ACNorm.allow.mobileCols, d.mobileCols);
    o.heroStyle = ACNorm.pick(raw.heroStyle, ACNorm.allow.heroStyle, d.heroStyle);
    o.lightStyle = ACNorm.pick(raw.lightStyle, ACNorm.allow.lightStyle, d.lightStyle);
    o.thermostatStyle = ACNorm.pick(raw.thermostatStyle, ACNorm.allow.thermostatStyle, d.thermostatStyle);
    o.roomTabs = ACNorm.pick(raw.roomTabs, ACNorm.allow.roomTabs, d.roomTabs);
    o.navStyle = ACNorm.pick(raw.navStyle, ACNorm.allow.navStyle, d.navStyle);
    o.smartTips = ACNorm.pick(raw.smartTips, ACNorm.allow.smartTips, d.smartTips);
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

const VER = '1.0.0';
const SHARED_THEME_KEY = 'aura_shared_theme_v1';
const MOTOR_THEMES = [
  ['ljus', 'Ljus', 'Kräm & brons'],
  ['mork', 'Mörk', 'Marin & indigo'],
  ['noir', 'Noir', 'Svart & champagne'],
  ['glas', 'Glas', 'Frostat glas'],
  ['linne', 'Linne', 'Ljust & salvia'],
  ['aurora', 'Aurora', 'Norrsken'],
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
  const AC = (window.AuraCustomize = { v: VER, kort: new Set(), hass: null, vars: {}, cfg: ACNorm.read(), motorMode: 'ljus' });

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

  AC.motorModeRead = () => {
    const sh = AC.sharedThemeRead();
    const m = sh && sh.mode ? String(sh.mode) : 'ljus';
    return MOTOR_THEMES.some((t) => t[0] === m) ? m : 'ljus';
  };

  AC.persist = () => {
    AC.cfg = ACNorm.write(AC.cfg);
    AC.kort.forEach((el) => {
      el._cuVer = '';
      AC.mount(el);
      AC.patch(el);
    });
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

  AC.previewVars = () => {
    const c = AC.cfg;
    const rad = { skarp: 10, normal: 20, mjuk: 26, rund: 32 }[c.radius] || 20;
    let acc = '#B07D3A';
    let acc2 = '#D9B072';
    if (c.accent && ACNorm.HEX.test(c.accent)) {
      acc = c.accent;
      acc2 = c.accent;
    } else {
      const th = AC.motorMode || 'ljus';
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
    return `--pv-r:${rad}px;--pv-acc:${acc};--pv-acc2:${acc2};`;
  };

  AC.previewHtml = () => {
    const st = AC.previewVars();
    const ls = AC.cfg.lightStyle === 'slider';
    return `<div class="cu-prev" style="${st}">
      <div class="cu-prev-hero ${AC.cfg.heroStyle}"><b>Hemma</b><small>21,0° · 2 lampor</small></div>
      <div class="cu-prev-grid cols-${AC.cfg.mobileCols}">
        <div class="cu-prev-tile on">${ik('mdi:lightbulb-on-outline', 16)}<span>Lampa 1</span>${ls ? '<i class="cu-prev-bar" style="--w:70%"></i>' : ''}</div>
        <div class="cu-prev-tile">${ik('mdi:lightbulb-outline', 16)}<span>Lampa 2</span></div>
      </div>
      <div class="cu-prev-term ${AC.cfg.thermostatStyle}">${ik('mdi:thermostat', 14)}<span>21,5°</span><em>− +</em></div>
      <motion.div class="cu-prev-nav ${AC.cfg.navStyle}"><i></i><i></i><i class="pa"></i><i></i></motion.div>
    </div>`.replace('<motion.div', '<div').replace('</motion.div>', '</div>');
  };

  AC.css = () => `
:host, .cu-app { --bg:#F4F1EC; --card:#FFFDF9; --tx:#1E1A15; --dim:rgba(30,26,21,.55); --acc:#6B9E78; --kant:rgba(30,26,21,.08);
  font-family:Manrope,system-ui,sans-serif; color:var(--tx); }
.cu-app.mork { --bg:#12141A; --card:#1C1F28; --tx:#F2F2F6; --dim:rgba(242,242,246,.55); --kant:rgba(255,255,255,.08); }
* { box-sizing:border-box; }
.cu-app { min-height:100dvh; background:var(--bg); }
.cu-app.ha-chrome-off .cu-main { padding-top:calc(env(safe-area-inset-top, 0px) + 2px); }
.cu-hdr { display:flex; flex-wrap:wrap; align-items:center; gap:8px; padding:10px 14px 8px; border-bottom:1px solid var(--kant); position:sticky; top:0; z-index:20; background:color-mix(in srgb, var(--bg) 92%, transparent); backdrop-filter:blur(12px); }
.cu-meny, .cu-btn { border:1px solid var(--kant); background:var(--card); color:inherit; border-radius:14px; font:inherit; font-weight:700; cursor:pointer; min-height:42px; padding:0 14px; }
.cu-meny { width:44px; padding:0; font-size:22px; }
.cu-tit { flex:1; font-size:17px; font-weight:800; min-width:140px; }
.cu-main { max-width:480px; margin:0 auto; padding:12px 14px calc(24px + env(safe-area-inset-bottom)); display:flex; flex-direction:column; gap:12px; }
.cu-sticky { position:sticky; top:calc(env(safe-area-inset-top, 0px) + 56px); z-index:15; }
.cu-sek { background:var(--card); border-radius:20px; padding:14px; border:1px solid var(--kant); box-shadow:0 2px 14px rgba(0,0,0,.05); }
.cu-sek h2 { margin:0 0 10px; font-size:13px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; color:var(--dim); }
.cu-pills { display:flex; flex-wrap:wrap; gap:6px; }
.cu-pills button { border:1px solid var(--kant); background:var(--bg); border-radius:999px; padding:8px 12px; font-size:12px; font-weight:800; color:var(--dim); cursor:pointer; font-family:inherit; }
.cu-pills button.på { background:color-mix(in srgb, var(--acc) 18%, var(--card)); color:var(--acc); border-color:color-mix(in srgb, var(--acc) 35%, transparent); }
.cu-farg { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
.cu-swatch { width:36px; height:36px; border-radius:50%; border:2px solid var(--kant); cursor:pointer; position:relative; }
.cu-swatch.på { outline:2px solid var(--acc); outline-offset:2px; }
.cu-swatch.std { background:linear-gradient(135deg, #ddd, #bbb); }
.cu-color-inp { width:44px; height:36px; border:0; padding:0; background:none; cursor:pointer; }
.cu-vxl { display:flex; align-items:center; justify-content:space-between; padding:10px 0; border-top:1px solid var(--kant); font-weight:700; font-size:14px; }
.cu-vxl:first-of-type { border-top:0; }
.cu-vxl input { width:48px; height:28px; accent-color:var(--acc); }
.cu-rad { display:flex; flex-wrap:wrap; gap:8px; margin-top:8px; }
.cu-rad .cu-btn-prim { background:var(--acc); color:#fff; border:0; flex:1; }
#cu-toast { position:fixed; bottom:calc(16px + env(safe-area-inset-bottom)); left:50%; transform:translateX(-50%) translateY(120%); background:#1A1A1E; color:#fff; padding:12px 20px; border-radius:14px; font-weight:700; z-index:9999; opacity:0; transition:.3s; }
#cu-toast.syns { transform:translateX(-50%) translateY(0); opacity:1; }
.cu-modal-bg { position:fixed; inset:0; z-index:50; background:rgba(0,0,0,.4); display:none; align-items:flex-end; justify-content:center; padding:16px; }
.cu-modal-bg.syns { display:flex; }
.cu-modal { background:var(--card); border-radius:22px 22px 18px 18px; padding:16px; width:min(420px,100%); max-height:70dvh; overflow:auto; }
.cu-modal textarea { width:100%; min-height:120px; border-radius:12px; border:1px solid var(--kant); padding:10px; font-family:ui-monospace,monospace; font-size:12px; }
.cu-prev { border-radius:var(--pv-r, 20px); padding:12px; background:linear-gradient(165deg, color-mix(in srgb, var(--pv-acc) 8%, var(--card)), var(--card)); border:1px solid var(--kant); }
.cu-prev-hero { border-radius:calc(var(--pv-r, 20px) - 4px); min-height:72px; padding:12px; color:#fff; background:linear-gradient(135deg, var(--pv-acc2), var(--pv-acc)); margin-bottom:10px; display:flex; flex-direction:column; justify-content:flex-end; gap:4px; }
.cu-prev-hero.kompakt { min-height:48px; }
.cu-prev-hero.dold { min-height:24px; opacity:.35; }
.cu-prev-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:8px; margin-bottom:10px; }
.cu-prev-grid.cols-1 { grid-template-columns:1fr; }
.cu-prev-tile { border-radius:14px; padding:10px; background:var(--bg); border:1px solid var(--kant); font-size:11px; font-weight:800; display:flex; flex-direction:column; gap:6px; align-items:flex-start; }
.cu-prev-tile.on { box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--pv-acc) 45%, transparent); }
.cu-prev-bar { display:block; height:4px; width:100%; border-radius:2px; background:var(--kant); position:relative; }
.cu-prev-bar::after { content:''; position:absolute; left:0; top:0; bottom:0; width:var(--w,50%); background:var(--pv-acc); border-radius:2px; }
.cu-prev-term { display:inline-flex; align-items:center; gap:8px; padding:8px 12px; border-radius:999px; background:var(--bg); font-weight:800; font-size:12px; margin-bottom:10px; }
.cu-prev-term.kompakt { padding:5px 10px; font-size:11px; }
.cu-prev-nav { display:flex; gap:8px; justify-content:center; padding:8px; border-radius:16px; background:var(--bg); }
.cu-prev-nav i { width:28px; height:28px; border-radius:10px; background:var(--kant); }
.cu-prev-nav i.pa { background:var(--pv-acc); }
.cu-prev-nav.etiketter { gap:10px; }
.cu-prev-nav.kompakt i { width:22px; height:22px; }
`;

  AC.sectionPills = (key, labels, cur) =>
    `<div class="cu-pills" data-cu="${key}">${labels
      .map(([v, l]) => `<button type="button" data-a="set" data-k="${key}" data-v="${v}" class="${String(cur) === String(v) ? 'på' : ''}">${esc(l)}</button>`)
      .join('')}</div>`;

  AC.shell = () => {
    const c = AC.cfg;
    const mode = AC.motorMode;
    const tabRows = ACNorm.allow.tabKeys
      .map((id) => {
        const namn = { belysning: 'Belysning', klimat: 'Klimat', media: 'Media', energi: 'Energi', vader: 'Väder', rutiner: 'Rutiner' }[id];
        const on = !c.hiddenTabs.includes(id);
        return `<label class="cu-vxl">${esc(namn)}<input type="checkbox" data-a="tab" data-v="${id}" ${on ? 'checked' : ''}></label>`;
      })
      .join('');
    return `<style>${AC.css()}</style>
    <div class="cu-app ha-chrome-off" id="cu-app">
      <header class="cu-hdr">
        <button type="button" class="cu-meny" data-a="meny" aria-label="Meny">≡</button>
        <span class="cu-tit">Anpassa Aura <small style="opacity:.5">v${VER}</small></span>
        <button type="button" class="cu-btn" data-a="hem">‹ Hem</button>
        <button type="button" class="cu-btn" data-a="reset" title="Återställ">Återställ</button>
      </header>
      <main class="cu-main">
        <motion.div class="cu-sticky" data-cu="preview">${AC.previewHtml()}</motion.div>
        <section class="cu-sek"><h2>Tema &amp; färg</h2>
          ${AC.sectionPills('motorMode', MOTOR_THEMES.map((t) => [t[0], `${t[1]}`]), mode)}
          <p style="font-size:12px;color:var(--dim);margin:10px 0 8px">Accentfärg</p>
          <motion.div class="cu-farg" data-cu="accent">${SWATCHES.map(([hex, namn]) => {
            const på = (!hex && !c.accent) || (hex && c.accent && hex.toLowerCase() === c.accent.toLowerCase());
            return hex
              ? `<button type="button" class="cu-swatch ${på ? 'på' : ''}" data-a="accent" data-v="${hex}" title="${esc(namn)}" style="background:${hex}"></button>`
              : `<button type="button" class="cu-swatch std ${på ? 'på' : ''}" data-a="accent" data-v="" title="${esc(namn)}"></button>`;
          }).join('')}<input type="color" class="cu-color-inp" data-a="accent-custom" value="${c.accent && ACNorm.HEX.test(c.accent) ? c.accent : '#A67B48'}"></motion.div>
        </section>
        <section class="cu-sek"><h2>Kort &amp; ytor</h2>
          <p style="font-size:12px;color:var(--dim);margin:0 0 6px">Hörnradie</p>
          ${AC.sectionPills('radius', [
            ['skarp', 'Skarp'],
            ['normal', 'Normal'],
            ['mjuk', 'Mjuk'],
            ['rund', 'Rund'],
          ], c.radius)}
          <p style="font-size:12px;color:var(--dim);margin:12px 0 6px">Kortstil</p>
          ${AC.sectionPills('cardStyle', [
            ['standard', 'Standard'],
            ['platt', 'Platt'],
            ['skugga', 'Skugga'],
            ['glas', 'Glas'],
          ], c.cardStyle)}
          <p style="font-size:12px;color:var(--dim);margin:12px 0 6px">Kantlinje</p>
          ${AC.sectionPills('border', [
            ['standard', 'Standard'],
            ['av', 'Av'],
            ['tydlig', 'Tydlig'],
          ], c.border)}
          <p style="font-size:12px;color:var(--dim);margin:12px 0 6px">Täthet</p>
          ${AC.sectionPills('density', [
            ['kompakt', 'Kompakt'],
            ['normal', 'Normal'],
            ['luftig', 'Luftig'],
          ], c.density)}
        </section>
        <section class="cu-sek"><h2>Komponenter &amp; layout</h2>
          ${AC.sectionPills('mobileCols', [
            [2, '2 kolumner'],
            [1, '1 kolumn'],
          ], c.mobileCols)}
          <p style="font-size:12px;color:var(--dim);margin:12px 0 6px">Hero-kort</p>
          ${AC.sectionPills('heroStyle', [
            ['full', 'Full'],
            ['kompakt', 'Kompakt'],
            ['dold', 'Dold'],
          ], c.heroStyle)}
          <p style="font-size:12px;color:var(--dim);margin:12px 0 6px">Lampkort</p>
          ${AC.sectionPills('lightStyle', [
            ['standard', 'Standard'],
            ['slider', 'Slider'],
            ['kompakt', 'Kompakt'],
          ], c.lightStyle)}
          <p style="font-size:12px;color:var(--dim);margin:12px 0 6px">Termostat</p>
          ${AC.sectionPills('thermostatStyle', [
            ['standard', 'Standard'],
            ['kompakt', 'Kompakt'],
          ], c.thermostatStyle)}
          <p style="font-size:12px;color:var(--dim);margin:12px 0 6px">Rumsflikar</p>
          ${AC.sectionPills('roomTabs', [
            ['visa', 'Visa'],
            ['dolj', 'Dölj'],
          ], c.roomTabs)}
          <p style="font-size:12px;color:var(--dim);margin:12px 0 6px">Bottenbar</p>
          ${AC.sectionPills('navStyle', [
            ['ikoner', 'Ikoner'],
            ['etiketter', 'Etiketter'],
            ['kompakt', 'Kompakt'],
          ], c.navStyle)}
          <p style="font-size:12px;color:var(--dim);margin:12px 0 6px">Smarta förslag</p>
          ${AC.sectionPills('smartTips', [
            ['visa', 'Visa'],
            ['dolj', 'Dölj'],
          ], c.smartTips)}
        </section>
        <section class="cu-sek"><h2>Flikar i bottenbaren</h2>${tabRows}<small style="color:var(--dim);font-size:11px">Hem och System är alltid synliga.</small></section>
        <section class="cu-sek"><h2>Säkerhetskopia</h2>
          <div class="cu-rad">
            <button type="button" class="cu-btn cu-btn-prim" data-a="copy">Kopiera JSON</button>
            <button type="button" class="cu-btn" data-a="import-open">Importera JSON</button>
            <button type="button" class="cu-btn" data-a="reset-all">Återställ allt</button>
          </motion.div>
        </section>
      </main>
      <div class="cu-modal-bg" data-cu="import-modal"><span.modal"></span>
        <div class="cu-modal"><h3 style="margin:0 0 10px">Importera JSON</h3><textarea data-cu="import-txt" placeholder='{"radius":"mjuk",...}'></textarea>
          <div class="cu-rad" style="margin-top:10px"><button type="button" class="cu-btn cu-btn-prim" data-a="import-do">Importera</button><button type="button" class="cu-btn" data-a="import-cancel">Avbryt</button></div>
        </div>
      </motion.div>
    </div>`.replace(/<motion\.div/g, '<div').replace(/<\/motion\.div>/g, '</div>').replace(/<span\.modal"><\/span>/, '');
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
    dolj(ll) {
      if (!ll || !ll.host) return;
      const h = ll.querySelector('.header') || ll.querySelector('app-header');
      if (h && AC.haChrome.header !== h) {
        AC.haChrome.aterstall();
        h.dataset.auraHdrGomd = '1';
        h.style.setProperty('display', 'none', 'important');
        AC.haChrome.header = h;
      }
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
      const view = AC.haChrome._view;
      if (view && view.isConnected) {
        view.style.removeProperty('padding-top');
        view.style.removeProperty('margin-top');
        view.style.removeProperty('min-height');
        delete view.dataset.auraLlGap;
      }
      AC.haChrome._host = null;
      AC.haChrome._view = null;
    },
    sync() {
      const ll = AC.haChrome.llRoot();
      const synlig = [...AC.kort].some((el) => {
        if (!el.isConnected) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      if (synlig && ll) AC.haChrome.dolj(ll);
      else AC.haChrome.aterstall();
      AC.kort.forEach((el) => {
        const r = AC.rot(el);
        if (r) r.classList.toggle('ha-chrome-off', synlig);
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
  };

  AC.patch = (el) => {
    AC.motorMode = AC.motorModeRead();
    AC.mount(el);
    const app = AC.rot(el);
    if (!app) return;
    app.classList.toggle('mork', /mork|noir|glas|aurora/.test(AC.motorMode));
    AC.patchPreview(el);
  };

  AC.patchAll = () => AC.kort.forEach((el) => AC.patch(el));

  AC.klick = (ev, el) => {
    const t = ev.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a;
    if (a === 'meny') return AC.hameny(el);
    if (a === 'hem') return AC.hemNav();
    if (a === 'reset' || a === 'reset-all') {
      if (a === 'reset' && !confirm('Återställa alla anpassningar till standard?')) return;
      if (a === 'reset-all' && !confirm('Återställa allt till standard?')) return;
      AC.cfg = ACNorm.write(ACNorm.defaults());
      AC.toast('Återställt till standard');
      AC.persist();
      AC.mount(el);
      el._cuVer = '';
      AC.mount(el);
      AC.patch(el);
      return;
    }
    if (a === 'set') {
      const k = t.dataset.k;
      let v = t.dataset.v;
      if (k === 'motorMode') {
        AC.motorMode = v;
        AC.sharedThemeWrite(v);
        AC.patch(el);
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
        el._cuVer = '';
        AC.mount(el);
        AC.patch(el);
      } catch (e) {
        AC.toast('Ogiltig JSON');
      }
      return;
    }
  };

  AC.change = (ev) => {
    const t = ev.target;
    if (t.dataset?.a === 'tab') {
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
    AC.motorMode = AC.motorModeRead();
    AC.kort.add(el);
    AC.haChrome.init();
    clearTimeout(el._cuT);
    el._cuT = setTimeout(() => {
      AC.patch(el);
      AC.haChrome.sync();
    }, 0);
  };
}