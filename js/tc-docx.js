/* Taux de couverture — export Word (.docx), d'après les maquettes :
   partie 1 = programmes, partie 2 = heures ; en-tête administratif bilingue ; A4 paysage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('docx'), require('./tc-core.js'));
  else root.TCDocx = factory(root.docx, root.TC);
})(typeof self !== 'undefined' ? self : this, function (D, TC) {
  'use strict';

  var FONT = 'Times New Roman';
  var PAGE_W = 15438;                 // largeur utile : A4 paysage, marges 700
  var ROW_H = 200;                    // hauteur estimée d'une ligne (pagination)
  var PAGE_H = 10300;                 // hauteur utile estimée d'une page
  var HEAD_H = 3100, TITLE_H = 520;   // bloc d'en-tête + titre (estimation)
  var GREEN = '92D050', GREY = 'D9D9D9';
  var SZ = { v: 8 };                 // taille de police des tableaux

  var NB = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  var NO_BORDERS = { top: NB, bottom: NB, left: NB, right: NB };
  var B1 = { style: D.BorderStyle.SINGLE, size: 6, color: '000000' };
  var BORDERS = { top: B1, bottom: B1, left: B1, right: B1 };

  var WORDS = {
    fr: { t: ['Trimestre 1', 'Trimestre 2', 'Trimestre 3'], done: 'Faites', rate: 'Taux', fait: 'Fait à ' , le: ', le ' },
    en: { t: ['1st Term', '2nd Term', '3rd Term'], done: 'Done', rate: '%', fait: 'Done at ', le: ', on ' }
  };
  var DEF_TITLE = { fr: 'L’INSPECTRICE D’ARRONDISSEMENT', en: 'THE SUB-DIVISIONAL INSPECTOR' };

  function run(t, o) {
    o = o || {};
    return new D.TextRun({ text: t, bold: o.bold, italics: o.italics, font: FONT, size: Math.round((o.size || 9) * 2), color: o.color });
  }
  function para(t, o) {
    o = o || {};
    return new D.Paragraph({
      alignment: o.align || D.AlignmentType.LEFT,
      spacing: { before: o.before || 0, after: o.after || 0 },
      keepNext: o.keepNext, pageBreakBefore: o.pageBreakBefore,
      run: { font: FONT, size: Math.round((o.size || 9) * 2) },   // marque de paragraphe : cellules vides à la même hauteur que les cellules remplies
      children: Array.isArray(t) ? t : [run(t, o)]
    });
  }
  function gap(tw) { return new D.Paragraph({ spacing: { before: 0, after: 0, line: tw, lineRule: D.LineRuleType.EXACT }, children: [run('', { size: 1 })] }); }
  function cell(text, o) {
    o = o || {};
    return new D.TableCell({
      columnSpan: o.span, rowSpan: o.rowSpan,
      width: { size: o.w, type: D.WidthType.DXA },
      shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
      verticalAlign: o.valign || D.VerticalAlign.CENTER,
      margins: o.margins || { top: 6, bottom: 6, left: 50, right: 50 },
      borders: o.borders || BORDERS,
      children: o.children || [para(text, { align: o.align || D.AlignmentType.CENTER, bold: o.bold, size: o.size || SZ.v, keepNext: o.keepNext })]
    });
  }
  function table(widths, rows, o) {
    return new D.Table({
      width: { size: widths.reduce(function (a, b) { return a + b; }, 0), type: D.WidthType.DXA },
      columnWidths: widths, rows: rows, layout: D.TableLayoutType.FIXED,
      alignment: (o && o.alignment) || D.AlignmentType.CENTER
    });
  }

  // ---------- logo ----------
  function dataUrlToBytes(u) {
    var b = atob(u.split(',')[1]), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  }
  function pngSize(b) { return { w: (b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19], h: (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23] }; }

  // ---------- en-tête administratif bilingue ----------
  function side(lines, key) {
    var items = lines.map(function (l) { return l[key]; }).filter(Boolean), out = [];
    items.forEach(function (t, i) {
      out.push(para(t, { align: D.AlignmentType.CENTER, bold: true, size: 8 }));
      if (i < items.length - 1) out.push(para('*********', { align: D.AlignmentType.CENTER, bold: true, size: 7 }));
    });
    return out.length ? out : [para('')];
  }
  function headBlock(H) {
    var logo = [para('')];
    if (H.logo) {
      try {
        var bytes = dataUrlToBytes(H.logo), sz = pngSize(bytes), sc = Math.min(80 / sz.w, 80 / sz.h);
        logo = [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.ImageRun({ type: 'png', data: bytes, transformation: { width: Math.round(sz.w * sc), height: Math.round(sz.h * sc) } })] })];
      } catch (e) { /* logo illisible : ignoré */ }
    }
    var m = { top: 0, bottom: 0, left: 80, right: 80 };
    return table([6600, 2238, 6600], [new D.TableRow({
      cantSplit: true,
      children: [
        cell('', { w: 6600, borders: NO_BORDERS, margins: m, valign: D.VerticalAlign.TOP, children: side(H.lines, 'fr') }),
        cell('', { w: 2238, borders: NO_BORDERS, margins: m, children: logo }),
        cell('', { w: 6600, borders: NO_BORDERS, margins: m, valign: D.VerticalAlign.TOP, children: side(H.lines, 'en') })
      ]
    })], {});
  }

  // ---------- tableaux de données ----------
  function styleOf(o, hasSub) {
    if (o.row.t === 'g') return { fill: GREEN, bold: true };
    if (o.row.t === 's' || (hasSub && o.row.dom)) return { fill: GREY, bold: true };
    return {};
  }
  function vals(o, unit, lang) {
    var q = o.na ? '/' : TC.fmtV(o.q, unit, lang);
    var f = [0, 1, 2].map(function (i) { return o.na ? '/' : TC.fmtV(o.f[i], unit, lang); });
    var p = [0, 1, 2].map(function (i) { return o.na ? '/' : TC.fmtP(o.pct[i]); });
    return { q: q, f: f, p: p };
  }

  // tableau « une classe » (maquettes francophones)
  function singleTable(form, kind, cls) {
    SZ.v = 8;
    var K = form.kinds[kind], W = WORDS[form.lang], unit = K.unit;
    var w0 = 4400, wq = 1700, wn = Math.floor((PAGE_W - w0 - wq) / 6);
    var widths = [w0, wq, wn, wn, wn, wn, wn, wn];
    var out = TC.compute(CUR, form.id, kind, cls.id);
    var sec = TC.sectionFor(form.id, kind, cls.id), hasSub = sec.rows.some(function (r) { return r.t === 's'; });
    var h1 = new D.TableRow({ cantSplit: true, tableHeader: true, children: [
      cell(form.first, { w: w0, rowSpan: 2, bold: true, align: D.AlignmentType.LEFT, keepNext: true }),
      cell(K.qlabel, { w: wq, rowSpan: 2, bold: true, keepNext: true }),
      cell(W.t[0], { w: wn * 2, span: 2, bold: true, keepNext: true }),
      cell(W.t[1], { w: wn * 2, span: 2, bold: true, keepNext: true }),
      cell(W.t[2], { w: wn * 2, span: 2, bold: true, keepNext: true })
    ] });
    var h2cells = []; for (var i = 0; i < 3; i++) { h2cells.push(cell(W.done, { w: wn, bold: true, keepNext: true })); h2cells.push(cell(W.rate, { w: wn, bold: true, keepNext: true })); }
    var rows = [h1, new D.TableRow({ cantSplit: true, tableHeader: true, children: h2cells })];
    out.forEach(function (o, k) {
      var st = styleOf(o, hasSub), v = vals(o, unit, form.lang), last = k === out.length - 1;
      var c = [cell(o.row.label, { w: w0, align: D.AlignmentType.LEFT, bold: st.bold, fill: st.fill, keepNext: !last }),
               cell(v.q, { w: wq, bold: st.bold, fill: st.fill, keepNext: !last })];
      for (var j = 0; j < 3; j++) { c.push(cell(v.f[j], { w: wn, bold: st.bold, fill: st.fill, keepNext: !last })); c.push(cell(v.p[j], { w: wn, bold: st.bold, fill: st.fill, keepNext: !last })); }
      rows.push(new D.TableRow({ cantSplit: true, children: c }));
    });
    return table(widths, rows, {});
  }

  // tableau « deux classes côte à côte » (maquettes anglophones)
  function pairTable(form, kind, sec) {
    SZ.v = 7.5;
    var K = form.kinds[kind], W = WORDS[form.lang], unit = K.unit;
    var wq = 1100, wd = 800, wp = 900, blk = wq + 3 * (wd + wp), w0 = PAGE_W - 2 * blk;
    var widths = [w0]; for (var b = 0; b < 2; b++) { widths.push(wq); for (var t = 0; t < 3; t++) { widths.push(wd); widths.push(wp); } }
    var comp = sec.classes.map(function (c) { return TC.compute(CUR, form.id, kind, c.id); });
    var hasSub = sec.rows.some(function (r) { return r.t === 's'; });
    var r1 = [cell(form.first, { w: w0, rowSpan: 3, bold: true, align: D.AlignmentType.LEFT, keepNext: true })];
    var r2 = [], r3 = [];
    sec.classes.forEach(function (c) {
      r1.push(cell(c.label.toUpperCase(), { w: blk, span: 7, bold: true, keepNext: true }));
      r2.push(cell(K.qlabel, { w: wq, rowSpan: 2, bold: true, size: 7.5, keepNext: true }));
      for (var t = 0; t < 3; t++) {
        r2.push(cell(W.t[t], { w: wd + wp, span: 2, bold: true, keepNext: true }));
        r3.push(cell(W.done, { w: wd, bold: true, keepNext: true })); r3.push(cell(W.rate, { w: wp, bold: true, keepNext: true }));
      }
    });
    var rows = [new D.TableRow({ cantSplit: true, tableHeader: true, children: r1 }), new D.TableRow({ cantSplit: true, tableHeader: true, children: r2 }), new D.TableRow({ cantSplit: true, tableHeader: true, children: r3 })];
    sec.rows.forEach(function (row, k) {
      var last = k === sec.rows.length - 1, st = null, cells = [];
      comp.forEach(function (out, ci) {
        var o = out[k], s = styleOf(o, hasSub), v = vals(o, unit, form.lang); st = st || s;
        if (ci === 0) cells.push(cell(row.label, { w: w0, align: D.AlignmentType.LEFT, bold: s.bold, fill: s.fill, keepNext: !last }));
        cells.push(cell(v.q, { w: wq, bold: s.bold, fill: s.fill, keepNext: !last }));
        for (var j = 0; j < 3; j++) { cells.push(cell(v.f[j], { w: wd, bold: s.bold, fill: s.fill, keepNext: !last })); cells.push(cell(v.p[j], { w: wp, bold: s.bold, fill: s.fill, keepNext: !last })); }
      });
      rows.push(new D.TableRow({ cantSplit: true, children: cells }));
    });
    return table(widths, rows, {});
  }

  // ---------- document ----------
  var CUR = null;
  function addForm(kids, formId, H) {
    var form = TC.CFG[formId], lang = form.lang, W = WORDS[lang], used = 0, first = kids.length;

    function newPart(kind) {
      kids.push(para('', { size: 1, pageBreakBefore: kids.length > 0 }));
      kids.push(headBlock(H));
      kids.push(para(form.kinds[kind].title, { align: D.AlignmentType.CENTER, bold: true, size: 13, before: 140, after: 100 }));
      used = HEAD_H + TITLE_H;
    }
    // pagination déterministe : on estime la hauteur de chaque tableau et on saute la page s'il ne tient plus
    function place(h, nodes) {
      if (used + h > PAGE_H) { kids.push(para('', { size: 1, pageBreakBefore: true })); used = 0; }
      nodes.forEach(function (n) { kids.push(n); });
      used += h;
    }
    TC.KINDS.forEach(function (kind) {
      newPart(kind);
      var secs = form.tables[kind];
      secs.forEach(function (sec) {
        if (form.layout === 'pair') {
          place((sec.rows.length + 3) * ROW_H + 140, [pairTable(form, kind, sec), gap(120)]);
        } else {
          sec.classes.forEach(function (cl) {
            place((sec.rows.length + 2) * ROW_H + 440, [para(cl.label, { bold: true, size: 10, before: 60, after: 40, keepNext: true }), singleTable(form, kind, cl), gap(100)]);
          });
        }
      });
    });
    // signature
    var lieu = H.lieu || '', date = H.date || '………………………………';
    var sig = [
      para(W.fait + (lieu || '………………') + W.le + date, { align: D.AlignmentType.RIGHT, size: 10, before: 200 }),
      para(H.titre || DEF_TITLE[lang], { align: D.AlignmentType.RIGHT, bold: true, size: 10, before: 60, after: 500 })
    ];
    if (H.signataire) sig.push(para(H.signataire, { align: D.AlignmentType.RIGHT, bold: true, size: 10 }));
    place(1500, sig);
  }

  function makeDoc(kids, title) {
    return new D.Document({
      creator: 'Rendement interne',
      title: title,
      styles: { default: { document: { run: { font: FONT, size: 18 } } } },
      sections: [{
        properties: { page: { size: { width: 11906, height: 16838, orientation: D.PageOrientation.LANDSCAPE }, margin: { top: 600, bottom: 600, left: 700, right: 700, header: 300, footer: 300 } } },
        children: kids
      }]
    });
  }
  // une fiche
  function build(data, formId, H) {
    CUR = data; var kids = [];
    addForm(kids, formId, H);
    return makeDoc(kids, TC.CFG[formId].kinds.prog.title);
  }
  // toutes les fiches dans un seul fichier, dans l'ordre de `ids` (français puis anglais) ; hFor(lang) donne l'en-tête
  function buildAll(data, ids, hFor) {
    CUR = data; var kids = [];
    ids.forEach(function (id) { addForm(kids, id, hFor(TC.CFG[id].lang)); });
    return makeDoc(kids, 'Taux de couverture');
  }

  return { build: build, buildAll: buildAll, DEF_TITLE: DEF_TITLE };
});
