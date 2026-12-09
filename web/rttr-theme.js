// Look of the original game for the web pages (admin, config, stats, graphs): window frames, wooden background,
// buttons, check boxes and the icons of the wares, buildings and soldiers.
// The images come from the player's own Settlers II files: the game page asks the engine for them
// ("themeimg" command of the programming console) once a game is loaded, and keeps them in this browser
// (localStorage "rttr-theme"). Nothing of the game is shipped with the site. Before that, the pages use colours
// close to the game's (wood, yellow text).
(function (root) {
  'use strict';
  const KEY = 'rttr-theme';
  const VERSION = 2;

  // Order of the engine's enums (GoodType, BuildingType, Job)
  const GOODS = ['Beer', 'Tongs', 'Hammer', 'Axe', 'Saw', 'PickAxe', 'Shovel', 'Crucible', 'RodAndLine', 'Scythe',
    'WaterEmpty', 'Water', 'Cleaver', 'Rollingpin', 'Bow', 'Boat', 'Sword', 'Iron', 'Flour', 'Fish', 'Bread',
    'ShieldRomans', 'Wood', 'Boards', 'Stones', 'ShieldVikings', 'ShieldAfricans', 'Grain', 'Coins', 'Gold', 'IronOre',
    'Coal', 'Meat', 'Ham', 'ShieldJapanese', 'Grapes', 'Wine', 'Skins', 'Leather', 'Armor'];
  const BUILDINGS = ['Headquarters', 'Barracks', 'Guardhouse', 'Skinner', 'Watchtower', 'Vineyard', 'Winery', 'Temple',
    'Tannery', 'Fortress', 'GraniteMine', 'CoalMine', 'IronMine', 'GoldMine', 'LookoutTower', 'LeatherWorks', 'Catapult',
    'Woodcutter', 'Fishery', 'Quarry', 'Forester', 'Slaughterhouse', 'Hunter', 'Brewery', 'Armory', 'Metalworks',
    'Ironsmelter', 'Charburner', 'PigFarm', 'Storehouse', null, 'Mill', 'Bakery', 'Sawmill', 'Mint', 'Well', 'Shipyard',
    'Farm', 'DonkeyBreeder', 'HarborBuilding'];
  const JOBS = ['Helper', 'Woodcutter', 'Fisher', 'Forester', 'Carpenter', 'Stonemason', 'Hunter', 'Farmer', 'Miller',
    'Baker', 'Butcher', 'Miner', 'Brewer', 'PigBreeder', 'DonkeyBreeder', 'IronFounder', 'Minter', 'Metalworker',
    'Armorer', 'Builder', 'Planer', 'Private', 'PrivateFirstClass', 'Sergeant', 'Officer', 'General', 'Geologist',
    'Shipwright', 'Scout', 'PackDonkey', 'BoatCarrier', 'CharBurner', 'Winegrower', 'Vintner', 'TempleServant',
    'Skinner', 'Tanner', 'LeatherWorker'];

  // Images of the game's windows (as IngameWindow and Window::draw3D draw them)
  const UI = {
    tl: 'res resource 36', tr: 'res resource 37', l: 'res resource 38', r: 'res resource 39', b: 'res resource 40',
    wood: 'res resource 41', title: 'res resource 43', bc: 'res resource 45',
    grey: 'res io 1', greyHi: 'res io 0', green: 'res io 7', greenHi: 'res io 6', red: 'res io 3', redHi: 'res io 2',
    check: 'res io 32'
  };
  // Icons: wares, buildings (Romans), jobs; soldiers by rank and coins as in the military windows
  function iconSpecs() {
    const s = {};
    GOODS.forEach((g, i) => { s['ware:' + g] = 'ware ' + i; });
    BUILDINGS.forEach((b, i) => { if (b) s['bld:' + b] = 'nation 0 ' + i; });
    JOBS.forEach((j, i) => { s['job:' + j] = 'job ' + i; });
    for (let r = 0; r < 5; r++) s['rank:' + r] = 'map ' + (2321 + r);
    s['coin'] = 'map 2278';
    return s;
  }

  function read() {
    try {
      const t = JSON.parse(localStorage.getItem(KEY));
      return t && t.v === VERSION ? t : null;
    } catch (e) { return null; }
  }
  function write(t) {
    try { localStorage.setItem(KEY, JSON.stringify(t)); return true; } catch (e) { return false; }
  }

  // RGBA (base64) from the engine -> PNG data URL
  function toDataUrl(w, h, b64) {
    const bin = atob(b64);
    const data = new Uint8ClampedArray(bin.length);
    for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
    return c.toDataURL('image/png');
  }
  function loadImage(url) {
    return new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
  }

  // The frame of a game window as one 9-slice image for CSS border-image: corners, title bar on top, side bars,
  // bottom bar. Returns {url, t, r, b, l} (sizes of the slices in pixels).
  async function composeFrame(img) {
    const I = {};
    for (const k of ['tl', 'tr', 'l', 'r', 'b', 'title', 'bc', 'wood']) I[k] = await loadImage(img[k]);
    const t = Math.max(I.tl.height, I.tr.height, I.title.height);
    const l = Math.max(I.tl.width, I.l.width, I.bc.width);
    const r = Math.max(I.tr.width, I.r.width, I.bc.width);
    const b = Math.max(I.b.height, I.bc.height);
    const M = I.title.width, N = I.l.height;
    const c = document.createElement('canvas');
    c.width = l + M + r; c.height = t + N + b;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const tile = (im, x, y, w, h) => {
      for (let yy = 0; yy < h; yy += im.height)
        for (let xx = 0; xx < w; xx += im.width)
          g.drawImage(im, 0, 0, Math.min(im.width, w - xx), Math.min(im.height, h - yy), x + xx, y + yy,
            Math.min(im.width, w - xx), Math.min(im.height, h - yy));
    };
    const W = c.width, H = c.height;
    // wood between the bars and the content, as in the game where the content starts right at the bars
    tile(I.wood, I.l.width, I.title.height, W - I.l.width - I.r.width, H - I.title.height - I.b.height);
    // bars from corner to corner (the bottom corners are narrower than the top ones)
    tile(I.title, I.tl.width, 0, W - I.tl.width - I.tr.width, I.title.height);
    tile(I.l, 0, I.tl.height, I.l.width, H - I.tl.height - I.bc.height);
    tile(I.r, W - I.r.width, I.tr.height, I.r.width, H - I.tr.height - I.bc.height);
    tile(I.b, I.bc.width, H - I.b.height, W - 2 * I.bc.width, I.b.height);
    g.drawImage(I.tl, 0, 0);
    g.drawImage(I.tr, c.width - I.tr.width, 0);
    g.drawImage(I.bc, 0, c.height - I.bc.height);
    g.drawImage(I.bc, c.width - I.bc.width, c.height - I.bc.height);
    return {url: c.toDataURL('image/png'), t, r, b, l, title: I.title.height};
  }

  // Game page: asks the engine for the images still missing (run = runConsoleCommand). Images of the menus come
  // first, the icons once a game is loaded. Returns true when everything is there.
  let collecting = false;
  async function collect(run) {
    if (collecting) return false;
    const t = read() || {v: VERSION, img: {}, icon: {}};
    if (t.done) return true;
    collecting = true;
    let added = false, missing = 0, waiting = 0;
    try {
      const fetch1 = (spec) => {
        const r = run('themeimg ' + spec);
        if (r && r.ok) return toDataUrl(r.w, r.h, r.data);
        if (r && r.error === 'no_game') waiting++;
        else missing++;
        return null;
      };
      for (const [k, spec] of Object.entries(UI)) {
        if (t.img[k]) continue;
        const u = fetch1(spec);
        if (u) { t.img[k] = u; added = true; }
      }
      if (!t.frame && ['tl', 'tr', 'l', 'r', 'b', 'title', 'bc', 'wood'].every(k => t.img[k])) {
        t.frame = await composeFrame(t.img);
        added = true;
      }
      for (const [k, spec] of Object.entries(iconSpecs())) {
        if (t.icon[k] || (t.absent || []).includes(k)) continue;
        const before = missing;
        const u = fetch1(spec);
        if (u) { t.icon[k] = u; added = true; } else if (missing > before) (t.absent = t.absent || []).push(k);
      }
      // icons that do not exist (addons without their files) are not asked again
      t.done = waiting === 0 && !!t.frame;
      if (added || t.done) {
        // the pieces of the frame are no longer needed once composed
        if (t.frame) for (const k of ['tl', 'tr', 'l', 'r', 'b', 'title', 'bc']) delete t.img[k];
        if (!write(t)) { delete t.icon; t.icon = {}; t.done = false; write(t); }
      }
      return t.done;
    } finally {
      collecting = false;
    }
  }

  // ---- Pages: CSS of the game look
  function css(t) {
    const img = (t && t.img) || {};
    const f = t && t.frame;
    const u = k => img[k] ? 'url(' + img[k] + ')' : 'none';
    const box = 'html.rt section:not(#stats),html.rt .card,html.rt .panel,html.rt details.eco,html.rt .preview,html.rt .waiting';
    let s = ''
      + 'html.rt{color-scheme:dark;--ink:#f8f0a8;--muted:#f8f0a8;--gold:#ffff00;--line:#000;--bg:#2b1b0c;--panel:#5a3c1c;--panel2:#4a2f14;'
      + '--rt-text:#f8f0a8}'
      + 'html.rt body{background:#1c1208 ' + (img.wood ? u('wood') : '') + ';'
      + 'font-family:Verdana,Tahoma,"DejaVu Sans",sans-serif;color:var(--ink);text-shadow:1px 1px 0 #000}'
      + 'html.rt body::before{content:"";position:fixed;inset:0;background:#000a;z-index:-1;pointer-events:none}'
      + 'html.rt h1{color:#ffff00;letter-spacing:0;font-weight:700}'
      + 'html.rt h2,html.rt h3{color:#ffff00}'
      + 'html.rt a,html.rt .link{color:#ffff00}'
      + 'html.rt header{background:transparent;border-bottom:0}'
      // windows: frame of the game windows around a wooden background, the first heading in the title bar
      + box + '{border-radius:0;background:#6b4a26 ' + u('wood') + ';background-clip:padding-box;color:var(--ink);position:relative;'
      + (f ? 'border-style:solid;border-width:' + f.t + 'px ' + f.r + 'px ' + f.b + 'px ' + f.l + 'px;'
        + 'border-image:url(' + f.url + ') ' + f.t + ' ' + f.r + ' ' + f.b + ' ' + f.l + ' repeat;'
        : 'border:3px ridge #a07838;')
      + 'box-shadow:0 0 0 1px #000,3px 4px 0 #0008}'
      + (f ? [':is(section,.card,.panel)>h2:first-child', 'details.eco>summary']
        .map(sel => 'html.rt ' + sel).join(',')
        + '{position:absolute;top:-' + f.t + 'px;left:0;right:0;height:' + f.title + 'px;margin:0;padding:0 28px;'
        + 'display:flex;align-items:center;justify-content:center;gap:8px;font-size:13px;line-height:1;color:#ffff00;'
        + 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
        + 'html.rt details.eco{padding-top:0}html.rt details.eco>summary{list-style:none;cursor:pointer}'
        + 'html.rt details.eco:not([open]){min-height:0;border-bottom-width:' + f.b + 'px}'
        : '')
      // small figures inside a window: sunken boxes, as the game's draw3D (not raised)
      + 'html.rt .tile,html.rt .kpi{border-radius:0;background:#0005;border:2px solid;border-color:#00000090 #ffffff40 #ffffff40 #00000090;box-shadow:none}'
      + 'html.rt .kpi b,html.rt .tile .value{color:#ffff00}'
      + 'html.rt table th{background:#0004;color:#ffff00;border-bottom:1px solid #0008}'
      + 'html.rt table td{border-bottom:1px solid #0005}'
      + 'html.rt .muted,html.rt small,html.rt p.note{color:var(--muted)}'
      // dark text on a coloured label (priorities, states of the chains): no black shadow, it blurs the letters
      // stats: same text colour everywhere (the faded rows were hard to read); chart text sharp: a thin black outline
      // as the game's font, no blurred shadow
      + 'html.rt .dists td.off{color:var(--ink)}'
      + 'html.rt .fig text{text-shadow:none;stroke:#000;stroke-width:2.5px;stroke-linejoin:round}'
      + 'html.rt .tag,html.rt .chain .state,html.rt ol.prio li::before,html.rt .range button[aria-pressed=true]{text-shadow:none}'
      // buttons as Window::draw3D: texture of the colour, raised edges
      + 'html.rt button,html.rt select,html.rt .btn{border-radius:0;color:#ffff00;text-shadow:1px 1px 0 #000;'
      + 'background:#6e6e6e ' + u('grey') + ';border:2px solid;border-color:#ffffff60 #00000090 #00000090 #ffffff60}'
      + 'html.rt button:hover,html.rt select:hover,html.rt .btn:hover{background-image:' + u('greyHi') + ';border-color:#ffffff80 #000000a0 #000000a0 #ffffff80}'
      + 'html.rt button:active{border-color:#00000090 #ffffff60 #ffffff60 #00000090}'
      + 'html.rt button.primary,html.rt .btn.primary{background:#2f6b2a ' + u('green') + ';color:#ffff00}'
      + 'html.rt button.primary:hover{background-image:' + u('greenHi') + '}'
      + 'html.rt button.danger{background:#7a2a20 ' + u('red') + '}'
      + 'html.rt input:not([type=checkbox]):not([type=range]),html.rt textarea{border-radius:0;color:#ffff00;'
      + 'background:#3a3a3a ' + u('grey') + ';border:2px solid;border-color:#00000090 #ffffff50 #ffffff50 #00000090;box-shadow:inset 0 0 0 999px #0006}'
      // check boxes of the game: sunken grey box, the game's tick
      + 'html.rt .sw input[type=checkbox],html.rt input[type=checkbox]{appearance:none;width:22px;height:22px;border-radius:0;flex:none;'
      + 'background:#555 ' + u('grey') + ';border:2px solid;border-color:#00000090 #ffffff50 #ffffff50 #00000090;position:relative}'
      + 'html.rt .sw input[type=checkbox]::after,html.rt input[type=checkbox]::after{content:none}'
      + 'html.rt input[type=checkbox]:checked{background-image:' + (img.check ? u('check') + ',' + u('grey') : 'none')
      + ';background-repeat:no-repeat,repeat;background-position:center,0 0}'
      + (img.check ? '' : 'html.rt input[type=checkbox]:checked::before{content:"✔";position:absolute;inset:0;display:grid;place-items:center;color:#ffff00;font-size:14px}')
      + 'html.rt .sw.pause input[type=checkbox]:checked{background-color:#7a2a20}'
      + 'html.rt input[type=range]{accent-color:#ffff00}'
      + 'html.rt .sw{border-top-color:#0005}html.rt .num{border-top-color:#0005}'
      + 'html.rt .rt-ico{width:auto;height:1.4em;vertical-align:middle;image-rendering:pixelated;margin-right:5px}'
      + 'html.rt .rt-ico.big{height:2em}';
    return s;
  }

  function apply() {
    const t = read();
    let st = document.getElementById('rt-style');
    if (!st) { st = document.createElement('style'); st.id = 'rt-style'; document.head.append(st); }
    st.textContent = css(t);
    document.documentElement.classList.add('rt');
    document.documentElement.classList.toggle('rt-images', !!(t && t.frame));
    document.dispatchEvent(new CustomEvent('rttr-theme'));
  }

  // Icon by key, the name written as the engine's enum ("ware:IronOre") or as the game's English name
  // ("ware:Iron ore", "bld:Granite mine"): letters only, any case
  const norm = k => String(k).toLowerCase().replace(/[^a-z:]/g, '');
  const ALIASES = {'ware:shield': 'ware:shieldromans', 'ware:pickaxe': 'ware:pickaxe'};
  let cacheRaw = null, cacheIdx = {};
  function iconUrl(key) {
    const raw = localStorage.getItem(KEY);
    if (raw !== cacheRaw) {
      cacheRaw = raw; cacheIdx = {};
      const t = read();
      if (t && t.icon) for (const [k, u] of Object.entries(t.icon)) cacheIdx[norm(k)] = u;
    }
    const n = norm(key);
    return cacheIdx[n] || cacheIdx[ALIASES[n]] || null;
  }

  // <img> of an icon ("ware:Boards", "bld:Sawmill", "job:Geologist", "rank:2", "coin"), null if not known yet
  function icon(key, cls) {
    const url = iconUrl(key);
    if (!url) return null;
    const i = document.createElement('img');
    i.src = url; i.alt = ''; i.className = 'rt-ico' + (cls ? ' ' + cls : '');
    return i;
  }
  function iconHtml(key, cls) {
    const url = iconUrl(key);
    return url ? '<img class="rt-ico' + (cls ? ' ' + cls : '') + '" alt="" src="' + url + '">' : '';
  }

  if (typeof document !== 'undefined' && document.documentElement && !root.RTTR_THEME_NO_APPLY) {
    if (document.head) apply(); else document.addEventListener('DOMContentLoaded', apply);
    root.addEventListener('storage', e => { if (e.key === KEY) apply(); });
  }

  root.RttrTheme = {collect, apply, icon, iconHtml, read, GOODS, BUILDINGS, JOBS};
})(window);
