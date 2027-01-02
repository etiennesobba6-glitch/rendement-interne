/* Navigation entre l'accueil, « Rendement interne », « Taux de couverture » et « Annuaire » (routes #/...). */
(function () {
  'use strict';
  var screens = { home: document.getElementById('screen-home'), ri: document.getElementById('screen-ri'), tc: document.getElementById('screen-tc'), ct: document.getElementById('screen-ct'), pe: document.getElementById('screen-pe'), ec: document.getElementById('screen-ec') };
  function show(name) {
    Object.keys(screens).forEach(function (k) { screens[k].hidden = (k !== name); });
    document.title = name === 'ri' ? 'Rendement interne' : name === 'tc' ? 'Taux de couverture' : name === 'ct' ? 'Annuaire' : name === 'pe' ? 'Personnel' : name === 'ec' ? 'Annuaire statistique et carte scolaire' : 'IAEB — Rapports';
    if (name === 'ri') window.dispatchEvent(new Event('resize'));   // l'aperçu du rapport se recale
  }
  function route() {
    var p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (p[0] === 'ri') show('ri');
    else if (p[0] === 'tc') { show('tc'); window.TCApp.render(p.slice(1)); }
    else if (p[0] === 'annuaire') { show('ct'); window.Contacts.render(); }
    else if ((p[0] === 'ecoles' || p[0] === 'annuaire-statistique')) { show('ec'); window.Ecoles.render(); }
    else if (p[0] === 'personnel') { show('pe'); window.Pers.render(); }
    else show('home');
  }
  document.getElementById('riHome').addEventListener('click', function () { location.hash = '#/'; });
  document.getElementById('ctBack').addEventListener('click', function () { location.hash = '#/'; });
  document.getElementById('ecBack').addEventListener('click', function () { location.hash = '#/'; });
  document.getElementById('peBack').addEventListener('click', function () { location.hash = '#/'; });
  window.addEventListener('hashchange', route);
  route();
})();
