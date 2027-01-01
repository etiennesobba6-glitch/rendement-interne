/* Annuaire : trois onglets (Directeurs, Enseignants du niveau III, Tous) alimentés par la mise en place du personnel,
   avec appels, SMS et WhatsApp. Sans personnel importé, l'onglet Directeurs garde l'ancien annuaire (import Excel/CSV/JSON).
   Les contacts restent sur l'appareil (jamais dans le dépôt). */
(function () {
  'use strict';
  var C = window.ContactsCore, P = window.PersCore, KEY = 'iaeb_contacts_v1';
  var view = document.getElementById('ct-view'), tabbar = document.getElementById('ct-tabbar');
  var S = { tab: 'dir', q: '', cat: '', edit: null, limit: 60, focusQ: false };
  var LEVEL = { n1: 1, n2: 2, n3: 3 }, ROMAN = { 1: 'I', 2: 'II', 3: 'III' }, LEVEL_HELP = { 1: 'SIL, CP', 2: 'CE1, CE2', 3: 'CM1, CM2' };
  var items = load();

  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && Array.isArray(o.items) ? o.items.map(C.norm) : []; } catch (e) { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ version: 1, items: items })); } catch (e) { toast('Enregistrement impossible (mémoire pleine)'); } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 3500); }
  function download(blob, name) {
    if (window.AndroidSave && window.AndroidSave(blob, name)) return;
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  // ---------- sources de contacts ----------
  function persons() { return window.Pers ? window.Pers.items() : []; }
  function fromPerson(p) { return { id: 'P' + p.id, pid: p.id, cat: P.SEC_SHORT[p.sec], ecole: p.ecole, nom: p.nom, tels: P.phones(p), info: [p.grade, p.fonction, p.classe].filter(Boolean).join(' · ') }; }
  function source(tab) {
    tab = tab || S.tab;
    var ps = persons();
    if (!ps.length) return tab === 'dir' ? items.map(function (x) { return { id: x.id, legacy: true, cat: x.cat, ecole: x.ecole, nom: x.nom, tels: x.tels, info: '' }; }) : [];
    var l = ps;
    if (tab === 'dir') l = ps.filter(P.isDirector); else if (LEVEL[tab]) l = ps.filter(function (p) { return P.levelsOf(p).indexOf(LEVEL[tab]) >= 0; });
    var legacy = {}; items.forEach(function (x) { if (x.tels.length) legacy[P.plain(x.ecole)] = x.tels; });
    return P.sortItems(l).map(function (p) {
      var e = fromPerson(p);
      if (tab === 'dir' && !e.tels.length && legacy[P.plain(p.ecole)]) e.tels = legacy[P.plain(p.ecole)];   // numéro de l'ancien annuaire si la fiche n'en a pas
      return e;
    });
  }
  function titleOf(tab) { return tab === 'dir' ? 'Directeurs' : LEVEL[tab] ? 'Enseignants du niveau ' + ROMAN[LEVEL[tab]] + ' (' + LEVEL_HELP[LEVEL[tab]] + ')' : 'Tous les agents'; }

  // ---------- export Word ----------
  function wordDoc(sections) {
    var D = window.docx, TF = 'Arial Narrow', B = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' }, BO = { top: B, bottom: B, left: B, right: B }, kids = [];
    function run(t, o) { o = o || {}; return new D.TextRun({ text: String(t), bold: o.bold, font: o.font || 'Times New Roman', size: (o.size || 11) * 2 }); }
    function para(t, o) { o = o || {}; return new D.Paragraph({ alignment: o.align || D.AlignmentType.LEFT, keepNext: o.keepNext, pageBreakBefore: o.pb, spacing: { before: 0, after: o.after || 0 }, children: [run(t, o)] }); }
    function blank() { return new D.Paragraph({ spacing: { before: 0, after: 0 }, run: { font: TF, size: 24 }, children: [run('', { font: TF, size: 12 })] }); }
    function cell(t, w, o) {
      o = o || {};
      return new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, borders: BO, verticalAlign: D.VerticalAlign.CENTER, margins: { top: 10, bottom: 10, left: 60, right: 60 },
        shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
        children: [new D.Paragraph({ alignment: o.left ? D.AlignmentType.LEFT : D.AlignmentType.CENTER, keepNext: o.keepNext, run: { font: TF, size: 24 }, children: [run(t, { bold: o.bold, font: TF, size: 12 })] })] });
    }
    sections.forEach(function (sec, si) {
      var dir = sec.tab === 'dir', W = dir ? [500, 3200, 3600, 3166] : [500, 3300, 3100, 1300, 2266], head = dir ? ['N°', 'École', 'Directeur / Directrice', 'Téléphone(s)'] : ['N°', 'Noms et prénoms', 'École', 'Classe', 'Téléphone(s)'];
      kids.push(para('ANNUAIRE TÉLÉPHONIQUE — ' + sec.title.toUpperCase(), { bold: true, size: 14, align: D.AlignmentType.CENTER, pb: si > 0 }));
      kids.push(para('IAEB de Guider · ' + sec.rows.length + ' contact' + (sec.rows.length > 1 ? 's' : ''), { size: 11, align: D.AlignmentType.CENTER, after: 120 }));
      var groups = [], idx = {};
      sec.rows.forEach(function (x) { if (!(x.cat in idx)) { idx[x.cat] = groups.length; groups.push({ cat: x.cat, l: [] }); } groups[idx[x.cat]].l.push(x); });
      groups.forEach(function (g) {
        kids.push(blank());
        if (groups.length > 1) kids.push(para((g.cat || 'Sans catégorie') + ' (' + g.l.length + ')', { bold: true, size: 12, keepNext: true, font: TF }));
        var rows = [new D.TableRow({ cantSplit: true, tableHeader: true, children: head.map(function (h, i) { return cell(h, W[i], { bold: true, fill: 'CBE5DA', keepNext: true }); }) })];
        g.l.forEach(function (x, i) {
          var t = x.tels.map(C.fmtPhone).join(' / '), kn = i < 2, c = dir ? [String(i + 1), x.ecole, x.nom, t] : [String(i + 1), x.nom, x.ecole, x.info ? x.info.split(' · ').pop() : '', t];
          rows.push(new D.TableRow({ cantSplit: true, children: c.map(function (v, k) { return cell(v, W[k], { left: k === 1 || k === 2, keepNext: kn }); }) }));
        });
        kids.push(new D.Table({ width: { size: W.reduce(function (a, b) { return a + b; }, 0), type: D.WidthType.DXA }, columnWidths: W, layout: D.TableLayoutType.FIXED, rows: rows }));
      });
    });
    return new D.Document({ creator: 'IAEB Rapports', title: 'Annuaire téléphonique', styles: { default: { document: { run: { font: 'Times New Roman', size: 22 } } } },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838, orientation: D.PageOrientation.PORTRAIT }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children: kids }] });
  }
  function exportWord(all) {
    var tabs = all ? (persons().length ? ['dir', 'n1', 'n2', 'n3', 'all'] : ['dir']) : [S.tab];
    var secs = tabs.map(function (t) { return { tab: t, title: titleOf(t), rows: (all ? source(t) : filter(source(t))) }; });
    window.docx.Packer.toBlob(wordDoc(secs)).then(function (bl) { download(bl, all ? 'Annuaire_IAEB_tous.docx' : 'Annuaire_IAEB_' + (S.tab === 'dir' ? 'directeurs' : LEVEL[S.tab] ? 'niveau' + ROMAN[LEVEL[S.tab]] : 'tous') + '.docx'); }).catch(function (e) { toast('Export impossible : ' + e.message); });
  }

  function cats(list) { var m = {}, o = []; list.forEach(function (x) { if (!(x.cat in m)) { m[x.cat] = 0; o.push(x.cat); } m[x.cat]++; }); return o.map(function (c) { return { c: c, n: m[c] }; }); }
  function filter(list) {
    var s = P.plain(S.q).trim(), d = s.replace(/\D/g, '');
    return list.filter(function (x) {
      if (S.cat && x.cat !== S.cat) return false;
      if (!s) return true;
      return P.plain(x.ecole).indexOf(s) >= 0 || P.plain(x.nom).indexOf(s) >= 0 || P.plain(x.info).indexOf(s) >= 0 || P.plain(x.cat).indexOf(s) >= 0 || (d.length >= 3 && x.tels.some(function (t) { return t.indexOf(d) >= 0; }));
    });
  }

  function phoneRows(x) {
    if (!x.tels.length) return '<div class="ct-no">Aucun numéro</div>';
    return x.tels.map(function (t) {
      return '<div class="ct-tel"><a class="btn ct-call" href="' + C.telUri(t) + '">📞 ' + esc(C.fmtPhone(t)) + '</a>' +
        '<a class="btn sec sm" href="' + C.smsUri(t) + '" aria-label="SMS">✉️ SMS</a>' +
        '<a class="btn sec sm" href="' + C.waUri(t) + '" target="_blank" rel="noopener">💬 WhatsApp</a></div>';
    }).join('');
  }
  function card(x) {
    return '<div class="card ct"><div class="ct-h"><b>' + esc(S.tab === 'dir' ? (x.ecole || '(sans nom d’école)') : x.nom) + '</b>' + (x.cat ? '<span class="pill">' + esc(x.cat) + '</span>' : '') + '</div>' +
      '<div class="ct-n">' + esc(S.tab === 'dir' ? (x.nom || '—') : (x.ecole || '—')) + '</div>' + (x.info ? '<div class="pe-l">' + esc(x.info) + '</div>' : '') + phoneRows(x) +
      '<div class="ct-e"><button class="btn sec sm" type="button" data-a="' + (x.pid ? 'fiche' : 'edit') + '" data-id="' + esc(x.pid || x.id) + '">' + (x.pid ? '👤 Fiche' : '✏️ Modifier') + '</button></div></div>';
  }
  function form(x) {
    var isNew = !x.id, cs = cats(items);
    return '<div class="card"><h3 style="margin-top:0">' + (isNew ? 'Nouveau contact' : 'Modifier le contact') + '</h3>' +
      '<label class="f">Catégorie<input id="ct-cat" list="ct-cats" value="' + esc(x.cat) + '" placeholder="Ex. : PRIMAIRE PUBLIC"></label>' +
      '<datalist id="ct-cats">' + cs.map(function (c) { return '<option value="' + esc(c.c) + '">'; }).join('') + '</datalist>' +
      '<label class="f">École<input id="ct-ecole" value="' + esc(x.ecole) + '"></label>' +
      '<label class="f">Directeur / Directrice<input id="ct-nom" value="' + esc(x.nom) + '"></label>' +
      '<label class="f">Téléphone(s) — séparez par « / »<input id="ct-tel" inputmode="tel" value="' + esc(x.tels.map(C.fmtPhone).join(' / ')) + '" placeholder="6XX XX XX XX"></label>' +
      '<div class="row-b"><button class="btn" type="button" data-a="saveform" data-id="' + esc(x.id || '') + '">Enregistrer</button>' +
      '<button class="btn sec" type="button" data-a="cancel">Annuler</button>' +
      (isNew ? '' : '<button class="btn danger" type="button" data-a="del" data-id="' + esc(x.id) + '">Supprimer</button>') + '</div></div>';
  }

  function render() {
    Array.prototype.forEach.call(tabbar.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === S.tab); });
    if (S.edit) { var cur = S.edit === 'new' ? { cat: '', ecole: '', nom: '', tels: [] } : items.filter(function (x) { return x.id === S.edit; })[0] || { cat: '', ecole: '', nom: '', tels: [] }; view.innerHTML = form(cur); return; }
    var src = source(), cs = cats(src), list = filter(src), hasP = persons().length > 0;
    if (S.cat && !cs.some(function (c) { return c.c === S.cat; })) { S.cat = ''; list = filter(src); }
    var title = titleOf(S.tab);
    var h = '<div class="card ct-bar"><input id="ct-q" class="in" type="search" placeholder="Rechercher : école, nom, numéro…" value="' + esc(S.q) + '" autocomplete="off">' +
      '<div class="row-b" style="margin-top:10px">' + (hasP ? '<button class="btn sm sec" type="button" data-a="exp-csv">📤 Exporter cette liste</button><button class="btn sm sec" type="button" data-a="exp-niv">📊 Excel par niveau</button><button class="btn sm sec" type="button" data-a="word">📄 Word : cette liste</button><button class="btn sm sec" type="button" data-a="word-all">📄 Word : tous les annuaires</button>' :
        '<button class="btn sm" type="button" data-a="new">➕ Ajouter</button><button class="btn sm sec" type="button" data-a="import">📥 Importer</button><button class="btn sm sec" type="button" data-a="exp-csv">📤 Exporter (Excel)</button><button class="btn sm sec" type="button" data-a="word">📄 Word</button>') + '</div></div>';
    if (cs.length > 1) h += '<div class="seg" style="margin:0 0 10px;overflow-x:auto"><button type="button" data-a="cat" data-c="" class="' + (S.cat ? '' : 'on') + '">Tous (' + src.length + ')</button>' +
      cs.map(function (c) { return '<button type="button" data-a="cat" data-c="' + esc(c.c) + '" class="' + (S.cat === c.c ? 'on' : '') + '">' + esc(c.c || 'Sans catégorie') + ' (' + c.n + ')</button>'; }).join('') + '</div>';
    if (!src.length) {
      h += '<div class="card"><b>' + (hasP ? 'Aucun agent dans cet onglet.' : 'L’annuaire est vide.') + '</b>' +
        (hasP ? '' : '<p class="lead" style="margin:6px 0 10px">L’annuaire se remplit tout seul à partir de la <b>mise en place du personnel</b> : ouvrez <a href="#/personnel">Personnel</a> et importez votre classeur. Vous pouvez aussi importer ici un fichier Excel/CSV/JSON (colonnes <i>École</i>, <i>Directeur / Directrice</i>, <i>Téléphone</i>) pour les directeurs.</p>') +
        '<p class="lead" style="margin:0">Les contacts restent <b>sur cet appareil</b> : ils ne sont ni envoyés sur Internet ni ajoutés au dépôt GitHub.</p></div>';
    } else {
      h += '<p class="lead" style="margin:0 0 8px">' + esc(title) + ' — ' + list.length + ' contact' + (list.length > 1 ? 's' : '') + '</p>' + (list.length ? list.slice(0, S.limit).map(card).join('') : '<div class="card">Aucun résultat.</div>');
      if (list.length > S.limit) h += '<button class="btn sec block" type="button" data-a="more">Afficher plus (' + (list.length - S.limit) + ' restants)</button>';
      if (!hasP && items.length) h += '<details style="margin-top:14px"><summary>Plus d’options</summary><div class="in-d"><div class="row-b"><button class="btn sm sec" type="button" data-a="exp-json">Sauvegarde (JSON)</button><button class="btn sm danger" type="button" data-a="clear">Tout effacer</button></div></div></details>';
    }
    view.innerHTML = h;
    var q = document.getElementById('ct-q');
    if (q && S.focusQ) { q.focus(); var n = q.value.length; try { q.setSelectionRange(n, n); } catch (e) { /* ignoré */ } }
  }

  function importFile(f) {
    var name = f.name.toLowerCase(), p;
    if (/\.xlsx$/.test(name)) p = f.arrayBuffer().then(function (b) { if (!window.XlsxLite || typeof DecompressionStream === 'undefined') throw new Error('Lecture .xlsx non disponible ici : enregistrez le fichier en CSV'); return window.XlsxLite.read(b); }).then(C.fromRows);
    else if (/\.json$/.test(name)) p = f.text().then(C.fromJson);
    else p = f.text().then(C.fromCsv);
    p.then(function (inc) {
      if (!inc.length) { toast('Aucun contact trouvé dans ce fichier'); return; }
      var r = C.merge(items, inc); items = r.items; save(); S.cat = ''; S.q = ''; render();
      toast(r.added + ' ajouté' + (r.added > 1 ? 's' : '') + (r.updated ? ', ' + r.updated + ' mis à jour' : ''));
    }).catch(function (e) { toast('Import impossible : ' + (e && e.message || e)); });
  }

  view.addEventListener('input', function (e) { if (e.target.id === 'ct-q') { S.q = e.target.value; S.limit = 60; S.focusQ = true; render(); } });
  view.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), id = b.getAttribute('data-id');
    S.focusQ = false;
    if (a === 'cat') { S.cat = b.getAttribute('data-c'); S.limit = 60; render(); }
    else if (a === 'more') { S.limit += 120; render(); }
    else if (a === 'fiche') { window.Pers.edit(id); location.hash = '#/personnel'; }
    else if (a === 'new') { S.edit = 'new'; render(); window.scrollTo(0, 0); }
    else if (a === 'edit') { S.edit = id; render(); window.scrollTo(0, 0); }
    else if (a === 'cancel') { S.edit = null; render(); }
    else if (a === 'saveform') {
      var v = function (k) { return document.getElementById(k).value; };
      var n = C.norm({ id: id || undefined, cat: v('ct-cat'), ecole: v('ct-ecole'), nom: v('ct-nom'), tels: v('ct-tel') });
      if (!n.ecole && !n.nom) { toast('Indiquez au moins l’école ou le nom'); return; }
      if (id) items = items.map(function (x) { return x.id === id ? n : x; }); else items.push(n);
      save(); S.edit = null; render(); toast('Contact enregistré');
    }
    else if (a === 'del') { if (confirm('Supprimer ce contact ?')) { items = items.filter(function (x) { return x.id !== id; }); save(); S.edit = null; render(); toast('Contact supprimé'); } }
    else if (a === 'import') document.getElementById('fileContacts').click();
    else if (a === 'exp-csv') {
      var rows = filter(source()).map(function (x) { return { cat: x.cat, ecole: x.ecole, nom: x.nom, tels: x.tels }; });
      download(new Blob([C.toCsv(rows, S.tab === 'dir' ? '' : 'Noms et prénoms')], { type: 'text/csv;charset=utf-8' }), 'Annuaire_IAEB_' + (S.tab === 'dir' ? 'directeurs' : LEVEL[S.tab] ? 'niveau' + ROMAN[LEVEL[S.tab]] : 'tous') + '.csv');
    }
    else if (a === 'word') exportWord(false);
    else if (a === 'word-all') exportWord(true);
    else if (a === 'exp-niv') {
      var ps = persons(), head = ['N°', 'Noms et prénoms', 'École', 'Grade', 'Fonction', 'Classe tenue', 'Téléphone(s)'].map(function (h) { return { v: h, s: 1 }; });
      function sheet(name, l) {
        var rows = [[{ v: name, s: 3 }], [], head];
        P.sortItems(l).forEach(function (p, i) { rows.push([i + 1, p.nom, p.ecole, p.grade, p.fonction, p.classe, P.phones(p).map(C.fmtPhone).join(' / ')].map(function (v) { return { v: v, s: 5 }; })); });
        return { name: name, rows: rows, widths: [5, 32, 32, 10, 12, 12, 26], freeze: 3 };
      }
      var sh = [sheet('Directeurs', ps.filter(P.isDirector))];
      [1, 2, 3].forEach(function (n) { sh.push(sheet('Niveau ' + ROMAN[n], ps.filter(function (p) { return P.levelsOf(p).indexOf(n) >= 0; }))); });
      sh.push(sheet('Tous', ps));
      download(window.PersExport.buildXlsx(sh), 'Annuaire_IAEB_par_niveau.xlsx');
    }
    else if (a === 'exp-json') download(new Blob([C.toJson(items)], { type: 'application/json' }), 'Annuaire_IAEB.json');
    else if (a === 'clear') { if (confirm('Effacer tout l’annuaire de cet appareil ?\n\nPensez à exporter une sauvegarde avant.')) { items = []; save(); S.cat = ''; render(); toast('Annuaire effacé'); } }
  });
  tabbar.addEventListener('click', function (e) { var b = e.target.closest('button[data-t]'); if (!b) return; S.tab = b.getAttribute('data-t'); S.cat = ''; S.edit = null; S.limit = 60; S.focusQ = false; render(); window.scrollTo(0, 0); });
  document.getElementById('fileContacts').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); });

  window.Contacts = { render: function () { S.edit = null; S.focusQ = false; items = load(); render(); }, count: function () { return items.length; } };
})();
