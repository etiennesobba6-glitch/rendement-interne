/* Écoles — exports Excel (fiches + synthèses) et Word (synthèses, paysage, Arial Narrow 12). */
(function () {
  'use strict';
  var E = window.EcolesCore;
  var H = 1, TITLE = 3, CELL = 4, LEFT = 5, TOT = 6;

  // colonnes des tableaux de synthèse : [libellé, fonction(v)]
  function T(v) { return v.g + v.f; }
  function synthTables(items) {
    var ep = E.synth(items, 'EP'), em = E.synth(items, 'EM'), out = [];
    function ident(rows) { return { head: ['', 'Écoles', 'Salles durables', 'Semi-durables', 'Matériaux provisoires', 'Autres (T)', 'Total salles', 'Clôturées', 'Point d’eau', 'Latrines', 'Élèves', 'Élèves / salle'],
      rows: rows.map(function (r) { var v = r.v, s = v.dur + v.sd + v.mp + v.t; return { label: r.label, tot: r.total, c: [v.n, v.dur, v.sd, v.mp, v.t, s, v.cl, v.eau, v.toil, T(v), s ? Math.round(T(v) / s) : ''] }; }) }; }
    function ens(rows) { var F = E.FONC; return { head: ['', 'Écoles'].concat(F.map(function (k) { return E.FONC_LABEL[k]; }), ['Total fonct.', 'IC', 'Contractuels (ICR…)', 'Total contr.', 'MP/MC', 'Total']),
      rows: rows.map(function (r) { var v = r.v; return { label: r.label, tot: r.total, c: [v.n].concat(F.map(function (k) { return v.foncBy[k] || 0; }), [v.fonc, v.ic, v.icr, v.cont, v.mpmc, v.ens]) }; }) }; }
    var epC = { head: ['', 'Écoles'].concat(E.COURS.reduce(function (a, c) { return a.concat([E.RI_CLASS[c] + ' G', E.RI_CLASS[c] + ' F']); }, []), ['Total G', 'Total F', 'Total']),
      rows: ep.map(function (r) { var v = r.v, c = [v.n]; E.COURS.forEach(function (k) { var x = v.cours[k] || { g: 0, f: 0 }; c.push(x.g, x.f); }); c.push(v.g, v.f, T(v)); return { label: r.label, tot: r.total, c: c }; }) };
    var emC = { head: ['', 'Écoles'].concat(E.SECTIONS.reduce(function (a, c) { return a.concat([E.SECTION_LABEL[c] + ' G', E.SECTION_LABEL[c] + ' F']); }, []), ['Total G', 'Total F', 'Total']),
      rows: em.map(function (r) { var v = r.v, c = [v.n]; E.SECTIONS.forEach(function (k) { var x = v.cours[k] || { g: 0, f: 0 }; c.push(x.g, x.f); }); c.push(v.g, v.f, T(v)); return { label: r.label, tot: r.total, c: c }; }) };
    var nat = { head: ['', 'Camerounais G', 'Camerounais F', 'Non cam. G', 'Non cam. F', 'Redoublants'], rows: ep.map(function (r) { var v = r.v; return { label: r.label, tot: r.total, c: [v.cg, v.cf, v.ng, v.nf, v.red] }; }) };
    out.push({ title: 'TABLEAU 1 : Identification des écoles primaires', t: ident(ep) });
    out.push({ title: 'TABLEAU 2 : Effectifs des élèves du primaire par cours et par sexe', t: epC });
    out.push({ title: 'TABLEAU 3 : Effectifs du primaire par nationalité et redoublants', t: nat });
    out.push({ title: 'TABLEAU 4 : Personnel enseignant du primaire', t: ens(ep) });
    out.push({ title: 'TABLEAU 5 : Identification des écoles maternelles', t: ident(em) });
    out.push({ title: 'TABLEAU 6 : Effectifs de la maternelle par section et par sexe', t: emC });
    out.push({ title: 'TABLEAU 7 : Personnel enseignant de la maternelle', t: ens(em) });
    return out;
  }

  function lists(items) {
    var sheets = [], ep = items.filter(function (s) { return s.niv === 'EP'; }), em = items.filter(function (s) { return s.niv === 'EM'; });
    function srt(a) { return a.slice().sort(function (x, y) { return E.SEC_ORDER.indexOf(x.sec) - E.SEC_ORDER.indexOf(y.sec) || String(x.grp).localeCompare(y.grp) || x.nom.localeCompare(y.nom); }); }
    function h(a) { return a.map(function (t) { return { v: t, s: H }; }); }
    function idRows(list, title) {
      var rows = [[{ v: title, s: TITLE }], [], h(['N°', 'École / centre', 'Catégorie', 'Groupe', 'Code', 'Ouverture', 'Zone', 'Statut', 'Nature', 'Salles dur.', 'Semi-dur.', 'Mat. prov.', 'Autres', 'Total salles', 'Clôture', 'Point d’eau', 'Latrines', 'Distance (km)', 'Tables-bancs', 'Places assises', 'Effectif', 'Sous-système RI', 'Téléphone'])];
      srt(list).forEach(function (s, i) { var e = E.effCours(s);
        rows.push([i + 1, { v: s.nom, s: LEFT }, E.SEC_LABEL[s.sec], E.GRP_LABEL[s.grp] || s.grp, s.code, s.ouv, s.zone, s.statut, s.nature, s.salles.dur, s.salles.sd, s.salles.mp, s.salles.t, E.salleTot(s), s.cloture,
          [s.eau.robinet ? 'Robinet' : '', s.eau.puits ? 'Puits' : '', s.eau.forage ? 'Forage' : ''].filter(Boolean).join(' + '), s.toil, s.dist, s.tb, s.places, e.t, E.RI_SUB[s.sub] || '', s.tel]); });
      return rows;
    }
    sheets.push({ name: 'IDENTIFICATION EP', rows: idRows(ep, 'IDENTIFICATION DES ÉCOLES PRIMAIRES'), widths: [5, 32, 22, 22, 10, 10, 6, 8, 8, 8, 8, 8, 8, 8, 8, 16, 8, 8, 8, 8, 8, 16, 14], freeze: 3 });
    // effectifs primaires
    var r1 = [[{ v: 'EFFECTIFS DES ÉCOLES PRIMAIRES PAR COURS ET PAR SEXE (inscrits · présents)', s: TITLE }], [], []];
    var hd = [{ v: 'N°', s: H }, { v: 'École / centre', s: H }, { v: 'Groupe', s: H }];
    E.COURS.forEach(function (c) { ['G', 'F', 'T'].forEach(function (x) { hd.push({ v: E.RI_CLASS[c] + ' ' + x, s: H }); }); });
    ['Insc. G', 'Insc. F', 'Insc. T', 'Prés. G', 'Prés. F', 'Prés. T', 'Camer. G', 'Camer. F', 'Non cam. G', 'Non cam. F', 'Redoubl. G', 'Redoubl. F'].forEach(function (x) { hd.push({ v: x, s: H }); });
    r1[2] = hd;
    srt(ep).forEach(function (s, i) { var e = E.effCours(s), p = E.presTot(s), row = [i + 1, { v: s.nom, s: LEFT }, E.GRP_LABEL[s.grp] || s.grp];
      E.COURS.forEach(function (c) { var x = s.cours[c] || {}; row.push(x.g, x.f, (x.g == null && x.f == null) ? '' : (x.g || 0) + (x.f || 0)); });
      row.push(e.g, e.f, e.t, p ? p.g : '', p ? p.f : '', p ? p.t : '', s.nat.cg, s.nat.cf, s.nat.ng, s.nat.nf, s.nat.rg, s.nat.rf); r1.push(row); });
    sheets.push({ name: 'EFFECTIFS EP', rows: r1, widths: [5, 32, 22].concat(E.COURS.map(function () { return 6; }).concat([]).reduce(function (a) { return a.concat([6, 6, 6]); }, [])).concat([8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8]), freeze: 3 });
    // âge EP
    var r2 = [[{ v: 'EFFECTIFS DU PRIMAIRE PAR ÂGE ET PAR SEXE', s: TITLE }], [], [{ v: 'N°', s: H }, { v: 'École / centre', s: H }].concat(E.AGES_EP.map(function (a) { return { v: 'G ' + a, s: H }; }), E.AGES_EP.map(function (a) { return { v: 'F ' + a, s: H }; }), [{ v: 'Total', s: H }])];
    srt(ep).forEach(function (s, i) { var g = (s.age.g || []), f = (s.age.f || []), row = [i + 1, { v: s.nom, s: LEFT }]; E.AGES_EP.forEach(function (a, k) { row.push(g[k]); }); E.AGES_EP.forEach(function (a, k) { row.push(f[k]); });
      var t = 0, any = false; g.concat(f).forEach(function (x) { if (x != null) { t += x; any = true; } }); row.push(any ? t : ''); r2.push(row); });
    sheets.push({ name: 'AGE EP', rows: r2, widths: [5, 32].concat([5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 8]), freeze: 3 });
    // enseignants (primaire + maternelle)
    function ensSheet(list, name, title) {
      var rows = [[{ v: title, s: TITLE }], [], h(['N°', 'École / centre', 'Groupe'].concat(E.FONC.map(function (k) { return E.FONC_LABEL[k]; }), ['Total fonct.', 'IC (IC, IC1-5)', 'ICR et autres contractuels', 'Total contr.', 'MP/MC', 'Total']))];
      srt(list).forEach(function (s, i) { var e = s.ens, t = E.ensTot(s); rows.push([i + 1, { v: s.nom, s: LEFT }, E.GRP_LABEL[s.grp] || s.grp].concat(E.FONC.map(function (k) { return e.fonc && e.fonc[k]; }), [t.fonc, e.ic, e.icr, t.cont, e.mp, t.total])); });
      return { name: name, rows: rows, widths: [5, 32, 22, 7, 7, 7, 7, 7, 7, 7, 7, 9, 9, 12, 9, 8, 8], freeze: 3 };
    }
    sheets.push(ensSheet(ep, 'ENSEIGNANTS EP', 'PERSONNEL ENSEIGNANT DES ÉCOLES PRIMAIRES'));
    sheets.push({ name: 'IDENTIFICATION EM', rows: idRows(em, 'IDENTIFICATION DES ÉCOLES MATERNELLES'), widths: [5, 32, 22, 22, 10, 10, 6, 8, 8, 8, 8, 8, 8, 8, 8, 16, 8, 8, 8, 8, 8, 16, 14], freeze: 3 });
    var r3 = [[{ v: 'EFFECTIFS DES ÉCOLES MATERNELLES PAR SECTION ET PAR SEXE', s: TITLE }], [], []], h3 = [{ v: 'N°', s: H }, { v: 'École / centre', s: H }, { v: 'Groupe', s: H }];
    E.SECTIONS.forEach(function (c) { ['G', 'F', 'T'].forEach(function (x) { h3.push({ v: E.SECTION_LABEL[c] + ' ' + x, s: H }); }); });
    ['Total G', 'Total F', 'Total', 'Camer. G', 'Camer. F', 'Non cam. G', 'Non cam. F'].forEach(function (x) { h3.push({ v: x, s: H }); }); r3[2] = h3;
    srt(em).forEach(function (s, i) { var e = E.effCours(s), row = [i + 1, { v: s.nom, s: LEFT }, E.GRP_LABEL[s.grp] || s.grp]; E.SECTIONS.forEach(function (c) { var x = s.sect[c] || {}; row.push(x.g, x.f, (x.g == null && x.f == null) ? '' : (x.g || 0) + (x.f || 0)); });
      row.push(e.g, e.f, e.t, s.nat.cg, s.nat.cf, s.nat.ng, s.nat.nf); r3.push(row); });
    sheets.push({ name: 'EFFECTIFS EM', rows: r3, widths: [5, 32, 22, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 8], freeze: 3 });
    sheets.push(ensSheet(em, 'ENSEIGNANTS EM', 'PERSONNEL ENSEIGNANT DES ÉCOLES MATERNELLES'));
    return sheets;
  }

  function excel(items) {
    var sheets = [], syn = synthTables(items);
    var rows = [[{ v: 'SYNTHÈSES — IAEB DE GUIDER', s: TITLE }], []], widths = [34];
    syn.forEach(function (b) {
      rows.push([{ v: b.title, s: 7 }]);
      rows.push(b.t.head.map(function (x) { return { v: x, s: H }; }));
      b.t.rows.forEach(function (r) { rows.push([{ v: r.label, s: r.tot ? TOT : LEFT }].concat(r.c.map(function (x) { return { v: x, s: r.tot ? TOT : CELL }; }))); });
      rows.push([]); for (var i = widths.length; i < b.t.head.length; i++) widths.push(11);
    });
    sheets.push({ name: 'SYNTHESES', rows: rows, widths: widths });
    lists(items).forEach(function (s) { sheets.push(s); });
    var C = E.controls(items), cr = [[{ v: 'CONTRÔLE DES DONNÉES', s: TITLE }], [], [{ v: 'Gravité', s: H }, { v: 'École', s: H }, { v: 'Catégorie', s: H }, { v: 'Détail', s: H }]];
    C.forEach(function (c) { cr.push([{ v: c.sev === 'err' ? 'À corriger' : 'À vérifier', s: LEFT }, { v: c.ecole, s: LEFT }, { v: E.SEC_LABEL[c.sec], s: LEFT }, { v: c.msg, s: LEFT }]); });
    sheets.push({ name: 'CONTROLE', rows: cr, widths: [12, 32, 24, 90], freeze: 3 });
    return window.PersExport.buildXlsx(sheets);
  }

  function word(items) {
    var D = window.docx, TF = 'Arial Narrow', B = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' }, BO = { top: B, bottom: B, left: B, right: B }, PW = 15438;
    function run(t, o) { o = o || {}; return new D.TextRun({ text: String(t), bold: o.bold, font: o.font || 'Times New Roman', size: (o.size || 11) * 2 }); }
    function para(t, o) { o = o || {}; return new D.Paragraph({ alignment: o.align || D.AlignmentType.LEFT, keepNext: o.keepNext, spacing: { before: 0, after: o.after || 0 }, children: [run(t, o)] }); }
    function blank() { return new D.Paragraph({ spacing: { before: 0, after: 0 }, children: [run('', { font: TF, size: 12 })] }); }
    function cell(t, w, o) { o = o || {};
      return new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, borders: BO, verticalAlign: D.VerticalAlign.CENTER, shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined, margins: { top: 10, bottom: 10, left: 40, right: 40 },
        children: [new D.Paragraph({ alignment: o.left ? D.AlignmentType.LEFT : D.AlignmentType.CENTER, keepNext: o.keepNext, children: [run(t == null ? '' : t, { bold: o.bold, font: TF, size: 12 })] })] }); }
    var kids = [para('IAEB DE GUIDER — ANNUAIRE STATISTIQUE', { bold: true, size: 15, align: D.AlignmentType.CENTER }), para('Synthèses par école (effectifs, salles, enseignants)', { bold: true, size: 12, align: D.AlignmentType.CENTER, after: 120 })];
    synthTables(items).forEach(function (b) {
      var n = b.t.head.length - 1, wl = 3000, wc = Math.floor((PW - wl) / n), w = [wl]; for (var i = 0; i < n; i++) w.push(wc);
      kids.push(blank()); kids.push(para(b.title, { bold: true, size: 12, keepNext: true }));
      var rows = [new D.TableRow({ cantSplit: true, tableHeader: true, children: b.t.head.map(function (x, i) { return cell(x, w[i], { bold: true, fill: 'CBE5DA', keepNext: true, left: i === 0 }); }) })];
      b.t.rows.forEach(function (r, k) { var f = r.tot ? 'EDEDED' : undefined; rows.push(new D.TableRow({ cantSplit: true, children: [cell(r.label, wl, { left: true, bold: r.tot, fill: f, keepNext: k < 2 })].concat(r.c.map(function (x) { return cell(x, wc, { bold: r.tot, fill: f, keepNext: k < 2 }); })) })); });
      kids.push(new D.Table({ width: { size: PW, type: D.WidthType.DXA }, columnWidths: w, layout: D.TableLayoutType.FIXED, rows: rows }));
    });
    return new D.Document({ creator: 'IAEB Rapports', title: 'Annuaire statistique', styles: { default: { document: { run: { font: 'Times New Roman', size: 22 } } } },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838, orientation: D.PageOrientation.LANDSCAPE }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children: kids }] });
  }

  window.EcolesExport = { excel: excel, word: word, synthTables: synthTables };
})();
