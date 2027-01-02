/* Écoles : fiches par école (identification, effectifs, enseignants), import des classeurs
   « Annuaire statistique » et « Carte scolaire », synthèses, contrôles, alimentation du Rendement interne.
   Fonctionne dans le navigateur (window.EcolesCore) et dans Node (require). Aucune donnée n'est dans le code. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EcolesCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var COURS = ['SIL', 'CP', 'CEI', 'CEII', 'CMI', 'CMII'];
  var SECTIONS = ['PS', 'MS', 'GS'];
  var SECTION_LABEL = { PS: 'Petite section', MS: 'Moyenne section', GS: 'Grande section' };
  var AGES_EP = ['5', '6', '7', '8', '9', '10', '11', '11+'];
  var AGES_EM = ['-3', '3', '4', '5', '5+'];
  var FONC = ['PAENI', 'IPEG', 'IPEMP', 'IEG', 'IEMP', 'IAEG', 'MEPS', 'AE'];
  var XK = ['IC', 'IC1', 'IC2', 'IC3', 'IC4', 'IC5', 'R25', 'ICR1', 'ICR2', 'ICR3', 'R1000', 'ICR2019', 'ICR2020', 'ICR2021', 'ICR2022', 'ICR2023', 'ICR2024', 'ICR2025'];
  var XK_LABEL = { R25: 'R/25', R1000: 'R/1000' };
  var FONC_LABEL = { PAENI: 'PENI/PAENI', IPEG: 'IPEG', IPEMP: 'IPEMP', IEG: 'IEG', IEMP: 'IEMP', IAEG: 'IAEG', MEPS: 'MEPS', AE: 'A/E' };
  // sec : EPP, EPV, EPA, CAL (primaire et centres) · EMP, EMV, CPC (maternelle)
  var SEC_LABEL = { EPP: 'Primaire public', EPV: 'Primaire privé', EPA: 'École des parents', CAL: 'Centre d’alphabétisation', EMP: 'Maternelle publique', EMV: 'Maternelle privée', CPC: 'Centre préscolaire communautaire' };
  var SEC_ORDER = ['EPP', 'EPV', 'EPA', 'CAL', 'EMP', 'EMV', 'CPC'];
  var GRP_LABEL = { EPB: 'Bilingues', EPF: 'Francophones', Catholique: 'Catholiques', Protestante: 'Protestantes', Islamique: 'Islamiques', 'Laïque': 'Laïques', EPA: 'Écoles des parents', CAF: 'Centres d’alphabétisation formels', CEBNF: 'Éducation de base non formelle', CPLN: 'Langues nationales', CPC: 'Informelles (centres communautaires)' };
  // Sous-système du Rendement interne
  var RI_SUB = { fra: 'Francophones', ang: 'Anglophones', pri: 'Secteur privé', inf: 'Secteur informel' };
  var RI_CLASS = { SIL: 'SIL', CP: 'CP', CEI: 'CE1', CEII: 'CE2', CMI: 'CM1', CMII: 'CM2' };

  // ---------- utilitaires ----------
  function plain(s) { return String(s == null ? '' : s).replace(/\u00a0/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); }
  function clean(v) { return v == null ? '' : String(v).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(); }
  function num(v) { if (v == null || v === '') return null; var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
  function int(v) { var n = num(v); return n == null ? null : Math.round(n); }
  function sum(a) { var s = 0, any = false; a.forEach(function (x) { if (x != null && x !== '') { s += +x; any = true; } }); return any ? s : null; }
  function add(a, b) { return (a == null && b == null) ? null : (a || 0) + (b || 0); }
  var uid = 0;
  function newId() { uid++; return 'e' + Date.now().toString(36) + uid.toString(36) + Math.floor(Math.random() * 1296).toString(36); }

  var STOP = { EP: 1, EPF: 1, EPB: 1, EPP: 1, EM: 1, EMP: 1, EMF: 1, EMB: 1, ECOLE: 1, PUBLIQUE: 1, PRIMAIRE: 1, MATERNELLE: 1, DE: 1, DU: 1, LA: 1, LE: 1, DES: 1, D: 1, L: 1, ET: 1 };
  function tokens(s) {
    return plain(s).replace(/[^A-Z0-9+ ]+/g, ' ').split(/\s+/).filter(Boolean).map(function (t) { return t === 'BILINGUE' || t === 'BILINGUES' ? 'BIL' : t; }).filter(function (t) { return !STOP[t]; });
  }
  function tokOk(a, b) { return a === b || (a.length >= 1 && b.length >= 1 && (a.indexOf(b) === 0 || b.indexOf(a) === 0) && Math.min(a.length, b.length) >= 1); }
  function score(ta, tb) {
    if (!ta.length || !tb.length) return 0;
    var n = 0, used = {};
    ta.forEach(function (x) { for (var j = 0; j < tb.length; j++) if (!used[j] && tokOk(x, tb[j])) { used[j] = 1; n++; break; } });
    return (2 * n) / (ta.length + tb.length);
  }

  // Associe les lignes d'une feuille (liste {name,...}) aux écoles maîtres (même groupe) : nom puis jeu de mots puis ordre.
  function matchGroup(masters, rows) {
    var res = new Array(masters.length), usedRow = {}, k, i;
    var mt = masters.map(function (m) { return tokens(m.nom); }), rt = rows.map(function (r) { return tokens(r.name); });
    var pairs = [];
    for (i = 0; i < masters.length; i++) for (k = 0; k < rows.length; k++) { var sc = score(mt[i], rt[k]); if (sc >= 0.6) pairs.push([sc, i, k]); }
    pairs.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1] || a[2] - b[2]; });
    pairs.forEach(function (p) { if (!res[p[1]] && !usedRow[p[2]]) { res[p[1]] = rows[p[2]]; usedRow[p[2]] = 1; } });
    var freeM = [], freeR = [];
    masters.forEach(function (m, idx) { if (!res[idx]) freeM.push(idx); });
    rows.forEach(function (r, idx) { if (!usedRow[idx]) freeR.push(idx); });
    if (freeM.length && freeM.length === freeR.length) freeM.forEach(function (idx, j) { res[idx] = rows[freeR[j]]; });
    return res;
  }

  // ---------- lecture des feuilles de l'annuaire statistique ----------
  function titleGrp(t, niv) {
    var p = plain(t).replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
    if (!/^LES (ECOLES|CENTRES)/.test(p)) return undefined;
    if (/BILINGUE/.test(p)) return 'EPB';
    if (/FRANCOPHONE/.test(p)) return 'EPF';
    if (/CATHOLIQ/.test(p)) return 'Catholique';
    if (/PROTESTANT/.test(p)) return 'Protestante';
    if (/ISLAMIQ/.test(p)) return 'Islamique';
    if (/LAIC/.test(p)) return 'Laïque';
    if (/PARENTS/.test(p)) return 'EPA';
    if (/ALPHABETISATION/.test(p)) return 'CAF';
    if (/EDUCATION DE BASE/.test(p)) return 'CEBNF';
    if (/PROMOTION/.test(p)) return 'CPLN';
    if (/INFORMELLE/.test(p)) return niv === 'EM' ? 'CPC' : null;
    return null; // « LES ECOLES PRIMAIRES PUBLIQUES », « PRIVEES »…
  }
  // → { grp: [ {name, r: ligne} ] } (l'ordre du classeur est conservé)
  function readSheet(rows, niv, nameCol, firstRow) {
    var out = {}, cur = null;
    for (var i = firstRow; i < rows.length; i++) {
      var r = rows[i] || [], nm = clean(r[nameCol]);
      if (!nm) continue;
      var g = titleGrp(nm, niv);
      if (g !== undefined) { cur = g; continue; }
      if (/^(\d\s*-\s*)?TOTAL/i.test(plain(nm).trim())) { cur = null; continue; }
      if (!cur) continue;
      (out[cur] = out[cur] || []).push({ name: nm, r: r });
    }
    return out;
  }
  function secOf(niv, grp) {
    if (niv === 'EP') return grp === 'EPB' || grp === 'EPF' ? 'EPP' : grp === 'EPA' ? 'EPA' : grp === 'CAF' || grp === 'CEBNF' || grp === 'CPLN' ? 'CAL' : 'EPV';
    return grp === 'CPC' ? 'CPC' : grp === 'EPB' || grp === 'EPF' ? 'EMP' : 'EMV';
  }
  function subOf(sec, grp) { return sec === 'EPP' ? (grp === 'EPB' ? 'ang' : 'fra') : sec === 'EPV' ? 'pri' : sec === 'EPA' || sec === 'CAL' ? 'inf' : ''; }

  var SHEETS = {
    EP: { ident: 'Identification EP', ens: 'Personnels enseignants EP', nat: 'Effectifs par nation et sexe EP', cours: 'Effectifs par cours et sexe EP', age: 'Effectifs par âge et sexe EP' },
    EM: { ident: 'Identification des écoles EM', ens: 'Personnel enseignant EM', nat: 'Effectifs par national. et sexe', sect: 'Effectif par section et sexe EM', age: 'Effectifs par âge et sexe EM' }
  };

  function emptySchool(niv, grp, nom) {
    var sec = secOf(niv, grp);
    return { id: newId(), niv: niv, sec: sec, grp: grp, nom: nom, code: '', sub: subOf(sec, grp), ouv: '', zone: '', statut: '', nature: '',
      salles: { dur: null, sd: null, mp: null, t: null }, cloture: '', eau: { robinet: false, puits: false, forage: false }, toil: null, dist: null, tb: null, places: null,
      cours: {}, sect: {}, nat: { cg: null, cf: null, ng: null, nf: null, rg: null, rf: null }, age: { g: [], f: [] }, pres: {},
      ens: { fonc: {}, x: {}, ic: null, icr: null, mp: null, g: null }, equip: { biblio: null, cantine: null, infirm: null, cmm: null, jeux: null }, ss: grp === 'EPB' ? 'A' : 'F', carte: null, tel: '' };
  }
  function norm(o) {
    var s = emptySchool(o && o.niv === 'EM' ? 'EM' : 'EP', o && o.grp || '', o && o.nom || '');
    if (!o) return s;
    Object.keys(s).forEach(function (k) { if (o[k] !== undefined && o[k] !== null) s[k] = o[k]; });
    s.niv = o.niv === 'EM' ? 'EM' : 'EP';
    if (!s.id) s.id = newId();
    ['salles', 'eau', 'nat', 'age', 'cours', 'sect', 'pres', 'ens'].forEach(function (k) { if (typeof s[k] !== 'object' || s[k] === null) s[k] = emptySchool('EP', '', '')[k]; });
    if (!s.ens.fonc) s.ens.fonc = {};
    if (typeof s.equip !== 'object' || !s.equip) s.equip = emptySchool('EP', '', '').equip;
    if (s.ss !== 'A') s.ss = 'F';
    fixEns(s.ens);
    if (!Array.isArray(s.age.g)) s.age.g = []; if (!Array.isArray(s.age.f)) s.age.f = [];
    return s;
  }

  // x = détail des contractuels ; ic / icr en sont déduits (anciennes données : tout dans IC et ICR1)
  function fixEns(e) {
    var hasX = e.x && Object.keys(e.x).some(function (k) { return e.x[k] != null; });
    if (!hasX && (e.ic != null || e.icr != null)) { e.x = {}; if (e.ic != null) e.x.IC = e.ic; if (e.icr != null) e.x.ICR1 = e.icr; hasX = true; }
    if (!e.x) e.x = {};
    if (hasX) {
      var ic = [], icr = [];
      XK.forEach(function (k) { (/^IC\d?$/.test(k) ? ic : icr).push(e.x[k] == null || e.x[k] === '' ? null : +e.x[k]); });
      e.ic = sum(ic); e.icr = sum(icr);
    }
  }
  function ensHF(s) {
    var g = s.ens && s.ens.g; if (!g) return null;
    var h = 0, f = 0; Object.keys(g).forEach(function (k) { h += g[k].h || 0; f += g[k].f || 0; });
    return { h: h, f: f };
  }
  function fillFromSheets(s, niv, rowsBy) {
    var id = rowsBy.ident, t;
    if (id) {
      var r = id.r;
      s.ouv = clean(r[1]); s.zone = num(r[2]) === 1 ? 'U' : num(r[3]) === 1 ? 'R' : '';
      s.statut = num(r[4]) === 1 ? 'Ecoc' : num(r[5]) === 1 ? 'Econc' : num(r[6]) === 1 ? 'Encf' : '';
      s.nature = num(r[7]) === 1 ? 'CC' : num(r[8]) === 1 ? 'CI' : '';
      s.salles = { dur: int(r[9]), sd: int(r[10]), mp: int(r[11]), t: int(r[12]) };
      s.cloture = num(r[13]) === 1 ? 'OUI' : num(r[14]) === 1 ? 'NON' : '';
      s.eau = { robinet: num(r[15]) === 1, puits: num(r[16]) === 1, forage: num(r[17]) === 1 };
      s.toil = int(r[18]); s.dist = num(r[21]); s.tb = int(r[22]); s.places = int(r[23]);
      s.effId = int(r[20]);
    }
    if (rowsBy.cours) COURS.forEach(function (c, i) { var r = rowsBy.cours.r; s.cours[c] = { g: int(r[1 + 3 * i]), f: int(r[2 + 3 * i]) }; });
    if (rowsBy.sect) SECTIONS.forEach(function (c, i) { var r = rowsBy.sect.r; s.sect[c] = { g: int(r[1 + 3 * i]), f: int(r[2 + 3 * i]) }; });
    if (rowsBy.nat) {
      var o = niv === 'EP' ? 1 : 0, q = rowsBy.nat.r;
      s.nat = { cg: int(q[1 + o]), cf: int(q[2 + o]), ng: int(q[4 + o]), nf: int(q[5 + o]), rg: int(q[10 + o]), rf: int(q[11 + o]) };
    }
    if (rowsBy.age) {
      var n = niv === 'EP' ? 8 : 5, a = rowsBy.age.r;
      s.age = { g: [], f: [] };
      for (t = 0; t < n; t++) { s.age.g.push(int(a[1 + t])); s.age.f.push(int(a[2 + n + t])); }
    }
    if (rowsBy.ens) {
      var e = rowsBy.ens.r, fo = {};
      FONC.forEach(function (k, i) { fo[k] = int(e[1 + i]); });
      var last = niv === 'EP' ? 27 : 26, x = {}; // last = première colonne « Total contractuels »
      range(10, last - 1).forEach(function (i) { x[XK[i - 10]] = int(e[i]); });
      s.ens = { fonc: fo, x: x, mp: int(e[niv === 'EP' ? 29 : 28]), g: null }; fixEns(s.ens);
    }
  }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; }

  function parseAnnuaire(book) {
    var items = [], report = { ecoles: 0, sansEffectif: [], sansEns: [], manquants: [] };
    ['EP', 'EM'].forEach(function (niv) {
      var sp = SHEETS[niv];
      if (!book.sheets[sp.ident]) { report.manquants.push(sp.ident); return; }
      var G = {};
      var sh = {
        ident: readSheet(book.sheets[sp.ident], niv, 0, 4),
        ens: book.sheets[sp.ens] ? readSheet(book.sheets[sp.ens], niv, 0, 4) : {},
        nat: book.sheets[sp.nat] ? readSheet(book.sheets[sp.nat], niv, niv === 'EP' ? 1 : 0, 4) : {},
        age: book.sheets[sp.age] ? readSheet(book.sheets[sp.age], niv, 0, 4) : {}
      };
      if (sp.cours) sh.cours = book.sheets[sp.cours] ? readSheet(book.sheets[sp.cours], niv, 0, 4) : {};
      if (sp.sect) sh.sect = book.sheets[sp.sect] ? readSheet(book.sheets[sp.sect], niv, 0, 4) : {};
      Object.keys(sh.ident).forEach(function (grp) {
        var master = sh.ident[grp].map(function (x) { var s = emptySchool(niv, grp, x.name); return s; });
        var matched = {};
        Object.keys(sh).forEach(function (k) {
          if (k === 'ident') { matched.ident = sh.ident[grp]; return; }
          matched[k] = matchGroup(master, sh[k][grp] || []);
        });
        master.forEach(function (s, i) {
          var by = {}; Object.keys(matched).forEach(function (k) { by[k] = k === 'ident' ? matched.ident[i] : matched[k][i]; });
          fillFromSheets(s, niv, by);
          if (!by.cours && !by.sect) report.sansEffectif.push(s.nom);
          if (!by.ens) report.sansEns.push(s.nom);
          items.push(s);
        });
      });
    });
    report.ecoles = items.length;
    return { items: items, report: report };
  }

  // ---------- carte scolaire : date de création et effectif par école (pour contrôle) ----------
  function parseCarte(book) {
    var name = null;
    (book.names || []).forEach(function (n) { if (!name && /^Identification des (é|e)coles/i.test(n.trim())) name = n; });
    if (!name) return null;
    var rows = book.sheets[name], out = [], niv = 'EM';
    for (var i = 4; i < rows.length; i++) {
      var r = rows[i] || [], a = plain(r[0]), b = clean(r[1]);
      if (a && /MATERNELLE|PRESCOLAIRE/.test(a)) niv = 'EM'; else if (a && /PRIMAIRE|ALPHABET|EDUCATION DE BASE|PARENTS|LANGUES NAT/.test(a)) niv = 'EP';
      if (!b || /^TOTAL/.test(plain(b))) continue;
      var g = int(r[5]), f = int(r[6]);
      if (g == null && f == null) continue;
      out.push({ nom: b, niv: niv, date: clean(r[2]), salles: int(r[4]), g: g, f: f });
    }
    return out;
  }
  function applyCarte(items, rows) {
    var ok = 0, non = [];
    ['EP', 'EM'].forEach(function (niv) {
      var ms = items.filter(function (s) { return s.niv === niv; }), rs = rows.filter(function (r) { return r.niv === niv; }).map(function (r) { return { name: r.nom, r: r }; });
      var m = matchGroup(ms, rs), used = {};
      ms.forEach(function (s, i) { if (m[i]) { s.carte = { g: m[i].r.g, f: m[i].r.f, salles: m[i].r.salles }; if (!s.ouv && m[i].r.date) s.ouv = m[i].r.date; ok++; } else s.carte = null; });
    });
    items.forEach(function (s) { if (!s.carte) non.push(s.nom); });
    return { ok: ok, sans: non };
  }

  // ---------- totaux par école ----------
  function effCours(s) {
    var g = 0, f = 0, any = false, keys = s.niv === 'EM' ? SECTIONS : COURS, src = s.niv === 'EM' ? s.sect : s.cours;
    keys.forEach(function (k) { var x = src[k]; if (x && (x.g != null || x.f != null)) { any = true; g += x.g || 0; f += x.f || 0; } });
    return any ? { g: g, f: f, t: g + f } : { g: null, f: null, t: null };
  }
  function presTot(s) {
    var g = 0, f = 0, any = false;
    COURS.forEach(function (k) { var x = s.pres && s.pres[k]; if (x && (x.g != null || x.f != null)) { any = true; g += x.g || 0; f += x.f || 0; } });
    return any ? { g: g, f: f, t: g + f } : null;
  }
  function ensTot(s) {
    var e = s.ens || {}, fo = sum(FONC.map(function (k) { return e.fonc && e.fonc[k]; }));
    var t = sum([fo, e.ic, e.icr, e.mp]);
    return { fonc: fo, cont: sum([e.ic, e.icr]), mp: e.mp, total: t };
  }
  function salleTot(s) { return sum([s.salles.dur, s.salles.sd, s.salles.mp, s.salles.t]); }

  // ---------- alimentation depuis le Personnel ----------
  function persKey(P, p) { return plainName(p.ecole); }
  function plainName(s) { return tokens(s).join(' '); }
  // Met à jour l'effectif des enseignants de chaque école à partir de la mise en place du personnel.
  function ensFromPers(items, people, P) {
    var bySec = {};
    people.forEach(function (p) { (bySec[p.sec] = bySec[p.sec] || []).push(p); });
    var res = { maj: 0, sans: [] };
    ['EPP', 'EPV', 'EPA', 'CAL', 'EMP', 'EMV', 'CPC'].forEach(function (sec) {
      var schools = items.filter(function (s) { return s.sec === sec; }), ppl = (bySec[sec] || []);
      if (!schools.length) return;
      var groups = {}, names = [];
      ppl.forEach(function (p) { var k = p.ecole || ''; if (!groups[k]) { groups[k] = []; names.push(k); } groups[k].push(p); });
      var m = matchGroup(schools, names.map(function (n) { return { name: n, list: groups[n] }; }));
      schools.forEach(function (s, i) {
        if (!m[i]) { res.sans.push(s.nom); return; }
        var fo = {}, x = {}, g = {}, mp = 0;
        FONC.forEach(function (k) { fo[k] = 0; }); XK.forEach(function (k) { x[k] = 0; });
        function cnt(key, p) { var sx = P.sexOf(p), o = g[key] = g[key] || { h: 0, f: 0 }; if (sx === 'M') o.h++; else if (sx === 'F') o.f++; }
        m[i].list.forEach(function (p) {
          var k = P.gradeKey(p.grade); if (!k) return;
          var raw = String(p.grade || '').toUpperCase().replace(/[\s.;:,]/g, ''), lk = k === 'PENI' ? 'PAENI' : k;
          if (FONC.indexOf(lk) >= 0) { fo[lk]++; cnt(lk, p); }
          else if (k === 'MP/MC') { mp++; cnt('MP', p); }
          else {
            var xk = k === 'IC0-5' ? (raw === 'IC0' ? 'IC' : raw) : k === 'IC25' ? 'R25' : k === 'IC1000' ? 'R1000' : /^ICR(19|20|21|22|23|24|25)$/.test(k) ? 'ICR20' + k.slice(3) : k;
            if (x[xk] == null) return; x[xk]++; cnt(xk, p);
          }
        });
        s.ens = { fonc: fo, x: x, mp: mp, g: g }; fixEns(s.ens); res.maj++;
      });
    });
    return res;
  }

  // ---------- synthèses ----------
  var GROUPS = [
    { id: 'EPB', label: 'Primaires bilingues', f: function (s) { return s.niv === 'EP' && s.grp === 'EPB'; } },
    { id: 'EPF', label: 'Primaires francophones', f: function (s) { return s.niv === 'EP' && s.grp === 'EPF'; } },
    { id: 'PUB', label: 'TOTAL PUBLIC', tot: ['EPB', 'EPF'] },
    { id: 'Catholique', label: 'Privées catholiques', f: function (s) { return s.niv === 'EP' && s.sec === 'EPV' && s.grp === 'Catholique'; } },
    { id: 'Protestante', label: 'Privées protestantes', f: function (s) { return s.niv === 'EP' && s.sec === 'EPV' && s.grp === 'Protestante'; } },
    { id: 'Islamique', label: 'Privées islamiques', f: function (s) { return s.niv === 'EP' && s.sec === 'EPV' && s.grp === 'Islamique'; } },
    { id: 'Laïque', label: 'Privées laïques', f: function (s) { return s.niv === 'EP' && s.sec === 'EPV' && s.grp === 'Laïque'; } },
    { id: 'PRI', label: 'TOTAL PRIVÉ', tot: ['Catholique', 'Protestante', 'Islamique', 'Laïque'] },
    { id: 'EPA', label: 'Écoles des parents', f: function (s) { return s.niv === 'EP' && s.sec === 'EPA'; } },
    { id: 'CAF', label: 'Centres d’alphabétisation formels', f: function (s) { return s.niv === 'EP' && s.grp === 'CAF'; } },
    { id: 'CEBNF', label: 'Éducation de base non formelle', f: function (s) { return s.niv === 'EP' && s.grp === 'CEBNF'; } },
    { id: 'CPLN', label: 'Langues nationales', f: function (s) { return s.niv === 'EP' && s.grp === 'CPLN'; } },
    { id: 'INF', label: 'TOTAL INFORMEL', tot: ['EPA', 'CAF', 'CEBNF', 'CPLN'] },
    { id: 'TOT', label: 'TOTAL GÉNÉRAL PRIMAIRE', tot: ['PUB', 'PRI', 'INF'] }
  ];
  var GROUPS_EM = [
    { id: 'MB', label: 'Maternelles bilingues', f: function (s) { return s.niv === 'EM' && s.grp === 'EPB'; } },
    { id: 'MF', label: 'Maternelles francophones', f: function (s) { return s.niv === 'EM' && s.grp === 'EPF'; } },
    { id: 'MPUB', label: 'TOTAL PUBLIC', tot: ['MB', 'MF'] },
    { id: 'MCath', label: 'Privées catholiques', f: function (s) { return s.niv === 'EM' && s.sec === 'EMV' && s.grp === 'Catholique'; } },
    { id: 'MProt', label: 'Privées protestantes', f: function (s) { return s.niv === 'EM' && s.sec === 'EMV' && s.grp === 'Protestante'; } },
    { id: 'MIsl', label: 'Privées islamiques', f: function (s) { return s.niv === 'EM' && s.sec === 'EMV' && s.grp === 'Islamique'; } },
    { id: 'MLaic', label: 'Privées laïques', f: function (s) { return s.niv === 'EM' && s.sec === 'EMV' && s.grp === 'Laïque'; } },
    { id: 'MPRI', label: 'TOTAL PRIVÉ', tot: ['MCath', 'MProt', 'MIsl', 'MLaic'] },
    { id: 'MINF', label: 'Informelles (centres communautaires)', f: function (s) { return s.niv === 'EM' && s.sec === 'CPC'; } },
    { id: 'MTOT', label: 'TOTAL GÉNÉRAL MATERNELLE', tot: ['MPUB', 'MPRI', 'MINF'] }
  ];
  function zero() { return { eh: 0, ef_: 0, hfN: 0, biblio: 0, cantine: 0, infirm: 0, cmm: 0, jeux: 0, lat: 0, sal: 0, n: 0, g: 0, f: 0, sg: {}, dur: 0, sd: 0, mp: 0, t: 0, cl: 0, eau: 0, toil: 0, fonc: 0, cont: 0, mpmc: 0, ens: 0, red: 0, pg: 0, pf: 0, cg: 0, cf: 0, ng: 0, nf: 0, ic: 0, icr: 0, foncBy: {} , cours: {}, ages: { g: [], f: [] } }; }
  function accum(a, s) {
    a.n++;
    var e = effCours(s); a.g += e.g || 0; a.f += e.f || 0;
    var src = s.niv === 'EM' ? s.sect : s.cours, keys = s.niv === 'EM' ? SECTIONS : COURS;
    keys.forEach(function (k) { var x = src[k] || {}; var c = a.cours[k] = a.cours[k] || { g: 0, f: 0 }; c.g += x.g || 0; c.f += x.f || 0; });
    ['dur', 'sd', 'mp', 't'].forEach(function (k) { a[k] += s.salles[k] || 0; });
    if (s.cloture === 'OUI') a.cl++;
    if (s.eau && (s.eau.robinet || s.eau.puits || s.eau.forage)) a.eau++;
    if (s.toil) a.toil++;
    var et = ensTot(s); a.fonc += et.fonc || 0; a.cont += et.cont || 0; a.mpmc += et.mp || 0; a.ens += et.total || 0;
    a.ic += s.ens.ic || 0; a.icr += s.ens.icr || 0;
    FONC.forEach(function (k) { a.foncBy[k] = (a.foncBy[k] || 0) + ((s.ens.fonc && s.ens.fonc[k]) || 0); });
    var hf = ensHF(s); if (hf) { a.eh += hf.h; a.ef_ += hf.f; a.hfN++; }
    ['biblio', 'cantine', 'infirm', 'cmm', 'jeux'].forEach(function (k) { a[k] += (s.equip && s.equip[k]) || 0; });
    a.lat += s.toil || 0; a.sal += salleTot(s) || 0;
    a.cg += s.nat.cg || 0; a.cf += s.nat.cf || 0; a.ng += s.nat.ng || 0; a.nf += s.nat.nf || 0; a.red += (s.nat.rg || 0) + (s.nat.rf || 0);
    var n = s.niv === 'EM' ? 5 : 8;
    for (var i = 0; i < n; i++) { a.ages.g[i] = (a.ages.g[i] || 0) + ((s.age.g && s.age.g[i]) || 0); a.ages.f[i] = (a.ages.f[i] || 0) + ((s.age.f && s.age.f[i]) || 0); }
  }
  function merge(a, b) {
    var r = zero();
    [a, b].forEach(function (x) {
      ['eh', 'ef_', 'hfN', 'biblio', 'cantine', 'infirm', 'cmm', 'jeux', 'lat', 'sal', 'n', 'g', 'f', 'dur', 'sd', 'mp', 't', 'cl', 'eau', 'toil', 'fonc', 'cont', 'mpmc', 'ens', 'red', 'ic', 'icr', 'cg', 'cf', 'ng', 'nf'].forEach(function (k) { r[k] += x[k] || 0; });
      Object.keys(x.cours).forEach(function (k) { var c = r.cours[k] = r.cours[k] || { g: 0, f: 0 }; c.g += x.cours[k].g; c.f += x.cours[k].f; });
      Object.keys(x.foncBy).forEach(function (k) { r.foncBy[k] = (r.foncBy[k] || 0) + x.foncBy[k]; });
      ['g', 'f'].forEach(function (sx) { x.ages[sx].forEach(function (v, i) { r.ages[sx][i] = (r.ages[sx][i] || 0) + (v || 0); }); });
    });
    return r;
  }
  // → [ {id,label,total:bool,v:{…}} ]
  function synth(items, niv) {
    var defs = niv === 'EM' ? GROUPS_EM : GROUPS, out = [], by = {};
    defs.forEach(function (d) {
      var v;
      if (d.f) { v = zero(); items.forEach(function (s) { if (d.f(s)) accum(v, s); }); }
      else { v = zero(); d.tot.forEach(function (id) { v = merge(v, by[id]); }); }
      by[d.id] = v; out.push({ id: d.id, label: d.label, total: !d.f, v: v });
    });
    return out;
  }

  // ---------- contrôles ----------
  function controls(items) {
    var out = [];
    function add_(sev, s, msg) { out.push({ sev: sev, id: s.id, ecole: s.nom, sec: s.sec, msg: msg }); }
    items.forEach(function (s) {
      var e = effCours(s), ids = s.effId, nat = add(s.nat.cg, s.nat.cf), ens = add(s.nat.cg != null ? add(s.nat.cg, s.nat.ng) : null, null);
      if (e.t == null) { if (s.sec !== 'CAL' || true) add_('warn', s, 'Aucun effectif par ' + (s.niv === 'EM' ? 'section' : 'cours') + ' saisi'); }
      else {
        var tn = sum([s.nat.cg, s.nat.cf, s.nat.ng, s.nat.nf]);
        if (tn != null && tn !== e.t) add_('warn', s, 'Effectif par nationalité (' + tn + ') ≠ effectif par ' + (s.niv === 'EM' ? 'section' : 'cours') + ' (' + e.t + ')');
        var ag = sum((s.age.g || []).concat(s.age.f || []));
        if (ag != null && ag !== e.t) add_('warn', s, 'Effectif par âge (' + ag + ') ≠ effectif par ' + (s.niv === 'EM' ? 'section' : 'cours') + ' (' + e.t + ')');
        if (ids != null && ids !== e.t) add_('warn', s, 'Effectif de l’identification (' + ids + ') ≠ effectif par ' + (s.niv === 'EM' ? 'section' : 'cours') + ' (' + e.t + ')');
        if (s.carte && s.carte.g != null && (s.carte.g + (s.carte.f || 0)) !== e.t) add_('warn', s, 'Carte scolaire : ' + (s.carte.g + (s.carte.f || 0)) + ' élèves, fiche : ' + e.t);
        var red = (s.nat.rg || 0) + (s.nat.rf || 0); if (red > e.t) add_('err', s, 'Redoublants (' + red + ') supérieurs à l’effectif');
      }
      var p = presTot(s);
      if (p && e.t != null) COURS.forEach(function (k) {
        var a = s.pres[k], b = s.cours[k]; if (!a || !b) return;
        if ((a.g || 0) > (b.g || 0) || (a.f || 0) > (b.f || 0)) add_('err', s, 'Présents supérieurs aux inscrits en ' + RI_CLASS[k]);
      });
      var et = ensTot(s);
      if (s.niv === 'EP' && s.sec === 'EPP' && !et.total) add_('warn', s, 'Aucun enseignant renseigné');
      var st = salleTot(s); if (s.niv === 'EP' && e.t && st === 0) add_('warn', s, 'Aucune salle de classe déclarée');
      if (st && e.t && e.t / st > 120) add_('warn', s, 'Plus de 120 élèves par salle (' + Math.round(e.t / st) + ')');
    });
    return out;
  }

  // ---------- alimentation du Rendement interne ----------
  // → { eff: { fra: {SIL:{eg,ef,pg,pf},…}, … }, nb: {sub: n}, presents: {sub: bool} }
  function riEff(items) {
    var eff = {}, nb = {}, hasP = {};
    Object.keys(RI_SUB).forEach(function (sub) {
      eff[sub] = {}; nb[sub] = 0; hasP[sub] = false;
      COURS.forEach(function (c) { eff[sub][RI_CLASS[c]] = { eg: null, ef: null, pg: null, pf: null }; });
    });
    items.forEach(function (s) {
      if (s.niv !== 'EP' || !s.sub || !eff[s.sub]) return;
      var e = effCours(s); if (e.t == null) return;
      nb[s.sub]++;
      var pp = presTot(s); if (pp) hasP[s.sub] = true;
      COURS.forEach(function (c) {
        var o = eff[s.sub][RI_CLASS[c]], x = s.cours[c] || {}, p = (s.pres && s.pres[c]) || {};
        if (x.g != null || x.f != null) { o.eg = (o.eg || 0) + (x.g || 0); o.ef = (o.ef || 0) + (x.f || 0); }
        if (p.g != null || p.f != null) { o.pg = (o.pg || 0) + (p.g || 0); o.pf = (o.pf || 0) + (p.f || 0); }
      });
    });
    Object.keys(eff).forEach(function (sub) {
      COURS.forEach(function (c) { var o = eff[sub][RI_CLASS[c]]; if (nb[sub]) { o.eg = o.eg || 0; o.ef = o.ef || 0; } if (hasP[sub]) { o.pg = o.pg || 0; o.pf = o.pf || 0; } });
    });
    return { eff: eff, nb: nb, presents: hasP };
  }

  // Passage à l'année suivante : les élèves avancent d'une classe (SIL→CP→CE1…), CM2 et nouveaux inscrits à saisir.
  function nextYear(items) {
    items.forEach(function (s) {
      s.pres = {};
      if (s.niv === 'EP') {
        var old = s.cours, n = {}, i;
        for (i = COURS.length - 1; i >= 1; i--) n[COURS[i]] = old[COURS[i - 1]] ? { g: old[COURS[i - 1]].g, f: old[COURS[i - 1]].f } : { g: null, f: null };
        n.SIL = { g: null, f: null }; s.cours = n;
      } else { var o = s.sect; s.sect = { PS: { g: null, f: null }, MS: o.PS || { g: null, f: null }, GS: o.MS || { g: null, f: null } }; }
      s.nat = { cg: null, cf: null, ng: null, nf: null, rg: null, rf: null }; s.age = { g: [], f: [] }; s.effId = null; s.carte = null;
    });
  }

  return { COURS: COURS, SECTIONS: SECTIONS, SECTION_LABEL: SECTION_LABEL, AGES_EP: AGES_EP, AGES_EM: AGES_EM, FONC: FONC, FONC_LABEL: FONC_LABEL, SEC_LABEL: SEC_LABEL, SEC_ORDER: SEC_ORDER, GRP_LABEL: GRP_LABEL, RI_SUB: RI_SUB, RI_CLASS: RI_CLASS,
    XK: XK, XK_LABEL: XK_LABEL, ensHF: ensHF, fixEns: fixEns, zero: zero, accum: accum, merge: merge, plain: plain, tokens: tokens, norm: norm, emptySchool: emptySchool, parseAnnuaire: parseAnnuaire, parseCarte: parseCarte, applyCarte: applyCarte, matchGroup: matchGroup,
    effCours: effCours, presTot: presTot, ensTot: ensTot, salleTot: salleTot, ensFromPers: ensFromPers, synth: synth, controls: controls, riEff: riEff, nextYear: nextYear, secOf: secOf, subOf: subOf, newId: newId };
});
