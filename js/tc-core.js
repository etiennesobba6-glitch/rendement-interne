/* Taux de couverture — noyau : données, calculs, contrôles, formats.
   Aucune dépendance au navigateur (testable avec Node). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tc-config.js'));
  else root.TC = factory(root.TCCFG);
})(typeof self !== 'undefined' ? self : this, function (CFG) {
  'use strict';

  var FORMS = CFG.forms;
  var FORM_IDS = ['fr-pre', 'fr-pri', 'en-nur', 'en-pri'];
  var KINDS = ['prog', 'heu'];

  // ---------- structure ----------
  function classList(formId) {
    var out = [];
    FORMS[formId].tables.prog.forEach(function (sec) { sec.classes.forEach(function (c) { out.push({ id: c.id, label: c.label }); }); });
    return out;
  }
  function sectionFor(formId, kind, clsId) {
    var secs = FORMS[formId].tables[kind];
    for (var i = 0; i < secs.length; i++) for (var j = 0; j < secs[i].classes.length; j++) if (secs[i].classes[j].id === clsId) return secs[i];
    return null;
  }

  // ---------- données ----------
  function emptyData() {
    return { version: 1, trim: 1, header: { annee: '', lieu: '', date: '', signataire: '', titre: '' }, forms: {} };
  }
  function cleanNum(v) {
    if (v === '/' ) return '/';
    return typeof v === 'number' && isFinite(v) && v >= 0 ? v : null;
  }
  function normalize(src) {
    var d = emptyData();
    if (!src || typeof src !== 'object') return d;
    if (src.trim === 1 || src.trim === 2 || src.trim === 3) d.trim = src.trim;
    if (src.header) ['annee', 'lieu', 'date', 'signataire', 'titre'].forEach(function (k) { if (typeof src.header[k] === 'string') d.header[k] = src.header[k]; });
    if (src.forms) FORM_IDS.forEach(function (fid) {
      var sf = src.forms[fid]; if (!sf) return;
      KINDS.forEach(function (kind) {
        var sk = sf[kind]; if (!sk) return;
        classList(fid).forEach(function (c) {
          var sc = sk[c.id]; if (!sc) return;
          var sec = sectionFor(fid, kind, c.id), ids = {};
          sec.rows.forEach(function (r) { if (r.t === 'i') ids[r.id] = 1; });
          Object.keys(sc).forEach(function (rid) {
            if (!ids[rid]) return;
            var cell = sc[rid] || {}, o = {};
            if ('q' in cell) { var q = cleanNum(cell.q); if (q !== null) o.q = q; }
            if ('q2' in cell) { var q2 = cleanNum(cell.q2); if (typeof q2 === 'number') o.q2 = q2; }
            if (Array.isArray(cell.f)) { o.f = [0, 1, 2].map(function (i) { return cleanNum(cell.f[i]); }); if (o.f.every(function (x) { return x === null; })) delete o.f; }
            if (o.q !== undefined || o.q2 !== undefined || o.f) {
              d.forms[fid] = d.forms[fid] || {}; d.forms[fid][kind] = d.forms[fid][kind] || {}; d.forms[fid][kind][c.id] = d.forms[fid][kind][c.id] || {};
              d.forms[fid][kind][c.id][rid] = o;
            }
          });
        });
      });
    });
    return d;
  }
  function getCell(D, fid, kind, cls, rid) {
    var f = D.forms[fid]; return f && f[kind] && f[kind][cls] && f[kind][cls][rid] || null;
  }
  function setCell(D, fid, kind, cls, rid, field, val) {
    var f = (D.forms[fid] = D.forms[fid] || {}), k = (f[kind] = f[kind] || {}), c = (k[cls] = k[cls] || {}), cell = (c[rid] = c[rid] || {});
    if (field === 'q') { if (val === null) delete cell.q; else cell.q = val; }
    else if (field === 'q2') { if (val === null || val === '/') delete cell.q2; else cell.q2 = val; }
    else { var i = +field; cell.f = cell.f || [null, null, null]; cell.f[i] = val; if (cell.f.every(function (x) { return x === null; })) delete cell.f; }
    if (cell.q === undefined && cell.q2 === undefined && !cell.f) delete c[rid];
  }
  function defaultQ(fid, kind, cls, rid) {
    var sec = sectionFor(fid, kind, cls); var q = sec && sec.q[cls] ? sec.q[cls][rid] : null;
    return q === undefined ? null : q;
  }
  function qOf(D, fid, kind, cls, rid) {
    var c = getCell(D, fid, kind, cls, rid);
    return c && c.q !== undefined ? c.q : defaultQ(fid, kind, cls, rid);
  }

  // ---------- calculs ----------
  function pctOf(f, q) { return (typeof q === 'number' && q > 0 && typeof f === 'number') ? f / q * 100 : null; }
  function compute(D, fid, kind, cls) {
    var sec = sectionFor(fid, kind, cls), byId = {}, out = [];
    sec.rows.forEach(function (r) {
      var o = { id: r.id, row: r, q: null, qT: [null, null, null], q2: null, f: [null, null, null], na: false, pct: [null, null, null], edited: false };
      if (r.t === 'i') {
        var q = qOf(D, fid, kind, cls, r.id), c = getCell(D, fid, kind, cls, r.id);
        o.q = q; o.na = (q === '/');
        o.edited = !!(c && c.q !== undefined && c.q !== defaultQ(fid, kind, cls, r.id));
        if (r.qt != null && !o.na) { o.q2 = (c && c.q2 !== undefined) ? c.q2 : r.qt; o.edited = o.edited || o.q2 !== r.qt; }
        o.qT = [o.q2 != null ? o.q2 : q, o.q2 != null ? o.q2 : q, q];
        o.f = [0, 1, 2].map(function (i) { var v = c && c.f ? c.f[i] : null; return (v === '/' || o.na) ? null : v; });
      } else {
        var kids = r.of.map(function (id) { return byId[id]; }).filter(function (k) { return !k.na; });
        o.na = kids.length === 0;
        if (!o.na) {
          o.q = 0; o.qT = [0, 0, 0];
          kids.forEach(function (k) { if (typeof k.q === 'number') o.q += k.q; for (var j = 0; j < 3; j++) if (typeof k.qT[j] === 'number') o.qT[j] += k.qT[j]; });
          for (var i = 0; i < 3; i++) {
            var any = false, s = 0;
            kids.forEach(function (k) { if (typeof k.f[i] === 'number') { any = true; s += k.f[i]; } });
            o.f[i] = any ? s : null;
          }
        } else o.q = '/';
      }
      o.pct = [0, 1, 2].map(function (i) { return pctOf(o.f[i], o.qT[i]); });
      byId[r.id] = o; out.push(o);
    });
    return out;
  }

  // ---------- formats ----------
  function round2(v) { return Math.round(v * 100) / 100; }
  function fmtP(v) { return v == null ? '' : round2(v).toFixed(2).replace('.', ','); }
  function hm(v) {
    var h = Math.floor(v + 1e-9), m = Math.round((v - h) * 60);
    if (m === 60) { h++; m = 0; }
    return [h, m];
  }
  function fmtV(v, unit, lang) {
    if (v == null) return '';
    if (v === '/') return '/';
    if (unit === 'h') {
      var p = hm(v), h = p[0], m = p[1];
      if (lang === 'en') return m ? h + 'h' + (m < 10 ? '0' : '') + m : h + 'h';
      return m ? h + ' H ' + m : h + ' H';
    }
    return String(round2(v)).replace('.', ',');
  }
  // texte affiché dans un champ de saisie
  function toInput(v, unit) {
    if (v == null) return '';
    if (v === '/') return '/';
    if (unit === 'h') {
      var p = hm(v); return p[1] ? p[0] + 'h' + (p[1] < 10 ? '0' : '') + p[1] : String(p[0]);
    }
    return String(round2(v)).replace('.', ',');
  }
  // lecture d'une saisie : null (vide), '/', nombre, ou NaN (invalide)
  function parseInput(s) {
    s = String(s == null ? '' : s).trim();
    if (s === '') return null;
    if (s === '/') return '/';
    var m = /^(\d{1,4})\s*[hH]\s*(\d{1,2})?$/.exec(s);
    if (m) { var mm = m[2] ? +m[2] : 0; return mm < 60 ? +m[1] + mm / 60 : NaN; }
    m = /^\d{1,6}([.,]\d{1,2})?$/.exec(s);
    return m ? parseFloat(s.replace(',', '.')) : NaN;
  }

  // ---------- contrôles ----------
  function validate(D) {
    var list = [];
    FORM_IDS.forEach(function (fid) {
      KINDS.forEach(function (kind) {
        classList(fid).forEach(function (c) {
          compute(D, fid, kind, c.id).forEach(function (o) {
            if (o.row.t !== 'i' || o.na) return;
            var where = { form: fid, kind: kind, cls: c.id, row: o.id };
            for (var i = 0; i < 3; i++) {
              if (typeof o.f[i] === 'number' && typeof o.qT[i] === 'number' && o.qT[i] > 0 && o.f[i] > o.qT[i] + 1e-9)
                list.push(Object.assign({ level: 'warn', term: i, msg: o.row.label + ' : T' + (i + 1) + ' dépasse 100 % (' + fmtP(o.pct[i]) + ' %)' }, where));
              if (i > 0 && typeof o.f[i] === 'number') {
                var prev = o.f[i - 1] != null ? o.f[i - 1] : null;
                if (typeof prev === 'number' && o.f[i] < prev - 1e-9)
                  list.push(Object.assign({ level: 'warn', term: i, msg: o.row.label + ' : T' + (i + 1) + ' est inférieur à T' + i + ' (valeurs cumulées attendues)' }, where));
              }
            }
            if (typeof o.q === 'number' && o.q === 0)
              list.push(Object.assign({ level: 'warn', term: 0, msg: o.row.label + ' : quota égal à 0' }, where));
          });
        });
      });
    });
    return list;
  }

  // avancement : valeurs saisies / valeurs attendues (rubriques avec quota)
  function completeness(D, fid) {
    var filled = 0, total = 0;
    KINDS.forEach(function (kind) {
      classList(fid).forEach(function (c) {
        compute(D, fid, kind, c.id).forEach(function (o) {
          if (o.row.t !== 'i' || o.na) return;
          for (var i = 0; i < 3; i++) { total++; if (o.f[i] != null) filled++; }
        });
      });
    });
    return { filled: filled, total: total, pct: total ? Math.round(filled / total * 100) : 0 };
  }

  return {
    CFG: FORMS, FORM_IDS: FORM_IDS, KINDS: KINDS,
    classList: classList, sectionFor: sectionFor, emptyData: emptyData, normalize: normalize,
    getCell: getCell, setCell: setCell, defaultQ: defaultQ, qOf: qOf, compute: compute,
    fmtP: fmtP, fmtV: fmtV, toInput: toInput, parseInput: parseInput, validate: validate, completeness: completeness
  };
});
