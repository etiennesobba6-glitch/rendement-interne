/* Rendement interne — modèle du rapport (indépendant du format de sortie).
   Les rendus HTML (aperçu/PDF) et Word partent tous deux de ce modèle. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'), require('./observations.js'));
  else root.RIReport = factory(root.RI, root.RIObs);
})(typeof self !== 'undefined' ? self : this, function (RI, Obs) {
  'use strict';

  function rowCells(label, r) {
    return [label].concat(r.eff.map(RI.fmtN), r.pres.map(RI.fmtN), r.adm.map(RI.fmtN), r.pct.map(RI.fmtP));
  }

  function tableModel(d, sub, k) {
    var t = RI.getTable(d, sub, k);
    var rows = t.rows.map(function (r) { return { cells: rowCells(r.cls.label, r), total: false }; });
    rows.push({ cells: rowCells('TOTAL', t.total), total: true });
    return { title: t.sub.title, kind: t.sub.input ? 'input' : (sub === 'iaeb' ? 'iaeb' : 'derived'), rows: rows };
  }

  function lines(text) {
    return String(text || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function buildReport(d) {
    var h = d.header, tr = RI.TRIMESTRES[h.trimestre];
    var rep = {
      cover: {
        lines: h.lines.filter(function (l) { return l.fr || l.en; }),
        titre1: h.titre1, titre2: h.titre2, titreEn: h.titreEn,
        annee: h.annee, trFr: tr.fr, trEn: tr.en,
        iaeb: h.iaeb, lieu: h.lieu, date: h.date, logo: h.logo
      },
      footer: 'Rapport de rendement interne · ' + tr.low + ' ' + h.annee + ' · IAEB ' + h.iaeb,
      competences: [],
      synthese: null
    };

    RI.COMPETENCES.forEach(function (c) {
      var A = ['fra', 'ang', 'pub'].map(function (s) { return tableModel(d, s, c.id); });
      var B = ['pri', 'inf', 'iaeb'].map(function (s) { return tableModel(d, s, c.id); });
      rep.competences.push({
        id: c.id, title: c.title,
        pages: [{ tables: A, obs: null }, { tables: B, obs: lines(Obs.obsText(d, c.id)) }]
      });
    });

    var rows = RI.COMPETENCES.map(function (c) {
      var t = RI.getTable(d, 'iaeb', c.id);
      var cells = rowCells(c.title.replace('Compétence ', 'Comp. '), t.total);
      return { cells: cells, total: false };
    });
    var st = Obs.synthText(d);
    rep.synthese = {
      rows: rows,
      intro: st.intro, forts: lines(st.forts), defis: lines(st.defis), conclusion: st.conclusion,
      lieu: h.lieu, date: h.date, signataire: h.signataire
    };
    return rep;
  }

  return { buildReport: buildReport };
});
