/* Rendement interne — observations et analyse générées automatiquement (modifiables). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.RIObs = factory(root.RI);
})(typeof self !== 'undefined' ? self : this, function (RI) {
  'use strict';

  function p(v) { return RI.fmtPlain(v); }              // 55,96
  function pp(v) { return p(v) + ' %'; }               // 55,96 %

  function level(v) {
    if (v >= 85) return 'excellents';
    if (v >= 75) return 'très bons';
    if (v >= 65) return 'bons';
    if (v >= 55) return 'satisfaisants';
    if (v >= 50) return 'moyens';
    return 'insuffisants';
  }

  function sectorLabel(id) {
    return { pub: 'public', pri: 'privé', inf: 'informel' }[id];
  }

  // Résumé chiffré d'une compétence (tout vient de getTable)
  function summary(d, k) {
    var iaeb = RI.getTable(d, 'iaeb', k);
    var s = {
      k: k,
      T: iaeb.total.pct[2], G: iaeb.total.pct[0], F: iaeb.total.pct[1],
      sect: {}, classes: iaeb.rows.map(function (r) { return { label: r.cls.label, v: r.pct[2] }; }),
      fra: RI.getTable(d, 'fra', k).total.pct[2], ang: RI.getTable(d, 'ang', k).total.pct[2]
    };
    ['pub', 'pri', 'inf'].forEach(function (id) { s.sect[id] = RI.getTable(d, id, k).total.pct[2]; });
    return s;
  }

  function extremes(list, key) {
    var ok = list.filter(function (x) { return x[key] != null; });
    if (!ok.length) return null;
    var min = ok[0], max = ok[0];
    ok.forEach(function (x) { if (x[key] < min[key]) min = x; if (x[key] > max[key]) max = x; });
    return { min: min, max: max };
  }

  function generateObs(d, k) {
    var s = summary(d, k);
    if (s.T == null) return '';
    var out = [];
    var first = 'Résultats ' + level(s.T) + ' (' + pp(s.T) + ')';
    if (s.G != null && s.F != null) {
      var diff = s.G - s.F;
      if (Math.abs(diff) < 2) first += ' avec une quasi-parité entre filles et garçons (' + pp(s.F) + ' pour les filles, ' + pp(s.G) + ' pour les garçons).';
      else if (diff > 0) first += '. Les garçons réussissent mieux que les filles (' + pp(s.G) + ' contre ' + pp(s.F) + ', soit ' + p(diff) + ' points d’écart).';
      else first += '. Les filles réussissent mieux que les garçons (' + pp(s.F) + ' contre ' + pp(s.G) + ', soit ' + p(-diff) + ' points d’écart).';
    } else first += '.';
    out.push(first);

    var secs = ['pub', 'pri', 'inf'].map(function (id) { return { id: id, v: s.sect[id] }; });
    var ex = extremes(secs, 'v');
    var worstSector = null;
    if (ex && ex.max.id !== ex.min.id) {
      worstSector = ex.min.id;
      if (ex.max.v - ex.min.v >= 10) {
        out.push('Le secteur ' + sectorLabel(ex.max.id) + ' obtient les meilleurs résultats (' + pp(ex.max.v) + ') alors que le secteur ' + sectorLabel(ex.min.id) + ' est le moins performant (' + pp(ex.min.v) + ').');
      } else {
        out.push('Les résultats sont homogènes entre les secteurs public (' + pp(s.sect.pub) + '), privé (' + pp(s.sect.pri) + ') et informel (' + pp(s.sect.inf) + ').');
      }
    }
    if (s.fra != null && s.ang != null && Math.abs(s.fra - s.ang) >= 10) {
      out.push('Dans le public, les élèves ' + (s.ang > s.fra ? 'anglophones (' + pp(s.ang) + ') réussissent mieux que les francophones (' + pp(s.fra) + ')' : 'francophones (' + pp(s.fra) + ') réussissent mieux que les anglophones (' + pp(s.ang) + ')') + '.');
    }
    var cx = extremes(s.classes, 'v');
    if (cx && cx.max.label !== cx.min.label) {
      out.push('Selon les classes, le taux de réussite varie de ' + pp(cx.min.v) + ' en ' + cx.min.label + ' à ' + pp(cx.max.v) + ' en ' + cx.max.label + '.');
    }
    if (s.T < 50) {
      out.push('Compétence prioritaire : un renforcement des apprentissages est nécessaire' + (worstSector ? ', en particulier dans le secteur ' + sectorLabel(worstSector) : '') + '.');
    } else if (s.T < 65) {
      out.push('Une attention particulière est à porter au renforcement de cette compétence' + (worstSector ? ', notamment dans le secteur ' + sectorLabel(worstSector) : '') + '.');
    } else if (s.T >= 75) {
      out.push('Une dynamique positive à maintenir.');
    }
    if (s.G != null && s.F != null && s.G - s.F >= 5) out.push('Des actions en faveur de la réussite des filles sont à envisager.');
    return out.join(' ');
  }

  function generateSynth(d) {
    var h = d.header;
    var tr = RI.TRIMESTRES[h.trimestre];
    var items = RI.COMPETENCES.map(function (c) {
      var s = summary(d, c.id);
      return { id: c.id, short: c.short, T: s.T, G: s.G, F: s.F, sect: s.sect };
    }).filter(function (x) { return x.T != null; });
    if (!items.length) return { intro: '', forts: '', defis: '', conclusion: '' };

    var sorted = items.slice().sort(function (a, b) { return b.T - a.T; });
    var avg = items.reduce(function (a, x) { return a + x.T; }, 0) / items.length;
    var best = sorted[0], worst = sorted[sorted.length - 1];
    var lab = function (x) { return 'Compétence ' + x.id.charAt(0) + ' ' + x.id.charAt(1) + ' (' + x.short + ')'; };

    var intro = 'L’analyse du ' + tr.low + ' de l’année scolaire ' + h.annee + ' pour l’IAEB de ' + h.iaeb + ' donne un taux de réussite moyen de ' + pp(avg) +
      ' sur l’ensemble des compétences, allant de ' + pp(worst.T) + ' (' + lab(worst) + ') à ' + pp(best.T) + ' (' + lab(best) + ').';

    var forts = sorted.filter(function (x) { return x.T >= 75; }).slice(0, 3);
    if (!forts.length) forts = sorted.slice(0, 2);
    var fortsTxt = forts.map(function (x) { return lab(x) + ' : ' + pp(x.T); });

    var faibles = sorted.slice().reverse().filter(function (x) { return x.T < 65; }).slice(0, 3);
    if (!faibles.length) faibles = sorted.slice().reverse().slice(0, 2);
    var defisTxt = faibles.map(function (x) { return lab(x) + ' : ' + pp(x.T) + (x.T < 50 ? ' — niveau préoccupant' : ''); });

    var gaps = items.filter(function (x) { return x.G != null && x.F != null; })
      .map(function (x) { return { x: x, gap: x.G - x.F }; });
    gaps.sort(function (a, b) { return Math.abs(b.gap) - Math.abs(a.gap); });
    var gapTop = gaps[0];
    var genderPoint = null;
    if (gapTop && Math.abs(gapTop.gap) >= 5) {
      genderPoint = 'Écart filles/garçons le plus marqué : ' + lab(gapTop.x) + ' (' + pp(gapTop.x.G) + ' pour les garçons contre ' + pp(gapTop.x.F) + ' pour les filles).';
      defisTxt.push(genderPoint);
    }
    var sectAvg = {};
    ['pub', 'pri', 'inf'].forEach(function (id) {
      var vals = items.map(function (x) { return x.sect[id]; }).filter(function (v) { return v != null; });
      sectAvg[id] = vals.length ? vals.reduce(function (a, v) { return a + v; }, 0) / vals.length : null;
    });
    var sx = extremes(['pub', 'pri', 'inf'].map(function (id) { return { id: id, v: sectAvg[id] }; }), 'v');
    if (sx && sx.max.id !== sx.min.id && sx.max.v - sx.min.v >= 10) {
      defisTxt.push('Écart entre secteurs : le secteur ' + sectorLabel(sx.max.id) + ' (' + pp(sx.max.v) + ' en moyenne) devance le secteur ' + sectorLabel(sx.min.id) + ' (' + pp(sx.min.v) + ').');
    }

    var conclusion = 'Le bilan du ' + tr.low + ' met en lumière la nécessité de recentrer les efforts sur ' + faibles.map(function (x) { return x.short.charAt(0).toLowerCase() + x.short.slice(1); }).join(', ') +
      (genderPoint ? ', et de faire de l’équité de genre une action prioritaire et concertée' : '') + '.';

    return { intro: intro, forts: fortsTxt.join('\n'), defis: defisTxt.join('\n'), conclusion: conclusion };
  }

  // Texte effectivement utilisé (manuel si l'utilisateur a modifié, sinon généré)
  function obsText(d, k) {
    var o = d.obs[k];
    return o && o.manual ? o.text : generateObs(d, k);
  }
  function synthText(d) {
    return d.synth.manual ? d.synth : generateSynth(d);
  }

  return { generateObs: generateObs, generateSynth: generateSynth, obsText: obsText, synthText: synthText, summary: summary };
});
