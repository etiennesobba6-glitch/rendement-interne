/* Mise en place du personnel — logique pure : import du classeur, statistiques (grade × sexe), contrôles, recherche.
   Aucune donnée personnelle dans le code. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./contacts-core.js'));
  else root.PersCore = factory(root.ContactsCore);
})(typeof self !== 'undefined' ? self : this, function (CC) {
  'use strict';

  var SECTORS = {
    IAEB: 'Personnel de l’IAEB', EPP: 'Écoles primaires publiques', EPV: 'Écoles primaires privées', EPA: 'Écoles primaires des parents',
    CAL: 'Centres d’alphabétisation', EMP: 'Écoles maternelles publiques', EMV: 'Écoles maternelles privées', CPC: 'Centres préscolaires communautaires'
  };
  var SEC_SHORT = { IAEB: 'IAEB', EPP: 'Primaire public', EPV: 'Primaire privé', EPA: 'Primaire parents', CAL: 'Alphabétisation', EMP: 'Maternelle publique', EMV: 'Maternelle privée', CPC: 'Préscolaire comm.' };
  var SEC_ORDER = ['IAEB', 'EPP', 'EPV', 'EPA', 'EMP', 'EMV', 'CPC', 'CAL'];
  var GRP_PRIVE = ['Catholique', 'Islamique', 'Laïque', 'Protestante'];
  var FIELDS = ['sec', 'grp', 'bil', 'ecole', 'nom', 'grade', 'mat', 'sexe', 'sit', 'naiss', 'lieuN', 'fonction', 'dipA', 'dipP', 'entree', 'poste', 'classe', 'eg', 'ef', 'retraite', 'depart', 'tel'];

  function plain(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function clean(v) {
    var s = String(v == null ? '' : v).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    return (s === '/' || s === '-' || /^non renseign/i.test(s)) ? '' : s;
  }
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function fmtDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || ''); }

  // ---------- grades ----------
  var FONC = ['PENI', 'PAENI', 'IPEG', 'IPEMP', 'IEG', 'IEMP', 'IAEG', 'MEPS'];
  var IC05 = ['IC0', 'IC1', 'IC2', 'IC3', 'IC4', 'IC5'];
  var CONTR = ['IC0-5', 'IC25', 'ICR1', 'ICR2', 'ICR3', 'IC1000', 'ICR19', 'ICR20', 'ICR21', 'ICR22', 'ICR23', 'ICR24', 'ICR25'];
  var CONTR_LABEL = { 'IC0-5': 'IC0 à C5' };
  function normGrade(g) { var x = clean(g).toUpperCase().replace(/[\s.;:,]/g, ''); return x === 'MPEPS' ? 'MEPS' : x; }
  // clé de colonne du tableau statistique, ou '' si le grade n'est compté nulle part
  function gradeKey(g) {
    var x = normGrade(g);
    if (FONC.indexOf(x) >= 0) return x;
    if (IC05.indexOf(x) >= 0) return 'IC0-5';
    if (CONTR.indexOf(x) >= 0) return x;
    if (x === 'MP' || x === 'MC') return 'MP/MC';
    return '';
  }
  function sexOf(p) { var x = clean(p.sexe).toUpperCase(); return x === 'M' || x === 'H' ? 'M' : x === 'F' ? 'F' : ''; }
  function isDirector(p) { return /^dir/i.test(plain(p.fonction).replace(/[^a-z]/g, '')); }
  // niveaux du primaire : I (SIL, CP / CL1-2), II (CE1, CE2 / CL3-4), III (CM1, CM2 / CL5-6) ; une classe multigrade peut relever de plusieurs niveaux
  function levelsOf(p) {
    if (['EPP', 'EPV', 'EPA'].indexOf(p.sec) < 0) return [];
    var c = plain(p.classe).toUpperCase().replace(/CMII/g, 'CM2').replace(/CMI/g, 'CM1').replace(/CEII/g, 'CE2').replace(/CEI/g, 'CE1').replace(/\bNII\b/g, 'N2').replace(/\bNI\b/g, 'N1'), L = {};
    if (/\bSIL|\bCP|CL\s*[12]|\bN\s*1|1ERE|\b2E\b/.test(c)) L[1] = 1;
    if (/\bCE|CL\s*[34]|\bN\s*2/.test(c)) L[2] = 1;
    if (/\bCM|CL\s*[56]/.test(c)) L[3] = 1;
    var m = /CL\s*(\d)\s*[-\/]\s*(?:CL\s*)?(\d)/.exec(c);             // CL1-CL5, CL3/4 …
    if (m) for (var n = +m[1]; n <= +m[2]; n++) L[n <= 2 ? 1 : n <= 4 ? 2 : 3] = 1;
    return [1, 2, 3].filter(function (k) { return L[k]; });
  }
  function isNiveau3(p) { return levelsOf(p).indexOf(3) >= 0; }
  function yearOf(s) { var m = /(\d{4})/.exec(String(s || '')); return m ? parseInt(m[1], 10) : 0; }

  function norm(p) {
    var o = { id: p.id || uid() };
    FIELDS.forEach(function (k) { o[k] = k === 'bil' ? !!p.bil : (k === 'eg' || k === 'ef') ? (p[k] === '' || p[k] == null ? '' : p[k]) : clean(p[k]); });
    o.tel = Array.isArray(p.tel) ? p.tel.join(' / ') : o.tel;
    return o;
  }
  function phones(p) { return CC.parsePhones(p.tel); }

  // ---------- import du classeur ----------
  function cell(r, i) { return i == null || i < 0 ? '' : clean(r[i]); }
  function num(v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : ''; }
  var SPECS = [
    { test: /^PERSONNELS DE L/, sec: 'IAEB', start: 3, c: { nom: 1, naiss: 2, lieuN: 3, sexe: 4, sit: 5, grade: 6, mat: 7, fonction: 8, dipA: 9, dipP: 10, entree: 11, poste: 12, retraite: 13, depart: 14, tel: 15 } },
    { test: /^ECOLES PRIMAIRES PUBLIQUES/, sec: 'EPP', start: 4, c: { ecole: 1, flag: 2, nom: 3, grade: 4, mat: 5, sexe: 6, sit: 7, naiss: 8, lieuN: 9, fonction: 10, dipA: 11, dipP: 12, entree: 13, poste: 14, classe: 15, eg: 16, ef: 17, retraite: 19, depart: 20, tel: 21 } },
    { test: /^ECOLES PRIMAIRES PRIVEES/, sec: 'EPV', start: 2, titles: true, c: { ecole: 1, nom: 3, grade: 4, mat: 5, sexe: 6, sit: 7, naiss: 8, fonction: 9, dipA: 10, dipP: 11, entree: 12, poste: 13, classe: 14, eg: 15, ef: 16, retraite: 18, depart: 19, tel: 20 } },
    { test: /^ECOLES PRIMAIRES DES PARENTS/, sec: 'EPA', start: 3, c: { ecole: 1, nom: 3, grade: 4, mat: 5, sexe: 6, sit: 7, naiss: 8, fonction: 9, dipA: 10, dipP: 11, entree: 12, poste: 13, classe: 14, eg: 15, ef: 16, retraite: 18, depart: 19, tel: 20 } },
    { test: /^CENTRES D.?ALPHABETISATION/, sec: 'CAL', start: 3, cal: true, c: { ecole: 1, nom: 3, grade: 4, mat: 5, sexe: 6, sit: 7, naiss: 8, fonction: 9, dipA: 10, dipP: 11, entree: 12, classe: 13, eg: 14, ef: 15, retraite: 17, depart: 18, tel: 19 } },
    { test: /^ECOLES MATERNELLES PUBLIQUES/, sec: 'EMP', start: 4, c: { ecole: 1, flag: 2, nom: 4, grade: 5, mat: 6, sexe: 7, sit: 8, naiss: 9, lieuN: 10, fonction: 11, dipA: 12, dipP: 13, entree: 14, poste: 15, classe: 16, eg: 17, ef: 18, retraite: 20, depart: 21, tel: 22 } },
    { test: /^ECOLES MATERNELLES PRIVEES/, sec: 'EMV', start: 3, c: { ecole: 1, nom: 3, grade: 4, mat: 5, sexe: 6, sit: 7, naiss: 8, fonction: 9, dipA: 10, dipP: 11, entree: 12, poste: 13, classe: 14, eg: 15, ef: 16, retraite: 18, depart: 19, tel: 20 } },
    { test: /^CENTRES PRESCOLAIRES/, sec: 'CPC', start: 3, c: { ecole: 1, nom: 5, naiss: 6, sexe: 7, dipA: 8, dipP: 9, classe: 11, eg: 12, ef: 13, tel: 17 } }
  ];
  function grpPrive(name) {
    var p = plain(name);
    if (/\(eflc\)|protest|\beec\b|\beel\b|\buepc\b/.test(p)) return 'Protestante';
    if (/la[iï]c|laique|groupe scolaire prive la/.test(p)) return 'Laïque';
    if (/catholi|saint|sainte|\bste\b|\bst\b|notre dame|\bsr\b/.test(p)) return 'Catholique';
    if (/islam|darous|\bdar\b|medersa|madrassa|nouroul|falah|\bepfa\b|\bemfa\b|arabe|coran/.test(p)) return 'Islamique';
    return 'Laïque';
  }
  function titleGrp(t) { var p = plain(t); return /catholi/.test(p) ? 'Catholique' : /islam/.test(p) ? 'Islamique' : /la[iï]que|laique/.test(p) ? 'Laïque' : /protest/.test(p) ? 'Protestante' : ''; }

  function parseSheet(rows, spec) {
    var out = [], ecole = '', grp = '', comm = false, c = spec.c;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i] || [], a = cell(r, 0), b = cell(r, 1);
      if (spec.titles && a && !/^\d+$/.test(a) && !/^n°?$/i.test(a)) { var g = titleGrp(a); if (g) { grp = g; ecole = ''; } continue; }
      if (spec.cal && /nom du centre/i.test(b)) { comm = true; ecole = ''; continue; }
      if (i < spec.start) continue;
      var nom, p;
      if (spec.cal && comm) {                                   // centres d'alphabétisation communautaires
        nom = cell(r, 5);
        if (!nom || /^total$/i.test(a)) continue;
        p = { sec: 'CAL', grp: 'Communautaire', ecole: b, nom: nom, sexe: cell(r, 6), naiss: cell(r, 7) ? cell(r, 7) + ' ans' : '', dipA: cell(r, 8), dipP: cell(r, 9), classe: cell(r, 11), eg: num(cell(r, 12)), ef: '', fonction: 'Animateur' };
        out.push(norm(p)); continue;
      }
      nom = cell(r, c.nom);
      if (b) ecole = b;
      if (!nom || /noms? et pr[ée]noms?/i.test(plain(nom)) || /^total/i.test(a)) continue;
      p = { sec: spec.sec, ecole: spec.sec === 'IAEB' ? 'IAEB' : (c.ecole != null ? (b || ecole) : '') };
      Object.keys(c).forEach(function (k) { if (k !== 'flag' && k !== 'ecole') p[k] = cell(r, c[k]); });
      if (c.eg != null) { p.eg = num(cell(r, c.eg)); p.ef = num(cell(r, c.ef)); }
      if (c.flag != null) p.bil = /^(EPB|EMB)$/i.test(cell(r, c.flag));
      if (spec.sec === 'EPV') p.grp = grp || grpPrive(p.ecole);
      if (spec.sec === 'EMV') p.grp = grpPrive(p.ecole);
      if (spec.cal) { var pf = plain(p.ecole).slice(0, 3); p.grp = pf === 'caf' ? 'CAF' : pf === 'ceb' ? 'CEBNF' : pf === 'cpl' ? 'CPLN' : 'Public'; }
      out.push(norm(p));
    }
    return out;
  }
  function parseWorkbook(book) {
    var items = [], report = [];
    SPECS.forEach(function (spec) {
      var name = book.names.filter(function (n) { return spec.test.test(plain(n).toUpperCase().replace(/[’']/g, "'")); })[0];
      var list = name ? parseSheet(book.sheets[name], spec) : [];
      report.push({ sec: spec.sec, sheet: name || '', n: list.length });
      items = items.concat(list);
    });
    if (!items.length) throw new Error('Aucune liste de personnel reconnue dans ce classeur.');
    return { items: items, report: report };
  }

  // ---------- statistiques ----------
  var GRADE_ROWS = [];
  FONC.forEach(function (k) { GRADE_ROWS.push({ k: k, l: k }); });
  GRADE_ROWS.push({ tot: 'F', l: 'TOTAL FONCTIONNAIRES' });
  CONTR.forEach(function (k) { GRADE_ROWS.push({ k: k, l: CONTR_LABEL[k] || k }); });
  GRADE_ROWS.push({ tot: 'C', l: 'TOTAL CONTRACTUELS' });
  GRADE_ROWS.push({ k: 'MP/MC', l: 'MP / MC' });
  GRADE_ROWS.push({ tot: 'T', l: 'TOTAL GÉNÉRAL' });

  function grid(list) {
    var g = {}; GRADE_ROWS.forEach(function (r) { g[r.k || r.tot] = { M: 0, F: 0 }; });
    list.forEach(function (p) {
      var k = gradeKey(p.grade), s = sexOf(p); if (!k || !s) return;
      g[k][s]++;
      var t = FONC.indexOf(k) >= 0 ? 'F' : k === 'MP/MC' ? '' : 'C';
      if (t) g[t][s]++;
      g.T[s]++;
    });
    return g;
  }
  function hf(list) { var h = 0, f = 0; list.forEach(function (p) { var s = sexOf(p); if (s === 'M') h++; else if (s === 'F') f++; }); return { M: h, F: f }; }

  function stats(items) {
    function sec(s) { return items.filter(function (p) { return p.sec === s; }); }
    function grp(s, g) { return sec(s).filter(function (p) { return p.grp === g; }); }
    var ep = sec('EPP'), em = sec('EMP'), cal = sec('CAL'), pub = ep.concat(em);
    var blocks = [];
    blocks.push({ id: 'iaeb', title: 'A) Personnels administratifs', kind: 'grade', groups: [{ label: 'Personnels de l’IAEB', g: grid(sec('IAEB')) }] });
    blocks.push({ id: 'ep', title: 'B) Écoles du secteur public — Écoles primaires', kind: 'grade', groups: [
      { label: 'Francophones', g: grid(ep.filter(function (p) { return !p.bil; })) }, { label: 'Bilingues', g: grid(ep.filter(function (p) { return p.bil; })) }, { label: 'Totaux', g: grid(ep) }] });
    blocks.push({ id: 'em', title: 'B) Écoles du secteur public — Écoles maternelles', kind: 'grade', groups: [
      { label: 'Francophones', g: grid(em.filter(function (p) { return !p.bil; })) }, { label: 'Bilingues', g: grid(em.filter(function (p) { return p.bil; })) }, { label: 'Totaux', g: grid(em) }] });
    blocks.push({ id: 'pub', title: 'B) Totaux des écoles du secteur public (EP + EM)', kind: 'grade', groups: [{ label: 'Totaux', g: grid(pub) }] });
    var cp = ['CAF', 'CEBNF', 'CPLN'].map(function (c) { return { label: c, g: grid(cal.filter(function (p) { return p.grp === c; })) }; });
    cp.push({ label: 'Totaux', g: grid(cal.filter(function (p) { return p.grp !== 'Communautaire'; })) });
    blocks.push({ id: 'cp', title: 'B) Les centres publics', kind: 'grade', groups: cp });
    function simple(id, title, rows) { blocks.push({ id: id, title: title, kind: 'simple', rows: rows.map(function (r) { var x = hf(r.list); return { label: r.label, M: x.M, F: x.F }; }) }); }
    var emvRows = GRP_PRIVE.map(function (g) { return { label: 'Privées ' + g.toLowerCase() + 's', list: grp('EMV', g) }; });
    simple('emv', 'C) Les écoles maternelles privées', emvRows);
    simple('cpc', 'D) Les écoles maternelles informelles', [{ label: 'Centres préscolaires communautaires', list: sec('CPC') }]);
    simple('epv', 'E) Les écoles primaires privées', GRP_PRIVE.map(function (g) { return { label: 'Écoles privées ' + g.toLowerCase() + 's', list: grp('EPV', g) }; }));
    simple('epa', 'F) Les écoles primaires des parents', [{ label: 'Écoles des parents', list: sec('EPA') }]);
    simple('cal', 'G) Les centres d’alphabétisation fonctionnelle', [{ label: 'Centres d’alphabétisation communautaires', list: grp('CAL', 'Communautaire') }]);
    // lignes à zéro des groupes privés : on garde (l'utilisateur voit la ligne), sauf « protestantes » du primaire si vide
    blocks.forEach(function (b) { if (b.id === 'epv') b.rows = b.rows.filter(function (r) { return r.M + r.F > 0 || !/protestantes/.test(r.label); }); });
    blocks.forEach(function (b) { if (b.kind === 'simple') b.rows.forEach(function (r) { r.T = r.M + r.F; }); });
    return blocks;
  }

  // ---------- contrôles ----------
  function matValid(m) { var x = clean(m).replace(/[\s\-–]/g, '').toUpperCase(); return /\d{5,}/.test(x) ? x : ''; }
  function controls(items, now) {
    var Y = (now || new Date()).getFullYear(), out = [];
    function add(sev, cat, p, text) { out.push({ sev: sev, cat: cat, id: p ? p.id : '', text: text }); }
    function who(p) { return (p.nom || '(sans nom)') + ' — ' + (p.ecole || SEC_SHORT[p.sec]); }
    var mats = {};
    items.forEach(function (p) {
      if (!sexOf(p)) add('err', 'Sexe absent ou illisible', p, who(p));
      var k = gradeKey(p.grade);
      if (p.sec !== 'CPC' && !(p.sec === 'CAL' && p.grp === 'Communautaire')) {
        if (!clean(p.grade)) add('err', 'Grade absent', p, who(p));
        else if (!k) add('warn', 'Grade non reconnu (non compté)', p, who(p) + ' : « ' + p.grade + ' »');
      }
      var m = matValid(p.mat);
      if (m) (mats[m] = mats[m] || []).push(p);
      if (FONC.indexOf(k) >= 0) {
        if (!m) add('warn', 'Fonctionnaire sans matricule valide', p, who(p) + ' (' + p.grade + ')');
        var ye = yearOf(p.entree); if (ye >= 2018) add('warn', 'Grade de fonctionnaire à vérifier', p, who(p) + ' : ' + p.grade + ', entrée en ' + ye);
      }
      var yr = yearOf(p.retraite); if (yr && yr <= Y) add('info', 'Départ à la retraite ' + (yr < Y ? 'dépassé' : 'cette année'), p, who(p) + ' (' + yr + ')');
      if (!phones(p).length && p.sec !== 'CAL') add('info', 'Téléphone manquant', p, who(p));
    });
    Object.keys(mats).forEach(function (m) { if (mats[m].length > 1) mats[m].forEach(function (p) { add('err', 'Matricule en double', p, who(p) + ' — matricule ' + p.mat + ' (' + mats[m].length + ' fois)'); }); });
    // directeurs par école
    var schools = {};
    items.forEach(function (p) { if (['EPP', 'EMP', 'EPV', 'EMV', 'EPA'].indexOf(p.sec) < 0 || !p.ecole) return; var k = p.sec + '|' + p.ecole; (schools[k] = schools[k] || []).push(p); });
    Object.keys(schools).forEach(function (k) {
      var l = schools[k], d = l.filter(isDirector);
      if (!d.length) add('warn', 'École sans directeur', l[0], l[0].ecole + ' (' + l.length + ' agent' + (l.length > 1 ? 's' : '') + ')');
      else if (d.length > 1) d.forEach(function (p) { add('warn', 'École avec plusieurs directeurs', p, l[0].ecole + ' : ' + d.map(function (x) { return x.nom; }).join(' ; ')); });
    });
    var rank = { err: 0, warn: 1, info: 2 };
    return out.sort(function (a, b) { return rank[a.sev] - rank[b.sev] || (a.cat < b.cat ? -1 : a.cat > b.cat ? 1 : 0); });
  }

  function search(items, q, sec) {
    var s = plain(q).trim(), d = s.replace(/\D/g, '');
    return items.filter(function (p) {
      if (sec && p.sec !== sec) return false;
      if (!s) return true;
      return plain(p.nom).indexOf(s) >= 0 || plain(p.ecole).indexOf(s) >= 0 || plain(p.grade).indexOf(s) >= 0 || plain(p.fonction).indexOf(s) >= 0 || plain(p.classe).indexOf(s) >= 0 || plain(p.mat).indexOf(s) >= 0 || (d.length >= 3 && phones(p).some(function (t) { return t.indexOf(d) >= 0; }));
    });
  }
  function sortItems(items) {
    return items.slice().sort(function (a, b) {
      var s = SEC_ORDER.indexOf(a.sec) - SEC_ORDER.indexOf(b.sec); if (s) return s;
      var e = plain(a.ecole).localeCompare(plain(b.ecole)); if (e) return e;
      return (isDirector(b) ? 1 : 0) - (isDirector(a) ? 1 : 0) || plain(a.nom).localeCompare(plain(b.nom));
    });
  }

  return { SECTORS: SECTORS, SEC_SHORT: SEC_SHORT, SEC_ORDER: SEC_ORDER, GRP_PRIVE: GRP_PRIVE, FIELDS: FIELDS, FONC: FONC, CONTR: CONTR, CONTR_LABEL: CONTR_LABEL, GRADE_ROWS: GRADE_ROWS,
    clean: clean, plain: plain, fmtDate: fmtDate, norm: norm, phones: phones, gradeKey: gradeKey, sexOf: sexOf, isDirector: isDirector, isNiveau3: isNiveau3, levelsOf: levelsOf,
    parseWorkbook: parseWorkbook, stats: stats, controls: controls, search: search, sortItems: sortItems, yearOf: yearOf };
});
