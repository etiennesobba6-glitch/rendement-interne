/* Annuaire des directeurs : contacts enregistrés sur l'appareil (jamais dans le dépôt), appels, SMS, WhatsApp, import/export. */
(function () {
  'use strict';
  var C = window.ContactsCore, KEY = 'iaeb_contacts_v1';
  var view = document.getElementById('ct-view');
  var S = { q: '', cat: '', edit: null };
  var items = load();

  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && Array.isArray(o.items) ? o.items.map(C.norm) : []; } catch (e) { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ version: 1, items: items })); } catch (e) { toast('Enregistrement impossible (mémoire pleine)'); } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 3500); }
  function download(blob, name) {
    if (window.AndroidSave && window.AndroidSave(blob, name)) return;
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function cats() { var m = {}, o = []; items.forEach(function (x) { if (!(x.cat in m)) { m[x.cat] = 0; o.push(x.cat); } m[x.cat]++; }); return o.map(function (c) { return { c: c, n: m[c] }; }); }

  function phoneRows(x) {
    if (!x.tels.length) return '<div class="ct-no">Aucun numéro</div>';
    return x.tels.map(function (t) {
      return '<div class="ct-tel"><a class="btn ct-call" href="' + C.telUri(t) + '">📞 ' + esc(C.fmtPhone(t)) + '</a>' +
        '<a class="btn sec sm" href="' + C.smsUri(t) + '" aria-label="SMS">✉️ SMS</a>' +
        '<a class="btn sec sm" href="' + C.waUri(t) + '" target="_blank" rel="noopener">💬 WhatsApp</a></div>';
    }).join('');
  }
  function card(x) {
    return '<div class="card ct"><div class="ct-h"><b>' + esc(x.ecole || '(sans nom d’école)') + '</b>' + (x.cat ? '<span class="pill">' + esc(x.cat) + '</span>' : '') + '</div>' +
      '<div class="ct-n">' + esc(x.nom || '—') + '</div>' + phoneRows(x) +
      '<div class="ct-e"><button class="btn sec sm" type="button" data-a="edit" data-id="' + esc(x.id) + '">✏️ Modifier</button></div></div>';
  }
  function form(x) {
    var isNew = !x.id, cs = cats();
    return '<div class="card"><h3 style="margin-top:0">' + (isNew ? 'Nouveau contact' : 'Modifier le contact') + '</h3>' +
      '<label class="f">Catégorie<input id="ct-cat" list="ct-cats" value="' + esc(x.cat) + '" placeholder="Ex. : PRIMAIRE PUBLIC"></label>' +
      '<datalist id="ct-cats">' + cs.map(function (c) { return '<option value="' + esc(c.c) + '">'; }).join('') + '</datalist>' +
      '<label class="f">École<input id="ct-ecole" value="' + esc(x.ecole) + '"></label>' +
      '<label class="f">Directeur / Directrice<input id="ct-nom" value="' + esc(x.nom) + '"></label>' +
      '<label class="f">Téléphone(s) — séparez par « / »<input id="ct-tel" inputmode="tel" value="' + esc(x.tels.map(C.fmtPhone).join(' / ')) + '" placeholder="6XX XX XX XX"></label>' +
      '<div class="row-b"><button class="btn" type="button" data-a="saveform" data-id="' + esc(x.id || '') + '">Enregistrer</button>' +
      '<button class="btn sec" type="button" data-a="cancel">Annuler</button>' +
      (isNew ? '' : '<button class="btn danger" type="button" data-a="del" data-id="' + esc(x.id) + '">Supprimer</button>') + '</div></div>';
  }

  function render() {
    if (S.edit) { var cur = S.edit === 'new' ? { cat: S.cat, ecole: '', nom: '', tels: [] } : items.filter(function (x) { return x.id === S.edit; })[0] || { cat: '', ecole: '', nom: '', tels: [] }; view.innerHTML = form(cur); return; }
    var cs = cats(), list = C.search(items, S.q, S.cat);
    var h = '<div class="card ct-bar"><input id="ct-q" class="in" type="search" placeholder="Rechercher : école, directeur, numéro…" value="' + esc(S.q) + '" autocomplete="off">' +
      '<div class="row-b" style="margin-top:10px"><button class="btn sm" type="button" data-a="new">➕ Ajouter</button>' +
      '<button class="btn sm sec" type="button" data-a="import">📥 Importer</button>' +
      '<button class="btn sm sec" type="button" data-a="exp-csv">📤 Exporter (Excel)</button></div></div>';
    if (cs.length > 1) h += '<div class="seg" style="margin:0 0 10px;overflow-x:auto"><button type="button" data-a="cat" data-c="" class="' + (S.cat ? '' : 'on') + '">Tous (' + items.length + ')</button>' +
      cs.map(function (c) { return '<button type="button" data-a="cat" data-c="' + esc(c.c) + '" class="' + (S.cat === c.c ? 'on' : '') + '">' + esc(c.c || 'Sans catégorie') + ' (' + c.n + ')</button>'; }).join('') + '</div>';
    if (!items.length) {
      h += '<div class="card"><b>L’annuaire est vide.</b><p class="lead" style="margin:6px 0 10px">Importez votre fichier Excel (.xlsx), un fichier CSV ou JSON : colonnes <i>École</i>, <i>Directeur / Directrice</i> et <i>Téléphone</i>. Les lignes de titre (ex. « PRIMAIRE PUBLIC ») deviennent des catégories.</p>' +
        '<p class="lead" style="margin:0">Les contacts restent <b>sur cet appareil</b> : ils ne sont ni envoyés sur Internet ni ajoutés au dépôt GitHub.</p></div>';
    } else {
      h += '<p class="lead" style="margin:0 0 8px">' + list.length + ' contact' + (list.length > 1 ? 's' : '') + '</p>' + (list.length ? list.map(card).join('') : '<div class="card">Aucun résultat.</div>');
      h += '<details style="margin-top:14px"><summary>Plus d’options</summary><div class="in-d"><div class="row-b">' +
        '<button class="btn sm sec" type="button" data-a="exp-json">Sauvegarde (JSON)</button>' +
        '<button class="btn sm danger" type="button" data-a="clear">Tout effacer</button></div>' +
        '<p class="lead" style="margin:10px 0 0">Importer un fichier : les écoles déjà présentes (même catégorie et même nom) sont mises à jour, les nouvelles sont ajoutées.</p></div></details>';
    }
    view.innerHTML = h;
    var q = document.getElementById('ct-q');
    if (q && S.focusQ) { q.focus(); var n = q.value.length; try { q.setSelectionRange(n, n); } catch (e) { /* ignoré */ } }
  }

  function importFile(f) {
    var name = f.name.toLowerCase(), p;
    if (/\.xlsx$/.test(name)) p = f.arrayBuffer().then(function (b) { if (!window.XlsxLite || typeof DecompressionStream === 'undefined') throw new Error('Lecture .xlsx non disponible ici : enregistrez le fichier en CSV'); return window.XlsxLite.read(b); }).then(C.fromRows);
    else if (/\.json$/.test(name)) p = f.text().then(C.fromJson);
    else p = f.text().then(C.fromCsv);
    p.then(function (inc) {
      if (!inc.length) { toast('Aucun contact trouvé dans ce fichier'); return; }
      var r = C.merge(items, inc); items = r.items; save(); S.cat = ''; S.q = ''; render();
      toast(r.added + ' ajouté' + (r.added > 1 ? 's' : '') + (r.updated ? ', ' + r.updated + ' mis à jour' : ''));
    }).catch(function (e) { toast('Import impossible : ' + (e && e.message || e)); });
  }

  view.addEventListener('input', function (e) { if (e.target.id === 'ct-q') { S.q = e.target.value; S.focusQ = true; render(); } });
  view.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), id = b.getAttribute('data-id');
    S.focusQ = false;
    if (a === 'cat') { S.cat = b.getAttribute('data-c'); render(); }
    else if (a === 'new') { S.edit = 'new'; render(); window.scrollTo(0, 0); }
    else if (a === 'edit') { S.edit = id; render(); window.scrollTo(0, 0); }
    else if (a === 'cancel') { S.edit = null; render(); }
    else if (a === 'saveform') {
      var v = function (k) { return document.getElementById(k).value; };
      var n = C.norm({ id: id || undefined, cat: v('ct-cat'), ecole: v('ct-ecole'), nom: v('ct-nom'), tels: v('ct-tel') });
      if (!n.ecole && !n.nom) { toast('Indiquez au moins l’école ou le nom'); return; }
      if (id) items = items.map(function (x) { return x.id === id ? n : x; }); else items.push(n);
      save(); S.edit = null; render(); toast('Contact enregistré');
    }
    else if (a === 'del') { if (confirm('Supprimer ce contact ?')) { items = items.filter(function (x) { return x.id !== id; }); save(); S.edit = null; render(); toast('Contact supprimé'); } }
    else if (a === 'import') document.getElementById('fileContacts').click();
    else if (a === 'exp-csv') download(new Blob([C.toCsv(items)], { type: 'text/csv;charset=utf-8' }), 'Annuaire_IAEB.csv');
    else if (a === 'exp-json') download(new Blob([C.toJson(items)], { type: 'application/json' }), 'Annuaire_IAEB.json');
    else if (a === 'clear') { if (confirm('Effacer tout l’annuaire de cet appareil ?\n\nPensez à exporter une sauvegarde avant.')) { items = []; save(); S.cat = ''; render(); toast('Annuaire effacé'); } }
  });
  document.getElementById('fileContacts').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); });

  window.Contacts = { render: function () { S.edit = null; S.focusQ = false; items = load(); render(); }, count: function () { return items.length; } };
})();
