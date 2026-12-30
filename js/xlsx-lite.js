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

  function read(buf) {
    var z = unzip(buf), parse = function (s) { return new DOMParser().parseFromString(s, 'application/xml'); };
    var sheetName = z.names.filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); }).sort(function (a, b) { return parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10); })[0];
    if (!sheetName) return Promise.reject(new Error('Aucune feuille trouvée'));
    return Promise.all([z.get('xl/sharedStrings.xml'), z.get(sheetName)]).then(function (r) {
      var sst = [];
      if (r[0]) Array.prototype.forEach.call(parse(text(r[0])).getElementsByTagName('si'), function (si) {
        sst.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join(''));
      });
      var rows = [];
      Array.prototype.forEach.call(parse(text(r[1])).getElementsByTagName('row'), function (row) {
        var line = [];
        Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) {
          var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = '';
          if (t === 's') val = v ? (sst[parseInt(v.textContent, 10)] || '') : '';
          else if (t === 'inlineStr') val = Array.prototype.map.call(c.getElementsByTagName('t'), function (x) { return x.textContent; }).join('');
          else val = v ? v.textContent : '';
          line[colIdx(c.getAttribute('r'))] = String(val).trim();
        });
        var r0 = parseInt(row.getAttribute('r'), 10) - 1;
        if (isFinite(r0)) { while (rows.length < r0) rows.push([]); rows[r0] = line; } else rows.push(line);
      });
      return rows;
    });
  }
  window.XlsxLite = { read: read };
})();
