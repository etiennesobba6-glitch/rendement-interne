/* Rendement interne — cœur : modèle de données, calculs, contrôles.
   Fonctionne dans le navigateur (window.RI) et dans Node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RI = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CLASSES = [
    { id: 'SIL', label: 'SIL' },
    { id: 'CP', label: 'CP' },
    { id: 'CE1', label: 'CE 1' },
    { id: 'CE2', label: 'CE 2' },
    { id: 'CM1', label: 'CM 1' },
    { id: 'CM2', label: 'CM 2' }
  ];

  // Francophones + Anglophones = Secteur public ; IAEB = Public + Privé + Informel
  var SUBS = [
    { id: 'fra', label: 'Francophones', title: 'TOTAL FRANCOPHONES', input: true },
    { id: 'ang', label: 'Anglophones', title: 'TOTAL ANGLOPHONES', input: true },
    { id: 'pub', label: 'Secteur public', title: 'TOTAL SECTEUR PUBLIC', input: false, from: ['fra', 'ang'] },
    { id: 'pri', label: 'Secteur privé', title: 'TOTAL SECTEUR PRIVE', input: true },
    { id: 'inf', label: 'Secteur informel', title: 'TOTAL SECTEUR INFORMEL', input: true },
    { id: 'iaeb', label: 'IAEB', title: 'TOTAL IAEB', input: false, from: ['pub', 'pri', 'inf'] }
  ];
  var SUB_BY_ID = {};
  SUBS.forEach(function (s) { SUB_BY_ID[s.id] = s; });
  var INPUT_SUBS = SUBS.filter(function (s) { return s.input; });

  var COMPETENCES = [
    { id: '1A', title: 'Compétence 1 A : Communiquer en français', short: 'Communiquer en français' },
    { id: '1B', title: 'Compétence 1 B : Communicate in English', short: 'Communicate in English' },
    { id: '1C', title: 'Compétence 1 C : Pratiquer une langue nationale', short: 'Pratiquer une langue nationale' },
    { id: '2A', title: 'Compétence 2 A : Utiliser les notions de base en Mathématiques', short: 'Notions de base en Mathématiques' },
    { id: '2B', title: 'Compétence 2 B : Utiliser les notions de base en Sciences et technologie', short: 'Notions de base en Sciences et technologie' },
    { id: '3A', title: 'Compétence 3 A : Pratiquer les valeurs sociales', short: 'Valeurs sociales' },
    { id: '3B', title: 'Compétence 3 B : Pratiquer les valeurs citoyennes', short: 'Valeurs citoyennes' },
    { id: '4A', title: 'Compétence 4 A : Démontrer l’autonomie, l’esprit d’initiative, de créativité et entrepreneuriat', short: 'Autonomie, initiative, créativité et entrepreneuriat' },
    { id: '5A', title: 'Compétence 5 A : Utiliser les concepts de base et les outils TIC', short: 'Concepts de base et outils TIC' },
    { id: '6A', title: 'Compétence 6 A : Pratiquer les activités physiques et sportives', short: 'Activités physiques et sportives' },
    { id: '6B', title: 'Compétence 6 B : Pratiquer les activités artistiques', short: 'Activités artistiques' }
  ];

  var TRIMESTRES = {
    1: { fr: 'PREMIER TRIMESTRE', en: 'FIRST TERM', low: 'premier trimestre' },
    2: { fr: 'DEUXIÈME TRIMESTRE', en: 'SECOND TERM', low: 'deuxième trimestre' },
    3: { fr: 'TROISIÈME TRIMESTRE', en: 'THIRD TERM', low: 'troisième trimestre' }
  };

  function defaultHeaderLines() {
    return [
      { fr: 'REPUBLIQUE DU CAMEROUN', en: 'REPUBLIC OF CAMEROON' },
      { fr: 'Paix-Travail-Patrie', en: 'Peace-Work-Fatherland' },
      { fr: 'REGION DU NORD', en: 'NORTH REGION' },
      { fr: 'DEPARTEMENT DU MAYO-LOUTI', en: 'MAYO-LOUTI DIVISION' },
      { fr: 'DELEGATION DEPARTEMENTALE DE L’EDUCATION DE BASE DU MAYO-LOUTI', en: 'MAYO-LOUTI DELEGATION OF BASIC EDUCATION' },
      { fr: 'INSPECTION D’ARRONDISSEMENT DE L’EDUCATION DE BASE GUIDER', en: 'SUB-DIVISION INSPECTORATE OF BASIC EDUCATION GUIDER' },
      { fr: 'BUREAU DES AFFAIRES PEDAGOGIQUES, DES ACTIVITES POST ET PERISCOLAIRES', en: 'PEDAGOGIC AFFAIRS AND CO-CURRICULAR ACTIVITIES OFFICE' },
      { fr: 'BP 13 TEL : 222 27 51 56', en: 'PO BOX 13 PHONE : 222 27 51 56' }
    ];
  }

  function defaultHeader() {
    return {
      lines: defaultHeaderLines(),
      titre1: 'RAPPORT DE',
      titre2: 'RENDEMENT INTERNE',
      titreEn: 'INTERNAL PERFORMANCE REPORT',
      annee: '2025/2026',
      trimestre: 1,
      iaeb: 'Guider',
      lieu: 'Guider',
      date: '',
      signataire: '',
      logo: null
    };
  }

  function emptyEff() { return { eg: null, ef: null, pg: null, pf: null }; }
  function emptyAdm() { return { g: null, f: null }; }

  function emptyData() {
    var d = { version: 1, header: defaultHeader(), eff: {}, adm: {}, obs: {}, synth: { manual: false, intro: '', forts: '', defis: '', conclusion: '' } };
    INPUT_SUBS.forEach(function (s) {
      d.eff[s.id] = {};
      CLASSES.forEach(function (c) { d.eff[s.id][c.id] = emptyEff(); });
    });
    COMPETENCES.forEach(function (k) {
      d.adm[k.id] = {};
      INPUT_SUBS.forEach(function (s) {
        d.adm[k.id][s.id] = {};
        CLASSES.forEach(function (c) { d.adm[k.id][s.id][c.id] = emptyAdm(); });
      });
      d.obs[k.id] = { manual: false, text: '' };
    });
    return d;
  }

  // Complète / répare une structure importée
  function normalize(src) {
    var d = emptyData();
    if (!src || typeof src !== 'object') return d;
    if (src.header) {
      var h = src.header;
      ['titre1', 'titre2', 'titreEn', 'annee', 'iaeb', 'lieu', 'date', 'signataire'].forEach(function (f) {
        if (typeof h[f] === 'string') d.header[f] = h[f];
      });
      if (h.trimestre === 1 || h.trimestre === 2 || h.trimestre === 3) d.header.trimestre = h.trimestre;
      if (typeof h.logo === 'string' && h.logo.indexOf('data:image/') === 0) d.header.logo = h.logo;
      if (Array.isArray(h.lines)) {
        d.header.lines = h.lines.map(function (l) { return { fr: String((l && l.fr) || ''), en: String((l && l.en) || '') }; });
      }
    }
    INPUT_SUBS.forEach(function (s) {
      CLASSES.forEach(function (c) {
        var e = src.eff && src.eff[s.id] && src.eff[s.id][c.id];
        if (e) ['eg', 'ef', 'pg', 'pf'].forEach(function (f) { d.eff[s.id][c.id][f] = toInt(e[f]); });
      });
    });
    COMPETENCES.forEach(function (k) {
      INPUT_SUBS.forEach(function (s) {
        CLASSES.forEach(function (c) {
          var a = src.adm && src.adm[k.id] && src.adm[k.id][s.id] && src.adm[k.id][s.id][c.id];
          if (a) { d.adm[k.id][s.id][c.id].g = toInt(a.g); d.adm[k.id][s.id][c.id].f = toInt(a.f); }
        });
      });
      var o = src.obs && src.obs[k.id];
      if (o) d.obs[k.id] = { manual: !!o.manual, text: String(o.text || '') };
    });
    if (src.synth) {
      d.synth = {
        manual: !!src.synth.manual,
        intro: String(src.synth.intro || ''), forts: String(src.synth.forts || ''),
        defis: String(src.synth.defis || ''), conclusion: String(src.synth.conclusion || '')
      };
    }
    return d;
  }

  // Nouveau trimestre : on garde l'en-tête et les effectifs (inscrits et présents, reportés
  // automatiquement) ; on vide les admis et les textes
  function nextPeriod(d) {
    var n = emptyData();
    n.header = JSON.parse(JSON.stringify(d.header));
    INPUT_SUBS.forEach(function (s) {
      CLASSES.forEach(function (c) {
        var e = d.eff[s.id][c.id];
        n.eff[s.id][c.id] = { eg: e.eg, ef: e.ef, pg: e.pg, pf: e.pf };
      });
    });
    n.header.date = '';
    if (n.header.trimestre < 3) n.header.trimestre += 1;
    return n;
  }

  function toInt(v) {
    if (v === null || v === undefined || v === '') return null;
    var x = Math.floor(Number(String(v).replace(/[\s ]/g, '')));
    return (isFinite(x) && x >= 0) ? x : null;
  }

  // ---------- Calculs ----------
  function add(a, b) { return (a == null && b == null) ? null : (a || 0) + (b || 0); }
  function tri(g, f) { return [g, f, add(g, f)]; }
  function pct(a, p) {
    if (a == null || p == null || !(p > 0)) return null;
    return Math.round(a * 10000 / p) / 100;
  }
  var ZERO = { eg: null, ef: null, pg: null, pf: null, ag: null, af: null };
  function sumCell(a, b) {
    return { eg: add(a.eg, b.eg), ef: add(a.ef, b.ef), pg: add(a.pg, b.pg), pf: add(a.pf, b.pf), ag: add(a.ag, b.ag), af: add(a.af, b.af) };
  }

  function cell(d, sub, cls, k) {
    var def = SUB_BY_ID[sub];
    if (def.input) {
      var e = d.eff[sub][cls];
      var a = k ? d.adm[k][sub][cls] : emptyAdm();
      return { eg: e.eg, ef: e.ef, pg: e.pg, pf: e.pf, ag: a.g, af: a.f };
    }
    return def.from.map(function (s) { return cell(d, s, cls, k); }).reduce(sumCell, ZERO);
  }

  function rowFrom(c) {
    var eff = tri(c.eg, c.ef), pres = tri(c.pg, c.pf), adm = tri(c.ag, c.af);
    return { eff: eff, pres: pres, adm: adm, pct: [pct(adm[0], pres[0]), pct(adm[1], pres[1]), pct(adm[2], pres[2])] };
  }

  // Tableau d'un sous-système pour une compétence : 6 lignes de classe + total
  function getTable(d, sub, k) {
    var rows = [], tot = ZERO;
    CLASSES.forEach(function (c) {
      var ce = cell(d, sub, c.id, k);
      tot = sumCell(tot, ce);
      var r = rowFrom(ce); r.cls = c; rows.push(r);
    });
    var total = rowFrom(tot); total.cls = { id: 'TOTAL', label: 'TOTAL' };
    return { sub: SUB_BY_ID[sub], k: k, rows: rows, total: total };
  }

  // ---------- Formats ----------
  function fmtN(n) { return n == null ? '–' : String(n); }
  function fmtP(p) { return p == null ? '–' : p.toFixed(2).replace('.', ','); }
  function fmtPlain(p) { return p == null ? '' : p.toFixed(2).replace('.', ','); }

  // ---------- Contrôles ----------
  function validate(d) {
    var out = [];
    function err(msg, where) { out.push({ level: 'error', msg: msg, where: where }); }
    function warn(msg, where) { out.push({ level: 'warn', msg: msg, where: where }); }

    INPUT_SUBS.forEach(function (s) {
      var missEff = 0, firstMiss = null;
      CLASSES.forEach(function (c) {
        var e = d.eff[s.id][c.id];
        ['eg', 'ef', 'pg', 'pf'].forEach(function (f) { if (e[f] == null) { missEff++; if (!firstMiss) firstMiss = { tab: 'eff', sub: s.id, cls: c.id, field: f }; } });
        var lab = s.label + ' · ' + c.label + ' : ';
        if (e.eg != null && e.pg != null && e.pg > e.eg) err(lab + 'présents garçons (' + e.pg + ') > effectifs garçons (' + e.eg + ')', { tab: 'eff', sub: s.id, cls: c.id, field: 'pg' });
        if (e.ef != null && e.pf != null && e.pf > e.ef) err(lab + 'présentes filles (' + e.pf + ') > effectifs filles (' + e.ef + ')', { tab: 'eff', sub: s.id, cls: c.id, field: 'pf' });
        if (e.eg > 0 && e.pg != null && e.pg <= e.eg && e.pg / e.eg < 0.5) warn(lab + 'moins de la moitié des garçons présents (' + e.pg + '/' + e.eg + ') — à vérifier', { tab: 'eff', sub: s.id, cls: c.id, field: 'pg' });
        if (e.ef > 0 && e.pf != null && e.pf <= e.ef && e.pf / e.ef < 0.5) warn(lab + 'moins de la moitié des filles présentes (' + e.pf + '/' + e.ef + ') — à vérifier', { tab: 'eff', sub: s.id, cls: c.id, field: 'pf' });
      });
      if (missEff) warn(s.label + ' : ' + missEff + ' champ(s) d’effectifs/présents non renseigné(s)', firstMiss);
    });

    COMPETENCES.forEach(function (k) {
      INPUT_SUBS.forEach(function (s) {
        var miss = 0, firstMiss = null;
        CLASSES.forEach(function (c) {
          var a = d.adm[k.id][s.id][c.id], e = d.eff[s.id][c.id];
          if (a.g == null) { miss++; if (!firstMiss) firstMiss = { tab: 'adm', k: k.id, sub: s.id, cls: c.id, field: 'g' }; }
          if (a.f == null) { miss++; if (!firstMiss) firstMiss = { tab: 'adm', k: k.id, sub: s.id, cls: c.id, field: 'f' }; }
          var lab = k.id + ' · ' + s.label + ' · ' + c.label + ' : ';
          if (a.g != null && e.pg != null && a.g > e.pg) err(lab + 'admis garçons (' + a.g + ') > présents garçons (' + e.pg + ') → taux > 100 %', { tab: 'adm', k: k.id, sub: s.id, cls: c.id, field: 'g' });
          if (a.f != null && e.pf != null && a.f > e.pf) err(lab + 'admises filles (' + a.f + ') > présentes filles (' + e.pf + ') → taux > 100 %', { tab: 'adm', k: k.id, sub: s.id, cls: c.id, field: 'f' });
        });
        if (miss) warn(k.id + ' · ' + s.label + ' : ' + miss + ' champ(s) d’admis non renseigné(s)', firstMiss);
      });
    });
    return out;
  }

  function completeness(d) {
    var eff = { filled: 0, total: 0 }, byK = {}, all = { filled: 0, total: 0 };
    INPUT_SUBS.forEach(function (s) {
      CLASSES.forEach(function (c) {
        ['eg', 'ef', 'pg', 'pf'].forEach(function (f) { eff.total++; if (d.eff[s.id][c.id][f] != null) eff.filled++; });
      });
    });
    COMPETENCES.forEach(function (k) {
      var o = { filled: 0, total: 0 };
      INPUT_SUBS.forEach(function (s) {
        CLASSES.forEach(function (c) {
          ['g', 'f'].forEach(function (f) { o.total++; if (d.adm[k.id][s.id][c.id][f] != null) o.filled++; });
        });
      });
      byK[k.id] = o;
    });
    all.filled = eff.filled; all.total = eff.total;
    Object.keys(byK).forEach(function (id) { all.filled += byK[id].filled; all.total += byK[id].total; });
    return { eff: eff, byK: byK, all: all };
  }

  return {
    CLASSES: CLASSES, SUBS: SUBS, SUB_BY_ID: SUB_BY_ID, INPUT_SUBS: INPUT_SUBS,
    COMPETENCES: COMPETENCES, TRIMESTRES: TRIMESTRES,
    defaultHeader: defaultHeader, defaultHeaderLines: defaultHeaderLines,
    emptyData: emptyData, normalize: normalize, nextPeriod: nextPeriod, toInt: toInt,
    getTable: getTable, cell: cell, rowFrom: rowFrom, pct: pct,
    fmtN: fmtN, fmtP: fmtP, fmtPlain: fmtPlain,
    validate: validate, completeness: completeness
  };
});
