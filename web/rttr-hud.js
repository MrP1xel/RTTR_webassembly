// Data shown over the game (index.html) and on the settings page (config.html).
// Settings are shared through localStorage in the same browser:
//   rttr-config  {opts: {...}, hud: {...}}  written by config.html (opts are read by option() in the console)
//   rttr-status  {running, prog, line, items, t}  written by the console while a program runs
(function (root) {
  'use strict';

  const HUD_DEFAULTS = {
    on: false, materiaux: true, nourriture: true, metaux: false, armee: true, ennemis: true, programme: true,
    position: 'haut-gauche', taille: 'normale', opacite: 80,
  };
  // Index of the wares in GoodType (same order as GOODS in console.html)
  const G = {
    biere: 0, eau: 11, epee: 16, fer: 17, farine: 18, poisson: 19, pain: 20, bois: 22, planches: 23, pierres: 24,
    ble: 27, pieces: 28, or: 29, minerai: 30, charbon: 31, viande: 32, jambon: 33,
  };
  const SHIELDS = [21, 25, 26, 34];

  function readConfig() {
    try { return JSON.parse(localStorage.getItem('rttr-config')) || {}; } catch (e) { return {}; }
  }
  function writeConfig(cfg) {
    try { localStorage.setItem('rttr-config', JSON.stringify(cfg)); } catch (e) { /* storage blocked */ }
  }
  function hudSettings() {
    return Object.assign({}, HUD_DEFAULTS, readConfig().hud || {});
  }
  // Places suggested for buildings, drawn over the game by the engine ("suggest")
  const PLACE_GROUPS = [
    ['fermes', 'Fermes', ['farm'], 'Là où il y a le plus de place pour les champs, jamais près d\'un forestier.'],
    ['bois', 'Bois', ['woodcutter', 'forester', 'sawmill'], 'Bûcheron au milieu des arbres, forestier loin des fermes et près des bûcherons, scierie entre bûcherons et entrepôt.'],
    ['pierres', 'Pierres', ['quarry'], 'Carrière là où il y a le plus de pierres à portée.'],
    ['nourriture', 'Nourriture', ['fishery', 'well', 'mill', 'bakery', 'pigfarm', 'slaughterhouse'], 'Pêcherie là où il y a du poisson, puits, moulin, boulangerie, porcherie et abattoir près de leurs fournisseurs.'],
    ['mines', 'Mines', ['coalmine', 'ironmine', 'goldmine', 'granitemine'], 'Sur les panneaux des géologues (charbon, fer, or, granite).'],
    ['industrie', 'Industrie et armée', ['ironsmelter', 'armory', 'metalworks', 'mint', 'brewery'], 'Fonderie, armurerie, atelier, monnaie et brasserie près des mines, des fermes et d\'un entrepôt.'],
    ['militaire', 'Agrandir le territoire', ['military'], 'Le bâtiment militaire qui gagne le plus de terres libres.'],
    ['entrepot', 'Entrepôts', ['storehouse'], 'Là où beaucoup de bâtiments sont loin de tout entrepôt.'],
  ];
  const PLACES_DEFAULTS = {on: false, fermes: true, bois: true, pierres: true, nourriture: true, mines: true,
    industrie: false, militaire: true, entrepot: false, nombre: 1};
  function placesSettings() {
    return Object.assign({}, PLACES_DEFAULTS, readConfig().places || {});
  }
  /** Engine command drawing the places chosen in settings p ("suggest off" when nothing is wanted) */
  function placesCommand(p) {
    if (!p.on) return 'suggest off';
    const types = [];
    for (const [key, , list] of PLACE_GROUPS) if (p[key]) types.push(...list);
    if (!types.length) return 'suggest off';
    return 'suggest ' + Math.max(1, Math.min(3, Number(p.nombre) || 1)) + ' ' + types.join(' ');
  }

  function readStatus() {
    try { return JSON.parse(localStorage.getItem('rttr-status')) || null; } catch (e) { return null; }
  }

  /** Collects the data with cmd(text) -> Promise of the engine's answer (rttr_console) */
  async function collect(cmd, want) {
    const data = {};
    const w = want || {materiaux: true, nourriture: true, metaux: true, armee: true, ennemis: true};
    if (w.materiaux || w.nourriture || w.metaux || w.armee) {
      const s = await cmd('stock');
      if (s && s.ok) {
        const g = i => s.goods[i] || 0;
        data.stock = {
          bois: g(G.bois), planches: g(G.planches), pierres: g(G.pierres),
          ble: g(G.ble), farine: g(G.farine), pain: g(G.pain), poisson: g(G.poisson),
          viande: g(G.viande) + g(G.jambon), eau: g(G.eau),
          minerai: g(G.minerai), charbon: g(G.charbon), fer: g(G.fer), or: g(G.or), pieces: g(G.pieces),
          epees: g(G.epee), boucliers: SHIELDS.reduce((a, i) => a + g(i), 0), biere: g(G.biere),
        };
      }
    }
    if (w.armee) {
      const s = await cmd('soldiers');
      if (s && s.ok) {
        data.armee = {
          libres: s.free, recrues: Math.min(s.helpers, s.swords, s.shields, s.beer), chantiers: s.sites,
          batiments: s.buildings.length, vides: s.buildings.filter(b => b[2] === 0).length,
          soldats: s.buildings.reduce((a, b) => a + b[2], 0),
        };
      }
    }
    if (w.ennemis) {
      const e = await cmd('enemies');
      if (e && e.ok) data.ennemis = {terres: e.land, militaires: e.military};
    }
    return data;
  }

  const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const val = (label, n, low) => '<span class="hv' + (low !== undefined && n <= low ? ' low' : '') + '">' + esc(label)
    + ' <b>' + esc(n) + '</b></span>';

  /** HTML of the rows chosen in settings h */
  function html(data, h, status) {
    const rows = [];
    const row = (title, parts) => rows.push('<div class="hr"><span class="ht">' + esc(title) + '</span>' + parts.join('') + '</div>');
    const s = data.stock;
    if (h.materiaux && s) row('Matériaux', [val('bois', s.bois, 2), val('planches', s.planches, 5), val('pierres', s.pierres, 5)]);
    if (h.nourriture && s) row('Nourriture', [val('blé', s.ble, 0), val('farine', s.farine, 0), val('pain', s.pain, 0),
      val('poisson', s.poisson), val('viande', s.viande), val('eau', s.eau, 0)]);
    if (h.metaux && s) row('Métaux', [val('minerai', s.minerai), val('charbon', s.charbon, 0), val('fer', s.fer),
      val('or', s.or), val('pièces', s.pieces)]);
    if (h.armee && data.armee) {
      const a = data.armee;
      const parts = [val('libres', a.libres, 0), val('recrues', a.recrues), val('dans les bâtiments', a.soldats)];
      if (a.vides) parts.push(val('bâtiments vides', a.vides));
      if (s) parts.push(val('épées', s.epees), val('boucliers', s.boucliers), val('bière', s.biere));
      row('Armée', parts);
    }
    if (h.ennemis && data.ennemis) {
      const e = data.ennemis;
      row('Ennemis', e.terres ? [val('bâtiments militaires vus', e.militaires), val('terres vues', e.terres)]
        : ['<span class="hv">aucun en vue</span>']);
    }
    if (h.programme && status && status.running) {
      const parts = ['<span class="hv"><b>' + esc(status.prog || 'programme') + '</b></span>'];
      for (const [k, v] of Object.entries(status.items || {})) parts.push('<span class="hv">' + esc(k) + ' : ' + esc(v) + '</span>');
      row('Programme', parts);
      if (status.line) rows.push('<div class="hr hl">' + esc(status.line) + '</div>');
    }
    return rows.join('');
  }

  const CSS = '.rttr-hud{position:fixed;z-index:4;pointer-events:none;max-width:min(560px,70vw);background:#000b;color:#f2ead8;'
    + 'border:1px solid #fff3;border-radius:8px;padding:6px 9px;font:12px/1.45 system-ui,sans-serif;text-shadow:0 1px 1px #000}'
    + '.rttr-hud.s-petite{font-size:10.5px}.rttr-hud.s-grande{font-size:14.5px}'
    + '.rttr-hud.p-haut-gauche{top:8px;left:8px}.rttr-hud.p-bas-gauche{bottom:8px;left:8px}'
    + '.rttr-hud.p-bas-droite{bottom:8px;right:8px}.rttr-hud.p-haut-droite{top:60px;right:8px}'
    + '.rttr-hud .hr{display:flex;flex-wrap:wrap;gap:0 10px}.rttr-hud .ht{color:#d9a441;font-weight:600;min-width:84px}'
    + '.rttr-hud .hv b{color:#fff}.rttr-hud .low b{color:#ff8577}.rttr-hud .hl{color:#b3a688;font-style:italic}';

  root.RttrHud = {HUD_DEFAULTS, PLACE_GROUPS, PLACES_DEFAULTS, readConfig, writeConfig, hudSettings, placesSettings,
    placesCommand, readStatus, collect, html, CSS};
})(typeof self !== 'undefined' ? self : this);
