/* Rendement interne — interface (téléphone d'abord). Données enregistrées localement. */
(function () {
  'use strict';
  var KEY = 'ri_data_v1';
  var CL = RI.CLASSES, SUBIN = RI.INPUT_SUBS, COMP = RI.COMPETENCES, Obs = RIObs;

  var D = load();
  var S = { tab: 'head', effSub: 'fra', admSub: 'fra', admK: '1A' };
  var view = document.getElementById('view');
  var saveT = null;

  // ---------- utilitaires ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function subLabel(id) { return RI.SUB_BY_ID[id].label; }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return RI.normalize(JSON.parse(raw));
    } catch (e) { /* ignore */ }
    return RI.emptyData();
  }
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(D)); }
      catch (e) { toast('Enregistrement impossible (mémoire pleine). Exportez vos données.'); }
    }, 250);
  }
  function download(blob, name) {
    if (window.AndroidSave && window.AndroidSave(blob, name)) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2500);
  }
  function fileBase() {
    return 'Rendement_interne_T' + D.header.trimestre + '_' + String(D.header.annee || '').replace(/[^\w]+/g, '-');
  }

  // ---------- état dérivé ----------
  var cache = null;
  function checks() {
    if (!cache) {
      var list = RI.validate(D), bad = {};
      list.forEach(function (x) {
        if (x.level === 'error' && x.where) bad[[x.where.tab, x.where.k || '', x.where.sub, x.where.cls, x.where.field].join('|')] = true;
      });
      cache = { list: list, bad: bad, comp: RI.completeness(D) };
    }
    return cache;
  }
  function invalidate() { cache = null; }
  function nErr() { return checks().list.filter(function (x) { return x.level === 'error'; }).length; }
  function nWarn() { return checks().list.filter(function (x) { return x.level === 'warn'; }).length; }
  function isBad(tab, k, sub, cls, f) { return !!checks().bad[[tab, k || '', sub, cls, f].join('|')]; }

  function effStatus(sub) {
    var n = 0, bad = false;
    CL.forEach(function (c) { ['eg', 'ef', 'pg', 'pf'].forEach(function (f) { if (D.eff[sub][c.id][f] != null) n++; if (isBad('eff', '', sub, c.id, f)) bad = true; }); });
    return bad ? 'err' : (n === 24 ? 'ok' : (n ? 'part' : ''));
  }
  function admStatus(k, sub) {
    var n = 0, bad = false;
    CL.forEach(function (c) { ['g', 'f'].forEach(function (f) { if (D.adm[k][sub][c.id][f] != null) n++; if (isBad('adm', k, sub, c.id, f)) bad = true; }); });
    return bad ? 'err' : (n === 12 ? 'ok' : (n ? 'part' : ''));
  }

  // ---------- chrome ----------
  function chrome() {
    var h = D.header, tr = RI.TRIMESTRES[h.trimestre];
    $('#subtitle').textContent = 'IAEB ' + (h.iaeb || '…') + ' · ' + tr.low + ' ' + h.annee;
    var c = checks().comp.all, p = c.total ? Math.round(c.filled * 100 / c.total) : 0;
    $('#progress').textContent = p + ' % saisi';
    var e = nErr(), b = $('#badge');
    b.hidden = !e; b.textContent = e;
    $$('#tabbar button').forEach(function (btn) { btn.classList.toggle('on', btn.dataset.tab === S.tab); });
  }

  // ---------- composants ----------
  function inp(tab, sub, cls, f, val, k) {
    var bad = isBad(tab, k, sub, cls, f);
    return '<input class="num' + (val == null ? ' empty' : '') + (bad ? ' bad' : '') + '" inputmode="numeric" autocomplete="off" data-in="' + tab + '" data-sub="' + sub + '" data-cls="' + cls + '" data-f="' + f + '"' + (k ? ' data-k="' + k + '"' : '') + ' value="' + (val == null ? '' : val) + '" aria-label="' + esc(f) + '">';
  }
  function segHtml(kind, items) {
    return '<div class="seg" id="seg-' + kind + '">' + items.map(function (it) {
      return '<button type="button" data-seg="' + kind + '" data-id="' + it.id + '" class="' + (it.on ? 'on' : '') + '">' + esc(it.label) + '<span class="dot ' + it.st + '"></span></button>';
    }).join('') + '</div>';
  }
  function pcClass(p) { return p == null ? '' : (p > 100 ? 'lo' : (p >= 75 ? 'hi' : (p >= 50 ? 'mid' : 'lo'))); }

  // ---------- onglet En-tête ----------
  function tabHead() {
    var h = D.header;
    var pairs = h.lines.map(function (l, i) {
      return '<div class="pair"><div class="row"><b class="grow" style="font-size:13px;color:var(--mut)">Ligne ' + (i + 1) + '</b>' +
        '<button class="btn sm danger" data-act="delline" data-i="' + i + '" type="button">Supprimer</button></div>' +
        '<label class="f">Français<input data-hl="' + i + ':fr" value="' + esc(l.fr) + '"></label>' +
        '<label class="f">Anglais<input data-hl="' + i + ':en" value="' + esc(l.en) + '"></label></div>';
    }).join('');
    return '<h2>En-tête du rapport</h2><p class="lead">Ces informations apparaissent sur la première page (couverture). Tout est modifiable.</p>' +
      '<div class="card"><label class="f">Année scolaire<input data-h="annee" value="' + esc(h.annee) + '" placeholder="2025/2026"></label>' +
      '<label class="f">Trimestre<select data-h="trimestre">' + [1, 2, 3].map(function (n) { return '<option value="' + n + '"' + (h.trimestre === n ? ' selected' : '') + '>' + RI.TRIMESTRES[n].fr.charAt(0) + RI.TRIMESTRES[n].fr.slice(1).toLowerCase() + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">Titre — ligne 1<input data-h="titre1" value="' + esc(h.titre1) + '"></label>' +
      '<label class="f">Titre — ligne 2<input data-h="titre2" value="' + esc(h.titre2) + '"></label>' +
      '<label class="f">Titre en anglais<input data-h="titreEn" value="' + esc(h.titreEn) + '"></label></div>' +
      '<div class="card"><label class="f">Nom de l’IAEB (ex. Guider)<input data-h="iaeb" value="' + esc(h.iaeb) + '"></label>' +
      '<label class="f">Fait à<input data-h="lieu" value="' + esc(h.lieu) + '"></label>' +
      '<label class="f">Date (laisser vide pour une ligne à remplir à la main)<input data-h="date" value="' + esc(h.date) + '" placeholder="ex. 12 octobre 2026"></label>' +
      '<label class="f">Nom du signataire (facultatif)<input data-h="signataire" value="' + esc(h.signataire) + '"></label></div>' +
      '<div class="card"><div class="row"><div class="grow"><b>Logo / armoiries</b><div class="lead" style="margin:2px 0 0">Facultatif, affiché au centre de l’en-tête.</div></div>' +
      (h.logo ? '<img class="logo-prev" alt="" src="' + h.logo + '">' : '') + '</div>' +
      '<div class="btns"><button class="btn sec sm" data-act="logo" type="button">Choisir une image</button>' + (h.logo ? '<button class="btn danger sm" data-act="nologo" type="button">Retirer</button>' : '') + '</div></div>' +
      '<h3>Lignes administratives (français / anglais)</h3><div class="card">' + (pairs || '<p class="lead">Aucune ligne.</p>') +
      '<div class="btns"><button class="btn sec sm" data-act="addline" type="button">+ Ajouter une ligne</button><button class="btn danger sm" data-act="resetlines" type="button">Valeurs par défaut</button></div></div>';
  }

  // ---------- onglet Effectifs ----------
  function tabEff() {
    var sub = S.effSub;
    var seg = segHtml('eff', SUBIN.map(function (s) { return { id: s.id, label: s.label, on: s.id === sub, st: effStatus(s.id) }; }));
    var cards = CL.map(function (c) {
      var e = D.eff[sub][c.id];
      return '<div class="card cls"><div class="hd"><b>' + c.label + '</b></div>' +
        '<div class="hdr3"><span></span><span>Garçons</span><span>Filles</span><span>Total</span></div>' +
        '<div class="grid3"><span class="lab">Effectifs</span>' + inp('eff', sub, c.id, 'eg', e.eg) + inp('eff', sub, c.id, 'ef', e.ef) + '<div class="tot" data-calc="effT:' + sub + ':' + c.id + '"></div></div>' +
        '<div class="grid3"><span class="lab">Présents</span>' + inp('eff', sub, c.id, 'pg', e.pg) + inp('eff', sub, c.id, 'pf', e.pf) + '<div class="tot" data-calc="presT:' + sub + ':' + c.id + '"></div></div></div>';
    }).join('');
    return '<h2>Effectifs et présents</h2><p class="lead">À saisir <b>une seule fois</b> par sous-système : ils servent à toutes les compétences. Le secteur public et le total IAEB sont calculés automatiquement.</p>' +
      seg + cards +
      '<div class="card sumrow"><div class="kv"><span>Total ' + esc(subLabel(sub)) + ' — effectifs</span><b data-calc="sumEff:' + sub + '"></b></div><div class="kv"><span>Total — présents</span><b data-calc="sumPres:' + sub + '"></b></div></div>' +
      '<details><summary>Totaux calculés : Public et IAEB</summary><div class="in-d">' + derivedEffTables() + '</div></details>';
  }
  function derivedEffTables() {
    function tbl(sub) {
      var t = RI.getTable(D, sub, null);
      return '<h3 style="margin-top:4px">' + esc(subLabel(sub)) + '</h3><table class="mini"><tr><th>Cours</th><th>Eff. G</th><th>Eff. F</th><th>Eff. T</th><th>Prés. G</th><th>Prés. F</th><th>Prés. T</th></tr>' +
        t.rows.concat([t.total]).map(function (r) {
          return '<tr class="' + (r.cls.id === 'TOTAL' ? 'tot' : '') + '"><td>' + r.cls.label + '</td>' + r.eff.concat(r.pres).map(function (v) { return '<td>' + RI.fmtN(v) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</table>';
    }
    return tbl('pub') + tbl('iaeb');
  }

  // ---------- onglet Admis ----------
  function compOptions() {
    var comp = checks().comp.byK;
    return COMP.map(function (c) {
      var full = comp[c.id].filled === comp[c.id].total;
      return '<option value="' + c.id + '"' + (c.id === S.admK ? ' selected' : '') + '>' + (full ? '✓ ' : '') + c.title.replace('Compétence ', 'Comp. ') + '</option>';
    }).join('');
  }
  function tabAdm() {
    var k = S.admK, sub = S.admSub, kd = COMP.filter(function (c) { return c.id === k; })[0];
    var seg = segHtml('adm', SUBIN.map(function (s) { return { id: s.id, label: s.label, on: s.id === sub, st: admStatus(k, s.id) }; }));
    var cards = CL.map(function (c) {
      var a = D.adm[k][sub][c.id], e = D.eff[sub][c.id];
      var hint = (e.pg == null || e.pf == null) ? '<small style="color:var(--warn)">présents non saisis</small>' : '';
      var pr = function (n) { return n == null ? '<small class="np">non saisis</small>' : '<small>' + RI.fmtN(n) + ' présent' + (n > 1 ? 's' : '') + '</small>'; };
      return '<div class="card cls"><div class="hd"><b>' + c.label + '</b>' + hint + '</div>' +
        '<div class="hdr3"><span></span><span>Garçons' + pr(e.pg) + '</span><span>Filles' + pr(e.pf) + '</span><span>Total' + pr(e.pg == null || e.pf == null ? null : e.pg + e.pf) + '</span></div>' +
        '<div class="grid3"><span class="lab">Admis</span>' + inp('adm', sub, c.id, 'g', a.g, k) + inp('adm', sub, c.id, 'f', a.f, k) + '<div class="tot" data-calc="admT:' + sub + ':' + c.id + ':' + k + '"></div></div>' +
        '<div class="grid3"><span class="lab">% réussite</span><div class="pc" data-calc="pct:' + sub + ':' + c.id + ':' + k + ':0"></div><div class="pc" data-calc="pct:' + sub + ':' + c.id + ':' + k + ':1"></div><div class="pc" data-calc="pct:' + sub + ':' + c.id + ':' + k + ':2"></div></div></div>';
    }).join('');
    return '<h2>Admis par compétence</h2>' +
      '<div class="navk"><button type="button" data-act="prevk" aria-label="Précédente">‹</button><select data-sel="admK">' + compOptions() + '</select><button type="button" data-act="nextk" aria-label="Suivante">›</button></div>' +
      '<p class="lead" style="margin-top:-2px">' + esc(kd.short) + ' — admis (ECA + A + A+) par classe.</p>' +
      seg + cards +
      '<div class="card sumrow"><div class="kv"><span>Total ' + esc(subLabel(sub)) + ' — admis</span><b data-calc="sumAdm:' + sub + ':' + k + '"></b></div>' +
      '<div class="kv"><span>Taux de réussite (G / F / T)</span><b data-calc="sumPct:' + sub + ':' + k + '"></b></div></div>' +
      '<details><summary>Résultats calculés : Public et IAEB</summary><div class="in-d">' + derivedAdm(k) + '</div></details>';
  }
  function derivedAdm(k) {
    return ['pub', 'iaeb'].map(function (s) {
      var t = RI.getTable(D, s, k);
      return '<h3 style="margin-top:4px">' + esc(subLabel(s)) + '</h3><table class="mini"><tr><th>Cours</th><th>Adm. G</th><th>Adm. F</th><th>Adm. T</th><th>% G</th><th>% F</th><th>% T</th></tr>' +
        t.rows.concat([t.total]).map(function (r) {
          return '<tr class="' + (r.cls.id === 'TOTAL' ? 'tot' : '') + '"><td>' + r.cls.label + '</td>' + r.adm.map(RI.fmtN).concat(r.pct.map(RI.fmtP)).map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr>';
        }).join('') + '</table>';
    }).join('');
  }

  // ---------- calculs affichés en direct ----------
  function sumCol(sub, fa, fb) {
    var a = null, b = null;
    CL.forEach(function (c) { var e = D.eff[sub][c.id]; if (e[fa] != null) a = (a || 0) + e[fa]; if (e[fb] != null) b = (b || 0) + e[fb]; });
    return (a == null && b == null) ? null : (a || 0) + (b || 0);
  }
  function calc(spec) {
    var p = spec.split(':'), kind = p[0];
    if (kind === 'effT' || kind === 'presT') {
      var e = D.eff[p[1]][p[2]], a = kind === 'effT' ? [e.eg, e.ef] : [e.pg, e.pf];
      return RI.fmtN((a[0] == null && a[1] == null) ? null : (a[0] || 0) + (a[1] || 0));
    }
    if (kind === 'sumEff') return RI.fmtN(sumCol(p[1], 'eg', 'ef'));
    if (kind === 'sumPres') return RI.fmtN(sumCol(p[1], 'pg', 'pf'));
    var t = RI.getTable(D, p[1], p[4] || p[3]);
    if (kind === 'admT') { var r = t.rows.filter(function (x) { return x.cls.id === p[2]; })[0]; return RI.fmtN(r.adm[2]); }
    if (kind === 'pct') { var r2 = t.rows.filter(function (x) { return x.cls.id === p[2]; })[0]; return r2.pct[+p[4]]; }
    return '';
  }
  function live() {
    invalidate();
    $$('[data-calc]', view).forEach(function (el) {
      var spec = el.dataset.calc, kind = spec.split(':')[0];
      if (kind === 'pct') {
        var q = spec.split(':'), t = RI.getTable(D, q[1], q[3]), r = t.rows.filter(function (x) { return x.cls.id === q[2]; })[0], v = r.pct[+q[4]];
        el.textContent = v == null ? '–' : RI.fmtP(v) + ' %';
        el.className = 'pc ' + pcClass(v);
      } else if (kind === 'sumAdm') {
        var q2 = spec.split(':'), tt = RI.getTable(D, q2[1], q2[2]).total;
        el.textContent = tt.adm.map(RI.fmtN).join(' / ');
      } else if (kind === 'sumPct') {
        var q3 = spec.split(':'), t3 = RI.getTable(D, q3[1], q3[2]).total;
        el.textContent = t3.pct.map(function (v) { return v == null ? '–' : RI.fmtP(v); }).join(' / ') + ' %';
      } else if (kind === 'admT') {
        var q4 = spec.split(':'), t4 = RI.getTable(D, q4[1], q4[3]), r4 = t4.rows.filter(function (x) { return x.cls.id === q4[2]; })[0];
        el.textContent = RI.fmtN(r4.adm[2]);
      } else el.textContent = calc(spec);
    });
    $$('.num[data-in]', view).forEach(function (el) {
      var d = el.dataset;
      el.classList.toggle('bad', isBad(d.in, d.k, d.sub, d.cls, d.f));
      el.classList.toggle('empty', el.value === '');
    });
    var seg = $('#seg-eff') || $('#seg-adm');
    if (seg) $$('button', seg).forEach(function (b) {
      var st = S.tab === 'eff' ? effStatus(b.dataset.id) : admStatus(S.admK, b.dataset.id);
      $('.dot', b).className = 'dot ' + st;
    });
    chrome();
  }

  // ---------- onglet Textes ----------
  function tabTxt() {
    var k = S.admK, o = D.obs[k], txt = Obs.obsText(D, k);
    var st = D.synth.manual ? D.synth : Obs.generateSynth(D);
    function area(id, label, val, rows) { return '<label class="f">' + label + '<textarea data-syn="' + id + '" rows="' + rows + '">' + esc(val) + '</textarea></label>'; }
    return '<h2>Observations et analyse</h2><p class="lead">Les textes sont proposés automatiquement d’après vos chiffres. Modifiez-les librement : ils ne seront plus remplacés.</p>' +
      '<div class="navk"><button type="button" data-act="prevk">‹</button><select data-sel="admK">' + compOptions() + '</select><button type="button" data-act="nextk">›</button></div>' +
      '<div class="card"><div class="row" style="margin-bottom:6px"><span class="pill ' + (o.manual ? 'manual' : '') + '">' + (o.manual ? 'Texte modifié' : 'Texte automatique') + '</span><span class="grow"></span>' +
      '<button class="btn sec sm" data-act="regenobs" type="button">' + (o.manual ? 'Revenir à l’auto' : 'Actualiser') + '</button></div>' +
      '<textarea class="in" data-obs="' + k + '" rows="8" placeholder="Saisissez ou générez les observations…">' + esc(txt) + '</textarea></div>' +
      '<h3>Synthèse générale : analyse</h3><div class="card"><div class="row" style="margin-bottom:6px"><span class="pill ' + (D.synth.manual ? 'manual' : '') + '">' + (D.synth.manual ? 'Texte modifié' : 'Texte automatique') + '</span><span class="grow"></span>' +
      '<button class="btn sec sm" data-act="regensyn" type="button">' + (D.synth.manual ? 'Revenir à l’auto' : 'Actualiser') + '</button></div>' +
      area('intro', 'Introduction', st.intro, 4) + area('forts', 'Points forts (une ligne par point)', st.forts, 5) +
      area('defis', 'Défis majeurs (une ligne par point)', st.defis, 6) + area('conclusion', 'Conclusion', st.conclusion, 4) + '</div>';
  }

  // ---------- onglet Contrôles ----------
  function tabChk() {
    var list = checks().list, errs = list.filter(function (x) { return x.level === 'error'; }), warns = list.filter(function (x) { return x.level === 'warn'; });
    function item(x) {
      return '<button class="issue ' + x.level + '" data-goto=\'' + esc(JSON.stringify(x.where || {})) + '\' type="button"><span class="ic">' + (x.level === 'error' ? '!' : '?') + '</span><span>' + esc(x.msg) + '</span></button>';
    }
    return '<h2>Contrôles</h2><p class="lead">Les erreurs sont des chiffres impossibles (ex. plus d’admis que de présents). Touchez une ligne pour aller corriger.</p>' +
      (list.length ? '' : '<div class="ok-box">Aucune anomalie détectée ✔</div>') +
      (errs.length ? '<h3>Erreurs (' + errs.length + ')</h3>' + errs.map(item).join('') : '') +
      (warns.length ? '<h3>À compléter / vérifier (' + warns.length + ')</h3>' + warns.map(item).join('') : '');
  }

  // ---------- onglet Rapport ----------
  function tabRep() {
    var c = checks().comp.all, p = c.total ? Math.round(c.filled * 100 / c.total) : 0;
    return '<h2>Rapport</h2>' +
      '<div class="card"><div class="kv"><span>Données saisies</span><b>' + c.filled + ' / ' + c.total + ' (' + p + ' %)</b></div>' +
      '<div class="kv"><span>Erreurs</span><b style="color:' + (nErr() ? 'var(--err)' : 'var(--ok)') + '">' + nErr() + '</b></div>' +
      '<div class="kv"><span>À compléter / vérifier</span><b>' + nWarn() + '</b></div></div>' +
      '<div class="btns"><button class="btn block" data-act="docx" type="button">⬇ Télécharger le rapport Word (.docx)</button>' +
      '<button class="btn sec block" data-act="print" type="button">🖨 Imprimer / enregistrer en PDF</button></div>' +
      '<div class="btns"><button class="btn sec sm" data-act="exportjson" type="button">Sauvegarder les données</button>' +
      '<button class="btn sec sm" data-act="importjson" type="button">Importer des données</button>' +
      '<button class="btn sec sm" data-act="nextperiod" type="button">Nouveau trimestre</button>' +
      '<button class="btn danger sm" data-act="wipe" type="button">Tout effacer</button></div>' +
      '<h3>Aperçu (paysage : page 1 = couverture, tableaux dès la page 2)</h3>' +
      '<div id="printRoot" class="prev-wrap"><div class="prev-scale">' + RIPreview.render(RIReport.buildReport(D)) + '</div></div>';
  }
  function fitPreview() {
    var w = $('.prev-wrap'), s = $('.prev-scale');
    if (!w || !s) return;
    var k = Math.min(1, (w.clientWidth - 16) / 1123);
    s.style.width = '1123px'; s.style.transform = 'scale(' + k + ')';
    w.style.height = (s.scrollHeight * k + 16) + 'px';
  }

  // ---------- rendu ----------
  var TABS = { head: tabHead, eff: tabEff, adm: tabAdm, txt: tabTxt, chk: tabChk, rep: tabRep };
  function render(keepScroll) {
    invalidate();
    var y = window.scrollY;
    view.innerHTML = TABS[S.tab]();
    if (S.tab === 'eff' || S.tab === 'adm') live(); else chrome();
    if (S.tab === 'rep') fitPreview();
    window.scrollTo(0, keepScroll ? y : 0);
  }
  function go(tab) { S.tab = tab; render(false); }

  function gotoField(w) {
    if (!w || !w.tab) return;
    S.tab = w.tab;
    if (w.tab === 'eff') S.effSub = w.sub; else { S.admSub = w.sub; S.admK = w.k; }
    render(false);
    var sel = '.num[data-in="' + w.tab + '"][data-sub="' + w.sub + '"][data-cls="' + w.cls + '"][data-f="' + w.field + '"]' + (w.k ? '[data-k="' + w.k + '"]' : '');
    var el = $(sel, view);
    if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); el.select && el.select(); }
  }

  // ---------- événements ----------
  view.addEventListener('input', function (e) {
    var t = e.target, d = t.dataset;
    if (d.in) {
      var clean = t.value.replace(/\D/g, '');
      if (clean !== t.value) t.value = clean;
      var v = RI.toInt(clean);
      if (d.in === 'eff') D.eff[d.sub][d.cls][d.f] = v; else D.adm[d.k][d.sub][d.cls][d.f] = v;
      save(); live();
    } else if (d.h) {
      D.header[d.h] = d.h === 'trimestre' ? +t.value : t.value; if (d.h === 'annee' && window.Years) window.Years.rename(t.value); save(); chrome();
    } else if (d.hl) {
      var pr = d.hl.split(':'); D.header.lines[+pr[0]][pr[1]] = t.value; save();
    } else if (d.obs) {
      D.obs[d.obs] = { manual: true, text: t.value }; save();
    } else if (d.syn) {
      if (!D.synth.manual) { var g = Obs.generateSynth(D); D.synth = { manual: true, intro: g.intro, forts: g.forts, defis: g.defis, conclusion: g.conclusion }; }
      D.synth[d.syn] = t.value; save();
    }
  });
  view.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.sel === 'admK') { S.admK = t.value; render(true); }
    if (t.dataset.h === 'trimestre') chrome();
  });
  view.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !e.target.classList.contains('num')) return;
    e.preventDefault();
    var all = $$('.num[data-in]', view), i = all.indexOf(e.target);
    if (all[i + 1]) { all[i + 1].focus(); all[i + 1].select(); } else e.target.blur();
  });
  view.addEventListener('focusin', function (e) { if (e.target.classList.contains('num')) setTimeout(function () { e.target.select && e.target.select(); }, 0); });

  view.addEventListener('click', function (e) {
    var b = e.target.closest('[data-seg],[data-act],[data-goto]');
    if (!b) return;
    if (b.dataset.seg) {
      if (b.dataset.seg === 'eff') S.effSub = b.dataset.id; else S.admSub = b.dataset.id;
      render(false); return;
    }
    if (b.dataset.goto) { try { gotoField(JSON.parse(b.dataset.goto)); } catch (x) { /* ignore */ } return; }
    var a = b.dataset.act, ids = COMP.map(function (c) { return c.id; }), i = ids.indexOf(S.admK);
    if (a === 'prevk') { S.admK = ids[(i + ids.length - 1) % ids.length]; render(true); }
    else if (a === 'nextk') { S.admK = ids[(i + 1) % ids.length]; render(true); }
    else if (a === 'logo') $('#fileLogo').click();
    else if (a === 'nologo') { D.header.logo = null; save(); render(true); }
    else if (a === 'addline') { D.header.lines.push({ fr: '', en: '' }); save(); render(true); }
    else if (a === 'delline') { D.header.lines.splice(+b.dataset.i, 1); save(); render(true); }
    else if (a === 'resetlines') { if (confirm('Remplacer les lignes par les valeurs par défaut ?')) { D.header.lines = RI.defaultHeaderLines(); save(); render(true); } }
    else if (a === 'regenobs') { D.obs[S.admK] = { manual: false, text: '' }; save(); render(true); }
    else if (a === 'regensyn') { D.synth = { manual: false, intro: '', forts: '', defis: '', conclusion: '' }; save(); render(true); }
    else if (a === 'docx') exportDocx();
    else if (a === 'print') window.print();
    else if (a === 'exportjson') { download(new Blob([JSON.stringify(D)], { type: 'application/json' }), fileBase() + '.json'); toast('Données sauvegardées'); }
    else if (a === 'importjson') $('#fileJson').click();
    else if (a === 'nextperiod') {
      if (confirm('Passer au trimestre suivant ? L’en-tête et les effectifs (inscrits et présents) sont reportés ; les admis et les textes sont effacés (à ressaisir ou à modifier si les effectifs ont changé).\n\nPensez à sauvegarder les données avant.')) { D = RI.nextPeriod(D); save(); S.admK = '1A'; render(false); toast('Nouveau trimestre prêt'); }
    }
    else if (a === 'wipe') {
      if (confirm('Tout effacer (en-tête, chiffres et textes) ?')) { D = RI.emptyData(); save(); render(false); toast('Données effacées'); }
    }
  });

  $('#tabbar').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) go(b.dataset.tab); });
  $('#progress').addEventListener('click', function () { go('chk'); });
  window.addEventListener('resize', fitPreview);

  $('#fileJson').addEventListener('change', function (e) {
    var f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var nd = RI.normalize(JSON.parse(r.result));
        if (confirm('Remplacer les données actuelles par celles du fichier ?')) { D = nd; save(); render(false); toast('Données importées'); }
      } catch (x) { toast('Fichier illisible'); }
    };
    r.readAsText(f);
  });

  $('#fileLogo').addEventListener('change', function (e) {
    var f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    var img = new Image(), url = URL.createObjectURL(f);
    img.onload = function () {
      var m = 300, k = Math.min(1, m / Math.max(img.width, img.height));
      var cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      D.header.logo = cv.toDataURL('image/png'); URL.revokeObjectURL(url); save(); render(true);
    };
    img.onerror = function () { toast('Image illisible'); };
    img.src = url;
  });

  // ---------- export Word ----------
  function exportDocx() {
    var e = nErr(), n = checks().comp.all;
    if (e && !confirm('Il reste ' + e + ' erreur(s) dans les chiffres (voir l’onglet Contrôles). Exporter quand même ?')) return;
    if (n.filled < n.total && !confirm('Des données ne sont pas saisies (' + n.filled + ' / ' + n.total + '). Exporter quand même ?')) return;
    try {
      var doc = RIDocx.buildDocx(RIReport.buildReport(D));
      docx.Packer.toBlob(doc).then(function (blob) { download(blob, fileBase() + '.docx'); toast('Rapport Word généré'); });
    } catch (x) { console.error(x); toast('Erreur pendant la génération du Word'); }
  }

  // ---------- alimentation depuis le module Écoles ----------
  window.RIApp = {
    applyEff: function (eff, presents) {
      SUBIN.forEach(function (sb) {
        if (!eff[sb.id]) return;
        CL.forEach(function (c) {
          var src = eff[sb.id][c.id], dst = D.eff[sb.id][c.id]; if (!src) return;
          dst.eg = src.eg; dst.ef = src.ef;
          if (presents && presents[sb.id]) { dst.pg = src.pg; dst.pf = src.pf; }
        });
      });
      invalidate(); clearTimeout(saveT);
      try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast('Enregistrement impossible (mémoire pleine).'); }
      render(true);
    },
    current: function () { return D.eff; }
  };

  // ---------- démarrage ----------
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () {});
  render(false);
})();
