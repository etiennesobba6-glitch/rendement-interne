/* Génère les deux classeurs « ANNUAIRE_STATISTIQUE » et « CARTE_SCOLAIRE » à partir des fiches d'école.
   La structure (noms de feuilles, colonnes, groupes, totaux) reprend celle des classeurs de l'IAEB : le classeur
   produit peut être réimporté tel quel dans le module Écoles. */
(function () {
  'use strict';
  var E = window.EcolesCore, PX = window.PersExport;
  var HS = 1, TS = 3, NS = 4, LS = 5, TOT = 6, SS = 7;
  function cn(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function mref(r1, c1, r2, c2) { return cn(c1) + (r1 + 1) + ':' + cn(c2) + (r2 + 1); }
  function nv(x) { return x == null ? '' : x; }
  function Sheet(name) { this.name = name; this.rows = []; this.merges = []; this.widths = []; this.freeze = 0; }
  Sheet.prototype.put = function (r, c, v, s) { var row = this.rows[r] = this.rows[r] || []; row[c] = { v: v == null ? '' : v, s: s == null ? NS : s }; };
  Sheet.prototype.head = function (r, c, text, cs, rs) { cs = cs || 1; rs = rs || 1; for (var i = 0; i < rs; i++) for (var j = 0; j < cs; j++) this.put(r + i, c + j, (i || j) ? '' : text, HS); if (cs > 1 || rs > 1) this.merges.push(mref(r, c, r + rs - 1, c + cs - 1)); };
  Sheet.prototype.out = function () { for (var i = 0; i < this.rows.length; i++) if (!this.rows[i]) this.rows[i] = []; return { name: this.name, rows: this.rows, merges: this.merges, widths: this.widths, freeze: this.freeze }; };
  function widths(n, first, other) { var w = [first]; for (var i = 1; i < n; i++) w.push(other); return w; }

  // ---------- plan des groupes ----------
  function isG(niv, grp, sec) { return function (s) { return s.niv === niv && s.grp === grp && (!sec || s.sec === sec); }; }
  var PLAN = {
    EP: [
      { title: 'LES ECOLES PRIMAIRES PUBLIQUES' },
      { id: 'EPB', title: 'LES ECOLES PRIMAIRES BILINGUES', f: isG('EP', 'EPB'), total: 'Total EPB' },
      { id: 'EPF', title: 'LES ECOLES PRIMAIRES FRANCOPHONES', f: isG('EP', 'EPF'), total: 'Total EPF' },
      { sum: ['EPB', 'EPF'], id: 'PUB', total: '1-TOTAL : EP Public    (EPB+EPF)' },
      { title: 'LES ECOLES PRIMAIRES PRIVEES' },
      { id: 'CAT', title: 'LES ECOLES PRIMAIRES  CATHOLIQUES', f: isG('EP', 'Catholique', 'EPV'), total: 'Total ' },
      { id: 'PRO', title: 'LES ECOLES PRIMAIRES PROTESTANTES', f: isG('EP', 'Protestante', 'EPV'), total: 'Total ' },
      { id: 'ISL', title: 'LES ECOLES PRIMAIRES ISLAMIQUES', f: isG('EP', 'Islamique', 'EPV'), total: 'Total ' },
      { id: 'LAI', title: 'LES ECOLES PRIMAIRES LAÏCS', f: isG('EP', 'Laïque', 'EPV'), total: 'Total ' },
      { sum: ['CAT', 'PRO', 'ISL', 'LAI'], id: 'PRI', total: '2-TOTAL : EP Privée' },
      { title: 'LES ECOLES PRIMAIRES INFORMELLES' },
      { id: 'PAR', title: 'LES ECOLES DES PARENTS', f: function (s) { return s.niv === 'EP' && s.sec === 'EPA'; }, total: 'Total : E.PAR' },
      { id: 'CAF', title: 'LES CENTRES D’ALPHABETISATION FORMELS (CAF)', f: isG('EP', 'CAF'), total: 'Total : CAF' },
      { id: 'CEB', title: 'LES CENTRES D’EDUCATION DE BASE NON FORMEL (CEBNF)', f: isG('EP', 'CEBNF'), total: 'Total : CEBNF' },
      { id: 'CPL', title: 'LES CENTRES DE PROMOTION DES LANGUES NATIONALES', f: isG('EP', 'CPLN'), total: 'TOTAL CPLN' },
      { sum: ['PAR', 'CAF', 'CEB', 'CPL'], id: 'INF', total: '3-TOTAL: EP Infor. ( EPAR+ CAF + CEBNF)' },
      { sum: ['PUB', 'PRI', 'INF'], id: 'TOT', total: 'TOTAL GENERAL (1+2+3)' }
    ],
    EM: [
      { title: 'LES ECOLES MATERNELLES PUBLIQUES' },
      { id: 'EMB', title: 'LES ECOLES MATERNELLES BILINGUES', f: isG('EM', 'EPB'), total: 'Total EMB' },
      { id: 'EMF', title: 'LES ECOLES MATERNELLES FRANCOPHONES', f: isG('EM', 'EPF'), total: 'Total EMF' },
      { sum: ['EMB', 'EMF'], id: 'PUB', total: '1-TOTAL : EM Public    (EMB+EMF)' },
      { title: 'LES ECOLES MATERNELLES PRIVEES' },
      { id: 'CAT', title: 'LES ECOLES MATERNELLES CATHOLIQUES', f: isG('EM', 'Catholique', 'EMV'), total: 'Total EM Cath.' },
      { id: 'PRO', title: 'LES ECOLES MATERNELLES PROTESTANTES', f: isG('EM', 'Protestante', 'EMV'), total: 'Total EM Protest.' },
      { id: 'ISL', title: 'LES ECOLES MATERNELLES ISLAMIQUES', f: isG('EM', 'Islamique', 'EMV'), total: 'Total EM Islam.' },
      { id: 'LAI', title: 'LES ECOLES MATERNELLES LAÏCS', f: isG('EM', 'Laïque', 'EMV'), total: 'Total EM Laïque' },
      { sum: ['CAT', 'PRO', 'ISL', 'LAI'], id: 'PRI', total: '2-TOTAL : EM Privée' },
      { id: 'INF', title: 'LES ECOLES MATERNELLES INFORMELLES', f: function (s) { return s.niv === 'EM' && s.sec === 'CPC'; }, total: '3-TOTAL : EM Infor.' },
      { sum: ['PUB', 'PRI', 'INF'], id: 'TOT', total: 'TOTAL GENERAL(1+2+3)' }
    ]
  };

  function addArr(a, b, mask) { var r = a ? a.slice() : []; b.forEach(function (x, i) { if (!mask[i]) return; if (x === '' || x == null) { if (r[i] == null) r[i] = ''; return; } r[i] = (r[i] === '' || r[i] == null ? 0 : r[i]) + x; }); return r; }

  // remplit une feuille de détail ; spec : { nameCol, first (1ère colonne de valeurs), vals(s), mask[], post(arr), nc, first row }
  function body(sh, items, niv, spec, r0) {
    var r = r0, tot = {};
    function line(label, arr, style, ns) { sh.put(r, spec.nameCol, label, style === TOT ? TOT : style === SS ? SS : LS); arr.forEach(function (x, i) { if (x !== '' && x != null) sh.put(r, spec.first + i, x, style === TOT ? TOT : NS); else if (style === TOT) sh.put(r, spec.first + i, '', TOT); }); r++; }
    PLAN[niv].forEach(function (p) {
      if (p.sum) {
        var acc = null; p.sum.forEach(function (id) { acc = addArr(acc, tot[id] || [], spec.mask); });
        tot[p.id] = acc || []; if (spec.post) spec.post(tot[p.id]); line(p.total, tot[p.id], TOT); return;
      }
      if (!p.f) { sh.put(r, spec.nameCol, p.title, SS); r++; return; }
      var list = items.filter(p.f);
      sh.put(r, spec.nameCol, p.title + (p.id === 'INF' || true ? ' (' + list.length + ')' : ''), SS); r++;
      var acc2 = null;
      list.forEach(function (s) { var a = spec.vals(s); acc2 = addArr(acc2, a, spec.mask); line(s.nom, a, LS); });
      acc2 = acc2 || []; if (spec.post) spec.post(acc2); tot[p.id] = acc2;
      line(p.total, acc2, TOT);
    });
    return r;
  }
  function maskFrom(n, except) { var m = []; for (var i = 0; i < n; i++) m.push(except.indexOf(i) < 0); return m; }
  function etot(s) { var e = E.effCours(s).t; return e == null ? '' : e; }

  // ---------- feuilles de détail ----------
  function identSheet(items, niv) {
    var sh = new Sheet(niv === 'EP' ? 'Identification EP' : 'Identification des écoles EM'), L = niv === 'EP' ? 'primaires' : 'maternelles';
    sh.put(0, 0, 'TABLEAU N°1 : IDENTIFICATION DES ECOLES ' + L.toUpperCase(), TS);
    sh.head(2, 0, 'NOMS DES ECOLES', 1, 3); sh.head(2, 1, 'Date D’ouverture', 1, 3); sh.head(2, 2, 'Zone', 2); sh.head(2, 4, 'Statut de l’école', 3); sh.head(2, 7, 'NATURE', 2);
    sh.head(2, 9, 'Nbres de salles de classe', 4); sh.head(2, 13, 'Clôture', 2); sh.head(2, 15, 'Point d’eau', 3); sh.head(2, 18, 'Toilettes/ Latrines', 2); sh.head(2, 20, 'Effectif des élèves', 1, 3); sh.head(2, 21, 'Distance de L’école à l’IAEB (km)', 1, 3); sh.head(2, 22, 'Tables- Bancs', 3);
    ['Urb', 'Rur', 'Ecoc', 'Econc', 'Encf', 'CC', 'CI', 'Dur', 'SD', 'MP', 'T', 'OUI', 'NON', 'Robinet', 'Puits', 'Forage', 'OUI (Nbre)', 'NON'].forEach(function (t, i) { sh.head(3, 2 + i, t, 1, 2); });
    ['Nbre', 'Total places assises', '% élèves assis'].forEach(function (t, i) { sh.head(3, 22 + i, t, 1, 2); });
    var mask = maskFrom(24, [0, 20, 23]);
    var spec = { nameCol: 0, first: 1, mask: mask,
      vals: function (s) { var e = etot(s); if (e === '' && s.effId != null) e = s.effId;
        var o = function (c, v) { return s[c] === v ? 1 : (s[c] ? 0 : ''); };
        return [s.ouv, s.zone ? (s.zone === 'U' ? 1 : 0) : '', s.zone ? (s.zone === 'R' ? 1 : 0) : '', s.statut ? (s.statut === 'Ecoc' ? 1 : 0) : '', s.statut ? (s.statut === 'Econc' ? 1 : 0) : '', s.statut ? (s.statut === 'Encf' ? 1 : 0) : '',
          s.nature ? (s.nature === 'CC' ? 1 : 0) : '', s.nature ? (s.nature === 'CI' ? 1 : 0) : '', nv(s.salles.dur), nv(s.salles.sd), nv(s.salles.mp), nv(s.salles.t),
          s.cloture ? (s.cloture === 'OUI' ? 1 : 0) : '', s.cloture ? (s.cloture === 'NON' ? 1 : 0) : '', s.eau.robinet ? 1 : 0, s.eau.puits ? 1 : 0, s.eau.forage ? 1 : 0, s.toil == null ? '' : s.toil, s.toil == null ? '' : (s.toil ? 0 : 1),
          e, nv(s.dist), nv(s.tb), nv(s.places), (s.places != null && e) ? s.places / e * 100 : ''];
      },
      post: function (a) { a[23] = (a[22] !== '' && a[19]) ? a[22] / a[19] * 100 : ''; } };
    body(sh, items, niv, spec, 4); sh.widths = widths(25, 34, 8); sh.freeze = 4; return sh.out();
  }
  function ensVals(niv) {
    var nx = niv === 'EP' ? 17 : 16; // nombre de colonnes de contractuels détaillés (IC … ICR2024 / ICR2023)
    return function (s) {
      var e = s.ens || {}, f = e.fonc || {}, x = e.x || {}, t = E.ensTot(s), out = [];
      E.FONC.forEach(function (k) { out.push(nv(f[k])); });
      out.push(nv(t.fonc));
      E.XK.slice(0, nx).forEach(function (k) { out.push(nv(x[k])); });
      out.push(nv(t.cont), nv(t.fonc == null && t.cont == null ? null : (t.fonc || 0) + (t.cont || 0)), nv(e.mp), nv(t.total));
      return out;
    };
  }
  function ensSheet(items, niv) {
    var sh = new Sheet(niv === 'EP' ? 'Personnels enseignants EP' : 'Personnel enseignant EM'), nx = niv === 'EP' ? 17 : 16;
    sh.put(0, 0, 'TABLEAU N°2 : PERSONNEL ENSEIGNANT DES ECOLES ' + (niv === 'EP' ? 'PRIMAIRES' : 'MATERNELLES'), TS);
    var nc = 13 + nx; // 8 grades + total fonct + contractuels + 4 totaux
    sh.head(2, 0, 'NOMS DES ECOLES', 1, 3); sh.head(2, 1, 'Personnel Enseignant', nc, 1); sh.head(3, 1, 'Fonctionnaires', 8, 1); sh.head(3, 9, 'TOTAL FONCT', 1, 2);
    E.FONC.forEach(function (k, i) { sh.head(4, 1 + i, E.FONC_LABEL[k]); });
    E.XK.slice(0, nx).forEach(function (k, i) { sh.head(3, 10 + i, E.XK_LABEL[k] || k, 1, 2); });
    ['TOTAL CONT', 'TOTAL ETAT', 'MP/MC', 'Tot. Gé'].forEach(function (t, i) { sh.head(3, 10 + nx + i, t, 1, 2); });
    var mask = []; for (var i = 0; i < nc; i++) mask.push(true);
    body(sh, items, niv, { nameCol: 0, first: 1, mask: mask, vals: ensVals(niv) }, 5);
    sh.widths = widths(nc + 1, 34, 7); sh.freeze = 5; return sh.out();
  }
  function coursSheet(items) {
    var sh = new Sheet('Effectifs par cours et sexe EP');
    sh.put(0, 0, 'TABLEAU N°4 : EFFECTIFS DES ELEVES PAR COURS ET PAR SEXE', TS);
    sh.head(2, 0, 'NOMS DES ECOLES', 1, 2); E.COURS.forEach(function (c, i) { sh.head(2, 1 + 3 * i, c, 3); ['G', 'F', 'T'].forEach(function (t, j) { sh.head(3, 1 + 3 * i + j, t); }); });
    sh.head(2, 19, 'TOTAL', 3); ['G', 'F', 'T'].forEach(function (t, j) { sh.head(3, 19 + j, t); });
    body(sh, items, 'EP', { nameCol: 0, first: 1, mask: maskFrom(21, []), vals: function (s) {
      var o = [], g = 0, f = 0, any = false;
      E.COURS.forEach(function (c) { var x = s.cours[c] || {}; var has = x.g != null || x.f != null; o.push(nv(x.g), nv(x.f), has ? (x.g || 0) + (x.f || 0) : ''); if (has) { any = true; g += x.g || 0; f += x.f || 0; } });
      o.push(any ? g : '', any ? f : '', any ? g + f : ''); return o; } }, 4);
    sh.widths = widths(22, 34, 6); sh.freeze = 4; return sh.out();
  }
  function sectSheet(items) {
    var sh = new Sheet('Effectif par section et sexe EM');
    sh.put(0, 0, 'TABLEAU N°4 : EFFECTIFS DES ELEVES PAR SECTION ET PAR SEXE', TS);
    sh.head(2, 0, 'NOMS DES ECOLES', 1, 2); ['PETITE SECTION', 'MOYENNE SECTION', 'GRANDE SECTION'].forEach(function (c, i) { sh.head(2, 1 + 3 * i, c, 3); ['G', 'F', 'T'].forEach(function (t, j) { sh.head(3, 1 + 3 * i + j, t); }); });
    sh.head(2, 10, 'TOTAL', 3); ['G', 'F', 'T'].forEach(function (t, j) { sh.head(3, 10 + j, t); });
    body(sh, items, 'EM', { nameCol: 0, first: 1, mask: maskFrom(12, []), vals: function (s) {
      var o = [], g = 0, f = 0, any = false;
      E.SECTIONS.forEach(function (c) { var x = s.sect[c] || {}; var has = x.g != null || x.f != null; o.push(nv(x.g), nv(x.f), has ? (x.g || 0) + (x.f || 0) : ''); if (has) { any = true; g += x.g || 0; f += x.f || 0; } });
      o.push(any ? g : '', any ? f : '', any ? g + f : ''); return o; } }, 4);
    sh.widths = widths(13, 34, 7); sh.freeze = 4; return sh.out();
  }
  function natSheet(items, niv) {
    var ep = niv === 'EP', sh = new Sheet(ep ? 'Effectifs par nation et sexe EP' : 'Effectifs par national. et sexe'), o = ep ? 1 : 0;
    sh.put(0, 0, 'TABLEAU N°3 : EFFECTIFS PAR NATIONALITE ET PAR SEXE', TS);
    sh.head(2, o, 'NOMS DES ECOLES', 1, 2);
    if (ep) { sh.put(2, 0, '', NS); }
    ['CAMEROUNAIS', 'NON CAMEROUNAIS', 'ENSEMBLE', 'REDOUBLANTS'].forEach(function (c, i) { sh.head(2, 1 + o + 3 * i, c, 3); ['G', 'F', 'T'].forEach(function (t, j) { sh.head(3, 1 + o + 3 * i + j, t); }); });
    body(sh, items, niv, { nameCol: o, first: 1 + o, mask: maskFrom(12, []), vals: function (s) {
      var n = s.nat, T = function (a, b) { return a == null && b == null ? '' : (a || 0) + (b || 0); };
      var eg = n.cg == null && n.ng == null ? '' : (n.cg || 0) + (n.ng || 0), ef = n.cf == null && n.nf == null ? '' : (n.cf || 0) + (n.nf || 0);
      return [nv(n.cg), nv(n.cf), T(n.cg, n.cf), nv(n.ng), nv(n.nf), T(n.ng, n.nf), eg, ef, T(eg === '' ? null : eg, ef === '' ? null : ef), nv(n.rg), nv(n.rf), T(n.rg, n.rf)]; } }, 4);
    sh.widths = widths(14 + o, 34, 7); sh.freeze = 4; return sh.out();
  }
  function ageSheet(items, niv) {
    var ep = niv === 'EP', A = ep ? E.AGES_EP : E.AGES_EM, n = A.length, sh = new Sheet(ep ? 'Effectifs par âge et sexe EP' : 'Effectifs par âge et sexe EM');
    sh.put(0, 0, 'TABLEAU N°5 : EFFECTIFS PAR AGE ET PAR SEXE', TS);
    sh.head(2, 0, 'NOMS DES ECOLES', 1, 2); sh.head(2, 1, 'GARCONS', n + 1); sh.head(2, n + 2, 'FILLES', n + 1); sh.head(2, 2 * n + 3, 'TOTAL 1+2', 1, 2);
    A.forEach(function (a, i) { sh.head(3, 1 + i, a); sh.head(3, n + 2 + i, a); }); sh.head(3, n + 1, 'TOTAL 1'); sh.head(3, 2 * n + 2, 'TOTAL 2');
    body(sh, items, niv, { nameCol: 0, first: 1, mask: maskFrom(2 * n + 3, []), vals: function (s) {
      var g = s.age.g || [], f = s.age.f || [], o = [], tg = 0, tf = 0, ag = false, af = false, i;
      for (i = 0; i < n; i++) { o.push(nv(g[i])); if (g[i] != null) { tg += g[i]; ag = true; } }
      o.push(ag ? tg : '');
      for (i = 0; i < n; i++) { o.push(nv(f[i])); if (f[i] != null) { tf += f[i]; af = true; } }
      o.push(af ? tf : ''); o.push(ag || af ? tg + tf : ''); return o; } }, 4);
    sh.widths = widths(2 * n + 4, 34, 6); sh.freeze = 4; return sh.out();
  }

  // ---------- feuilles de synthèse (annuaire) ----------
  function agg(items, f) { var v = E.zero(); items.forEach(function (s) { if (f(s)) E.accum(v, s); }); return v; }
  var ORD = [['Catholique', 'CATHOLIQUE'], ['Protestante', 'PROTESTANT'], ['Islamique', 'ISLAMIQUE'], ['Laïque', 'LAÏC']];
  function synIdent(items) {
    var sh = new Sheet('Synthèse identification');
    sh.put(0, 0, 'Tableau I : IDENTIFICATION DES ECOLES', TS);
    sh.head(1, 0, 'IDENTIFICATION DES ECOLES', 1, 3); sh.head(1, 1, 'Zone', 2); sh.head(1, 3, 'Statut de l’école', 3); sh.head(1, 6, 'Nature', 2); sh.head(1, 8, 'Nbres de salles de classe', 4); sh.head(1, 12, 'Clôture', 2); sh.head(1, 14, 'Point d’eau', 3); sh.head(1, 17, 'Toilettes/ Latrines', 2);
    ['Urb', 'Rur', 'Ecoc', 'Econc', 'Encf', 'CC', 'CI', 'Dur', 'SD', 'MP', 'T', 'OUI', 'NON', 'Robinet', 'Puits', 'Forage', 'OUI (Nbre)', 'NON'].forEach(function (t, i) { sh.head(2, 1 + i, t, 1, 2); });
    function vals(f) { var o = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; items.filter(f).forEach(function (s) { var a = [s.zone === 'U', s.zone === 'R', s.statut === 'Ecoc', s.statut === 'Econc', s.statut === 'Encf', s.nature === 'CC', s.nature === 'CI', s.salles.dur, s.salles.sd, s.salles.mp, s.salles.t, s.cloture === 'OUI', s.cloture === 'NON', s.eau.robinet, s.eau.puits, s.eau.forage, s.toil, s.toil === 0]; a.forEach(function (x, i) { o[i] += (+x) || 0; }); }); return o; }
    var r = 4, rows = [['ENSEIGNEMENT MATERNEL', 'TOTAL EM', function (s) { return s.niv === 'EM'; }], ['ENSEIGNEMENT PRIMAIRE', 'TOTAL EP', function (s) { return s.niv === 'EP'; }], [null, 'TOTAL IAEB', function () { return true; }]];
    rows.forEach(function (x) { if (x[0]) { sh.put(r, 0, x[0], SS); r++; } sh.put(r, 0, x[1], TOT); vals(x[2]).forEach(function (v, i) { sh.put(r, 1 + i, v, TOT); }); r++; });
    sh.widths = widths(19, 30, 8); return sh.out();
  }
  function synEff(items) {
    var sh = new Sheet('Synthèse effectifs'), r = 0;
    function block(niv, title, cols) {
      sh.put(r, 0, 'Tableau II : EFFECTIFS DES ELEVES', TS); r++; sh.put(r, 0, title, SS); r++;
      sh.head(r, 0, 'Effectif des élèves', 1, 3); var c = 1;
      cols.forEach(function (g) { sh.head(r, c, g.top, g.span); c += g.span; }); r++;
      c = 1; cols.forEach(function (g) { g.sub.forEach(function (sb) { sh.head(r, c, sb.l, 3); c += 3; }); }); r++;
      c = 1; cols.forEach(function (g) { g.sub.forEach(function () { ['G', 'F', 'T'].forEach(function (t, j) { sh.head(r, c + j, t); }); c += 3; }); }); r++;
      c = 1; var tot = {}; cols.forEach(function (g) { var gt = 0; g.sub.forEach(function (sb) { var v = agg(items, sb.f); sh.put(r, c, v.g); sh.put(r, c + 1, v.f); sh.put(r, c + 2, v.g + v.f); gt += v.g + v.f; c += 3; }); tot[g.top] = gt; }); r++;
      c = 1; cols.forEach(function (g) { sh.put(r, c, tot[g.top], TOT); c += g.span; }); r++;
      var all = agg(items, function (s) { return s.niv === niv; }); sh.put(r, 0, niv === 'EM' ? 'TOT EM' : 'TOT EP', TOT); sh.put(r, 1, all.g + all.f, TOT); r += 2;
    }
    var pv = function (niv, g) { return function (s) { return s.niv === niv && s.sec === (niv === 'EM' ? 'EMV' : 'EPV') && s.grp === g; }; };
    block('EM', 'ENSEIGNEMENT MATERNEL', [{ top: 'PUBLIC', span: 6, sub: [{ l: 'EMB', f: isG('EM', 'EPB') }, { l: 'EMF', f: isG('EM', 'EPF') }] }, { top: 'PRIVE', span: 12, sub: ORD.map(function (o) { return { l: o[1], f: pv('EM', o[0]) }; }) }, { top: 'INFORMEL', span: 3, sub: [{ l: 'CPC', f: function (s) { return s.niv === 'EM' && s.sec === 'CPC'; } }] }]);
    block('EP', 'ENSEIGNEMENT PRIMAIRE', [{ top: 'PUBLIC', span: 6, sub: [{ l: 'EPB', f: isG('EP', 'EPB') }, { l: 'EPF', f: isG('EP', 'EPF') }] }, { top: 'PRIVE', span: 12, sub: ORD.map(function (o) { return { l: o[1], f: pv('EP', o[0]) }; }) },
      { top: 'INFORMEL', span: 12, sub: [{ l: 'E.PAR', f: function (s) { return s.niv === 'EP' && s.sec === 'EPA'; } }, { l: 'CAF', f: isG('EP', 'CAF') }, { l: 'CEBNF', f: isG('EP', 'CEBNF') }, { l: 'CPLN', f: isG('EP', 'CPLN') }] }]);
    var a = agg(items, function () { return true; }); sh.put(r, 0, 'TOTAUX IAEB', TOT); sh.put(r, 1, a.g + a.f, TOT);
    sh.widths = widths(28, 24, 7); return sh.out();
  }
  function synEns(items) {
    var sh = new Sheet('Synthèse enseignants'), r = 0;
    function block(niv, title, rowsDef) {
      sh.put(r, 0, 'Tableau III : PERSONNEL ENSEIGNANT', TS); r++; sh.put(r, 0, title, SS); r++;
      sh.head(r, 0, 'Effectif des enseignants', 1, 2); sh.head(r, 1, 'Fonctionnaires', 8); sh.head(r, 9, 'TOTAL FONCT', 1, 2);
      var nx = niv === 'EP' ? 17 : 16; E.XK.slice(0, nx).forEach(function (k, i) { sh.head(r, 10 + i, E.XK_LABEL[k] || k, 1, 2); });
      ['TOTAL CONT', 'TOTAL ETAT', 'MP/MC', 'TOT. GEN.'].forEach(function (t, i) { sh.head(r, 10 + nx + i, t, 1, 2); }); r++;
      E.FONC.forEach(function (k, i) { sh.head(r, 1 + i, E.FONC_LABEL[k]); }); r++;
      var acc = null, all = E.ensTot; var mask = []; for (var i = 0; i < 9 + nx + 4; i++) mask.push(true);
      rowsDef.forEach(function (d) {
        var list = items.filter(d.f), a = null; list.forEach(function (s) { a = addArr(a, ensVals(niv)(s), mask); }); a = a || []; if (!d.tot) acc = addArr(acc, a, mask);
        sh.put(r, 0, d.l, d.tot ? TOT : LS); a.forEach(function (x, j) { if (x !== '') sh.put(r, 1 + j, x, d.tot ? TOT : NS); }); r++;
      });
      r++;
    }
    block('EM', 'A - ENSEIGNEMENT MATERNEL', [{ l: 'EMB', f: isG('EM', 'EPB') }, { l: 'EMF', f: isG('EM', 'EPF') }, { l: 'PRIVÉES', f: function (s) { return s.niv === 'EM' && s.sec === 'EMV'; } }, { l: 'INFORMEL (CPC)', f: function (s) { return s.niv === 'EM' && s.sec === 'CPC'; } }, { l: 'TOTAL EM', tot: 1, f: function (s) { return s.niv === 'EM'; } }]);
    block('EP', 'B - ENSEIGNEMENT PRIMAIRE', [{ l: 'EPB', f: isG('EP', 'EPB') }, { l: 'EPF', f: isG('EP', 'EPF') }, { l: 'PRIVÉES', f: function (s) { return s.niv === 'EP' && s.sec === 'EPV'; } }, { l: 'INFORMEL', f: function (s) { return s.niv === 'EP' && (s.sec === 'EPA' || s.sec === 'CAL'); } }, { l: 'TOTAL EP', tot: 1, f: function (s) { return s.niv === 'EP'; } }]);
    sh.widths = widths(32, 22, 7); return sh.out();
  }

  function annuaire(items) {
    var sheets = [];
    ['EM', 'EP'].forEach(function (niv) {
      var it = items.filter(function (s) { return s.niv === niv; });
      sheets.push(identSheet(it, niv), ensSheet(it, niv), natSheet(it, niv));
      sheets.push(niv === 'EM' ? sectSheet(it) : coursSheet(it), ageSheet(it, niv));
    });
    // ordre du classeur d'origine : EM (5 feuilles), EP (5 feuilles), 3 synthèses
    sheets.push(synIdent(items), synEff(items), synEns(items));
    return PX.buildXlsx(sheets);
  }

  // =====================================================================
  //                          CARTE SCOLAIRE
  // =====================================================================
  var GKEYS = E.FONC.concat(['MP']);
  function hfOf(s, key) { var g = s.ens && s.ens.g; return g && g[key] ? g[key] : null; }
  function carteIdent(items) {
    var sh = new Sheet('Identification des écoles '), r;
    sh.put(1, 0, 'Identification des écoles de l’IAEB', TS);
    sh.head(2, 0, 'Code', 1, 3); sh.head(2, 1, 'écoles', 1, 3); sh.head(2, 2, 'Date création', 1, 3); sh.head(2, 3, 'Cycle', 1, 3); sh.head(2, 4, 'Nbres de salles', 1, 3); sh.head(2, 5, 'Effec. Des élèves', 2, 2);
    sh.head(4, 5, 'G'); sh.head(4, 6, 'F');
    sh.head(2, 7, 'Fonctionnaires', 24, 1);
    E.FONC.forEach(function (k, i) { sh.head(3, 7 + 3 * i, k === 'PAENI' ? 'PENI/PAENI' : E.FONC_LABEL[k], 3); });
    var cols = [];  // groupes après les fonctionnaires : IC, R/25, ICR1.. ICR2024, MP, TOT.GEN.
    E.XK.slice(0, 17).forEach(function () { });
    var groups = [['IC', ['IC', 'IC1', 'IC2', 'IC3', 'IC4', 'IC5']], ['R/25', ['R25']], ['ICR1', ['ICR1']], ['ICR2', ['ICR2']], ['ICR3', ['ICR3']], ['R/1000', ['R1000']], ['ICR2019', ['ICR2019']], ['ICR2020', ['ICR2020']], ['ICR2021', ['ICR2021']], ['ICR2022', ['ICR2022']], ['ICR2023', ['ICR2023']], ['ICR 2024', ['ICR2024', 'ICR2025']], ['MP', ['MP']], ['TOT. GEN.', null]];
    groups.forEach(function (g, i) { sh.head(3, 31 + 3 * i, g[0], 3); });
    var nG = 8 + groups.length; for (var i = 0; i < nG; i++) ['H', 'F', 'T'].forEach(function (t, j) { sh.head(4, 7 + 3 * i + j, t); });
    function teach(s) {
      var out = [], tot = { h: 0, f: 0, t: 0, known: !!(s.ens && s.ens.g) };
      function push(h, f, t) { out.push(h, f, t); }
      E.FONC.forEach(function (k) { var c = (s.ens.fonc && s.ens.fonc[k]) || 0, g = hfOf(s, k); push(g ? g.h : '', g ? g.f : '', c || (g ? 0 : '')); });
      groups.slice(0, -1).forEach(function (gr) {
        var c = 0, h = 0, f = 0, any = false;
        if (gr[0] === 'MP') { c = s.ens.mp || 0; var g0 = hfOf(s, 'MP'); if (g0) { h = g0.h; f = g0.f; any = true; } }
        else gr[1].forEach(function (k) { c += (s.ens.x && s.ens.x[k]) || 0; var g = hfOf(s, k); if (g) { h += g.h; f += g.f; any = true; } });
        push(any ? h : '', any ? f : '', c);
      });
      var t = E.ensTot(s), hf = E.ensHF(s); push(hf ? hf.h : '', hf ? hf.f : '', t.total == null ? '' : t.total);
      return out;
    }
    var mask = []; for (i = 0; i < 3 * nG; i++) mask.push(true);
    function line(s, r0) {
      var e = E.effCours(s); sh.put(r0, 0, s.code || '', NS); sh.put(r0, 1, s.nom, LS); sh.put(r0, 2, s.ouv, NS); sh.put(r0, 3, 1, NS); sh.put(r0, 4, nv(E.salleTot(s)), NS); sh.put(r0, 5, nv(e.g), NS); sh.put(r0, 6, nv(e.f), NS);
      teach(s).forEach(function (x, j) { if (x !== '') sh.put(r0, 7 + j, x, NS); });
    }
    r = 5;
    var plan = [
      ['I-1-Secteur Public', null], ['I-1-1-LES ECOLES MATERNELLES PUBLIQUES', function (s) { return s.sec === 'EMP'; }, 'A-Total EM public'], ['I-1-2-LES ECOLES PRIMAIRES PUBLIQUES', function (s) { return s.sec === 'EPP'; }, 'Total EP public'],
      ['I-2-Secteur Privé', null], ['I-2-1-LES ECOLES MATERNELLES PRIVEES', function (s) { return s.sec === 'EMV'; }, 'Total EM privé'], ['I-2-2-LES ECOLES PRIMAIRES PRIVEES', function (s) { return s.sec === 'EPV'; }, 'Total EP privé'],
      ['I-3-Secteur Informel', null], ['I-3-1-LES CENTRES PRESCOLAIRES COMMUNAUTAIRES', function (s) { return s.sec === 'CPC'; }, 'Total CPC'], ['I-3-2-LES ECOLES PRIMAIRES DES PARENTS', function (s) { return s.sec === 'EPA'; }, 'Total EP parents'], ['I-3-3-LES CENTRES D’ALPHABETISATION ET DE BASE NON FORMELLE', function (s) { return s.sec === 'CAL'; }, 'Total centres']
    ];
    plan.forEach(function (p) {
      if (!p[1]) { sh.put(r, 0, p[0], SS); r++; return; }
      sh.put(r, 0, p[0], SS); r++;
      var list = items.filter(p[1]), a = null, sal = 0, eg = 0, ef = 0;
      list.forEach(function (s) { line(s, r); a = addArr(a, teach(s), mask); sal += E.salleTot(s) || 0; var e = E.effCours(s); eg += e.g || 0; ef += e.f || 0; r++; });
      sh.put(r, 0, p[2], TOT); sh.put(r, 1, '', TOT); sh.put(r, 2, '', TOT); sh.put(r, 3, list.length, TOT); sh.put(r, 4, sal, TOT); sh.put(r, 5, eg, TOT); sh.put(r, 6, ef, TOT);
      (a || []).forEach(function (x, j) { if (x !== '') sh.put(r, 7 + j, x, TOT); }); r++;
    });
    sh.widths = [9, 34, 11, 7, 9, 8, 8].concat(Array.apply(null, Array(3 * nG)).map(function () { return 5.5; })); sh.freeze = 5;
    return sh.out();
  }
  function carteSheet1(items) {
    var sh = new Sheet('Sheet1');
    sh.put(0, 0, 'LES ECOLES PBF', TS); sh.head(1, 0, 'N°', 1, 2); sh.head(1, 1, 'ECOLE', 1, 2); sh.head(1, 2, 'TOT', 3); sh.head(1, 5, 'ETAT', 3);
    ['H', 'F', 'T', 'H', 'F', 'T'].forEach(function (t, i) { sh.head(2, 2 + i, t); });
    var r = 3, n = 1;
    items.filter(function (s) { return s.sec === 'EPP'; }).forEach(function (s) {
      var hf = E.ensHF(s), t = E.ensTot(s), fh = 0, ff = 0, fk = false;
      E.FONC.forEach(function (k) { var g = hfOf(s, k); if (g) { fh += g.h; ff += g.f; fk = true; } });
      sh.put(r, 0, n++, NS); sh.put(r, 1, s.nom, LS); sh.put(r, 2, hf ? hf.h : '', NS); sh.put(r, 3, hf ? hf.f : '', NS); sh.put(r, 4, nv(t.total), NS); sh.put(r, 5, fk ? fh : '', NS); sh.put(r, 6, fk ? ff : '', NS); sh.put(r, 7, nv(t.fonc), NS); r++;
    });
    sh.widths = [6, 34, 6, 6, 6, 6, 6, 6]; return sh.out();
  }
  var PRIV = ORD; // groupes privés
  function carteNbEcoles(items) {
    var sh = new Sheet('Nombres d\'écoles');
    sh.put(1, 0, 'Tableau I : Nombres d’écoles', TS);
    function block(r, title, niv) {
      sh.put(r, 0, title, SS); r++;
      var hd = niv === 'EM' ? [['EMB', isG('EM', 'EPB')], ['EMF', isG('EM', 'EPF')]] : [['EPB', isG('EP', 'EPB')], ['EPF', isG('EP', 'EPF')]];
      var pr = PRIV.map(function (o) { return [o[1], function (s) { return s.niv === niv && s.sec === (niv === 'EM' ? 'EMV' : 'EPV') && s.grp === o[0]; }]; });
      var inf = niv === 'EM' ? [['CPC', function (s) { return s.niv === 'EM' && s.sec === 'CPC'; }]] : [['E.PAR', function (s) { return s.niv === 'EP' && s.sec === 'EPA'; }], ['CAF', isG('EP', 'CAF')], ['CEBNF', isG('EP', 'CEBNF')], ['CPLN', isG('EP', 'CPLN')]];
      var all = hd.concat(pr, inf), n = function (f) { return items.filter(f).length; };
      sh.head(r, 0, 'Nombre d’écoles ' + (niv === 'EM' ? 'maternelles' : 'primaires'), 1, 2); sh.head(r, 1, 'PUBLIC', 2); sh.head(r, 3, 'PRIVEES', 4); sh.head(r, 7, 'INFORMEL', inf.length); r++;
      all.forEach(function (x, i) { sh.head(r, 1 + i, x[0]); }); r++;
      var pub = 0, pri = 0, inn = 0;
      all.forEach(function (x, i) { var v = n(x[1]); sh.put(r, 1 + i, v); if (i < 2) pub += v; else if (i < 6) pri += v; else inn += v; }); r++;
      sh.put(r, 1, pub, TOT); sh.put(r, 2, '', TOT); sh.put(r, 3, pri, TOT); sh.put(r, 7, inn, TOT); r++;
      sh.put(r, 0, 'TOTAL ' + niv + '(1+2+3)', TOT); sh.put(r, 1, pub + pri + inn, TOT); return r + 2;
    }
    var r = block(2, 'ENSEIGNEMENT MATERNEL', 'EM'); block(r, 'ENSEIGNEMENT PRIMAIRE', 'EP');
    sh.widths = widths(12, 34, 11); return sh.out();
  }
  function carteEleves(items) {
    var sh = new Sheet('éffectif des élèves');
    sh.put(1, 0, 'Tableau  II : Effectifs des élèves', TS);
    function block(r, title, niv) {
      sh.put(r, 0, title, SS); r++;
      var pv = function (g) { return function (s) { return s.niv === niv && s.sec === (niv === 'EM' ? 'EMV' : 'EPV') && s.grp === g; }; };
      var cols = [[niv === 'EM' ? 'EMB' : 'EPB', isG(niv, 'EPB')], [niv === 'EM' ? 'EMF' : 'EPF', isG(niv, 'EPF')]].concat(PRIV.map(function (o) { return [o[1], pv(o[0])]; }), [[niv === 'EM' ? 'CPC' : 'INFORMEL', function (s) { return s.niv === niv && (niv === 'EM' ? s.sec === 'CPC' : (s.sec === 'EPA' || s.sec === 'CAL')); }]]);
      sh.head(r, 0, 'Effectif des élèves', 1, 3); sh.head(r, 1, 'PUBLIC', 6); sh.head(r, 7, 'PRIVEES', 12); sh.head(r, 19, 'INFORMEL', 3); r++;
      cols.forEach(function (c, i) { sh.head(r, 1 + 3 * i, c[0], 3); }); r++;
      cols.forEach(function (c, i) { ['G', 'F', 'T'].forEach(function (t, j) { sh.head(r, 1 + 3 * i + j, t); }); }); r++;
      var tot = [0, 0, 0];
      cols.forEach(function (c, i) { var v = agg(items, c[1]); sh.put(r, 1 + 3 * i, v.g); sh.put(r, 2 + 3 * i, v.f); sh.put(r, 3 + 3 * i, v.g + v.f); tot[i < 2 ? 0 : i < 6 ? 1 : 2] += v.g + v.f; }); r++;
      sh.put(r, 1, tot[0], TOT); sh.put(r, 7, tot[1], TOT); sh.put(r, 19, tot[2], TOT); r++;
      sh.put(r, 0, 'TOT ' + niv, TOT); sh.put(r, 1, tot[0] + tot[1] + tot[2], TOT); return { r: r + 2, t: tot[0] + tot[1] + tot[2] };
    }
    var a = block(2, 'ENSEIGNEMENT MATERNEL', 'EM'), b = block(a.r, 'ENSEIGNEMENT PRIMAIRE', 'EP'); sh.put(b.r - 1, 0, 'TOTAUX IAEB', TOT); sh.put(b.r - 1, 1, a.t + b.t, TOT);
    sh.widths = widths(22, 24, 7); return sh.out();
  }
  function carteEns(items) {
    var sh = new Sheet('éffectif des enseignants');
    sh.put(1, 0, 'III - EFFECTIFS DES ENSEIGNANTS', TS);
    function block(r, niv, title) {
      sh.put(r, 1, title, SS); r++;
      var pv = function (g) { return function (s) { return s.niv === niv && s.sec === (niv === 'EM' ? 'EMV' : 'EPV') && s.grp === g; }; };
      var cols = [['PUBLIC', function (s) { return s.niv === niv && (s.sec === 'EMP' || s.sec === 'EPP'); }]].concat(PRIV.map(function (o) { return [o[1], pv(o[0])]; }), [['INFORMEL', function (s) { return s.niv === niv && (s.sec === 'CPC' || s.sec === 'EPA' || s.sec === 'CAL'); }]]);
      cols.forEach(function (c, i) { sh.head(r, 2 + 3 * i, c[0], 3); }); r++;
      cols.forEach(function (c, i) { ['H', 'F', 'T'].forEach(function (t, j) { sh.head(r, 2 + 3 * i + j, t); }); }); r++;
      var tot = 0;
      cols.forEach(function (c, i) { var v = agg(items, c[1]); sh.put(r, 2 + 3 * i, v.hfN ? v.eh : ''); sh.put(r, 3 + 3 * i, v.hfN ? v.ef_ : ''); sh.put(r, 4 + 3 * i, v.ens); tot += v.ens; }); r++;
      sh.put(r, 1, 'Total ' + niv, TOT); sh.put(r, 2, tot, TOT); return { r: r + 2, t: tot };
    }
    var a = block(2, 'EM', 'ENSEIGNEMENT MATERNEL'), b = block(a.r, 'EP', 'ENSEIGNEMENT PRIMAIRE'); sh.put(b.r, 0, 'TOTAL DE L’ARRONDISSEMENT', TOT); sh.put(b.r, 1, a.t + b.t, TOT);
    sh.widths = widths(24, 26, 6); return sh.out();
  }
  function carteSalles(items) {
    var sh = new Sheet('Nombres de salles de classes');
    sh.put(2, 0, 'IV- NOMBRES DE SALLES DE CLASSE', TS);
    function block(r, niv, title) {
      sh.put(r, 0, 'NOMBRES DE SALLES DE CLASSE', SS); sh.put(r, 2, title, SS); r++;
      var pv = function (g) { return function (s) { return s.niv === niv && s.sec === (niv === 'EM' ? 'EMV' : 'EPV') && s.grp === g; }; };
      var pub = function (s) { return s.niv === niv && (s.sec === 'EMP' || s.sec === 'EPP'); };
      var cols = [['PUBLIC', pub]].concat(PRIV.map(function (o) { return [o[1], pv(o[0])]; }));
      cols.forEach(function (c, i) { sh.head(r, 2 + 3 * i, c[0], 3); }); r++;
      cols.forEach(function () { }); cols.forEach(function (c, i) { ['D', 'SD', 'T'].forEach(function (t, j) { sh.head(r, 2 + 3 * i + j, t); }); }); r++;
      var tp = 0, tv = 0;
      cols.forEach(function (c, i) { var v = agg(items, c[1]), t = v.dur + v.sd + v.mp + v.t; sh.put(r, 2 + 3 * i, v.dur); sh.put(r, 3 + 3 * i, v.sd + v.mp + v.t); sh.put(r, 4 + 3 * i, t); if (i === 0) tp += t; else tv += t; }); r++;
      sh.put(r, 1, 'Total ' + niv + ' public', TOT); sh.put(r, 2, tp, TOT); sh.put(r, 5, 'Total ' + niv + ' privé', TOT); sh.put(r, 6, tv, TOT); r++;
      sh.put(r, 1, 'TOTAL ' + niv, TOT); sh.put(r, 2, tp + tv, TOT); return { r: r + 2, t: tp + tv };
    }
    var a = block(4, 'EM', 'ENSEIGNEMENT MATERNEL'), b = block(a.r, 'EP', 'ENSEIGNEMENT PRIMAIRE'); sh.put(b.r, 0, 'TOTAL DE L’ARRONDISSEMENT', TOT); sh.put(b.r, 2, a.t + b.t, TOT);
    sh.widths = widths(20, 24, 6); return sh.out();
  }
  var TYPES = [['EPP', 'Ecoles publiques'], []];
  function ssLabel(ss) { return ss === 'A' ? 'SOUS-SYSTÈME ANGLOPHONE' : 'SOUS-SYSTÈME FRANCOPHONE'; }
  function carteSynth(items) {
    var sh1 = new Sheet('Synthèse des écoles par sous-système'), sh2 = new Sheet('Synthèse des élèves par sous-système'), sh3 = new Sheet('Synthèse des enseignants par sous-système'), sh4 = new Sheet('Synthèse équipement');
    var LINES = [
      ['Ecoles Maternelles Publiques', function (s) { return s.sec === 'EMP'; }], ['Ecoles Maternelles Privées', function (s) { return s.sec === 'EMV'; }],
      ['Ecoles primaires publiques', function (s) { return s.sec === 'EPP'; }], ['Ecoles primaires privées', function (s) { return s.sec === 'EPV'; }],
      ['CPC', function (s) { return s.sec === 'CPC'; }], ['CAF', function (s) { return s.grp === 'CAF'; }], ['CEBNF', function (s) { return s.grp === 'CEBNF'; }], ['CPLN', function (s) { return s.grp === 'CPLN'; }],
      ['Ecoles primaires informelles (écoles des parents)', function (s) { return s.sec === 'EPA'; }]
    ];
    // 1. nombre d'écoles
    sh1.put(0, 0, '1- Nombre de chaque structure scolaire par sous-système', TS);
    sh1.head(2, 0, 'SOUS-SYSTÈME FRANCOPHONE', 1, 2); sh1.head(2, 1, 'Nombres', 1, 2); sh1.head(2, 2, 'SOUS-SYSTÈME ANGLOPHONE', 1, 2); sh1.head(2, 3, 'Nombres', 1, 2);
    LINES.forEach(function (l, i) { sh1.put(4 + i, 0, l[0], LS); sh1.put(4 + i, 2, l[0], LS); sh1.put(4 + i, 1, items.filter(function (s) { return s.ss !== 'A' && l[1](s); }).length); sh1.put(4 + i, 3, items.filter(function (s) { return s.ss === 'A' && l[1](s); }).length); });
    var rT = 4 + LINES.length; sh1.put(rT, 0, 'TOTAL FRANCOPHONE', TOT); sh1.put(rT, 1, items.filter(function (s) { return s.ss !== 'A'; }).length, TOT); sh1.put(rT, 2, 'TOTAL ANGLOPHONE', TOT); sh1.put(rT, 3, items.filter(function (s) { return s.ss === 'A'; }).length, TOT);
    sh1.widths = [48, 10, 48, 10];
    // 2 & 3 élèves et enseignants
    function two(sh, title, heads, cell, note) {
      sh.put(1, 0, title, TS); sh.head(2, 0, 'STRUCTURES SCOLAIRES', 1, 1); heads.forEach(function (h, i) { sh.head(2, 1 + i, h); });
      var r = 3, totals = [];
      ['F', 'A'].forEach(function (ss) {
        sh.put(r, 0, ssLabel(ss), SS); r++;
        var acc = [0, 0, 0];
        LINES.forEach(function (l) { var v = agg(items, function (s) { return (ss === 'A' ? s.ss === 'A' : s.ss !== 'A') && l[1](s); }), c = cell(v); sh.put(r, 0, l[0], LS); c.forEach(function (x, i) { sh.put(r, 1 + i, x); acc[i] += x === '' ? 0 : x; }); r++; });
        sh.put(r, 0, ss === 'A' ? 'TOTAL ANGLOPHONE' : 'TOTAL FRANCOPHONE', TOT); acc.forEach(function (x, i) { sh.put(r, 1 + i, x, TOT); }); totals.push(acc); r++;
      });
      sh.put(r, 0, 'TOTAL IAEB', TOT); [0, 1, 2].forEach(function (i) { sh.put(r, 1 + i, totals[0][i] + totals[1][i], TOT); });
      sh.widths = [50, 12, 12, 12];
    }
    two(sh2, '2- Nombre d\'élèves par structure scolaire et par sous-système', ['Garçons', 'Filles ', 'Total'], function (v) { return [v.g, v.f, v.g + v.f]; });
    two(sh3, '3- Nombre d\'enseignants par structure scolaire et par sous-système', ['Hommes', 'Femmes', 'Total'], function (v) { return [v.hfN ? v.eh : 0, v.hfN ? v.ef_ : 0, v.ens]; });
    // 4 équipement
    sh4.put(2, 0, '4- Nombre d\'équipements par structure scolaire et par sous-système', TS); sh4.head(3, 0, 'EQUIPEMENTS SCOLAIRES'); ['Publiques ', 'Privées', 'Total'].forEach(function (h, i) { sh4.head(3, 1 + i, h); });
    var r = 4, EQ = [['Nombre de salle de classe', 'sal'], ['Nombre de bibliothèques', 'biblio'], ['Nombre de cantines scolaires', 'cantine'], ['Nombre d\'infirmeries', 'infirm'], ['Nombre de centre multimédia', 'cmm'], ['Nombre d\'aire de jeux', 'jeux'], ['Nombre de latrines', 'lat']], grand = [[0, 0, 0], [0, 0, 0]];
    ['F', 'A'].forEach(function (ss, si) {
      sh4.put(r, 0, ssLabel(ss), SS); r++;
      var tt = [0, 0, 0];
      [['Ecole Maternelle', 'EM'], ['Ecole Primaire', 'EP']].forEach(function (lv) {
        var isSS = function (s) { return ss === 'A' ? s.ss === 'A' : s.ss !== 'A'; };
        sh4.put(r, 0, lv[0], SS); r++;
        var sub = [0, 0, 0];
        EQ.forEach(function (q) {
          var pu = agg(items, function (s) { return isSS(s) && s.niv === lv[1] && (s.sec === 'EMP' || s.sec === 'EPP'); })[q[1]], pr = agg(items, function (s) { return isSS(s) && s.niv === lv[1] && (s.sec === 'EMV' || s.sec === 'EPV'); })[q[1]];
          sh4.put(r, 0, q[0], LS); sh4.put(r, 1, pu); sh4.put(r, 2, pr); sh4.put(r, 3, pu + pr); sub[0] += pu; sub[1] += pr; sub[2] += pu + pr; r++;
        });
        sh4.put(r, 0, 'TOTAL ' + lv[1], TOT); sub.forEach(function (x, i) { sh4.put(r, 1 + i, x, TOT); tt[i] += x; }); r++;
      });
      sh4.put(r, 0, ss === 'A' ? 'TOTAL ANGLOPHONE' : 'TOTAL FRANCOPHONE', TOT); tt.forEach(function (x, i) { sh4.put(r, 1 + i, x, TOT); grand[si][i] = x; }); r++;
    });
    sh4.put(r, 0, 'TOTAL IAEB', TOT); [0, 1, 2].forEach(function (i) { sh4.put(r, 1 + i, grand[0][i] + grand[1][i], TOT); });
    sh4.widths = [50, 12, 12, 12];
    return [sh1.out(), sh2.out(), sh3.out(), sh4.out()];
  }
  function carte(items) {
    var sheets = [carteIdent(items), carteSheet1(items), carteNbEcoles(items), carteEleves(items), carteEns(items), carteSalles(items)].concat(carteSynth(items));
    return PX.buildXlsx(sheets);
  }

  window.AnnuaireStat = { annuaire: annuaire, carte: carte };
})();
