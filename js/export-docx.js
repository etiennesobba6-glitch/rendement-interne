/* Rendement interne — export Word (.docx) à partir du modèle de rapport.
   Page 1 : couverture (présentation seule). Les tableaux commencent en page 2. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('docx'));
  else root.RIDocx = factory(root.docx);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  var GREEN = '007A5E', DARK = '0A4D3C', RED = 'CE1126', YELLOW = 'FCD116';
  var TINT = 'E8F3EF', GRAY = '5B6B66', LINE = 'A6B8B1';
  var FONT = 'Calibri';

  var NB = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  var NO_BORDERS = { top: NB, bottom: NB, left: NB, right: NB };
  function thin(color) { return { style: D.BorderStyle.SINGLE, size: 4, color: color || LINE }; }
  var THIN_BORDERS = { top: thin(), bottom: thin(), left: thin(), right: thin() };

  function run(text, o) {
    o = o || {};
    return new D.TextRun({
      text: text, bold: o.bold, italics: o.italics, color: o.color, font: FONT,
      size: Math.round((o.size || 9) * 2), characterSpacing: o.cs, allCaps: o.caps
    });
  }
  function para(text, o) {
    o = o || {};
    return new D.Paragraph({
      alignment: o.align || D.AlignmentType.LEFT,
      spacing: { before: o.before || 0, after: o.after || 0, line: o.line, lineRule: o.line ? (o.lineRule || D.LineRuleType.AUTO) : undefined },
      keepNext: o.keepNext, pageBreakBefore: o.pageBreakBefore, indent: o.indent,
      children: Array.isArray(text) ? text : [run(text, o)]
    });
  }
  function tiny(extra) {
    return new D.Paragraph(Object.assign({ spacing: { before: 0, after: 0, line: 20, lineRule: D.LineRuleType.EXACT }, children: [run('', { size: 1 })] }, extra || {}));
  }
  function gap(tw) {
    return new D.Paragraph({ spacing: { before: 0, after: 0, line: tw, lineRule: D.LineRuleType.EXACT }, children: [run('', { size: 1 })] });
  }

  function mkCell(text, o) {
    o = o || {};
    var kids = o.children || [para(text, { align: o.align || D.AlignmentType.CENTER, size: o.size || 7.5, bold: o.bold, color: o.color, italics: o.italics })];
    return new D.TableCell({
      columnSpan: o.span, rowSpan: o.rowSpan,
      width: { size: o.width || 100, type: D.WidthType.DXA },
      shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
      verticalAlign: o.valign || D.VerticalAlign.CENTER,
      margins: o.margins || { top: 20, bottom: 20, left: 50, right: 50 },
      borders: o.borders || THIN_BORDERS,
      children: kids
    });
  }

  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function mkTable(widths, rows, o) {
    o = o || {};
    return new D.Table({
      columnWidths: widths,
      width: { size: sum(widths), type: D.WidthType.DXA },
      layout: D.TableLayoutType.FIXED,
      alignment: o.alignment,
      borders: o.noBorders ? NO_BORDERS : undefined,
      rows: rows
    });
  }

  // ---------- images ----------
  function dataUrlToBytes(u) {
    var b = u.split(',')[1];
    if (typeof Buffer !== 'undefined') return Buffer.from(b, 'base64');
    var s = atob(b), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function pngSize(b) {
    return { w: ((b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19]) >>> 0, h: ((b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23]) >>> 0 };
  }

  // ---------- couverture ----------
  function tricolor(widthTw, h) {
    var third = Math.floor(widthTw / 3);
    var cs = [GREEN, RED, YELLOW].map(function (c) {
      return mkCell('', { width: third, fill: c, borders: NO_BORDERS, margins: { top: 0, bottom: 0, left: 0, right: 0 }, children: [tiny()] });
    });
    return mkTable([third, third, third], [new D.TableRow({ height: { value: h, rule: D.HeightRule.EXACT }, cantSplit: true, children: cs })], { noBorders: true, alignment: D.AlignmentType.CENTER });
  }

  function headerSide(lines, key) {
    var out = [];
    var items = lines.map(function (l) { return l[key]; }).filter(Boolean);
    items.forEach(function (t, i) {
      out.push(para(t, { align: D.AlignmentType.CENTER, size: 8.5, bold: true, color: '1F2A27', after: 20 }));
      if (i < items.length - 1) out.push(para('*************', { align: D.AlignmentType.CENTER, size: 7, color: '8A9A94', after: 20 }));
    });
    if (!out.length) out.push(para('', {}));
    return out;
  }

  function coverChildren(c) {
    var W = 14838, kids = [];
    kids.push(tricolor(W, 150));
    kids.push(gap(200));

    var logoKids = [para('', {})];
    if (c.logo) {
      try {
        var bytes = dataUrlToBytes(c.logo), sz = pngSize(bytes), maxW = 90, maxH = 90;
        var sc = Math.min(maxW / sz.w, maxH / sz.h);
        logoKids = [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.ImageRun({ type: 'png', data: bytes, transformation: { width: Math.round(sz.w * sc), height: Math.round(sz.h * sc) } })] })];
      } catch (e) { /* logo ignoré s'il est illisible */ }
    }
    kids.push(mkTable([5400, 4038, 5400], [new D.TableRow({
      children: [
        mkCell('', { width: 5400, borders: NO_BORDERS, valign: D.VerticalAlign.TOP, children: headerSide(c.lines, 'fr') }),
        mkCell('', { width: 4038, borders: NO_BORDERS, valign: D.VerticalAlign.CENTER, children: logoKids }),
        mkCell('', { width: 5400, borders: NO_BORDERS, valign: D.VerticalAlign.TOP, children: headerSide(c.lines, 'en') })
      ]
    })], { noBorders: true }));

    // bloc titre (gauche) | année + trimestre (droite)
    var accent = tricolor(2400, 60);
    var G12 = function (side) { return { style: D.BorderStyle.SINGLE, size: 12, color: GREEN }; };
    var box = mkTable([4600], [new D.TableRow({
      children: [mkCell('', {
        width: 4600, fill: TINT,
        borders: { top: G12(), bottom: G12(), left: G12(), right: G12() },
        margins: { top: 140, bottom: 140, left: 100, right: 100 },
        children: [
          para(c.trFr, { align: D.AlignmentType.CENTER, size: 18, bold: true, color: DARK, cs: 40 }),
          para(c.trEn, { align: D.AlignmentType.CENTER, size: 10, color: GRAY, cs: 80, before: 20 })
        ]
      })]
    })], { alignment: D.AlignmentType.CENTER });

    var left = [
      para(c.titre1, { align: D.AlignmentType.CENTER, size: 16, color: GRAY, cs: 160 }),
      para(c.titre2, { align: D.AlignmentType.CENTER, size: 34, bold: true, color: DARK, before: 60, after: 120 }),
      para(c.titreEn, { align: D.AlignmentType.CENTER, size: 10.5, italics: true, color: GRAY, cs: 60, after: 300 }),
      accent,
      para('', { size: 2 })
    ];
    var right = [
      para('ANNÉE SCOLAIRE', { align: D.AlignmentType.CENTER, size: 11, color: GRAY, cs: 120 }),
      para(c.annee, { align: D.AlignmentType.CENTER, size: 30, bold: true, color: GREEN, before: 40, after: 20 }),
      para('School year ' + c.annee, { align: D.AlignmentType.CENTER, size: 9.5, italics: true, color: GRAY, after: 300 }),
      box,
      para('', { size: 2 })
    ];
    var divider = { top: NB, bottom: NB, right: NB, left: { style: D.BorderStyle.SINGLE, size: 8, color: LINE } };
    kids.push(gap(260));
    kids.push(mkTable([8300, 6538], [new D.TableRow({
      height: { value: 4700, rule: D.HeightRule.EXACT }, cantSplit: true,
      children: [
        mkCell('', { width: 8300, borders: NO_BORDERS, valign: D.VerticalAlign.CENTER, margins: { top: 0, bottom: 0, left: 200, right: 300 }, children: left }),
        mkCell('', { width: 6538, borders: divider, valign: D.VerticalAlign.CENTER, margins: { top: 0, bottom: 0, left: 300, right: 200 }, children: right })
      ]
    })], { noBorders: true }));

    // pied de couverture
    var etabli = 'Établi à ' + (c.lieu || '…') + (c.date ? ', le ' + c.date : '');
    kids.push(para('Inspection d’Arrondissement de l’Éducation de Base de ' + (c.iaeb || '…'), { align: D.AlignmentType.CENTER, size: 10, bold: true, color: DARK, before: 200 }));
    kids.push(para(etabli, { align: D.AlignmentType.CENTER, size: 9.5, color: GRAY, before: 40, after: 160 }));
    kids.push(tricolor(W, 150));
    kids.push(tiny());
    return kids;
  }

  // ---------- tableaux ----------
  var PAGE_W = 15238;                 // largeur utile (A4 paysage, marges 800)
  var HALF = 7500, GAPW = PAGE_W - 2 * HALF;
  var WN = 541, W0 = HALF - 12 * WN;   // un tableau = une moitié de page
  var WIDTHS = [W0].concat(new Array(12).fill(WN));

  function banner(text, width) {
    return mkTable([width], [new D.TableRow({
      cantSplit: true,
      children: [mkCell('', { width: width, fill: DARK, borders: NO_BORDERS, margins: { top: 70, bottom: 70, left: 120, right: 80 }, children: [para(text, { size: 11, bold: true, color: 'FFFFFF', keepNext: true })] })]
    })], { noBorders: true });
  }

  function dataTable(t) {
    var titleFill = t.kind === 'iaeb' ? DARK : (t.kind === 'derived' ? 'D5E9E2' : TINT);
    var titleColor = t.kind === 'iaeb' ? 'FFFFFF' : DARK;
    var rows = [];
    rows.push(new D.TableRow({ cantSplit: true, children: [mkCell(t.title, { width: sum(WIDTHS), span: 13, fill: titleFill, color: titleColor, bold: true, size: 8.5, align: D.AlignmentType.LEFT })] }));
    var hc = { fill: GREEN, color: 'FFFFFF', bold: true, size: 7.5 };
    rows.push(new D.TableRow({ cantSplit: true, children: [
      mkCell('Cours', Object.assign({ width: W0, rowSpan: 2 }, hc)),
      mkCell('Effectifs', Object.assign({ width: WN * 3, span: 3 }, hc)),
      mkCell('Présents', Object.assign({ width: WN * 3, span: 3 }, hc)),
      mkCell('Admis (ECA + A + A+)', Object.assign({ width: WN * 3, span: 3 }, hc)),
      mkCell('% de réussite', Object.assign({ width: WN * 3, span: 3 }, hc))
    ] }));
    var sub = [];
    for (var i = 0; i < 4; i++) ['G', 'F', 'T'].forEach(function (x) { sub.push(mkCell(x, { width: WN, fill: '3A9C82', color: 'FFFFFF', bold: true, size: 7.5 })); });
    rows.push(new D.TableRow({ cantSplit: true, children: sub }));
    t.rows.forEach(function (r) {
      rows.push(new D.TableRow({
        cantSplit: true,
        children: r.cells.map(function (v, i) {
          var isPct = i >= 10, isT = i === 3 || i === 6 || i === 9 || i === 12;
          return mkCell(v, {
            width: i === 0 ? W0 : WN, bold: r.total || i === 0 || isT, size: 7.5,
            fill: r.total ? 'EEF2F0' : (isT ? 'F7FAF9' : undefined),
            color: isPct && v === '–' ? '999999' : undefined
          });
        })
      }));
    });
    return mkTable(WIDTHS, rows);
  }

  // deux blocs côte à côte (tableau imbriqué sans bordures)
  function pairRow(l, r) {
    var nm = { top: 0, bottom: 0, left: 0, right: 0 };
    return mkTable([HALF, GAPW, HALF], [new D.TableRow({
      cantSplit: true,
      children: [
        mkCell('', { width: HALF, borders: NO_BORDERS, margins: nm, valign: D.VerticalAlign.TOP, children: [l, tiny()] }),
        mkCell('', { width: GAPW, borders: NO_BORDERS, margins: nm, children: [tiny()] }),
        mkCell('', { width: HALF, borders: NO_BORDERS, margins: nm, valign: D.VerticalAlign.TOP, children: [r, tiny()] })
      ]
    })], { noBorders: true });
  }

  function legendBlock() {
    var L = function (t) { return para(t, { size: 9, align: D.AlignmentType.LEFT, after: 40, color: GRAY }); };
    return mkTable([HALF], [new D.TableRow({
      children: [mkCell('', {
        width: HALF, fill: 'F7F7F2',
        borders: { top: NB, bottom: NB, right: NB, left: { style: D.BorderStyle.SINGLE, size: 24, color: YELLOW } },
        margins: { top: 100, bottom: 100, left: 160, right: 140 },
        children: [
          para('Lecture des tableaux :', { size: 9.5, bold: true, color: DARK, after: 40 }),
          L('G = garçons, F = filles, T = total (G + F).'),
          L('Admis = élèves ayant obtenu ECA, A ou A+.'),
          L('% de réussite = admis ÷ présents × 100.'),
          L('Public = Français + Anglais ; IAEB = Public + Privé + Informel.')
        ]
      })]
    })], { noBorders: true });
  }

  function obsBlock(lines) {
    var kids = [para('Observations :', { size: 9.5, bold: true, color: DARK, after: 40 })];
    if (!lines.length) kids.push(para('…', { size: 9.5, color: GRAY }));
    lines.forEach(function (l) { kids.push(para(l, { size: 9.5, align: D.AlignmentType.JUSTIFIED, after: 40 })); });
    return mkTable([HALF], [new D.TableRow({
      children: [mkCell('', {
        width: HALF, fill: 'F7F7F2',
        borders: { top: NB, bottom: NB, right: NB, left: { style: D.BorderStyle.SINGLE, size: 24, color: YELLOW } },
        margins: { top: 100, bottom: 100, left: 160, right: 140 }, children: kids
      })]
    })], { noBorders: true });
  }

  function competencePages(c) {
    var out = [];
    c.pages.forEach(function (pg, i) {
      out.push(tiny({ pageBreakBefore: true }));
      out.push(banner(c.title + (i === 1 ? '  (suite)' : ''), PAGE_W));
      out.push(gap(140));
      var t = pg.tables;
      var slot = pg.obs ? obsBlock(pg.obs) : legendBlock();
      out.push(pairRow(dataTable(t[0]), dataTable(t[1])));
      out.push(gap(200));
      out.push(pairRow(dataTable(t[2]), slot));
    });
    return out;
  }

  // ---------- synthèse ----------
  function synthTable(rows) {
    var LW = 3400, NW = 986, widths = [LW].concat(new Array(12).fill(NW));
    var hc = { fill: GREEN, color: 'FFFFFF', bold: true, size: 7.5 };
    var trs = [];
    trs.push(new D.TableRow({ cantSplit: true, tableHeader: true, children: [
      mkCell('Compétences', Object.assign({ width: LW, rowSpan: 2 }, hc)),
      mkCell('Effectifs', Object.assign({ width: NW * 3, span: 3 }, hc)),
      mkCell('Présents', Object.assign({ width: NW * 3, span: 3 }, hc)),
      mkCell('Admis (ECA + A + A+)', Object.assign({ width: NW * 3, span: 3 }, hc)),
      mkCell('% de réussite', Object.assign({ width: NW * 3, span: 3 }, hc))
    ] }));
    var sub = [];
    for (var i = 0; i < 4; i++) ['G', 'F', 'T'].forEach(function (x) { sub.push(mkCell(x, { width: NW, fill: '3A9C82', color: 'FFFFFF', bold: true, size: 7.5 })); });
    trs.push(new D.TableRow({ cantSplit: true, tableHeader: true, children: sub }));
    rows.forEach(function (r) {
      trs.push(new D.TableRow({ cantSplit: true, children: r.cells.map(function (v, i) {
        var isT = i === 3 || i === 6 || i === 9 || i === 12;
        return mkCell(v, { width: i === 0 ? LW : NW, size: 7.5, align: i === 0 ? D.AlignmentType.LEFT : D.AlignmentType.CENTER, bold: i === 0 || isT, fill: isT ? 'F7FAF9' : undefined, color: v === '–' ? '999999' : undefined });
      }) }));
    });
    return mkTable(widths, trs);
  }

  function bullets(list) {
    return list.map(function (t) {
      return para([run('•  ', { size: 10, bold: true, color: GREEN }), run(t, { size: 10 })], { indent: { left: 360, hanging: 260 }, after: 60, align: D.AlignmentType.LEFT });
    });
  }

  function synthesePages(s) {
    var total = PAGE_W, out = [];
    out.push(tiny({ pageBreakBefore: true }));
    out.push(banner('SYNTHÈSE GÉNÉRALE', total));
    out.push(gap(140));
    out.push(synthTable(s.rows));
    out.push(tiny({ pageBreakBefore: true }));   // l'analyse commence sur sa propre page
    out.push(banner('SYNTHÈSE GÉNÉRALE : ANALYSE', total));
    out.push(gap(160));
    if (s.intro) out.push(para(s.intro, { size: 10, align: D.AlignmentType.JUSTIFIED, after: 140 }));
    out.push(para('1. Points forts à capitaliser :', { size: 10.5, bold: true, color: DARK, after: 60, keepNext: true }));
    out.push.apply(out, bullets(s.forts));
    out.push(para('2. Défis majeurs et préoccupations :', { size: 10.5, bold: true, color: DARK, before: 120, after: 60, keepNext: true }));
    out.push.apply(out, bullets(s.defis));
    if (s.conclusion) out.push(para(s.conclusion, { size: 10, align: D.AlignmentType.JUSTIFIED, before: 140, after: 200 }));
    out.push(para('Fait à ' + (s.lieu || '…') + ', le ' + (s.date || '_______________'), { size: 10, align: D.AlignmentType.RIGHT, before: 120, keepNext: true }));
    out.push(para('L’IAEB,', { size: 10.5, bold: true, italics: true, align: D.AlignmentType.RIGHT, before: 60, after: 700, keepNext: true }));
    if (s.signataire) out.push(para(s.signataire, { size: 10.5, bold: true, align: D.AlignmentType.RIGHT }));
    return out;
  }

  // ---------- document ----------
  function buildDocx(rep) {
    var cover = {
      properties: {
        page: {
          size: { width: 11906, height: 16838, orientation: D.PageOrientation.LANDSCAPE },
          margin: { top: 700, bottom: 700, left: 1000, right: 1000, header: 300, footer: 300 },
          borders: {
            pageBorders: { display: D.PageBorderDisplay.ALL_PAGES, offsetFrom: D.PageBorderOffsetFrom.PAGE, zOrder: D.PageBorderZOrder.FRONT },
            pageBorderTop: { style: D.BorderStyle.DOUBLE, size: 8, color: GREEN, space: 20 },
            pageBorderBottom: { style: D.BorderStyle.DOUBLE, size: 8, color: GREEN, space: 20 },
            pageBorderLeft: { style: D.BorderStyle.DOUBLE, size: 8, color: GREEN, space: 20 },
            pageBorderRight: { style: D.BorderStyle.DOUBLE, size: 8, color: GREEN, space: 20 }
          }
        }
      },
      children: coverChildren(rep.cover)
    };

    var body = [];
    rep.competences.forEach(function (c) { body.push.apply(body, competencePages(c)); });
    body.push.apply(body, synthesePages(rep.synthese));

    var tables = {
      properties: { page: { size: { width: 11906, height: 16838, orientation: D.PageOrientation.LANDSCAPE }, margin: { top: 800, bottom: 800, left: 800, right: 800, header: 300, footer: 350 } } },
      footers: {
        default: new D.Footer({
          children: [new D.Paragraph({
            alignment: D.AlignmentType.CENTER,
            children: [run(rep.footer + '  —  Page ', { size: 8, color: GRAY }),
              new D.TextRun({ children: [D.PageNumber.CURRENT], size: 16, color: GRAY, font: FONT }),
              run(' / ', { size: 8, color: GRAY }),
              new D.TextRun({ children: [D.PageNumber.TOTAL_PAGES], size: 16, color: GRAY, font: FONT })]
          })]
        })
      },
      children: body
    };

    return new D.Document({
      creator: 'Rendement interne', title: 'Rapport de rendement interne ' + rep.cover.annee,
      styles: { default: { document: { run: { font: FONT, size: 18 } } } },
      sections: [cover, tables]
    });
  }

  return { buildDocx: buildDocx };
});
