// Data shown over the game (index.html) and on the settings page (config.html).
// Settings are shared through localStorage in the same browser:
//   rttr-config  {opts: {...}, hud: {...}}  written by config.html (opts are read by option() in the console)
//   rttr-status  {running, prog, line, items, t}  written by the console while a program runs
(function (root) {
  'use strict';

  const HUD_DEFAULTS = {
    on: false, survol: true, materiaux: true, nourriture: true, metaux: false, armee: true, ennemis: true, programme: true,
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

  // ---- Popup over a building (engine command "hover") ----------------------------------------------------------------
  const BUILDING_FR = {"woodcutter": "bûcheron", "forester": "forestier", "quarry": "carrière", "fishery": "pêcherie", "hunter": "chasseur", "well": "puits", "lookouttower": "tour d'observation", "sawmill": "scierie", "slaughterhouse": "abattoir", "mill": "moulin", "bakery": "boulangerie", "brewery": "brasserie", "armory": "armurerie", "metalworks": "atelier", "ironsmelter": "fonderie", "pigfarm": "porcherie", "mint": "monnaie", "charburner": "charbonnier", "donkeybreeder": "élevage d'ânes", "storehouse": "entrepôt", "farm": "ferme", "shipyard": "chantier naval", "harborbuilding": "port", "barracks": "baraque", "guardhouse": "poste de garde", "watchtower": "tour de guet", "fortress": "forteresse", "catapult": "catapulte", "granitemine": "mine de granite", "coalmine": "mine de charbon", "ironmine": "mine de fer", "goldmine": "mine d'or", "skinner": "équarrisseur", "tannery": "tannerie", "leatherworks": "maroquinerie", "vineyard": "vignoble", "winery": "pressoir", "temple": "temple", "headquarters": "quartier général"};
  const GOOD_FR = ['bière', 'pince', 'marteau', 'hache', 'scie', 'pioche', 'pelle', 'creuset', 'canne à pêche', 'faux', 'seau', 'eau', 'couperet', 'rouleau', 'arc', 'bateau', 'épée', 'fer', 'farine', 'poisson', 'pain', 'bouclier', 'bois', 'planches', 'pierres', 'bouclier', 'bouclier', 'céréales', 'pièces', 'or', 'minerai de fer', 'charbon', 'viande', 'jambon', 'bouclier', 'raisin', 'vin', 'peaux', 'cuir', 'armure'];
  const JOB_FR = ['assistant', 'bûcheron', 'pêcheur', 'forestier', 'menuisier', 'tailleur de pierre', 'chasseur', 'fermier', 'meunier', 'boulanger', 'boucher', 'mineur', 'brasseur', 'éleveur de porcs', 'éleveur d\'ânes', 'fondeur', 'monnayeur', 'métallurgiste', 'armurier', 'bâtisseur', 'aplanisseur', 'soldat 1', 'soldat 2', 'soldat 3', 'soldat 4', 'soldat 5', 'géologue', 'charpentier de marine', 'éclaireur', 'âne', 'batelier', 'charbonnier', 'vigneron', 'vinificateur', 'servant du temple', 'équarrisseur', 'tanneur', 'maroquinier'];
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const bar = (have, max) => {
    const n = Math.max(0, Math.min(max, have));
    return '<span class="pb"><i style="width:' + Math.round(100 * n / Math.max(1, max)) + '%"></i></span>';
  };
  /** HTML of the popup for the answer r of "hover" ('' when there is no building) */
  function popupHtml(r) {
    if (!r || !r.ok || !r.building) return '';
    const name = cap(BUILDING_FR[r.building] || r.building);
    const head = '<div class="pt">' + esc(name) + (r.site ? ' <span class="pm">(chantier)</span>' : '') + '</div>';
    if (!r.mine) return head + '<div class="pm">Joueur ' + (r.player + 1) + '</div>';
    const rows = [];
    const line = (label, have, max, low) => rows.push('<div class="pr"><span>' + esc(label) + '</span>' + bar(have, max)
      + '<b' + (low ? ' class="low"' : '') + '>' + have + (max ? '/' + max : '') + '</b></div>');
    if (r.site) {
      line('planches', r.boards[0], r.boards[1], r.boards[0] < r.boards[1]);
      line('pierres', r.stones[0], r.stones[1], r.stones[0] < r.stones[1]);
      return head + rows.join('');
    }
    if (r.wares) {
      for (const [g, have, max] of r.wares) line(GOOD_FR[g] || '?', have, max, have === 0);
      const info = [];
      if (r.produces !== undefined) info.push('produit : ' + esc(GOOD_FR[r.produces] || '?'));
      if (r.producesJob !== undefined) info.push('produit : ' + esc(JOB_FR[r.producesJob] || '?'));
      info.push('productivité <b' + (r.productivity === 0 ? ' class="low"' : '') + '>' + r.productivity + ' %</b>');
      const state = [];
      if (!r.worker) state.push('pas d\'ouvrier' + (r.job !== undefined ? ' (' + esc(JOB_FR[r.job] || '') + ')' : ''));
      if (r.stopped) state.push('production arrêtée');
      if (r.exhausted) state.push('plus de ressources');
      return head + rows.join('') + '<div class="pm">' + info.join(' · ') + '</div>'
        + (state.length ? '<div class="pm low">' + esc(state.join(' · ')) + '</div>' : '');
    }
    if (r.soldiers && Array.isArray(r.soldiers)) {
      line('soldats', r.soldiers[0], r.soldiers[1], r.soldiers[0] === 0);
      return head + rows.join('') + '<div class="pm">pièces d\'or : <b>' + r.coins + '</b></div>';
    }
    if (r.warehouse) {
      const g = i => r.goods[i] || 0;
      const items = [['planches', g(G.planches)], ['pierres', g(G.pierres)], ['bois', g(G.bois)], ['blé', g(G.ble)],
        ['pain', g(G.pain)], ['poisson', g(G.poisson)], ['viande', g(G.viande) + g(G.jambon)], ['fer', g(G.fer)],
        ['charbon', g(G.charbon)], ['or', g(G.or)], ['soldats', r.soldiers], ['assistants', r.helpers]];
      return head + '<div class="pg">' + items.map(([k, v]) => '<span>' + esc(k) + ' <b' + (v === 0 ? ' class="low"' : '') + '>' + v + '</b></span>').join('') + '</div>';
    }
    return head;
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
    + '.rttr-hud .hv b{color:#fff}.rttr-hud .low b{color:#ff8577}.rttr-hud .hl{color:#b3a688;font-style:italic}'
    + '.rttr-pop{position:fixed;z-index:6;pointer-events:none;min-width:170px;max-width:300px;background:#000d;color:#f2ead8;'
    + 'border:1px solid #d9a441;border-radius:8px;padding:7px 10px;font:12px/1.45 system-ui,sans-serif;text-shadow:0 1px 1px #000}'
    + '.rttr-pop .pt{color:#d9a441;font-weight:700;font-size:13px;margin-bottom:3px}.rttr-pop .pm{color:#b3a688}'
    + '.rttr-pop .pr{display:flex;align-items:center;gap:7px}.rttr-pop .pr span:first-child{flex:1}'
    + '.rttr-pop .pb{width:60px;height:6px;background:#ffffff22;border-radius:3px;overflow:hidden;display:inline-block}'
    + '.rttr-pop .pb i{display:block;height:100%;background:#7cc47f}.rttr-pop b{color:#fff}.rttr-pop .low,.rttr-pop b.low{color:#ff8577}'
    + '.rttr-pop .pg{display:flex;flex-wrap:wrap;gap:0 10px}';

  root.RttrHud = {HUD_DEFAULTS, popupHtml, PLACE_GROUPS, PLACES_DEFAULTS, readConfig, writeConfig, hudSettings, placesSettings,
    placesCommand, readStatus, collect, html, CSS};
})(typeof self !== 'undefined' ? self : this);
