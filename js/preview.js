/* Rendement interne — aperçu HTML du rapport (même modèle que l'export Word).
   Sert aussi à l'impression / enregistrement en PDF depuis le navigateur. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.RIPreview = factory(root.RI);
})(typeof self !== 'undefined' ? self : this, function (RI) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  function cover(c) {
    var side = function (key) {
      var items = c.lines.map(function (l) { return l[key]; }).filter(Boolean);
      return items.map(function (t, i) { return '<div class="hl">' + esc(t) + '</div>' + (i < items.length - 1 ? '<div class="hs">*************</div>' : ''); }).join('');
    };
    return '<section class="rp-page rp-cover">' +
      '<div class="tri"><i></i><i></i><i></i></div>' +
      '<div class="cv-head"><div class="cv-side">' + side('fr') + '</div>' +
      '<div class="cv-logo">' + (c.logo ? '<img alt="" src="' + c.logo + '">' : '') + '</div>' +
      '<div class="cv-side">' + side('en') + '</div></div>' +
      '<div class="cv-title">' +
        '<div class="cv-tl"><div class="t1">' + esc(c.titre1) + '</div><div class="t2">' + esc(c.titre2) + '</div>' +
        '<div class="ten">' + esc(c.titreEn) + '</div><div class="tri tri-s"><i></i><i></i><i></i></div></div>' +
        '<div class="cv-tr"><div class="an-l">ANNÉE SCOLAIRE</div><div class="an">' + esc(c.annee) + '</div><div class="an-en">School year ' + esc(c.annee) + '</div>' +
        '<div class="trbox"><b>' + esc(c.trFr) + '</b><span>' + esc(c.trEn) + '</span></div></div>' +
      '</div>' +
      '<div class="cv-foot"><b>Inspection d’Arrondissement de l’Éducation de Base de ' + esc(c.iaeb || '…') + '</b>' +
      '<span>Établi à ' + esc(c.lieu || '…') + (c.date ? ', le ' + esc(c.date) : '') + '</span></div>' +
      '<div class="tri"><i></i><i></i><i></i></div></section>';
  }

  function table(t) {
    var h = '<table class="rp-t ' + t.kind + '"><colgroup><col style="width:9.5%">' + new Array(13).join('<col style="width:7.54%">') + '</colgroup><thead>' +
      '<tr><th colspan="13" class="tt">' + esc(t.title) + '</th></tr>' +
      '<tr><th rowspan="2">Cours</th><th colspan="3">Effectifs</th><th colspan="3">Présents</th><th colspan="3">Admis (ECA + A + A+)</th><th colspan="3">% de réussite</th></tr>' +
      '<tr>' + new Array(5).join('<th>G</th><th>F</th><th>T</th>') + '</tr></thead><tbody>';
    t.rows.forEach(function (r) {
      h += '<tr' + (r.total ? ' class="tot"' : '') + '>' + r.cells.map(function (v, i) {
        return '<td class="' + (i === 0 ? 'lb' : '') + (i % 3 === 0 && i > 0 ? ' tt3' : '') + (v === '–' ? ' nil' : '') + '">' + esc(v) + '</td>';
      }).join('') + '</tr>';
    });
    return h + '</tbody></table>';
  }

  function obs(lines) {
    return '<div class="rp-obs"><b>Observations :</b>' + (lines.length ? lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') : '<p class="nil">…</p>') + '</div>';
  }

  function synthTable(rows) {
    var h = '<table class="rp-t derived synth"><colgroup><col style="width:27%">' + new Array(13).join('<col style="width:6.08%">') + '</colgroup><thead>' +
      '<tr><th rowspan="2">Compétences</th><th colspan="3">Effectifs</th><th colspan="3">Présents</th><th colspan="3">Admis (ECA + A + A+)</th><th colspan="3">% de réussite</th></tr>' +
      '<tr>' + new Array(5).join('<th>G</th><th>F</th><th>T</th>') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr>' + r.cells.map(function (v, i) { return '<td class="' + (i === 0 ? 'lb' : '') + (v === '–' ? ' nil' : '') + '">' + esc(v) + '</td>'; }).join('') + '</tr>';
    });
    return h + '</tbody></table>';
  }

  function render(rep) {
    var out = [cover(rep.cover)];
    var legend = '<div class="rp-obs rp-legend"><b>Lecture des tableaux :</b>' +
      '<p>G = garçons, F = filles, T = total (G + F).</p><p>Admis = élèves ayant obtenu ECA, A ou A+.</p>' +
      '<p>% de réussite = admis ÷ présents × 100.</p><p>Public = Français + Anglais ; IAEB = Public + Privé + Informel.</p></div>';
    rep.competences.forEach(function (c) {
      c.pages.forEach(function (pg, i) {
        var t = pg.tables;
        out.push('<section class="rp-page"><div class="rp-banner">' + esc(c.title) + (i ? ' (suite)' : '') + '</div>' +
          '<div class="rp-grid"><div>' + table(t[0]) + '</div><div>' + table(t[1]) + '</div>' +
          '<div>' + table(t[2]) + '</div><div>' + (pg.obs ? obs(pg.obs) : legend) + '</div></div>' +
          '<div class="rp-foot">' + esc(rep.footer) + '</div></section>');
      });
    });
    var s = rep.synthese;
    var li = function (a) { return '<ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; };
    out.push('<section class="rp-page"><div class="rp-banner">SYNTHÈSE GÉNÉRALE</div>' + synthTable(s.rows) +
      '<div class="rp-foot">' + esc(rep.footer) + '</div></section>');
    out.push('<section class="rp-page"><div class="rp-banner">SYNTHÈSE GÉNÉRALE : ANALYSE</div>' +
      (s.intro ? '<p class="an-p">' + esc(s.intro) + '</p>' : '') +
      '<h4>1. Points forts à capitaliser :</h4>' + li(s.forts) +
      '<h4>2. Défis majeurs et préoccupations :</h4>' + li(s.defis) +
      (s.conclusion ? '<p class="an-p">' + esc(s.conclusion) + '</p>' : '') +
      '<p class="sign">Fait à ' + esc(s.lieu || '…') + ', le ' + esc(s.date || '_______________') + '</p>' +
      '<p class="sign"><b><i>L’IAEB,</i></b></p><p class="sign sg-name">' + esc(s.signataire || '') + '</p>' +
      '<div class="rp-foot">' + esc(rep.footer) + '</div></section>');
    return out.join('');
  }

  return { render: render };
});
