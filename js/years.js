/* Années scolaires : plusieurs années de données côte à côte.
   L'année affichée est stockée dans les clés habituelles (ri_data_v1, tc_data_v1) ;
   les autres années sont archivées sous « <clé>@<année> ». Changer d'année = échanger puis recharger la page. */
(function () {
  'use strict';
  var RK = 'ri_data_v1', TK = 'tc_data_v1', REG = 'iaeb_years_v1';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignoré */ } }
  function parse(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function toast(msg) {
    var t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show');
    setTimeout(function () { t.classList.remove('show'); }, 2800);
  }
  function download(blob, name) {
    if (window.AndroidSave && window.AndroidSave(blob, name)) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2500);
  }

  // ---------- registre ----------
  function guessLabel() {
    var r = parse(get(RK)), t = parse(get(TK)), a = (r && r.header && r.header.annee) || (t && t.header && t.header.annee);
    if (a && String(a).trim()) return String(a).trim();
    return window.RI.defaultHeader().annee;   // même valeur par défaut que l'écran « En-tête »
  }
  var R = (function () {
    var r = parse(get(REG));
    if (!r || typeof r.current !== 'string' || !Array.isArray(r.list)) { var l = guessLabel(); r = { current: l, list: [l] }; put(REG, JSON.stringify(r)); }
    if (r.list.indexOf(r.current) < 0) r.list.push(r.current);
    return r;
  })();
  function saveReg() { put(REG, JSON.stringify(R)); }
  function sorted() { return R.list.slice().sort().reverse(); }
  function nextLabel(l) {
    var m = /(\d{4})\s*[\/\-–]\s*(\d{4})/.exec(l);
    return m ? (+m[1] + 1) + '/' + (+m[2] + 1) : '';
  }

  function archive(label) { [RK, TK].forEach(function (k) { var v = get(k); if (v !== null) put(k + '@' + label, v); else del(k + '@' + label); }); }
  function restore(label) {
    [RK, TK].forEach(function (k) {
      var v = get(k + '@' + label);
      if (v !== null) put(k, v); else del(k);
      del(k + '@' + label);
    });
  }
  function reload() { location.hash = '#/'; location.reload(); }
  // laisse les enregistrements différés des écrans se terminer avant de manipuler le stockage
  function flush(cb) { try { if (document.activeElement) document.activeElement.blur(); } catch (e) { /* ignoré */ } setTimeout(cb, 450); }

  // ---------- opérations ----------
  function switchTo(label) {
    if (label === R.current || R.list.indexOf(label) < 0) return;
    flush(function () { archive(R.current); restore(label); R.current = label; saveReg(); reload(); });
  }
  function carryRI(old, label) {
    var n = window.RI.emptyData(), o = window.RI.normalize(old);
    n.header = JSON.parse(JSON.stringify(o.header)); n.header.annee = label; n.header.trimestre = 1; n.header.date = '';
    return n;
  }
  function carryTC(old, label) {
    var n = window.TC.emptyData(), o = window.TC.normalize(old);
    n.header = JSON.parse(JSON.stringify(o.header)); n.header.annee = label; n.header.date = '';
    Object.keys(o.forms).forEach(function (fid) { Object.keys(o.forms[fid]).forEach(function (kind) { Object.keys(o.forms[fid][kind]).forEach(function (cls) { Object.keys(o.forms[fid][kind][cls]).forEach(function (rid) {
      var c = o.forms[fid][kind][cls][rid], k = {};
      if (c.q !== undefined) k.q = c.q; if (c.q2 !== undefined) k.q2 = c.q2;
      if (Object.keys(k).length) {
        n.forms[fid] = n.forms[fid] || {}; n.forms[fid][kind] = n.forms[fid][kind] || {}; n.forms[fid][kind][cls] = n.forms[fid][kind][cls] || {};
        n.forms[fid][kind][cls][rid] = k;
      }
    }); }); }); });
    return n;
  }
  function create(label, keep) {
    flush(function () {
      var ri = parse(get(RK)), tc = parse(get(TK));
      archive(R.current);
      put(RK, JSON.stringify(keep ? carryRI(ri, label) : Object.assign(window.RI.emptyData(), { header: Object.assign(window.RI.emptyData().header, { annee: label }) })));
      put(TK, JSON.stringify(keep ? carryTC(tc, label) : (function () { var n = window.TC.emptyData(); n.header.annee = label; return n; })()));
      R.list.push(label); R.current = label; saveReg(); reload();
    });
  }
  function remove() {
    if (R.list.length < 2) { toast('Il faut garder au moins une année'); return; }
    var gone = R.current, to = sorted().filter(function (l) { return l !== gone; })[0];
    flush(function () {
      restore(to);
      R.list = R.list.filter(function (l) { return l !== gone; }); R.current = to; saveReg(); reload();
    });
  }
  function rename(v) {
    v = String(v || '').trim(); if (!v || v === R.current || R.list.indexOf(v) >= 0) return;
    R.list = R.list.map(function (l) { return l === R.current ? v : l; }); R.current = v; saveReg(); refresh();
  }
  function exportAll() {
    flush(function () {
      var out = { kind: 'iaeb-annees', version: 1, current: R.current, years: {} };
      R.list.forEach(function (l) {
        var cur = l === R.current;
        out.years[l] = { ri: parse(get(cur ? RK : RK + '@' + l)), tc: parse(get(cur ? TK : TK + '@' + l)) };
      });
      download(new Blob([JSON.stringify(out)], { type: 'application/json' }), 'IAEB_toutes_annees.json');
      toast('Sauvegarde de ' + R.list.length + ' année(s) prête');
    });
  }
  function importAll(text) {
    var o = parse(text);
    if (!o || o.kind !== 'iaeb-annees' || !o.years || typeof o.years !== 'object') { toast('Fichier non reconnu (il faut une sauvegarde « toutes les années »)'); return; }
    var labels = Object.keys(o.years); if (!labels.length) { toast('Fichier vide'); return; }
    if (!confirm('Remplacer TOUTES les données (toutes les années) par celles du fichier ?')) return;
    R.list.forEach(function (l) { del(RK + '@' + l); del(TK + '@' + l); });
    var cur = labels.indexOf(o.current) >= 0 ? o.current : labels[0];
    labels.forEach(function (l) {
      var y = o.years[l] || {}, ri = y.ri ? JSON.stringify(window.RI.normalize(y.ri)) : null, tc = y.tc ? JSON.stringify(window.TC.normalize(y.tc)) : null;
      var kr = l === cur ? RK : RK + '@' + l, kt = l === cur ? TK : TK + '@' + l;
      if (ri) put(kr, ri); else del(kr);
      if (tc) put(kt, tc); else del(kt);
    });
    R.list = labels; R.current = cur; saveReg(); reload();
  }

  // ---------- interface (accueil) ----------
  function refresh() {
    var box = $('#yearBox'); if (!box) return;
    box.innerHTML = '<div class="yearcard"><label class="yl">Année scolaire<select id="yrSel">' +
      sorted().map(function (l) { return '<option value="' + esc(l) + '"' + (l === R.current ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') +
      '</select></label><button type="button" class="btn sm" id="yrNew">+ Nouvelle année</button>' +
      '<details class="yrmore"><summary>Sauvegarde et suppression</summary><div class="btns">' +
      '<button type="button" class="btn sec sm" id="yrExp">Sauvegarder toutes les années</button>' +
      '<button type="button" class="btn sec sm" id="yrImp">Restaurer une sauvegarde</button>' +
      '<button type="button" class="btn danger sm" id="yrDel">Supprimer l’année ' + esc(R.current) + '</button></div></details></div>';
  }
  document.addEventListener('change', function (e) {
    if (e.target.id === 'yrSel') switchTo(e.target.value);
    else if (e.target.id === 'fileYears') {
      var f = e.target.files[0]; e.target.value = ''; if (!f) return;
      var rd = new FileReader(); rd.onload = function () { importAll(rd.result); }; rd.readAsText(f);
    }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button'); if (!b) return;
    if (b.id === 'yrNew') {
      var l = prompt('Nouvelle année scolaire (ex. ' + (nextLabel(R.current) || '2026/2027') + ') :', nextLabel(R.current));
      if (l === null) return; l = l.trim();
      if (!l) { toast('Année non valide'); return; }
      if (R.list.indexOf(l) >= 0) { toast('Cette année existe déjà'); return; }
      var keep = confirm('Reprendre l’en-tête (lieu, signataire, logo) et les quotas de ' + R.current + ' ?\n\nOK = les reprendre (les chiffres saisis repartent à zéro)\nAnnuler = tout repartir à zéro');
      create(l, keep);
    } else if (b.id === 'yrExp') exportAll();
    else if (b.id === 'yrImp') $('#fileYears').click();
    else if (b.id === 'yrDel') {
      if (R.list.length < 2) { toast('Il faut garder au moins une année'); return; }
      if (confirm('Supprimer définitivement toutes les données de l’année ' + R.current + ' ?\n\nPensez à sauvegarder avant.')) remove();
    }
  });

  window.Years = { current: function () { return R.current; }, list: sorted, rename: rename, switchTo: switchTo };
  refresh();
})();
