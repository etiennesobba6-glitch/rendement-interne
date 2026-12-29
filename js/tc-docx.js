/* Taux de couverture — export Word (.docx), d'après les maquettes :
   partie 1 = programmes, partie 2 = heures ; en-tête administratif bilingue ; français : A4 portrait ; anglais : A4 paysage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('docx'), require('./tc-core.js'));
  else root.TCDocx = factory(root.docx, root.TC);
})(typeof self !== 'undefined' ? self : this, function (D, TC) {
  'use strict';

  var FONT = 'Times New Roman';       // textes hors tableaux
  var TF = 'Arial Narrow';            // caractères dans les tableaux
  var TS = 12;                        // taille (pt) dans les tableaux
  var PW = { portrait: 10506, landscape: 15438 };   // largeur utile A4, marges 700
  var GREEN = '92D050', GREY = 'D9D9D9';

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
    return new D.TextRun({ text: t, bold: o.bold, italics: o.italics, font: o.font || FONT, size: Math.round((o.size || 9) * 2), color: o.color });
  }
  function para(t, o) {
    o = o || {};
    return new D.Paragraph({
      alignment: o.align || D.AlignmentType.LEFT,
      spacing: { before: o.before || 0, after: o.after || 0 },
      keepNext: o.keepNext, pageBreakBefore: o.pageBreakBefore,
      run: { font: o.font || FONT, size: Math.round((o.size || 9) * 2) },   // marque de paragraphe : cellules vides à la même hauteur que les cellules remplies
      children: Array.isArray(t) ? t : [run(t, o)]
    });
  }
  // décalage d'une ligne (ligne vide à la taille du texte des tableaux)
  function blank() { return new D.Paragraph({ spacing: { before: 0, after: 0 }, run: { font: TF, size: TS * 2 }, children: [run('', { size: TS, font: TF })] }); }
  function cell(text, o) {
    o = o || {};
    return new D.TableCell({
      columnSpan: o.span, rowSpan: o.rowSpan,
      width: { size: o.w, type: D.WidthType.DXA },
      shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
      verticalAlign: o.valign || D.VerticalAlign.CENTER,
      margins: o.margins || { top: 10, bottom: 10, left: 50, right: 50 },
      borders: o.borders || BORDERS,
      children: o.children || [para(text, { align: o.align || D.AlignmentType.CENTER, bold: o.bold, size: TS, font: TF, keepNext: o.keepNext })]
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
  function headBlock(H, pw) {
    var logo = [para('')];
    if (H.logo) {
      try {
        var bytes = dataUrlToBytes(H.logo), sz = pngSize(bytes), sc = Math.min(80 / sz.w, 80 / sz.h);
        logo = [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.ImageRun({ type: 'png', data: bytes, transformation: { width: Math.round(sz.w * sc), height: Math.round(sz.h * sc) } })] })];
      } catch (e) { /* logo illisible : ignoré */ }
    }
    var m = { top: 0, bottom: 0, left: 80, right: 80 };
    var mid = pw > 12000 ? 2238 : 1506, sd = Math.floor((pw - mid) / 2);
    return table([sd, mid, pw - mid - sd], [new D.TableRow({
      cantSplit: true,
      children: [
        cell('', { w: sd, borders: NO_BORDERS, margins: m, valign: D.VerticalAlign.TOP, children: side(H.lines, 'fr') }),
        cell('', { w: mid, borders: NO_BORDERS, margins: m, children: logo }),
        cell('', { w: pw - mid - sd, borders: NO_BORDERS, margins: m, valign: D.VerticalAlign.TOP, children: side(H.lines, 'en') })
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

  // tableau « une classe » (maquettes francophones, portrait)
  function singleTable(form, kind, cls, pw) {
    var K = form.kinds[kind], W = WORDS[form.lang], unit = K.unit;
    var wq = 1450, wf = 1050, wr = 800, w0 = pw - wq - 3 * (wf + wr);
    var widths = [w0, wq, wf, wr, wf, wr, wf, wr];
    var out = TC.compute(CUR, form.id, kind, cls.id);
    var sec = TC.sectionFor(form.id, kind, cls.id), hasSub = sec.rows.some(function (r) { return r.t === 's'; });
    var h1 = new D.TableRow({ cantSplit: true, tableHeader: true, children: [
      cell(form.first, { w: w0, rowSpan: 2, bold: true, align: D.AlignmentType.LEFT, keepNext: true }),
      cell(K.qlabel, { w: wq, rowSpan: 2, bold: true, keepNext: true }),
      cell(W.t[0], { w: wf + wr, span: 2, bold: true, keepNext: true }),
      cell(W.t[1], { w: wf + wr, span: 2, bold: true, keepNext: true }),
      cell(W.t[2], { w: wf + wr, span: 2, bold: true, keepNext: true })
    ] });
    var h2cells = []; for (var i = 0; i < 3; i++) { h2cells.push(cell(W.done, { w: wf, bold: true, keepNext: true })); h2cells.push(cell(W.rate, { w: wr, bold: true, keepNext: true })); }
    var rows = [h1, new D.TableRow({ cantSplit: true, tableHeader: true, children: h2cells })];
    out.forEach(function (o, k) {
      var st = styleOf(o, hasSub), v = vals(o, unit, form.lang), kn = k < 2;   // le tableau peut changer de page, jamais juste après son titre
      var c = [cell(o.row.label, { w: w0, align: D.AlignmentType.LEFT, bold: st.bold, fill: st.fill, keepNext: kn }),
               cell(v.q, { w: wq, bold: st.bold, fill: st.fill, keepNext: kn })];
      for (var j = 0; j < 3; j++) { c.push(cell(v.f[j], { w: wf, bold: st.bold, fill: st.fill, keepNext: kn })); c.push(cell(v.p[j], { w: wr, bold: st.bold, fill: st.fill, keepNext: kn })); }
      rows.push(new D.TableRow({ cantSplit: true, children: c }));
    });
    return table(widths, rows, {});
  }

  // tableau « deux classes côte à côte » (maquettes anglophones, paysage)
  function pairTable(form, kind, sec, pw) {
    var K = form.kinds[kind], W = WORDS[form.lang], unit = K.unit;
    var wq = 950, wd = 750, wp = 800, blk = wq + 3 * (wd + wp), w0 = pw - 2 * blk;
    var widths = [w0]; for (var b = 0; b < 2; b++) { widths.push(wq); for (var t = 0; t < 3; t++) { widths.push(wd); widths.push(wp); } }
    var comp = sec.classes.map(function (c) { return TC.compute(CUR, form.id, kind, c.id); });
    var hasSub = sec.rows.some(function (r) { return r.t === 's'; });
    var r1 = [cell(form.first, { w: w0, rowSpan: 3, bold: true, align: D.AlignmentType.LEFT, keepNext: true })];
    var r2 = [], r3 = [];
    sec.classes.forEach(function (c) {
      r1.push(cell(c.label.toUpperCase(), { w: blk, span: 7, bold: true, keepNext: true }));
      r2.push(cell(K.qlabel, { w: wq, rowSpan: 2, bold: true, keepNext: true }));
      for (var t = 0; t < 3; t++) {
        r2.push(cell(W.t[t], { w: wd + wp, span: 2, bold: true, keepNext: true }));
        r3.push(cell(W.done, { w: wd, bold: true, keepNext: true })); r3.push(cell(W.rate, { w: wp, bold: true, keepNext: true }));
      }
    });
    var rows = [new D.TableRow({ cantSplit: true, tableHeader: true, children: r1 }), new D.TableRow({ cantSplit: true, tableHeader: true, children: r2 }), new D.TableRow({ cantSplit: true, tableHeader: true, children: r3 })];
    sec.rows.forEach(function (row, k) {
      var kn = k < 2, cells = [];
      comp.forEach(function (out, ci) {
        var o = out[k], s = styleOf(o, hasSub), v = vals(o, unit, form.lang);
        if (ci === 0) cells.push(cell(row.label, { w: w0, align: D.AlignmentType.LEFT, bold: s.bold, fill: s.fill, keepNext: kn }));
        cells.push(cell(v.q, { w: wq, bold: s.bold, fill: s.fill, keepNext: kn }));
        for (var j = 0; j < 3; j++) { cells.push(cell(v.f[j], { w: wd, bold: s.bold, fill: s.fill, keepNext: kn })); cells.push(cell(v.p[j], { w: wp, bold: s.bold, fill: s.fill, keepNext: kn })); }
      });
      rows.push(new D.TableRow({ cantSplit: true, tableHeader: false, children: cells }));
    });
    return table(widths, rows, {});
  }

  // ---------- document ----------
  var CUR = null;
  var COVER = {
    fr: { year: 'Année scolaire : ', term: ['1er trimestre', '2ème trimestre', '3ème trimestre'] },
    en: { year: 'School year: ', term: ['1st Term', '2nd Term', '3rd Term'] }
  };

  // page de couverture d'une partie (programmes ou heures)
  function cover(kids, form, kind, H, pw, first) {
    var W = WORDS[form.lang], C = COVER[form.lang], tr = Math.min(3, Math.max(1, CUR.trim || 1));
    kids.push(para('', { size: 1, pageBreakBefore: !first }));
    kids.push(headBlock(H, pw));
    kids.push(para(form.kinds[kind].title, { align: D.AlignmentType.CENTER, bold: true, size: 22, before: 2600, after: 500 }));
    kids.push(para(C.year + (H.annee || '………………'), { align: D.AlignmentType.CENTER, bold: true, size: 16, after: 200 }));
    kids.push(para(C.term[tr - 1], { align: D.AlignmentType.CENTER, bold: true, size: 16 }));
    signature(kids, form, H, 2600);
  }
  function signature(kids, form, H, before) {
    var W = WORDS[form.lang], lang = form.lang, lieu = H.lieu || '', date = H.date || '………………………………';
    kids.push(para(W.fait + (lieu || '………………') + W.le + date, { align: D.AlignmentType.RIGHT, size: 11, before: before || 200, keepNext: true }));
    kids.push(para(H.titre || DEF_TITLE[lang], { align: D.AlignmentType.RIGHT, bold: true, size: 11, before: 60, after: 500, keepNext: !!H.signataire }));
    if (H.signataire) kids.push(para(H.signataire, { align: D.AlignmentType.RIGHT, bold: true, size: 11 }));
  }

  // une fiche = une section (français : portrait, anglais : paysage)
  function addForm(formId, H) {
    var form = TC.CFG[formId], pw = form.lang === 'fr' ? PW.portrait : PW.landscape, kids = [];
    TC.KINDS.forEach(function (kind, ki) {
      cover(kids, form, kind, H, pw, ki === 0);
      kids.push(para('', { size: 1, pageBreakBefore: true }));
      kids.push(headBlock(H, pw));
      kids.push(para(form.kinds[kind].title, { align: D.AlignmentType.CENTER, bold: true, size: 13, before: 140, after: 100, keepNext: true }));
      form.tables[kind].forEach(function (sec) {
        if (form.layout === 'pair') {
          kids.push(blank());
          kids.push(pairTable(form, kind, sec, pw));
        } else {
          sec.classes.forEach(function (cl) {
            kids.push(blank());                                            // une ligne entre le tableau précédent et ce titre
            kids.push(para(cl.label, { bold: true, size: TS, font: TF, keepNext: true }));
            kids.push(singleTable(form, kind, cl, pw));
          });
        }
      });
    });
    kids.push(blank());
    signature(kids, form, H, 200);
    var land = form.lang !== 'fr';
    return {
      properties: { page: { size: { width: 11906, height: 16838, orientation: land ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT }, margin: { top: 600, bottom: 600, left: 700, right: 700, header: 300, footer: 300 } } },
      children: kids
    };
  }

  function makeDoc(sections, title) {
    return new D.Document({
      creator: 'Rendement interne',
      title: title,
      styles: { default: { document: { run: { font: FONT, size: 18 } } } },
      sections: sections
    });
  }
  // une fiche
  function build(data, formId, H) {
    CUR = data;
    return makeDoc([addForm(formId, H)], TC.CFG[formId].kinds.prog.title);
  }
  // toutes les fiches dans un seul fichier, dans l'ordre de `ids` (français puis anglais) ; hFor(lang) donne l'en-tête
  function buildAll(data, ids, hFor) {
    CUR = data;
    return makeDoc(ids.map(function (id) { return addForm(id, hFor(TC.CFG[id].lang)); }), 'Taux de couverture');
  }

  return { build: build, buildAll: buildAll, DEF_TITLE: DEF_TITLE };
});
