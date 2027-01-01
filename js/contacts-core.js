/* Annuaire — logique pure (numéros, import, fusion, export). Aucune donnée personnelle n'est contenue dans le code. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ContactsCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function plain(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  // « 698 75 42 19 / 671 44 78 05 » → ['698754219', '671447805']
  function parsePhones(v) {
    if (v == null) return [];
    var out = [];
    String(v).split(/[\/;,\n]|\bou\b|\bet\b/i).forEach(function (part) {
      var d = part.replace(/\D/g, '');
      if (d.indexOf('00237') === 0) d = d.slice(5); else if (d.length > 9 && d.indexOf('237') === 0) d = d.slice(3);
      if (d.length >= 8 && out.indexOf(d) < 0) out.push(d);
    });
    return out;
  }
  function fmtPhone(d) { return d.length === 9 ? d.replace(/(\d{3})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4') : d; }
  function telUri(d) { return 'tel:+237' + d; }
  function waUri(d) { return 'https://wa.me/237' + d; }
  function smsUri(d) { return 'sms:+237' + d; }

  function norm(it) {
    return {
      id: it.id || ('c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)),
      cat: String(it.cat || '').trim(), ecole: String(it.ecole || '').trim(), nom: String(it.nom || '').trim(),
      tels: Array.isArray(it.tels) ? it.tels.reduce(function (a, t) { return a.concat(parsePhones(t)); }, []) : parsePhones(it.tels)
    };
  }
  function keyOf(it) { return plain(it.cat) + '|' + plain(it.ecole); }

  // lignes de tableur → contacts ; les lignes à une seule cellule servent de catégorie
  function fromRows(rows) {
    var hi = -1, col = { ecole: -1, nom: -1, tel: -1 };
    rows.forEach(function (r, i) {
      if (hi >= 0 || !r) return;
      var c = { ecole: -1, nom: -1, tel: -1 };
      r.forEach(function (x, j) {
        var p = plain(x);
        if (/^(ecole|etablissement|structure)/.test(p)) c.ecole = j;
        else if (/directeur|directrice|responsable|^nom/.test(p)) c.nom = j;
        else if (/tel|phone|contact|numero/.test(p) && !/^n\W?$/.test(p)) c.tel = j;
      });
      if (c.tel >= 0 && (c.ecole >= 0 || c.nom >= 0)) { hi = i; col = c; }
    });
    if (hi < 0) throw new Error('Colonnes introuvables : il faut au moins « École » (ou « Nom ») et « Téléphone ».');
    var cat = '', items = [];
    rows.slice(hi + 1).forEach(function (r) {
      if (!r) return;
      var filled = r.filter(function (x) { return x !== undefined && String(x).trim() !== ''; });
      if (!filled.length) return;
      var ecole = col.ecole >= 0 ? r[col.ecole] : '', nom = col.nom >= 0 ? r[col.nom] : '', tel = r[col.tel];
      if (filled.length === 1 && !(ecole || nom || tel)) { cat = String(filled[0]).trim(); return; }
      if (filled.length === 1 && r[0] && !ecole && !nom) { cat = String(r[0]).trim(); return; }
      if (!ecole && !nom) return;
      items.push(norm({ cat: cat, ecole: ecole, nom: nom, tels: tel }));
    });
    return items;
  }

  function parseCsv(txt) {
    txt = String(txt).replace(/^\uFEFF/, '');
    var first = txt.split(/\r?\n/)[0] || '', sep = [';', '\t', ','].sort(function (a, b) { return first.split(b).length - first.split(a).length; })[0];
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < txt.length; i++) {
      var ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch !== '\r') cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function fromCsv(txt) {
    var rows = parseCsv(txt);
    // en-tête propre à l'export (Catégorie ; École ; Nom ; Téléphones) : la catégorie est portée par chaque ligne
    var h = (rows[0] || []).map(plain);
    if (h.indexOf('categorie') >= 0) {
      var ci = h.indexOf('categorie'), ei = h.findIndex(function (x) { return /^(ecole|etablissement)/.test(x); }), ni = h.findIndex(function (x) { return /directeur|nom/.test(x); }), ti = h.findIndex(function (x) { return /tel/.test(x); });
      return rows.slice(1).filter(function (r) { return r.join('').trim(); }).map(function (r) { return norm({ cat: r[ci], ecole: r[ei], nom: r[ni], tels: r[ti] }); });
    }
    return fromRows(rows);
  }
  function fromJson(txt) {
    var o = typeof txt === 'string' ? JSON.parse(txt) : txt, a = Array.isArray(o) ? o : (o && o.items);
    if (!Array.isArray(a)) throw new Error('Fichier JSON non reconnu');
    return a.map(function (x) { return norm(x); });
  }

  // fusion : même catégorie + même école → mise à jour ; sinon ajout
  function merge(cur, inc) {
    var map = {}, added = 0, updated = 0, out = cur.slice();
    out.forEach(function (x, i) { map[keyOf(x)] = i; });
    inc.forEach(function (n) {
      var k = keyOf(n);
      if (k in map) { var o = out[map[k]]; out[map[k]] = { id: o.id, cat: n.cat, ecole: n.ecole, nom: n.nom, tels: n.tels }; updated++; }
      else { map[k] = out.length; out.push(n); added++; }
    });
    return { items: out, added: added, updated: updated };
  }

  function search(items, q, cat) {
    var s = plain(q).trim(), d = s.replace(/\D/g, '');
    return items.filter(function (x) {
      if (cat && x.cat !== cat) return false;
      if (!s) return true;
      return plain(x.ecole).indexOf(s) >= 0 || plain(x.nom).indexOf(s) >= 0 || plain(x.cat).indexOf(s) >= 0 || (d.length >= 3 && x.tels.some(function (t) { return t.indexOf(d) >= 0; }));
    });
  }

  function csvCell(v) { v = String(v == null ? '' : v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCsv(items, nameLabel) {
    var lines = [['Catégorie', 'École', nameLabel || 'Directeur / Directrice', 'Téléphones']].concat(items.map(function (x) { return [x.cat, x.ecole, x.nom, x.tels.map(fmtPhone).join(' / ')]; }));
    return '\uFEFF' + lines.map(function (l) { return l.map(csvCell).join(';'); }).join('\r\n');
  }
  function toJson(items) { return JSON.stringify({ kind: 'iaeb-annuaire', version: 1, items: items }, null, 1); }

  return { plain: plain, parsePhones: parsePhones, fmtPhone: fmtPhone, telUri: telUri, waUri: waUri, smsUri: smsUri, norm: norm, fromRows: fromRows, fromCsv: fromCsv, fromJson: fromJson, merge: merge, search: search, toCsv: toCsv, toJson: toJson };
});
