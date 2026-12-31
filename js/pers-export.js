/* Personnel — exports : classeur Excel (.xlsx) et document Word (statistiques). */
(function () {
  'use strict';
  var P = window.PersCore;

  // ---------- écriture .xlsx minimale (zip sans compression) ----------
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], cd = [], off = 0;
    function u16(n) { return [n & 255, (n >> 8) & 255]; } function u32(n) { return [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
      var h = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(h), name, data);
      cd.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), name);
      off += h.length + name.length + data.length;
    });
    var cdLen = 0; cd.forEach(function (x) { cdLen += x.length; });
    var end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdLen), u32(off), u16(0)));
    return new Blob(parts.concat(cd, [end]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); }
  function colName(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  // styles : 0 normal · 1 en-tête (gras, vert clair, bordure, centré) · 2 gras · 3 titre · 4 cellule bordée centrée · 5 cellule bordée à gauche · 6 total (gras, gris) · 7 sous-titre de section (gras, vert très clair)
  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="3"><font><sz val="11"/><name val="Arial Narrow"/></font><font><b/><sz val="11"/><name val="Arial Narrow"/></font><font><b/><sz val="14"/><name val="Arial Narrow"/></font></fonts>' +
    '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFCBE5DA"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2F1EA"/></patternFill></fill></fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
    '</cellXfs></styleSheet>';
  function sheetXml(sh) {
    var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    if (sh.freeze) x += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' + sh.freeze + '" topLeftCell="A' + (sh.freeze + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
    if (sh.widths) x += '<cols>' + sh.widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>';
    x += '<sheetData>';
    sh.rows.forEach(function (row, r) {
      x += '<row r="' + (r + 1) + '">';
      (row || []).forEach(function (c, i) {
        if (c == null || c === '') return;
        var v = c, s = 0; if (typeof c === 'object') { v = c.v; s = c.s || 0; }
        var ref = colName(i) + (r + 1);
        if (v === '' || v == null) x += '<c r="' + ref + '" s="' + s + '"/>';
        else if (typeof v === 'number') x += '<c r="' + ref + '" s="' + s + '"><v>' + v + '</v></c>';
        else x += '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      });
      x += '</row>';
    });
    x += '</sheetData>';
    if (sh.merges && sh.merges.length) x += '<mergeCells count="' + sh.merges.length + '">' + sh.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>';
    return x + '<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/></worksheet>';
  }
  function buildXlsx(sheets) {
    var files = [
      { name: '[Content_Types].xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
      { name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', text: STYLES }
    ];
    sheets.forEach(function (s, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', text: sheetXml(s) }); });
    return zip(files);
  }

  // ---------- feuilles ----------
  function wideStats(blocks) {
    var rows = [], merges = [], ci;
    var gradeCols = []; P.FONC.forEach(function (k) { gradeCols.push(k); });
    var NC = 1 + 16 + 3 + 26 + 3 + 2 + 3;        // A + fonct + total fonct + contr + total contr + MP/MC + total
    rows.push([{ v: 'STATISTIQUES DU PERSONNEL — IAEB DE GUIDER', s: 3 }]);
    rows.push([]);
    function put(r, c, v, s) { rows[r] = rows[r] || []; rows[r][c] = { v: v, s: s }; }
    function merge(r, c1, c2) { merges.push(colName(c1) + (r + 1) + ':' + colName(c2) + (r + 1)); }
    blocks.forEach(function (b) {
      var r = rows.length;
      if (b.kind === 'grade') {
        put(r, 0, b.title, 7); for (ci = 1; ci < NC; ci++) put(r, ci, '', 7); merge(r, 0, NC - 1);
        var h1 = r + 1, h2 = r + 2, h3 = r + 3;
        put(h1, 0, '', 1); put(h2, 0, '', 1); put(h3, 0, '', 1); merges.push('A' + (h1 + 1) + ':A' + (h3 + 1));
        var c = 1;
        function head(label, cols) { // cols : liste de [libellé, nb de colonnes de H/F/T]
          var start = c; cols.forEach(function (g) {
            put(h2, c, g[0], 1); for (var j = 1; j < g[1]; j++) put(h2, c + j, '', 1); if (g[1] > 1) merge(h2, c, c + g[1] - 1);
            var lab = g[1] === 3 ? ['H', 'F', 'T'] : ['H', 'F']; lab.forEach(function (t, j) { put(h3, c + j, t, 1); }); c += g[1];
          });
          put(h1, start, label, 1); for (var j = start + 1; j < c; j++) put(h1, j, '', 1); merge(h1, start, c - 1);
        }
        head('FONCTIONNAIRES', P.FONC.map(function (k) { return [k, 2]; }).concat([['TOTAL', 3]]));
        head('CONTRACTUELS', P.CONTR.map(function (k) { return [P.CONTR_LABEL[k] || k, 2]; }).concat([['TOTAL', 3]]));
        head('MP/MC', [['MP / MC', 2]]);
        head('TOTAL', [['TOTAL', 3]]);
        b.groups.forEach(function (g, gi) {
          var rr = h3 + 1 + gi, last = g.label === 'Totaux', s = last ? 6 : 4, G = g.g, k;
          put(rr, 0, g.label, last ? 6 : 5);
          var col = 1;
          P.FONC.forEach(function (k) { put(rr, col++, G[k].M, s); put(rr, col++, G[k].F, s); });
          put(rr, col++, G.F.M, 6); put(rr, col++, G.F.F, 6); put(rr, col++, G.F.M + G.F.F, 6);
          P.CONTR.forEach(function (k) { put(rr, col++, G[k].M, s); put(rr, col++, G[k].F, s); });
          put(rr, col++, G.C.M, 6); put(rr, col++, G.C.F, 6); put(rr, col++, G.C.M + G.C.F, 6);
          put(rr, col++, G['MP/MC'].M, s); put(rr, col++, G['MP/MC'].F, s);
          put(rr, col++, G.T.M, 6); put(rr, col++, G.T.F, 6); put(rr, col++, G.T.M + G.T.F, 6);
        });
        rows[h3 + b.groups.length + 1] = [];
      } else {
        put(r, 0, b.title, 7); put(r, 1, '', 7); put(r, 2, '', 7); put(r, 3, '', 7); merge(r, 0, 3);
        put(r + 1, 0, '', 1); put(r + 1, 1, 'H', 1); put(r + 1, 2, 'F', 1); put(r + 1, 3, 'T', 1);
        var tm = 0, tf = 0;
        b.rows.forEach(function (x, i) { put(r + 2 + i, 0, x.label, 5); put(r + 2 + i, 1, x.M, 4); put(r + 2 + i, 2, x.F, 4); put(r + 2 + i, 3, x.T, 4); tm += x.M; tf += x.F; });
        if (b.rows.length > 1) { var tr = r + 2 + b.rows.length; put(tr, 0, 'TOTAUX', 6); put(tr, 1, tm, 6); put(tr, 2, tf, 6); put(tr, 3, tm + tf, 6); }
        rows[rows.length] = [];
      }
      rows.push([]);
    });
    var widths = [38]; for (ci = 1; ci < NC; ci++) widths.push(6.5);
    return { name: 'STATISTIQUES', rows: rows.map(function (x) { return x || []; }), merges: merges, widths: widths };
  }
  var LIST_HEAD = ['N°', 'École / centre', 'Groupe', 'Noms et prénoms', 'Grade', 'Matricule', 'Sexe', 'Sit. mat.', 'Date de naissance', 'Lieu de naissance', 'Fonction', 'Diplôme acad.', 'Diplôme prof.', 'Entrée fonct. pub.', 'Poste actuel', 'Classe tenue', 'Eff. G', 'Eff. F', 'Eff. T', 'Retraite', 'Départ d’origine', 'Contact'];
  function listSheet(sec, items) {
    var rows = [[{ v: P.SECTORS[sec], s: 3 }], [], LIST_HEAD.map(function (h) { return { v: h, s: 1 }; })];
    P.sortItems(items.filter(function (p) { return p.sec === sec; })).forEach(function (p, i) {
      var t = (p.eg === '' && p.ef === '') ? '' : (+p.eg || 0) + (+p.ef || 0);
      rows.push([i + 1, p.ecole, p.grp + (p.bil ? (p.grp ? ' · ' : '') + 'bilingue' : ''), p.nom, p.grade, p.mat, p.sexe, p.sit, P.fmtDate(p.naiss), p.lieuN, p.fonction, p.dipA, p.dipP, P.fmtDate(p.entree), P.fmtDate(p.poste), p.classe, p.eg, p.ef, t, p.retraite, p.depart, p.tel].map(function (v) { return { v: v, s: 5 }; }));
    });
    return { name: P.SECTORS[sec].replace(/[\[\]:*?\/\\]/g, '').slice(0, 31), rows: rows, widths: [5, 30, 14, 30, 9, 14, 6, 8, 12, 16, 12, 12, 12, 12, 12, 10, 7, 7, 7, 9, 14, 16], freeze: 3 };
  }
  function controlSheet(items) {
    var C = P.controls(items), rows = [[{ v: 'CONTRÔLE DES DONNÉES', s: 3 }], [], [{ v: 'Gravité', s: 1 }, { v: 'Contrôle', s: 1 }, { v: 'Détail', s: 1 }]], lab = { err: 'À corriger', warn: 'À vérifier', info: 'Information' };
    C.forEach(function (c) { rows.push([{ v: lab[c.sev], s: 5 }, { v: c.cat, s: 5 }, { v: c.text, s: 5 }]); });
    return { name: 'CONTROLE', rows: rows, widths: [14, 40, 90], freeze: 3 };
  }
  function exportExcel(items) {
    var sheets = [wideStats(P.stats(items))];
    P.SEC_ORDER.forEach(function (s) { sheets.push(listSheet(s, items)); });
    sheets.push(controlSheet(items));
    return buildXlsx(sheets);
  }

  // ---------- Word : statistiques (paysage, Arial Narrow 12) ----------
  function exportWord(items, title) {
    var D = window.docx, TF = 'Arial Narrow', B = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' }, BO = { top: B, bottom: B, left: B, right: B };
    var PW = 15438;
    function run(t, o) { o = o || {}; return new D.TextRun({ text: String(t), bold: o.bold, font: o.font || 'Times New Roman', size: (o.size || 11) * 2 }); }
    function para(t, o) { o = o || {}; return new D.Paragraph({ alignment: o.align || D.AlignmentType.LEFT, keepNext: o.keepNext, spacing: { before: o.before || 0, after: o.after || 0 }, children: [run(t, o)] }); }
    function blank() { return new D.Paragraph({ spacing: { before: 0, after: 0 }, run: { font: TF, size: 24 }, children: [run('', { font: TF, size: 12 })] }); }
    function cell(t, w, o) {
      o = o || {};
      return new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, columnSpan: o.span, rowSpan: o.rowSpan, borders: BO, verticalAlign: D.VerticalAlign.CENTER,
        shading: o.fill ? { type: D.ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined, margins: { top: 10, bottom: 10, left: 50, right: 50 },
        children: [new D.Paragraph({ alignment: o.left ? D.AlignmentType.LEFT : D.AlignmentType.CENTER, keepNext: o.keepNext, run: { font: TF, size: 24 }, children: [run(t, { bold: o.bold, font: TF, size: 12 })] })] });
    }
    function table(widths, rows) { return new D.Table({ width: { size: widths.reduce(function (a, b) { return a + b; }, 0), type: D.WidthType.DXA }, columnWidths: widths, layout: D.TableLayoutType.FIXED, rows: rows }); }
    var kids = [para('IAEB DE GUIDER — MISE EN PLACE DU PERSONNEL', { bold: true, size: 15, align: D.AlignmentType.CENTER }), para('Statistiques du personnel' + (title ? ' — ' + title : ''), { bold: true, size: 12, align: D.AlignmentType.CENTER, after: 120 })];
    P.stats(items).forEach(function (b) {
      kids.push(blank()); kids.push(para(b.title, { bold: true, size: 12, keepNext: true }));
      if (b.kind === 'grade') {
        var live = P.GRADE_ROWS.filter(function (r) { if (r.tot) return true; return b.groups.some(function (g) { return g.g[r.k].M + g.g[r.k].F > 0; }); });
        var ng = b.groups.length, wl = 3300, wc = Math.min(1100, Math.floor((PW - wl) / (3 * ng))), widths = [wl]; for (var i = 0; i < 3 * ng; i++) widths.push(wc);
        var h1 = [cell('GRADES', wl, { bold: true, left: true, rowSpan: 2, fill: 'CBE5DA', keepNext: true })], h2 = [];
        b.groups.forEach(function (g) { h1.push(cell(g.label.toUpperCase(), 3 * wc, { span: 3, bold: true, fill: 'CBE5DA', keepNext: true })); ['H', 'F', 'T'].forEach(function (t) { h2.push(cell(t, wc, { bold: true, fill: 'CBE5DA', keepNext: true })); }); });
        var rows = [new D.TableRow({ cantSplit: true, tableHeader: true, children: h1 }), new D.TableRow({ cantSplit: true, tableHeader: true, children: h2 })];
        live.forEach(function (r, k) {
          var tot = !!r.tot, fill = tot ? 'EDEDED' : undefined, c = [cell(r.l, wl, { left: true, bold: tot, fill: fill, keepNext: k < 2 })];
          b.groups.forEach(function (g) { var v = g.g[r.k || r.tot]; [v.M, v.F, v.M + v.F].forEach(function (n) { c.push(cell(n, wc, { bold: tot, fill: fill, keepNext: k < 2 })); }); });
          rows.push(new D.TableRow({ cantSplit: true, children: c }));
        });
        kids.push(table(widths, rows));
      } else {
        var w = [5200, 1300, 1300, 1300], rr = [new D.TableRow({ cantSplit: true, tableHeader: true, children: [cell('', w[0], { fill: 'CBE5DA', keepNext: true }), cell('H', w[1], { bold: true, fill: 'CBE5DA', keepNext: true }), cell('F', w[2], { bold: true, fill: 'CBE5DA', keepNext: true }), cell('T', w[3], { bold: true, fill: 'CBE5DA', keepNext: true })] })];
        var tm = 0, tf = 0;
        b.rows.forEach(function (x) { tm += x.M; tf += x.F; rr.push(new D.TableRow({ cantSplit: true, children: [cell(x.label, w[0], { left: true }), cell(x.M, w[1]), cell(x.F, w[2]), cell(x.T, w[3])] })); });
        if (b.rows.length > 1) rr.push(new D.TableRow({ cantSplit: true, children: [cell('TOTAUX', w[0], { left: true, bold: true, fill: 'EDEDED' }), cell(tm, w[1], { bold: true, fill: 'EDEDED' }), cell(tf, w[2], { bold: true, fill: 'EDEDED' }), cell(tm + tf, w[3], { bold: true, fill: 'EDEDED' })] }));
        kids.push(table(w, rr));
      }
    });
    return new D.Document({ creator: 'IAEB Rapports', title: 'Statistiques du personnel', styles: { default: { document: { run: { font: 'Times New Roman', size: 22 } } } },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838, orientation: D.PageOrientation.LANDSCAPE }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children: kids }] });
  }

  window.PersExport = { excel: exportExcel, word: exportWord, buildXlsx: buildXlsx };
})();
