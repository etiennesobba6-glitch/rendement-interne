/* Pont Android (Capacitor) : enregistre le fichier directement dans « Téléchargements » (sans menu de partage,
   sans permission de stockage). Sans effet dans un navigateur. */
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var P = C.registerPlugin ? C.registerPlugin('SaveDownload') : (C.Plugins || {}).SaveDownload;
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
  var MIME = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', json: 'application/json', csv: 'text/csv' };
  window.AndroidSave = function (blob, name) {
    if (!P) return false;
    var ext = (name.split('.').pop() || '').toLowerCase();
    b64(blob).then(function (data) { return P.save({ name: name, data: data, mime: MIME[ext] || blob.type || 'application/octet-stream' }); })
      .then(function (r) { say('Enregistré dans Téléchargements : ' + (r && r.name || name)); })
      .catch(function (e) { say('Enregistrement impossible : ' + (e && e.message || e)); });
    return true;
  };
})();
