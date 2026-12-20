/* Navigation entre l'accueil, « Rendement interne » et « Taux de couverture » (routes #/...). */
(function () {
  'use strict';
  var screens = { home: document.getElementById('screen-home'), ri: document.getElementById('screen-ri'), tc: document.getElementById('screen-tc') };
  function show(name) {
    Object.keys(screens).forEach(function (k) { screens[k].hidden = (k !== name); });
    document.title = name === 'ri' ? 'Rendement interne' : name === 'tc' ? 'Taux de couverture' : 'IAEB — Rapports';
    if (name === 'ri') window.dispatchEvent(new Event('resize'));   // l'aperçu du rapport se recale
  }
  function route() {
    var p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (p[0] === 'ri') show('ri');
    else if (p[0] === 'tc') { show('tc'); window.TCApp.render(p.slice(1)); }
    else show('home');
  }
  document.getElementById('riHome').addEventListener('click', function () { location.hash = '#/'; });
  window.addEventListener('hashchange', route);
  route();
})();
