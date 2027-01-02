/* Écoles : fiches par école, synthèses, contrôles, envoi au Rendement interne, exports.
   Les données restent sur l'appareil (localStorage) ; elles ne sont jamais dans le dépôt. */
(function () {
  'use strict';
  var E = window.EcolesCore, KEY = 'iaeb_ecoles_v1';
  var view = document.getElementById('ec-view'), tabbar = document.getElementById('ec-tabbar');
  var S = { tab: 'fic', q: '', niv: '', sec: '', edit: null, limit: 40, focusQ: false, syn: 'EP' };
  var items = load();

  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && Array.isArray(o.items) ? o.items.map(E.norm) : []; } catch (e) { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ version: 1, saved: new Date().toISOString(), items: items })); } catch (e) { toast('Enregistrement impossible (mémoire pleine) — exportez vos données'); } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 4500); }
  function download(blob, name) {
    if (window.AndroidSave && window.AndroidSave(blob, name)) return;
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function stamp() { var d = new Date(); function z(n) { return (n < 10 ? '0' : '') + n; } return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()); }
  function v(x) { return x == null ? '' : x; }
  function getPath(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function setPath(o, p, val) { var ks = p.split('.'), c = o; for (var i = 0; i < ks.length - 1; i++) { if (c[ks[i]] == null || typeof c[ks[i]] !== 'object') c[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; c = c[ks[i]]; } c[ks[ks.length - 1]] = val; }

  // ---------- fiches ----------
  function card(s) {
    var e = E.effCours(s), t = E.ensTot(s), p = E.presTot(s);
    return '<div class="card ct"><div class="ct-h"><b>' + esc(s.nom) + '</b><span class="pill">' + esc(E.SEC_LABEL[s.sec]) + '</span></div>' +
      '<div class="ct-n">' + esc(E.GRP_LABEL[s.grp] || s.grp) + (s.zone ? ' · ' + (s.zone === 'U' ? 'urbain' : 'rural') : '') + '</div>' +
      '<div class="pe-l">' + (e.t != null ? '<b>' + e.t + '</b> élèves (' + e.g + ' G · ' + e.f + ' F)' : 'Effectifs non saisis') + (p ? ' · présents ' + p.t : '') + ' · ' + (E.salleTot(s) == null ? '—' : E.salleTot(s)) + ' salle(s) · ' + (t.total == null ? '—' : t.total) + ' enseignant(s)</div>' +
      '<div class="ct-e"><button class="btn sec sm" type="button" data-a="edit" data-id="' + esc(s.id) + '">✏️ Fiche</button></div></div>';
  }
  function inp(path, label, s, opt) {
    opt = opt || {}; var val = getPath(s, path);
    return '<label class="f" style="' + (opt.w ? 'flex:1;min-width:' + opt.w + 'px' : '') + '">' + label + '<input data-f="' + path + '"' + (opt.txt ? '' : ' data-n="1" inputmode="numeric"') + ' value="' + esc(v(val)) + '"></label>';
  }
  function sel(path, label, s, opts) {
    var cur = getPath(s, path) || '';
    return '<label class="f">' + label + '<select data-f="' + path + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (cur === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
  }
  function gf(path, label, s) { return '<div class="row-b" style="align-items:flex-end"><b style="flex:0 0 72px;font-size:14px">' + label + '</b>' + inp(path + '.g', 'G', s, { w: 60 }) + inp(path + '.f', 'F', s, { w: 60 }) + '</div>'; }
  function form(s) {
    var isNew = !items.some(function (x) { return x.id === s.id; }), ep = s.niv === 'EP';
    var h = '<div class="card"><h3 style="margin-top:0">' + (isNew ? 'Nouvelle école' : esc(s.nom)) + '</h3>' +
      '<details open><summary><b>Identification</b></summary>' +
      '<label class="f">Nom de l’école<input data-f="nom" data-t="1" value="' + esc(s.nom) + '"></label>' +
      sel('niv', 'Niveau', s, [['EP', 'Primaire'], ['EM', 'Maternelle']]) +
      sel('sec', 'Catégorie', s, E.SEC_ORDER.map(function (k) { return [k, E.SEC_LABEL[k]]; })) +
      sel('grp', 'Groupe', s, [['EPB', 'Bilingue'], ['EPF', 'Francophone'], ['Catholique', 'Catholique'], ['Protestante', 'Protestante'], ['Islamique', 'Islamique'], ['Laïque', 'Laïque'], ['EPA', 'École des parents'], ['CAF', 'CAF'], ['CEBNF', 'CEBNF'], ['CPLN', 'CPLN'], ['CPC', 'Centre communautaire']]) +
      sel('ss', 'Sous-système', s, [['F', 'Francophone'], ['A', 'Anglophone']]) +
      (ep ? sel('sub', 'Rubrique dans le rapport de rendement interne', s, [['', '(non comptée)'], ['fra', 'Francophones'], ['ang', 'Anglophones'], ['pri', 'Secteur privé'], ['inf', 'Secteur informel']]) : '') +
      inp('code', 'Code', s, { txt: 1 }) + inp('ouv', 'Année d’ouverture', s, { txt: 1 }) +
      sel('zone', 'Zone', s, [['', ''], ['U', 'Urbaine'], ['R', 'Rurale']]) + sel('statut', 'Statut', s, [['', ''], ['Ecoc', 'Ecoc'], ['Econc', 'Econc'], ['Encf', 'Encf']]) + sel('nature', 'Nature', s, [['', ''], ['CC', 'CC'], ['CI', 'CI']]) +
      inp('tel', 'Téléphone', s, { txt: 1 }) + '</details>' +
      '<details><summary><b>Salles et équipements</b></summary><div class="row-b">' + inp('salles.dur', 'Durables', s, { w: 70 }) + inp('salles.sd', 'Semi-dur.', s, { w: 70 }) + inp('salles.mp', 'Mat. prov.', s, { w: 70 }) + inp('salles.t', 'Autres (T)', s, { w: 70 }) + '</div>' +
      sel('cloture', 'Clôture', s, [['', ''], ['OUI', 'OUI'], ['NON', 'NON']]) +
      '<label class="f"><input type="checkbox" data-f="eau.robinet"' + (s.eau.robinet ? ' checked' : '') + ' style="display:inline;width:auto;margin-right:8px">Point d’eau : robinet</label>' +
      '<label class="f"><input type="checkbox" data-f="eau.puits"' + (s.eau.puits ? ' checked' : '') + ' style="display:inline;width:auto;margin-right:8px">Point d’eau : puits</label>' +
      '<label class="f"><input type="checkbox" data-f="eau.forage"' + (s.eau.forage ? ' checked' : '') + ' style="display:inline;width:auto;margin-right:8px">Point d’eau : forage</label>' +
      inp('toil', 'Nombre de latrines', s) + '<div class="row-b" style="flex-wrap:wrap">' + inp('equip.biblio', 'Bibliothèques', s, { w: 90 }) + inp('equip.cantine', 'Cantines', s, { w: 90 }) + inp('equip.infirm', 'Infirmeries', s, { w: 90 }) + inp('equip.cmm', 'Centres multimédia', s, { w: 90 }) + inp('equip.jeux', 'Aires de jeux', s, { w: 90 }) + '</div>' + inp('dist', 'Distance de l’IAEB (km)', s) + inp('tb', 'Tables-bancs', s) + inp('places', 'Places assises', s) + '</details>' +
      '<details open><summary><b>Effectifs inscrits' + (ep ? ' par cours' : ' par section') + '</b></summary>' +
      (ep ? E.COURS.map(function (c) { return gf('cours.' + c, E.RI_CLASS[c], s); }).join('') : E.SECTIONS.map(function (c) { return gf('sect.' + c, E.SECTION_LABEL[c].split(' ')[0], s); }).join('')) + '</details>' +
      (ep ? '<details><summary><b>Élèves présents (pour le rendement interne)</b></summary>' + E.COURS.map(function (c) { return gf('pres.' + c, E.RI_CLASS[c], s); }).join('') + '</details>' : '') +
      '<details><summary><b>Nationalité et redoublants</b></summary><div class="row-b">' + inp('nat.cg', 'Camer. G', s, { w: 70 }) + inp('nat.cf', 'Camer. F', s, { w: 70 }) + '</div><div class="row-b">' + inp('nat.ng', 'Non cam. G', s, { w: 70 }) + inp('nat.nf', 'Non cam. F', s, { w: 70 }) + '</div><div class="row-b">' + inp('nat.rg', 'Redoubl. G', s, { w: 70 }) + inp('nat.rf', 'Redoubl. F', s, { w: 70 }) + '</div></details>' +
      '<details><summary><b>Effectifs par âge</b></summary>' + ['g', 'f'].map(function (sx) { return '<p class="lead" style="margin:8px 0 2px">' + (sx === 'g' ? 'Garçons' : 'Filles') + '</p><div class="row-b">' + (ep ? E.AGES_EP : E.AGES_EM).map(function (a, i) { return inp('age.' + sx + '.' + i, a, s, { w: 44 }); }).join('') + '</div>'; }).join('') + '</details>' +
      '<details open><summary><b>Enseignants</b></summary><div class="row-b" style="flex-wrap:wrap">' + E.FONC.map(function (k) { return inp('ens.fonc.' + k, E.FONC_LABEL[k], s, { w: 70 }); }).join('') + '</div><p class="lead" style="margin:8px 0 2px">Contractuels</p><div class="row-b" style="flex-wrap:wrap">' + E.XK.map(function (k) { return inp('ens.x.' + k, E.XK_LABEL[k] || k, s, { w: 70 }); }).join('') + inp('ens.mp', 'MP/MC', s, { w: 70 }) + '</div>' +
      '<button class="btn sec sm" type="button" data-a="pers" data-id="' + esc(s.id) + '">🔄 Calculer depuis le Personnel</button></details>' +
      '<div class="row-b" style="margin-top:12px"><button class="btn" type="button" data-a="save" data-id="' + esc(isNew ? '' : s.id) + '">Enregistrer</button><button class="btn sec" type="button" data-a="cancel">Annuler</button>' + (isNew ? '' : '<button class="btn danger" type="button" data-a="del" data-id="' + esc(s.id) + '">Supprimer</button>') + '</div></div>';
    return h;
  }
  function importCard() {
    return '<div class="card"><b>Importer les classeurs</b><p class="lead" style="margin:6px 0 10px">Choisissez <b>ANNUAIRE_STATISTIQUE</b> (fiches : identification, effectifs, enseignants) et, si vous voulez, <b>CARTE_SCOLAIRE</b> (contrôle des effectifs et date de création). Vous pouvez choisir les deux fichiers en même temps.</p>' +
      '<button class="btn" type="button" data-a="import">📥 Importer les classeurs</button>' +
      '<p class="lead" style="margin:10px 0 0">Les données restent <b>sur cet appareil</b> : elles ne sont ni envoyées sur Internet ni ajoutées au dépôt GitHub.</p></div>';
  }
  function current() { return S.edit === 'new' ? null : items.filter(function (x) { return x.id === S.edit; })[0]; }
  function viewFic() {
    if (S.edit) {
      var cur = S.edit === 'new' ? E.norm({ niv: 'EP', sec: 'EPP', grp: 'EPF', sub: 'fra', nom: '' }) : current();
      if (!cur) { S.edit = null; return viewFic(); }
      if (S.edit === 'new') cur.id = E.newId();
      return form(cur);
    }
    if (!items.length) return importCard();
    var q = E.plain(S.q).trim(), list = items.filter(function (s) { return (!S.niv || s.niv === S.niv) && (!S.sec || s.sec === S.sec) && (!q || E.plain(s.nom).indexOf(q) >= 0); });
    list.sort(function (a, b) { return (a.niv === b.niv ? 0 : a.niv === 'EP' ? -1 : 1) || E.SEC_ORDER.indexOf(a.sec) - E.SEC_ORDER.indexOf(b.sec) || a.nom.localeCompare(b.nom); });
    var cnt = {}; items.forEach(function (s) { cnt[s.sec] = (cnt[s.sec] || 0) + 1; });
    var h = '<input id="ec-q" type="search" placeholder="Rechercher une école…" value="' + esc(S.q) + '" style="width:100%;margin:0 0 8px"><div class="seg" style="margin:0 0 10px;overflow-x:auto">' +
      '<button class="' + (!S.sec ? 'on' : '') + '" data-a="sec" data-s="" type="button">Toutes (' + items.length + ')</button>' +
      E.SEC_ORDER.filter(function (k) { return cnt[k]; }).map(function (k) { return '<button class="' + (S.sec === k ? 'on' : '') + '" data-a="sec" data-s="' + k + '" type="button">' + esc(E.SEC_LABEL[k]) + ' (' + cnt[k] + ')</button>'; }).join('') + '</div>' +
      '<div class="row-b" style="margin:0 0 10px"><button class="btn" type="button" data-a="new">➕ Nouvelle école</button><button class="btn sec" type="button" data-a="allpers">🔄 Enseignants depuis le Personnel</button></div>' +
      '<p class="lead">' + list.length + ' école(s)</p>';
    list.slice(0, S.limit).forEach(function (s) { h += card(s); });
    if (list.length > S.limit) h += '<button class="btn sec" type="button" data-a="more">Afficher la suite</button>';
    return h;
  }

  // ---------- synthèses ----------
  function viewSyn() {
    if (!items.length) return importCard();
    var tb = window.EcolesExport.synthTables(items), h = '<h2>Synthèses</h2><p class="lead">Calculées automatiquement à partir des fiches.</p>';
    tb.forEach(function (b) {
      h += '<h3>' + esc(b.title) + '</h3><div class="card" style="overflow-x:auto;padding:8px"><table class="mini pe-t"><tr>' + b.t.head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr>';
      b.t.rows.forEach(function (r) { h += '<tr class="' + (r.tot ? 'tt' : '') + '"><td class="l">' + esc(r.label) + '</td>' + r.c.map(function (x) { return '<td>' + v(x) + '</td>'; }).join('') + '</tr>'; });
      h += '</table></div>';
    });
    return h;
  }
  // ---------- contrôles ----------
  function viewChk() {
    if (!items.length) return importCard();
    var C = E.controls(items), nerr = C.filter(function (c) { return c.sev === 'err'; }).length;
    if (!C.length) return '<div class="card ok"><b>Aucune anomalie détectée.</b></div>';
    var h = '<h2>Contrôles</h2><p class="lead">' + nerr + ' à corriger · ' + (C.length - nerr) + ' à vérifier. Touchez une ligne pour ouvrir la fiche.</p>';
    var by = {}; C.forEach(function (c) { (by[c.id] = by[c.id] || []).push(c); });
    Object.keys(by).slice(0, 120).forEach(function (id) { var l = by[id];
      h += '<div class="card pe-chk"><b>' + esc(l[0].ecole) + '</b>' + l.map(function (c) { return '<div><span class="pe-dot' + (c.sev === 'err' ? ' err' : '') + '"></span>' + esc(c.msg) + '</div>'; }).join('') + '<div class="ct-e"><button class="btn sec sm" type="button" data-a="edit" data-id="' + esc(id) + '">✏️ Fiche</button></div></div>'; });
    if (Object.keys(by).length > 120) h += '<p class="lead">… et ' + (Object.keys(by).length - 120) + ' autres écoles (voir l’export Excel, feuille CONTROLE).</p>';
    return h;
  }
  // ---------- rendement interne ----------
  function viewRI() {
    if (!items.length) return importCard();
    var R = E.riEff(items), h = '<h2>Vers le rendement interne</h2><p class="lead">La synthèse des fiches (primaire) alimente l’onglet « Effectifs » du rapport de rendement interne : <b>inscrits</b> toujours, <b>présents</b> seulement si vous les avez saisis dans les fiches.</p>';
    Object.keys(E.RI_SUB).forEach(function (sub) {
      h += '<h3>' + esc(E.RI_SUB[sub]) + ' <small style="font-weight:400;color:var(--mut)">(' + R.nb[sub] + ' école(s))</small></h3><div class="card" style="overflow-x:auto;padding:8px"><table class="mini pe-t"><tr><th>Classe</th><th>Insc. G</th><th>Insc. F</th><th>Prés. G</th><th>Prés. F</th></tr>';
      var t = { eg: 0, ef: 0, pg: 0, pf: 0 };
      Object.keys(R.eff[sub]).forEach(function (c) { var o = R.eff[sub][c]; ['eg', 'ef', 'pg', 'pf'].forEach(function (k) { t[k] += o[k] || 0; }); h += '<tr><td class="l">' + c + '</td><td>' + v(o.eg) + '</td><td>' + v(o.ef) + '</td><td>' + v(o.pg) + '</td><td>' + v(o.pf) + '</td></tr>'; });
      h += '<tr class="tt"><td class="l">Total</td><td>' + t.eg + '</td><td>' + t.ef + '</td><td>' + (R.presents[sub] ? t.pg : '') + '</td><td>' + (R.presents[sub] ? t.pf : '') + '</td></tr></table></div>';
    });
    h += '<button class="btn" type="button" data-a="toRI">📊 Envoyer au rapport de rendement interne</button><p class="lead" style="margin-top:8px">Le trimestre et l’année affichés dans le rapport sont ceux de l’écran « Rendement interne ». Les effectifs existants de ce rapport seront remplacés (après confirmation).</p>';
    return h;
  }
  // ---------- export ----------
  function viewExp() {
    if (!items.length) return importCard();
    return '<h2>Exporter</h2><div class="card"><b>Les deux classeurs officiels</b><p class="lead" style="margin:4px 0 8px">Générés à partir des fiches, avec la même structure que vos classeurs (feuilles, colonnes, groupes, totaux).</p><div class="row-b"><button class="btn" type="button" data-a="annu">📗 ANNUAIRE_STATISTIQUE.xlsx</button><button class="btn" type="button" data-a="carte">📗 CARTE_SCOLAIRE.xlsx</button></div><p class="lead" style="margin:8px 0 0">Les effectifs par sexe des enseignants (carte scolaire) viennent du module Personnel : utilisez d’abord « Enseignants depuis le Personnel ».</p></div>' +
      '<div class="card"><b>Excel</b><p class="lead" style="margin:4px 0 8px">Synthèses + identification, effectifs, âge, enseignants (primaire et maternelle) + contrôles.</p><button class="btn" type="button" data-a="xlsx">📗 Exporter en Excel</button></div>' +
      '<div class="card"><b>Word</b><p class="lead" style="margin:4px 0 8px">Les 7 tableaux de synthèse, en paysage, Arial Narrow 12.</p><button class="btn" type="button" data-a="docx">📘 Exporter en Word</button></div>' +
      '<div class="card"><b>Importer / mettre à jour</b><p class="lead" style="margin:4px 0 8px">Charger (ou recharger) les classeurs ANNUAIRE_STATISTIQUE et CARTE_SCOLAIRE.</p><button class="btn sec" type="button" data-a="import">📥 Importer les classeurs</button></div>' +
      '<div class="card"><b>Année suivante</b><p class="lead" style="margin:4px 0 8px">Fait avancer les élèves d’une classe (SIL→CP→CE1…, PS→MS→GS), vide les nouveaux inscrits du SIL/PS, les présents, la nationalité et les âges. À faire <b>après</b> avoir exporté l’année en cours.</p><button class="btn sec" type="button" data-a="next">⏭️ Préparer l’année suivante</button></div>' +
      '<div class="card"><b>Sauvegarde</b><div class="row-b" style="margin-top:6px"><button class="btn sec" type="button" data-a="json">💾 Sauvegarder (JSON)</button><button class="btn sec" type="button" data-a="loadjson">📂 Restaurer</button></div><div style="margin-top:8px"><button class="btn danger sm" type="button" data-a="clear">Effacer les écoles de cet appareil</button></div></div>';
  }

  function render() {
    var el = document.getElementById('ecSub'); if (el) el.textContent = items.length ? items.length + ' écoles' : 'Fiches · synthèses · classeurs';
    Array.prototype.forEach.call(tabbar.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === S.tab); });
    var n = items.length ? E.controls(items).filter(function (c) { return c.sev === 'err'; }).length : 0, bd = document.getElementById('ecBadge');
    if (bd) { bd.hidden = !n; bd.textContent = n > 99 ? '99+' : n; }
    view.innerHTML = S.tab === 'fic' ? viewFic() : S.tab === 'syn' ? viewSyn() : S.tab === 'chk' ? viewChk() : S.tab === 'ri' ? viewRI() : viewExp();
    var q = document.getElementById('ec-q'); if (q && S.focusQ) { q.focus(); var k = q.value.length; try { q.setSelectionRange(k, k); } catch (e) { /* ignoré */ } }
  }

  function readForm(base) {
    var o = JSON.parse(JSON.stringify(base));
    Array.prototype.forEach.call(view.querySelectorAll('[data-f]'), function (el) {
      var p = el.getAttribute('data-f'), val;
      if (el.type === 'checkbox') val = el.checked;
      else if (el.hasAttribute('data-n')) { val = el.value.trim() === '' ? null : parseFloat(el.value.replace(',', '.')); if (val != null && !isFinite(val)) val = null; }
      else val = el.value;
      setPath(o, p, val);
    });
    return E.norm(o);
  }
  function importFiles(files) {
    if (typeof DecompressionStream === 'undefined') { toast('Lecture .xlsx indisponible sur ce navigateur'); return; }
    var ps = Array.prototype.map.call(files, function (f) { return f.arrayBuffer().then(function (b) { return window.XlsxLite.readAll(b); }); });
    Promise.all(ps).then(function (books) {
      var ann = null, carte = null, msg = [];
      books.forEach(function (b) { if (b.sheets['Identification EP'] || b.sheets['Identification des écoles EM']) ann = b; else { var c = E.parseCarte(b); if (c) carte = c; } });
      if (!ann && !carte) { toast('Classeur non reconnu (ANNUAIRE_STATISTIQUE ou CARTE_SCOLAIRE attendu)'); return; }
      if (ann) {
        var r = E.parseAnnuaire(ann);
        if (items.length && !confirm('Remplacer les ' + items.length + ' écoles actuelles par les ' + r.items.length + ' écoles de ce classeur ?\n\n(Les effectifs « présents » saisis seront perdus.)')) return;
        items = r.items; msg.push(r.items.length + ' écoles importées');
        if (r.report.sansEffectif.length) msg.push(r.report.sansEffectif.length + ' sans effectif dans le classeur');
      }
      if (carte) { if (!items.length) { toast('Importez d’abord l’annuaire statistique'); return; } var a = E.applyCarte(items, carte); msg.push('carte scolaire : ' + a.ok + ' écoles rapprochées' + (a.sans.length ? ', ' + a.sans.length + ' non retrouvées' : '')); }
      save(); S.q = ''; S.sec = ''; S.limit = 40; S.edit = null; render(); toast(msg.join(' · '));
    }).catch(function (e) { toast('Import impossible : ' + (e && e.message || e)); });
  }
  function persLookup(list) {
    var P = window.PersCore, people = window.Pers ? window.Pers.items() : [];
    if (!people.length) { toast('Le Personnel est vide : importez d’abord la mise en place du personnel'); return null; }
    var r = E.ensFromPers(list, people, P); return r;
  }

  view.addEventListener('input', function (e) { if (e.target.id === 'ec-q') { S.q = e.target.value; S.limit = 40; S.focusQ = true; render(); } });
  view.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || !e.target.hasAttribute('data-n')) return;
    var all = Array.prototype.slice.call(view.querySelectorAll('input[data-n]')), i = all.indexOf(e.target); if (all[i + 1]) { e.preventDefault(); all[i + 1].focus(); }
  });
  view.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), id = b.getAttribute('data-id'); S.focusQ = false;
    if (a === 'sec') { S.sec = b.getAttribute('data-s'); S.limit = 40; render(); }
    else if (a === 'more') { S.limit += 80; render(); }
    else if (a === 'new') { S.edit = 'new'; render(); window.scrollTo(0, 0); }
    else if (a === 'edit') { S.tab = 'fic'; S.edit = id; render(); window.scrollTo(0, 0); }
    else if (a === 'cancel') { S.edit = null; render(); }
    else if (a === 'save') {
      var base = id ? items.filter(function (x) { return x.id === id; })[0] : E.norm({ niv: 'EP' }), n = readForm(base || E.norm({})); if (!id) n.id = E.newId(); else n.id = id;
      if (!n.nom.trim()) { toast('Indiquez le nom de l’école'); return; }
      if (id) items = items.map(function (x) { return x.id === id ? n : x; }); else items.push(n);
      save(); S.edit = null; render(); toast('Fiche enregistrée');
    }
    else if (a === 'del') { if (confirm('Supprimer cette fiche ?')) { items = items.filter(function (x) { return x.id !== id; }); save(); S.edit = null; render(); toast('Fiche supprimée'); } }
    else if (a === 'pers') {
      var s0 = items.filter(function (x) { return x.id === id; })[0]; if (!s0) { toast('Enregistrez d’abord la fiche'); return; }
      var r = persLookup([s0]); if (!r) return; if (r.maj) { save(); render(); toast('Enseignants mis à jour depuis le Personnel'); } else toast('Aucun agent du Personnel trouvé pour cette école (noms différents ?)');
    }
    else if (a === 'allpers') { if (!confirm('Recalculer les enseignants de toutes les écoles à partir du Personnel ?\n(Les chiffres saisis à la main seront remplacés pour les écoles retrouvées.)')) return; var r2 = persLookup(items); if (r2) { save(); render(); toast(r2.maj + ' écoles mises à jour · ' + r2.sans.length + ' sans agents correspondants'); } }
    else if (a === 'toRI') {
      if (!window.RIApp) { toast('Rendement interne indisponible'); return; }
      var R = E.riEff(items), tot = 0; Object.keys(R.eff).forEach(function (s) { Object.keys(R.eff[s]).forEach(function (c) { tot += (R.eff[s][c].eg || 0) + (R.eff[s][c].ef || 0); }); });
      if (!tot) { toast('Aucun effectif à envoyer'); return; }
      if (!confirm('Envoyer ' + tot + ' élèves inscrits au rapport de rendement interne ?\nLes effectifs actuels du rapport seront remplacés' + (R.presents.fra || R.presents.ang || R.presents.pri || R.presents.inf ? ' (présents compris).' : ' (les présents ne sont pas touchés).'))) return;
      window.RIApp.applyEff(R.eff, R.presents); toast('Effectifs envoyés — voir Rendement interne › Effectifs');
    }
    else if (a === 'import') document.getElementById('fileEcoles').click();
    else if (a === 'xlsx') download(window.EcolesExport.excel(items), 'Annuaire_statistique_IAEB_' + stamp() + '.xlsx');
    else if (a === 'annu') download(window.AnnuaireStat.annuaire(items), 'ANNUAIRE_STATISTIQUE_' + stamp() + '.xlsx');
    else if (a === 'carte') download(window.AnnuaireStat.carte(items), 'CARTE_SCOLAIRE_' + stamp() + '.xlsx');
    else if (a === 'docx') window.docx.Packer.toBlob(window.EcolesExport.word(items)).then(function (bl) { download(bl, 'Synthese_annuaire_statistique_IAEB_' + stamp() + '.docx'); }).catch(function (er) { toast('Export impossible : ' + er.message); });
    else if (a === 'json') download(new Blob([JSON.stringify({ kind: 'iaeb-ecoles', version: 1, items: items })], { type: 'application/json' }), 'Ecoles_IAEB_sauvegarde_' + stamp() + '.json');
    else if (a === 'loadjson') document.getElementById('fileEcolesJson').click();
    else if (a === 'next') { if (confirm('Préparer l’année suivante ?\n\nAvez-vous exporté (Excel/Word) et sauvegardé l’année en cours ? Les élèves avancent d’une classe ; SIL/PS, présents, nationalité et âges sont vidés.')) { E.nextYear(items); save(); render(); toast('Année suivante préparée : saisissez les nouveaux inscrits'); } }
    else if (a === 'clear') { if (confirm('Effacer toutes les écoles de cet appareil ?\n\nPensez à sauvegarder avant.')) { items = []; save(); render(); toast('Écoles effacées'); } }
  });
  tabbar.addEventListener('click', function (e) { var b = e.target.closest('button[data-t]'); if (!b) return; S.tab = b.getAttribute('data-t'); S.edit = null; S.focusQ = false; render(); window.scrollTo(0, 0); });
  document.getElementById('fileEcoles').addEventListener('change', function (e) { var f = e.target.files; var a = Array.prototype.slice.call(f); e.target.value = ''; if (a.length) importFiles(a); });
  document.getElementById('fileEcolesJson').addEventListener('change', function (e) {
    var f = e.target.files[0]; e.target.value = ''; if (!f) return;
    f.text().then(function (t) { var o = JSON.parse(t); if (!o || !Array.isArray(o.items)) throw new Error('fichier non reconnu'); if (items.length && !confirm('Remplacer les écoles actuelles par cette sauvegarde ?')) return; items = o.items.map(E.norm); save(); render(); toast(items.length + ' écoles restaurées'); }).catch(function (er) { toast('Restauration impossible : ' + er.message); });
  });

  window.Ecoles = { render: function () { items = load(); S.edit = null; S.focusQ = false; render(); }, items: function () { return items; } };
})();
