/* Taux de couverture — interface (menus, saisie, contrôles, export Word). */
(function () {
  'use strict';
  var TC = window.TC, KEY = 'tc_data_v1', RIKEY = 'ri_data_v1';
  var D = load();
  var S = { tab: 'prog', cls: {}, goto: null, qEdit: false };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // ---------- stockage ----------
  function load() {
    try { var r = localStorage.getItem(KEY); if (r) return TC.normalize(JSON.parse(r)); } catch (e) { /* ignoré */ }
    return TC.emptyData();
  }
  var saveT = null;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(D)); }
      catch (e) { toast('Enregistrement impossible (mémoire pleine). Exportez vos données.'); }
    }, 250);
  }
  function toast(msg) {
    var t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function download(blob, name) {
    if (window.AndroidSave && window.AndroidSave(blob, name)) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2500);
  }

  // ---------- en-tête (repris de « Rendement interne » quand c'est vide ici) ----------
  function riHeader() {
    var h = window.RI.defaultHeader();
    try {
      var r = JSON.parse(localStorage.getItem(RIKEY) || 'null');
      if (r && r.header) ['lines', 'logo', 'annee', 'lieu', 'date', 'signataire'].forEach(function (k) { if (r.header[k]) h[k] = r.header[k]; });
    } catch (e) { /* ignoré */ }
    return h;
  }
  function effHeader(lang) {
    var r = riHeader(), h = D.header;
    return {
      lines: r.lines, logo: r.logo,
      annee: h.annee || r.annee || '', lieu: h.lieu || r.lieu || '', date: h.date || '',
      signataire: h.signataire || r.signataire || '', titre: h.titre || window.TCDocx.DEF_TITLE[lang]
    };
  }

  // ---------- routes ----------
  var F = TC.CFG;
  function parentOf(parts) {
    if (!parts.length) return '#/';
    if (parts.length === 1 && (parts[0] === 'fr' || parts[0] === 'en')) return '#/tc';
    if (F[parts[0]]) return '#/tc/' + F[parts[0]].sub;
    return '#/tc';
  }
  function setBar(title, sub, parts, showTabs) {
    $('#tcTitle').textContent = title; $('#tcSub').textContent = (sub || '') + (window.Years ? ' · ' + window.Years.current() : '');
    $('#tcBack').setAttribute('data-href', parentOf(parts));
    $('#tc-tabbar').hidden = !showTabs;
  }
  function bigBtn(href, ico, title, sub, extra) {
    return '<a class="bigbtn" href="' + href + '"><span class="bb-ico">' + ico + '</span><span class="bb-t"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' + (extra || '') + '<span class="bb-go">›</span></a>';
  }

  function render(parts) {
    parts = parts || [];
    var v = $('#tc-view');
    if (!parts.length) {
      setBar('Taux de couverture', 'Programmes et heures', parts, false);
      v.innerHTML = '<h2>Taux de couverture</h2><p class="lead">Choisissez le sous-système.</p>' +
        bigBtn('#/tc/fr', '📘', 'Sous-système francophone', 'Écoles préscolaires · Écoles primaires') +
        bigBtn('#/tc/en', '📗', 'Sous-système anglophone', 'Nursery schools · Primary schools') +
        '<h3>Toutes les fiches</h3><p class="lead">Un seul fichier Word : préscolaire et primaire francophones, puis nursery et primary anglophones (programmes puis heures pour chaque fiche).</p>' +
        '<div class="btns"><button class="btn block" data-a="docxall">Exporter toutes les fiches (Word)</button></div>';
    } else if (parts[0] === 'fr' || parts[0] === 'en') {
      var fr = parts[0] === 'fr';
      setBar(fr ? 'Sous-système francophone' : 'Sous-système anglophone', 'Taux de couverture', parts, false);
      var ids = fr ? ['fr-pre', 'fr-pri'] : ['en-nur', 'en-pri'];
      v.innerHTML = '<h2>' + (fr ? 'Sous-système francophone' : 'Sous-système anglophone') + '</h2><p class="lead">' + (fr ? 'Documents en français.' : 'Documents in English.') + '</p>' +
        ids.map(function (id) {
          var c = TC.completeness(D, id);
          return bigBtn('#/tc/' + id, F[id].icon, F[id].label, fr ? 'Programmes · Heures' : 'Programme · Time', '<span class="bb-chip">' + c.pct + ' %</span>');
        }).join('');
    } else if (F[parts[0]]) {
      var fid = parts[0]; if (S.fid !== fid) S.qEdit = false; S.fid = fid;
      var t = parts[1] || S.tab; if (['prog', 'heu', 'info', 'chk', 'doc'].indexOf(t) < 0) t = 'prog';
      S.tab = t;
      setBar(F[fid].label, F[fid].sub === 'fr' ? 'Sous-système francophone' : 'Sous-système anglophone', parts, true);
      renderForm(fid);
    } else { location.hash = '#/tc'; }
    if (parts.length < 2) window.scrollTo(0, 0);
  }

  // ---------- formulaire ----------
  function renderForm(fid) {
    var v = $('#tc-view');
    var tabs = $('#tc-tabbar').querySelectorAll('button');
    [].forEach.call(tabs, function (b) { b.classList.toggle('on', b.getAttribute('data-t') === S.tab); });
    var warns = TC.validate(D).filter(function (w) { return w.form === fid; });
    var bd = $('#tcBadge'); bd.hidden = !warns.length; bd.textContent = warns.length;
    $('#tc-tabbar').querySelector('[data-t=prog] span:last-child').textContent = F[fid].kinds.prog.tab;
    $('#tc-tabbar').querySelector('[data-t=heu] span:last-child').textContent = F[fid].kinds.heu.tab;
    $('#tc-tabbar').querySelector('[data-t=info] span:last-child').textContent = tx('Infos', 'Info');
    var cs = $('#tc-tabbar').querySelector('[data-t=chk] span:last-child'); cs.firstChild.textContent = tx('Contrôles', 'Checks');
    $('#tc-tabbar').querySelector('[data-t=doc] span:last-child').textContent = 'Word';
    if (S.tab === 'prog' || S.tab === 'heu') v.innerHTML = rowsView(fid, S.tab);
    else if (S.tab === 'info') v.innerHTML = infoView(fid);
    else if (S.tab === 'chk') v.innerHTML = chkView(fid, warns);
    else v.innerHTML = docView(fid);
    if (S.goto) {
      var g = S.goto; S.goto = null;
      var el = v.querySelector('[data-r="' + g.row + '"][data-k="' + g.k + '"]');
      if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); }
    }
  }

  // texte selon la langue de la fiche affichée (français par défaut)
  function tx(fr, en) { return S.fid && F[S.fid] && F[S.fid].lang === 'en' ? en : fr; }

  function pcClass(p) { return p == null ? '' : p > 100.0001 ? 'over' : p >= 75 ? 'hi' : p >= 50 ? 'mid' : 'lo'; }
  function pcHtml(p) { return p == null ? '–' : TC.fmtP(p) + ' %'; }

  function rowsView(fid, kind) {
    var f = F[fid], K = f.kinds[kind], unit = K.unit, en = f.lang === 'en';
    var cl = TC.classList(fid), cur = S.cls[fid];
    if (!cl.some(function (c) { return c.id === cur; })) cur = cl[0].id;
    S.cls[fid] = cur;
    var out = TC.compute(D, fid, kind, cur), sec = TC.sectionFor(fid, kind, cur);
    var hasSub = sec.rows.some(function (r) { return r.t === 's'; });
    var n = D.trim || 1, st = ' style="--c:' + (n + 1) + '"';
    var h = '<div class="seg trim" id="tcTrim"><span class="lab">' + (en ? 'Term' : 'Trimestre') + '</span>' + [1, 2, 3].map(function (t) {
      return '<button type="button" data-trim="' + t + '" class="' + (t === n ? 'on' : '') + '">' + (en ? 'Term ' : 'T') + t + '</button>';
    }).join('') + '</div>';
    h += '<div class="seg" id="tcSeg">' + cl.map(function (c) {
      return '<button type="button" data-cls="' + c.id + '" class="' + (c.id === cur ? 'on' : '') + '">' + esc(c.label) + '</button>';
    }).join('') + '</div>';
    h += '<h2>' + esc(K.title.replace(/^FICHE (DU|DES) /, '').toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); })) + '</h2>';
    h += '<p class="lead">' + (en ? 'Enter the cumulative figures at the end of each term. Totals and rates are calculated automatically.' :
      'Saisissez les valeurs cumulées à la fin de chaque trimestre. Les totaux et les taux sont calculés automatiquement.') +
      (unit === 'h' ? ' ' + (en ? 'Hours: 13h30 or 13,5.' : 'Heures : 13h30 ou 13,5.') : '') + '</p>';
    h += '<div class="qbar"><span>' + (S.qEdit ? '🔓 ' + (en ? 'Annual totals can be edited' : 'Totaux annuels modifiables') : '🔒 ' + (en ? 'Annual totals locked' : 'Totaux annuels verrouillés')) + '</span>' +
      '<button type="button" class="btn sec sm" data-a="qlock">' + (S.qEdit ? (en ? 'Lock' : 'Verrouiller') : (en ? 'Edit' : 'Modifier')) + '</button></div>';
    h += '<div class="tchead"' + st + '><span>' + esc(en ? 'Annual' : 'Annuel') + '</span>' + [1, 2, 3].slice(0, n).map(function (t) { return '<span>' + (en ? 'Term ' : 'T') + t + '</span>'; }).join('') + '</div>';
    out.forEach(function (o) {
      var r = o.row, derived = r.t !== 'i', cls = 'tcr ' + r.t + ((hasSub && r.dom) ? ' dom' : '');
      h += '<div class="' + cls + '" data-rid="' + r.id + '"><div class="tcl">' + esc(r.label) + '</div><div class="tcg"' + st + '>';
      if (derived) {
        h += '<span class="ro" data-s="q">' + esc(o.na ? '/' : TC.toInput(o.q, unit)) + '</span>';
        for (var i = 0; i < n; i++) h += '<span class="ro" data-s="f' + i + '">' + esc(TC.toInput(o.f[i], unit)) + '</span>';
      } else {
        h += S.qEdit ? '<input class="num tq' + (o.edited ? ' ed' : '') + '" data-r="' + r.id + '" data-k="q" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="' + esc(TC.toInput(o.q, unit)) + '" aria-label="' + esc(r.label) + ' — quota">'
          : '<span class="ro lockq' + (o.edited ? ' ed' : '') + '" title="' + esc(en ? 'Annual total (locked)' : 'Total annuel (verrouillé)') + '">' + esc(o.na ? '/' : TC.toInput(o.q, unit)) + '</span>';
        for (var j = 0; j < n; j++) h += (o.na || j < n - 1) ? '<span class="ro' + (j < n - 1 ? ' past' : '') + '">' + (o.na ? '/' : esc(TC.toInput(o.f[j], unit)) || '–') + '</span>' :
          '<input class="num" data-r="' + r.id + '" data-k="' + j + '" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="' + esc(TC.toInput(o.f[j], unit)) + '" aria-label="' + esc(r.label) + ' — T' + (j + 1) + '">';
      }
      h += '</div><div class="tcp"' + st + '><span></span>';
      for (var p = 0; p < n; p++) h += '<span class="pc ' + pcClass(o.pct[p]) + '" data-s="p' + p + '">' + (o.na ? '/' : pcHtml(o.pct[p])) + '</span>';
      h += '</div>';
      if (o.q2 != null && n <= 2) h += '<div class="tcq2"><label>' + (en ? 'Target for T1 and T2' : 'Objectif cumulé T1 et T2') + ' ' + (S.qEdit ? '<input class="num sm' + (o.q2 !== r.qt ? ' ed' : '') + '" data-r="' + r.id + '" data-k="q2" inputmode="decimal" enterkeyhint="next" value="' + esc(TC.toInput(o.q2, unit)) + '">' : '<b>' + esc(TC.toInput(o.q2, unit)) + '</b>') + '</label></div>';
      h += '</div>';
    });
    return h;
  }

  // mise à jour en direct sans tout redessiner
  function live() {
    var fid = S.fid, kind = S.tab, cls = S.cls[fid];
    var K = F[fid].kinds[kind], unit = K.unit, n = D.trim || 1;
    TC.compute(D, fid, kind, cls).forEach(function (o) {
      var row = $('#tc-view [data-rid="' + o.id + '"]'); if (!row) return;
      if (o.row.t !== 'i') {
        var q = row.querySelector('[data-s=q]'); if (q) q.textContent = o.na ? '/' : TC.toInput(o.q, unit);
        for (var i = 0; i < n; i++) { var e = row.querySelector('[data-s=f' + i + ']'); if (e) e.textContent = TC.toInput(o.f[i], unit); }
      }
      for (var p = 0; p < n; p++) { var c = row.querySelector('[data-s=p' + p + ']'); if (c) { c.className = 'pc ' + pcClass(o.pct[p]); c.textContent = o.na ? '/' : pcHtml(o.pct[p]); } }
    });
    var warns = TC.validate(D).filter(function (w) { return w.form === fid; });
    var bd = $('#tcBadge'); bd.hidden = !warns.length; bd.textContent = warns.length;
  }

  function onInput(el) {
    if (S.tab !== 'prog' && S.tab !== 'heu') return;   // champ déjà quitté (changement d'onglet)
    var fid = S.fid, kind = S.tab, cls = S.cls[fid], rid = el.getAttribute('data-r'), k = el.getAttribute('data-k');
    var val = TC.parseInput(el.value);
    if (typeof val === 'number' && isNaN(val) || (k !== 'q' && val === '/')) { el.classList.add('bad'); return; }
    el.classList.remove('bad');
    if (k === 'q') {
      if (val === null || val === TC.defaultQ(fid, kind, cls, rid)) { TC.setCell(D, fid, kind, cls, rid, 'q', null); el.classList.remove('ed'); }
      else { TC.setCell(D, fid, kind, cls, rid, 'q', val); el.classList.add('ed'); }
    } else if (k === 'q2') {
      var row = TC.sectionFor(fid, kind, cls).rows.filter(function (r) { return r.id === rid; })[0];
      if (val === null || val === row.qt) { TC.setCell(D, fid, kind, cls, rid, 'q2', null); el.classList.remove('ed'); }
      else { TC.setCell(D, fid, kind, cls, rid, 'q2', val); el.classList.add('ed'); }
    } else TC.setCell(D, fid, kind, cls, rid, k, val);
    save(); live();
  }
  function onChange(el) {   // à la sortie du champ : réécrire proprement la valeur
    if (S.tab !== 'prog' && S.tab !== 'heu') return;
    var fid = S.fid, kind = S.tab, cls = S.cls[fid], rid = el.getAttribute('data-r'), k = el.getAttribute('data-k');
    var o = TC.compute(D, fid, kind, cls).filter(function (x) { return x.id === rid; })[0], unit = F[fid].kinds[kind].unit;
    el.classList.remove('bad');
    el.value = k === 'q' ? TC.toInput(o.q, unit) : k === 'q2' ? TC.toInput(o.q2, unit) : TC.toInput(o.f[+k], unit);
  }

  // ---------- informations ----------
  function infoView(fid) {
    var f = F[fid], r = riHeader(), h = D.header, lang = f.lang, en = lang === 'en';
    function fld(k, label, ph) { return '<label class="f">' + label + '<input data-h="' + k + '" value="' + esc(h[k]) + '" placeholder="' + esc(ph) + '"></label>'; }
    return '<h2>' + (en ? 'Document information' : 'Informations du document') + '</h2><p class="lead">' + (en ?
        'This information is shared by the four documents. Empty fields use the ones from “Rendement interne” (administrative header, logo, school year, place).' :
        'Ces informations sont communes aux quatre documents. Les champs laissés vides reprennent ceux de « Rendement interne » (en-tête administratif, logo, année scolaire, lieu).') + '</p>' +
      '<div class="card">' + fld('annee', en ? 'School year' : 'Année scolaire', r.annee || '2025/2026') + fld('lieu', en ? 'Done at' : 'Fait à', r.lieu || 'Guider') +
      fld('date', 'Date', en ? 'e.g. 12 December 2026' : 'ex. 12 décembre 2026') +
      fld('titre', en ? 'Signatory title' : 'Titre du signataire', window.TCDocx.DEF_TITLE[lang]) + fld('signataire', en ? 'Signatory name' : 'Nom du signataire', r.signataire || '') + '</div>' +
      '<h3>' + (en ? 'Annual totals' : 'Quotas') + '</h3><div class="btns"><button class="btn sec sm" data-a="resetq">' + (en ? 'Restore the template’s annual totals (' : 'Rétablir les quotas de la maquette (') + esc(f.label) + ')</button></div>' +
      '<h3>' + (en ? 'Data' : 'Données') + '</h3><div class="btns"><button class="btn sec sm" data-a="exportjson">' + (en ? 'Save (JSON)' : 'Sauvegarder (JSON)') + '</button><button class="btn sec sm" data-a="importjson">' + (en ? 'Import' : 'Importer') + '</button></div>' +
      '<div class="btns"><button class="btn danger sm" data-a="clearform">' + (en ? 'Clear the values of this form' : 'Effacer les valeurs de ce document') + '</button><button class="btn danger sm" data-a="clearall">' + (en ? 'Clear everything' : 'Tout effacer') + '</button></div>';
  }

  // ---------- contrôles ----------
  function chkView(fid, warns) {
    var c = TC.completeness(D, fid), en = F[fid].lang === 'en';
    var h = '<h2>' + (en ? 'Checks' : 'Contrôles') + '</h2><div class="card"><b>' + c.pct + ' %</b> ' + (en ? 'of the values are entered (' + c.filled + ' of ' + c.total + ', up to Term ' + (D.trim || 1) + ').' : 'des valeurs sont saisies (' + c.filled + ' sur ' + c.total + ', jusqu’au trimestre ' + (D.trim || 1) + ').') + '</div>';
    if (!warns.length) return h + '<div class="card ok">' + (en ? 'No anomaly detected.' : 'Aucune anomalie détectée.') + '</div>';
    h += '<p class="lead">' + (en ? 'Tap a line to go to the field.' : 'Touchez une ligne pour aller au champ concerné.') + '</p>';
    warns.forEach(function (w, i) {
      var k = F[fid].kinds[w.kind].tab, cls = TC.classList(fid).filter(function (c2) { return c2.id === w.cls; })[0].label;
      h += '<button class="card warnrow" data-w="' + i + '"><b>' + esc(cls) + ' · ' + esc(k) + '</b><br>' + esc(w.msg) + '</button>';
    });
    S.warns = warns;
    return h;
  }

  // ---------- export ----------
  function docView(fid) {
    var f = F[fid], en = f.lang === 'en';
    return '<h2>' + (en ? 'Word document' : 'Document Word') + '</h2><p class="lead">' + esc(f.label) + ' — ' + esc(f.kinds.prog.title) + (en ? ' then ' : ' puis ') + esc(f.kinds.heu.title) + '. ' + (en ? 'A4 landscape, cover page for each part, administrative header, signature.' : 'Format A4 portrait, page de couverture pour chaque partie, en-tête administratif, signature.') + '</p>' +
      '<div class="btns"><button class="btn block" data-a="docx">' + (en ? 'Generate the Word file (.docx)' : 'Générer le fichier Word (.docx)') + '</button></div>' +
      '<div class="btns"><button class="btn sec block" data-a="docxall">' + (en ? 'Export all forms in a single file' : 'Exporter toutes les fiches en un seul fichier') + '</button></div>' +
      '<p class="lead">' + (en ? 'Empty values stay empty in the document. Check the “Checks” tab before exporting.' : 'Les valeurs vides restent vides dans le document. Vérifiez l’onglet « Contrôles » avant d’exporter.') + '</p>';
  }
  function exportDocx() {
    var fid = S.fid, f = F[fid];
    if (!window.docx) { toast(tx('Bibliothèque Word indisponible', 'Word library unavailable')); return; }
    try {
      var H = effHeader(f.lang), doc = window.TCDocx.build(D, fid, H);
      window.docx.Packer.toBlob(doc).then(function (b) {
        download(b, f.file + '_' + String(H.annee || '').replace(/[^\w]+/g, '-') + '.docx'); toast(tx('Document généré', 'Document generated'));
      });
    } catch (e) { toast('Erreur : ' + e.message); }
  }

  function exportAll() {
    if (!window.docx) { toast('Bibliothèque Word indisponible'); return; }
    try {
      if (!window.TCDocx.buildAll) { toast('Mise à jour incomplète : actualisez la page (ou réinstallez l’application)'); return; }
      var doc = window.TCDocx.buildAll(D, TC.FORM_IDS, function (lang) { return effHeader(lang); });
      window.docx.Packer.toBlob(doc).then(function (b) {
        download(b, 'Taux_couverture_toutes_fiches_' + String(effHeader('fr').annee || '').replace(/[^\w]+/g, '-') + '.docx'); toast('Fichier généré');
      });
    } catch (e) { toast('Erreur : ' + e.message); }
  }

  // ---------- événements ----------
  var view = $('#tc-view');
  view.addEventListener('input', function (e) {
    var t = e.target; t._dirty = true;
    if (t.hasAttribute && t.hasAttribute('data-r')) onInput(t);
    else if (t.hasAttribute && t.hasAttribute('data-h')) { D.header[t.getAttribute('data-h')] = t.value; if (t.getAttribute('data-h') === 'annee' && window.Years) window.Years.rename(t.value); save(); }
  });
  view.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key !== 'Enter' || !t.matches || !t.matches('input.num[data-r]')) return;
    e.preventDefault();
    var k = t.getAttribute('data-k'), all = [].slice.call(view.querySelectorAll('input.num[data-r][data-k="' + k + '"]')), i = all.indexOf(t), nx = all[i + 1];
    if (nx) { nx.focus(); nx.select(); nx.scrollIntoView({ block: 'center' }); } else t.blur();
  });
  view.addEventListener('focusin', function (e) { var t = e.target; if (t.matches && t.matches('input.num[data-r]')) { t._dirty = false; setTimeout(function () { if (!t._dirty) t.select(); }, 0); } });
  view.addEventListener('change', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-r')) onChange(e.target); });
  view.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-trim')) { D.trim = +b.getAttribute('data-trim'); save(); renderForm(S.fid); return; }
    if (b.hasAttribute('data-cls')) { S.cls[S.fid] = b.getAttribute('data-cls'); renderForm(S.fid); window.scrollTo(0, 0); return; }
    if (b.hasAttribute('data-w')) {
      var w = S.warns[+b.getAttribute('data-w')];
      S.cls[S.fid] = w.cls; S.tab = w.kind; D.trim = Math.max(D.trim || 1, w.term + 1); save(); S.goto = { row: w.row, k: String(w.term) };
      location.hash = '#/tc/' + S.fid + '/' + w.kind; return;
    }
    var a = b.getAttribute('data-a'); if (!a) return;
    var fid = S.fid;
    if (a === 'qlock') {
      if (!S.qEdit && !confirm(F[fid].lang === 'en' ? 'The annual totals come from the official templates. Edit them anyway?' : 'Les totaux annuels viennent des maquettes officielles. Voulez-vous vraiment les modifier ?')) return;
      S.qEdit = !S.qEdit; var y = window.scrollY; renderForm(fid); window.scrollTo(0, y);
    }
    else if (a === 'docx') exportDocx();
    else if (a === 'docxall') exportAll();
    else if (a === 'exportjson') { download(new Blob([JSON.stringify(D)], { type: 'application/json' }), 'Taux_couverture_donnees.json'); toast(tx('Données sauvegardées', 'Data saved')); }
    else if (a === 'importjson') $('#fileTc').click();
    else if (a === 'resetq') {
      if (!confirm(tx('Rétablir les quotas de la maquette pour ce document ?', 'Restore the template’s annual totals for this form?'))) return;
      var fd = D.forms[fid]; if (fd) TC.KINDS.forEach(function (k) { var kd = fd[k]; if (kd) Object.keys(kd).forEach(function (c) { Object.keys(kd[c]).forEach(function (r) { delete kd[c][r].q; delete kd[c][r].q2; if (!kd[c][r].f) delete kd[c][r]; }); }); });
      save(); toast(tx('Quotas rétablis', 'Annual totals restored'));
    } else if (a === 'clearform') { if (confirm(tx('Effacer toutes les valeurs saisies pour ' + F[fid].label + ' ?', 'Clear all the values entered for ' + F[fid].label + '?'))) { delete D.forms[fid]; save(); toast(tx('Valeurs effacées', 'Values cleared')); renderForm(fid); } }
    else if (a === 'clearall') { if (confirm(tx('Tout effacer (informations et valeurs de tous les documents) ?', 'Clear everything (information and values of all documents)?'))) { D = TC.emptyData(); save(); toast(tx('Données effacées', 'Data cleared')); renderForm(fid); } }
  });
  $('#fileTc').addEventListener('change', function (e) {
    var file = e.target.files[0]; e.target.value = ''; if (!file) return;
    var rd = new FileReader();
    rd.onload = function () {
      try { var nd = TC.normalize(JSON.parse(rd.result)); if (confirm(tx('Remplacer les données actuelles par celles du fichier ?', 'Replace the current data with the file’s?'))) { D = nd; save(); renderForm(S.fid); toast(tx('Données importées', 'Data imported')); } }
      catch (er) { toast(tx('Fichier illisible', 'Unreadable file')); }
    };
    rd.readAsText(file);
  });
  $('#tc-tabbar').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    location.hash = '#/tc/' + S.fid + '/' + b.getAttribute('data-t');
  });
  $('#tcBack').addEventListener('click', function () { location.hash = this.getAttribute('data-href'); });
  $('#tcHome').addEventListener('click', function () { location.hash = '#/'; });

  window.TCApp = { render: render };
})();
