/* Pont Android (Capacitor) : enregistre un fichier dans Documents puis ouvre le partage. Sans effet dans un navigateur. */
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
  window.AndroidSave = function (blob, name) {
    var P = C.Plugins || {}, FS = P.Filesystem, SH = P.Share;
    if (!FS) return false;
    b64(blob).then(function (data) {
      return FS.writeFile({ path: name, data: data, directory: 'DOCUMENTS', recursive: true });
    }).then(function (res) {
      var t = document.getElementById('toast');
      if (t) { t.textContent = 'Enregistré dans Documents : ' + name; t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 3500); }
      if (SH) return SH.share({ title: name, url: res.uri, dialogTitle: 'Envoyer ou ouvrir' });
    }).catch(function (e) { if (e && /cancel/i.test(String(e.message || e))) return; alert('Enregistrement impossible : ' + (e && e.message || e)); });
    return true;
  };
})();
