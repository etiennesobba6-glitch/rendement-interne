/* Pont Android (Capacitor) : enregistre le fichier directement dans « Téléchargements » (sans menu de partage).
   Sans effet dans un navigateur. */
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  function b64(blob) {
    return new Promise(function (ok, ko) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1]); };
      r.onerror = ko; r.readAsDataURL(blob);
    });
  }
  function say(msg) {
    var t = document.getElementById('toast');
    if (!t) { alert(msg); return; }
    t.textContent = msg; t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 4500);
  }
  function stamp() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); }
  // essaie Téléchargements (nom d'origine, puis nom daté si le fichier existe déjà), puis Documents en dernier recours
  function write(FS, name, data) {
    var tries = [
      { directory: 'EXTERNAL_STORAGE', path: 'Download/' + name, where: 'Téléchargements' },
      { directory: 'EXTERNAL_STORAGE', path: 'Download/' + name.replace(/(\.[^.]+)$/, '_' + stamp() + '$1'), where: 'Téléchargements' },
      { directory: 'DOCUMENTS', path: name, where: 'Documents' }
    ];
    function next(i) {
      if (i >= tries.length) return Promise.reject(new Error('écriture impossible'));
      var t = tries[i];
      return FS.writeFile({ path: t.path, data: data, directory: t.directory, recursive: true }).then(function () { return t; }, function () { return next(i + 1); });
    }
    return next(0);
  }
  window.AndroidSave = function (blob, name) {
    var FS = (C.Plugins || {}).Filesystem;
    if (!FS) return false;
    b64(blob).then(function (data) { return write(FS, name, data); })
      .then(function (t) { say('Enregistré dans ' + t.where + ' : ' + t.path.replace(/^Download\//, '')); })
      .catch(function (e) { say('Enregistrement impossible : ' + (e && e.message || e)); });
    return true;
  };
})();
