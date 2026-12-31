/* Lecture minimale d'un classeur .xlsx (première feuille) sans bibliothèque : renvoie un tableau de lignes (tableaux de textes).
   Utilise DecompressionStream (navigateurs et WebView récents). */
(function () {
  'use strict';
  function u16(d, o) { return d[o] | (d[o + 1] << 8); }
  function u32(d, o) { return (d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0; }
  function inflate(bytes) {
    var ds = new DecompressionStream('deflate-raw');
    return new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function unzip(buf) {
    var d = new Uint8Array(buf), i = d.length - 22;
    while (i >= 0 && u32(d, i) !== 0x06054b50) i--;
    if (i < 0) throw new Error('Fichier .xlsx illisible');
    var n = u16(d, i + 10), p = u32(d, i + 16), files = {};
    for (var k = 0; k < n; k++) {
      var m = u16(d, p + 10), cs = u32(d, p + 20), nl = u16(d, p + 28), el = u16(d, p + 30), cl = u16(d, p + 32), lo = u32(d, p + 42);
      var name = new TextDecoder().decode(d.subarray(p + 46, p + 46 + nl));
      files[name] = { m: m, cs: cs, lo: lo };
      p += 46 + nl + el + cl;
    }
    function get(name) {
      var f = files[name]; if (!f) return Promise.resolve(null);
      var o = f.lo, start = o + 30 + u16(d, o + 26) + u16(d, o + 28), raw = d.subarray(start, start + f.cs);
      return f.m === 0 ? Promise.resolve(raw) : inflate(raw);
    }
    return { names: Object.keys(files), get: get };
  }
  function text(u8) { return u8 ? new TextDecoder().decode(u8) : ''; }
  function colIdx(ref) { var m = /^([A-Z]+)/.exec(ref || ''), n = 0, s = m ? m[1] : 'A'; for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n - 1; }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function serialToIso(n) { var d = new Date(Math.round((n - 25569) * 86400000)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function isDateFmt(id, code) {
    if ((id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58)) return true;
    return !!code && /[dmyh]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) && !/^general$/i.test(code);
  }
  function parseXml(s) { return new DOMParser().parseFromString(s, 'application/xml'); }
  function sheetRows(xml, sst, dateXf) {
    var rows = [];
    Array.prototype.forEach.call(parseXml(xml).getElementsByTagName('row'), function (row) {
      var line = [];
      Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) {
        var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = '';
        if (t === 's') val = v ? (sst[parseInt(v.textContent, 10)] || '') : '';
        else if (t === 'inlineStr') val = Array.prototype.map.call(c.getElementsByTagName('t'), function (x) { return x.textContent; }).join('');
        else if (v) {
          val = v.textContent;
          if (!t || t === 'n') { var n = parseFloat(val), xf = parseInt(c.getAttribute('s') || '0', 10); if (dateXf[xf] && isFinite(n) && n > 0) val = serialToIso(n); }
        }
        line[colIdx(c.getAttribute('r'))] = String(val).trim();
      });
      var r0 = parseInt(row.getAttribute('r'), 10) - 1;
      if (isFinite(r0)) { while (rows.length < r0) rows.push([]); rows[r0] = line; } else rows.push(line);
    });
    return rows;
  }
  function common(z) {
    return Promise.all([z.get('xl/sharedStrings.xml'), z.get('xl/styles.xml')]).then(function (r) {
      var sst = [];
      if (r[0]) Array.prototype.forEach.call(parseXml(text(r[0])).getElementsByTagName('si'), function (si) {
        sst.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join(''));
      });
      var dateXf = [];
      if (r[1]) {
        var st = parseXml(text(r[1])), codes = {};
        Array.prototype.forEach.call(st.getElementsByTagName('numFmt'), function (n) { codes[n.getAttribute('numFmtId')] = n.getAttribute('formatCode'); });
        var xfs = st.getElementsByTagName('cellXfs')[0];
        if (xfs) Array.prototype.forEach.call(xfs.getElementsByTagName('xf'), function (x, i) { var id = parseInt(x.getAttribute('numFmtId') || '0', 10); dateXf[i] = isDateFmt(id, codes[id]); });
      }
      return { sst: sst, dateXf: dateXf };
    });
  }

  // première feuille seulement (annuaire)
  function read(buf) {
    var z = unzip(buf);
    var sheetName = z.names.filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); }).sort(function (a, b) { return parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10); })[0];
    if (!sheetName) return Promise.reject(new Error('Aucune feuille trouvée'));
    return Promise.all([common(z), z.get(sheetName)]).then(function (r) { return sheetRows(text(r[1]), r[0].sst, r[0].dateXf); });
  }

  // toutes les feuilles : { names: [...], sheets: { nom: lignes } } (les dates deviennent AAAA-MM-JJ)
  function readAll(buf) {
    var z = unzip(buf);
    return Promise.all([common(z), z.get('xl/workbook.xml'), z.get('xl/_rels/workbook.xml.rels')]).then(function (r) {
      var wb = parseXml(text(r[1])), rels = {}, list = [];
      Array.prototype.forEach.call(parseXml(text(r[2])).getElementsByTagName('Relationship'), function (e) { rels[e.getAttribute('Id')] = e.getAttribute('Target'); });
      Array.prototype.forEach.call(wb.getElementsByTagName('sheet'), function (e) {
        var rid = e.getAttribute('r:id') || e.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'), t = rels[rid] || '';
        list.push({ name: e.getAttribute('name'), path: t.charAt(0) === '/' ? t.slice(1) : 'xl/' + t });
      });
      var out = { names: [], sheets: {} };
      return list.reduce(function (p, sh) {
        return p.then(function () { return z.get(sh.path); }).then(function (u8) { out.names.push(sh.name); out.sheets[sh.name] = u8 ? sheetRows(text(u8), r[0].sst, r[0].dateXf) : []; });
      }, Promise.resolve()).then(function () { return out; });
    });
  }
  window.XlsxLite = { read: read, readAll: readAll };
})();
