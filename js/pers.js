/* Personnel : mise en place du personnel de l'IAEB (fiches, statistiques, contrôles, exports).
   Les données restent sur l'appareil (localStorage) ; elles ne sont jamais dans le dépôt. */
(function () {
  'use strict';
  var P = window.PersCore, KEY = 'iaeb_pers_v1';
  var view = document.getElementById('pe-view'), tabbar = document.getElementById('pe-tabbar');
  var S = { tab: 'fic', q: '', sec: '', edit: null, limit: 40, focusQ: false }, pending = null;
  var items = load();

  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && Array.isArray(o.items) ? o.items.map(P.norm) : []; } catch (e) { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ version: 1, saved: new Date().toISOString(), items: items })); } catch (e) { toast('Enregistrement impossible (mémoire pleine) — exportez vos données'); } window.dispatchEvent(new Event('pers-changed')); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 4000); }
  function download(blob, name) {
    if (window.AndroidSave && window.AndroidSave(blob, name)) return;
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  var CC = window.ContactsCore;
  function stamp() { var d = new Date(); function z(n) { return (n < 10 ? '0' : '') + n; } return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()); }

  // ---------- fiches ----------
  function secCounts() { var m = {}; items.forEach(function (p) { m[p.sec] = (m[p.sec] || 0) + 1; }); return m; }
  function personCard(p) {
    var t = P.phones(p), line = [p.grade, p.fonction, p.classe].filter(Boolean).join(' · ');
    return '<div class="card ct"><div class="ct-h"><b>' + esc(p.nom) + '</b><span class="pill">' + esc(P.SEC_SHORT[p.sec]) + '</span></div>' +
      '<div class="ct-n">' + esc(p.ecole || '—') + (p.grp ? ' · ' + esc(p.grp) : '') + (p.bil ? ' · bilingue' : '') + '</div>' +
      (line ? '<div class="pe-l">' + esc(line) + '</div>' : '') +
      (t.length ? t.map(function (n) { return '<div class="ct-tel"><a class="btn ct-call" href="' + CC.telUri(n) + '">📞 ' + esc(CC.fmtPhone(n)) + '</a></div>'; }).join('') : '<div class="ct-no">Aucun numéro</div>') +
      '<div class="ct-e"><button class="btn sec sm" type="button" data-a="edit" data-id="' + esc(p.id) + '">✏️ Fiche</button></div></div>';
  }
  var F_TXT = [['nom', 'Noms et prénoms'], ['grade', 'Grade'], ['mat', 'Matricule'], ['sit', 'Situation matrimoniale'], ['naiss', 'Date de naissance'], ['lieuN', 'Lieu de naissance'], ['fonction', 'Fonction (Dir., Adj., CA…)'], ['dipA', 'Diplôme académique'], ['dipP', 'Diplôme professionnel'], ['entree', 'Date d’entrée à la fonction publique'], ['poste', 'Date de prise de service au poste actuel'], ['classe', 'Classe tenue'], ['retraite', 'Année de départ à la retraite'], ['depart', 'Département d’origine']];
  function form(p) {
    var isNew = !p.id, schools = {}; items.forEach(function (x) { if (x.sec === p.sec && x.ecole) schools[x.ecole] = 1; });
    var h = '<div class="card"><h3 style="margin-top:0">' + (isNew ? 'Nouvel agent' : 'Fiche de l’agent') + '</h3>' +
      '<label class="f">Type de structure<select id="pe-sec">' + P.SEC_ORDER.map(function (s) { return '<option value="' + s + '"' + (p.sec === s ? ' selected' : '') + '>' + esc(P.SECTORS[s]) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">Groupe (privées, centres)<select id="pe-grp"><option value=""></option>' + P.GRP_PRIVE.concat(['CAF', 'CEBNF', 'CPLN', 'Communautaire']).map(function (g) { return '<option' + (p.grp === g ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><input type="checkbox" id="pe-bil"' + (p.bil ? ' checked' : '') + ' style="display:inline;width:auto;margin-right:8px;vertical-align:middle">École bilingue (primaire ou maternelle publique)</label>' +
      '<label class="f">École / centre<input id="pe-ecole" list="pe-schools" value="' + esc(p.ecole) + '"></label><datalist id="pe-schools">' + Object.keys(schools).sort().map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>' +
      '<label class="f">Sexe<select id="pe-sexe"><option value=""></option><option value="M"' + (P.sexOf(p) === 'M' ? ' selected' : '') + '>M (homme)</option><option value="F"' + (P.sexOf(p) === 'F' ? ' selected' : '') + '>F (femme)</option></select></label>';
    F_TXT.forEach(function (f) { h += '<label class="f">' + f[1] + '<input id="pe-' + f[0] + '" value="' + esc(p[f[0]]) + '"></label>'; });
    h += '<div class="row-b"><label class="f" style="flex:1">Effectif garçons<input id="pe-eg" inputmode="numeric" value="' + esc(p.eg) + '"></label><label class="f" style="flex:1">Effectif filles<input id="pe-ef" inputmode="numeric" value="' + esc(p.ef) + '"></label></div>' +
      '<label class="f">Téléphone(s) — séparez par « / »<input id="pe-tel" inputmode="tel" value="' + esc(P.phones(p).map(CC.fmtPhone).join(' / ') || p.tel) + '"></label>' +
      '<div class="row-b"><button class="btn" type="button" data-a="save" data-id="' + esc(p.id || '') + '">Enregistrer</button><button class="btn sec" type="button" data-a="cancel">Annuler</button>' +
      (isNew ? '' : '<button class="btn danger" type="button" data-a="del" data-id="' + esc(p.id) + '">Supprimer</button>') + '</div></div>';
    return h;
  }
  function importCard() {
    return '<div class="card"><b>Importer la mise en place du personnel</b><p class="lead" style="margin:6px 0 10px">Choisissez votre classeur Excel (.xlsx) : les 8 listes (IAEB, écoles primaires et maternelles publiques et privées, écoles des parents, centres) sont reconnues automatiquement.</p>' +
      '<button class="btn" type="button" data-a="import">📥 Importer le classeur</button>' +
      '<p class="lead" style="margin:10px 0 0">Les données restent <b>sur cet appareil</b> : elles ne sont ni envoyées sur Internet ni ajoutées au dépôt GitHub.</p></div>';
  }
  function viewFic() {
    if (S.edit) {
      var cur = S.edit === 'new' ? P.norm({ id: 'x', sec: S.sec || 'EPP' }) : items.filter(function (x) { return x.id === S.edit; })[0];
      if (!cur) { S.edit = null; return viewFic(); }
      if (S.edit === 'new') cur.id = '';
      return form(cur);
    }
    if (!items.length) return importCard();
    var cnt = secCounts(), list = P.sortItems(P.search(items, S.q, S.sec));
    var h = '<div class="card ct-bar"><input id="pe-q" class="in" type="search" placeholder="Rechercher : nom, école, grade, matricule, numéro…" value="' + esc(S.q) + '" autocomplete="off">' +
      '<div class="row-b" style="margin-top:10px"><button class="btn sm" type="button" data-a="new">➕ Ajouter un agent</button><button class="btn sm sec" type="button" data-a="import">📥 Réimporter le classeur</button></div></div>' +
      '<div class="seg" style="margin:0 0 10px;overflow-x:auto"><button type="button" data-a="sec" data-s="" class="' + (S.sec ? '' : 'on') + '">Tous (' + items.length + ')</button>' +
      P.SEC_ORDER.filter(function (s) { return cnt[s]; }).map(function (s) { return '<button type="button" data-a="sec" data-s="' + s + '" class="' + (S.sec === s ? 'on' : '') + '">' + esc(P.SEC_SHORT[s]) + ' (' + cnt[s] + ')</button>'; }).join('') + '</div>' +
      '<p class="lead" style="margin:0 0 8px">' + list.length + ' agent' + (list.length > 1 ? 's' : '') + '</p>';
    h += list.slice(0, S.limit).map(personCard).join('');
    if (list.length > S.limit) h += '<button class="btn sec block" type="button" data-a="more">Afficher plus (' + (list.length - S.limit) + ' restants)</button>';
    return h;
  }

  // ---------- statistiques ----------
  function viewStat() {
    if (!items.length) return importCard();
    var h = '<h2>Statistiques</h2><p class="lead">Calculées automatiquement à chaque modification des fiches (grade × sexe).</p>';
    P.stats(items).forEach(function (b) {
      h += '<h3>' + esc(b.title) + '</h3><div class="card" style="overflow-x:auto;padding:8px"><table class="mini pe-t">';
      if (b.kind === 'grade') {
        var live = P.GRADE_ROWS.filter(function (r) { return r.tot || b.groups.some(function (g) { return g.g[r.k].M + g.g[r.k].F > 0; }); });
        h += '<tr><th rowspan="2">Grade</th>' + b.groups.map(function (g) { return '<th colspan="3">' + esc(g.label) + '</th>'; }).join('') + '</tr><tr>' + b.groups.map(function () { return '<th>H</th><th>F</th><th>T</th>'; }).join('') + '</tr>';
        live.forEach(function (r) {
          h += '<tr class="' + (r.tot ? 'tt' : '') + '"><td class="l">' + esc(r.l) + '</td>' + b.groups.map(function (g) { var v = g.g[r.k || r.tot]; return '<td>' + v.M + '</td><td>' + v.F + '</td><td><b>' + (v.M + v.F) + '</b></td>'; }).join('') + '</tr>';
        });
      } else {
        var tm = 0, tf = 0;
        h += '<tr><th></th><th>H</th><th>F</th><th>T</th></tr>';
        b.rows.forEach(function (r) { tm += r.M; tf += r.F; h += '<tr><td class="l">' + esc(r.label) + '</td><td>' + r.M + '</td><td>' + r.F + '</td><td><b>' + r.T + '</b></td></tr>'; });
        if (b.rows.length > 1) h += '<tr class="tt"><td class="l">TOTAUX</td><td>' + tm + '</td><td>' + tf + '</td><td><b>' + (tm + tf) + '</b></td></tr>';
      }
      h += '</table></div>';
    });
    return h;
  }

  // ---------- contrôles ----------
  function viewChk() {
    if (!items.length) return importCard();
    var C = P.controls(items), lab = { err: 'À corriger', warn: 'À vérifier', info: 'Information' }, by = {}, order = [];
    C.forEach(function (c) { var k = c.sev + '|' + c.cat; if (!by[k]) { by[k] = []; order.push(k); } by[k].push(c); });
    var h = '<h2>Contrôles</h2><p class="lead">' + (C.length ? C.length + ' point' + (C.length > 1 ? 's' : '') + ' relevé' + (C.length > 1 ? 's' : '') + '. Touchez une ligne pour ouvrir la fiche.' : '') + '</p>';
    if (!C.length) return h + '<div class="ok-box">Aucune anomalie relevée.</div>';
    order.forEach(function (k) {
      var l = by[k], sev = l[0].sev;
      h += '<details class="pe-chk"><summary><span class="pe-dot ' + sev + '"></span>' + esc(l[0].cat) + ' <span class="pill">' + l.length + '</span> <small>' + lab[sev] + '</small></summary><div class="in-d">' +
        l.slice(0, 200).map(function (c) { return c.id ? '<button type="button" class="issue ' + (sev === 'err' ? 'error' : sev === 'warn' ? 'warn' : '') + '" data-a="edit" data-id="' + esc(c.id) + '" style="width:100%"><span>' + esc(c.text) + '</span></button>' : '<div>' + esc(c.text) + '</div>'; }).join('') +
        (l.length > 200 ? '<p class="lead">… et ' + (l.length - 200) + ' autres.</p>' : '') + '</div></details>';
    });
    return h;
  }

  // ---------- export ----------
  function viewExp() {
    var h = '<h2>Exporter</h2>';
    if (!items.length) return importCard();
    h += '<div class="card"><b>Fichier Excel complet</b><p class="lead" style="margin:4px 0 10px">Une feuille STATISTIQUES (valeurs calculées), une feuille par liste de personnel et une feuille CONTROLE.</p><button class="btn block" type="button" data-a="xlsx">📊 Exporter en Excel (.xlsx)</button></div>' +
      '<div class="card"><b>Document Word</b><p class="lead" style="margin:4px 0 10px">Tableaux statistiques en paysage (Arial Narrow 12), prêts à imprimer.</p><button class="btn block" type="button" data-a="docx">📄 Exporter en Word (.docx)</button></div>' +
      '<div class="card"><b>Sauvegarde</b><p class="lead" style="margin:4px 0 10px">Copie complète des fiches (JSON), pour changer d’appareil ou restaurer.</p><div class="row-b"><button class="btn sec" type="button" data-a="json">💾 Sauvegarde (JSON)</button><button class="btn sec" type="button" data-a="loadjson">📥 Restaurer</button></div></div>' +
      '<div class="card"><b>Effacer</b><p class="lead" style="margin:4px 0 10px">Supprime toute la mise en place de cet appareil.</p><button class="btn danger" type="button" data-a="clear">Tout effacer</button></div>';
    return h;
  }

  function render() {
    var el = document.getElementById('peSub'); if (el) el.textContent = items.length ? items.length + ' agents' : 'Mise en place du personnel';
    Array.prototype.forEach.call(tabbar.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === S.tab); });
    var chkN = items.length ? P.controls(items).filter(function (c) { return c.sev === 'err'; }).length : 0, bd = document.getElementById('peBadge');
    if (bd) { bd.hidden = !chkN; bd.textContent = chkN > 99 ? '99+' : chkN; }
    view.innerHTML = S.tab === 'fic' ? viewFic() : S.tab === 'sta' ? viewStat() : S.tab === 'chk' ? viewChk() : viewExp();
    var q = document.getElementById('pe-q'); if (q && S.focusQ) { q.focus(); var n = q.value.length; try { q.setSelectionRange(n, n); } catch (e) { /* ignoré */ } }
  }

  function importBook(f) {
    if (!/\.xlsx$/i.test(f.name)) { toast('Choisissez le classeur Excel (.xlsx)'); return; }
    if (typeof DecompressionStream === 'undefined') { toast('Lecture .xlsx indisponible sur ce navigateur'); return; }
    f.arrayBuffer().then(function (b) { return window.XlsxLite.readAll(b); }).then(function (book) {
      var r = P.parseWorkbook(book);
      if (items.length && !confirm('Remplacer les ' + items.length + ' agents actuels par les ' + r.items.length + ' agents de ce classeur ?')) return;
      items = r.items; save(); S.q = ''; S.sec = ''; S.limit = 40; S.edit = null; render();
      toast(r.items.length + ' agents importés');
    }).catch(function (e) { toast('Import impossible : ' + (e && e.message || e)); });
  }

  view.addEventListener('input', function (e) { if (e.target.id === 'pe-q') { S.q = e.target.value; S.limit = 40; S.focusQ = true; render(); } });
  view.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), id = b.getAttribute('data-id'); S.focusQ = false;
    if (a === 'sec') { S.sec = b.getAttribute('data-s'); S.limit = 40; render(); }
    else if (a === 'more') { S.limit += 80; render(); }
    else if (a === 'new') { S.edit = 'new'; render(); window.scrollTo(0, 0); }
    else if (a === 'edit') { S.tab = 'fic'; S.edit = id; render(); window.scrollTo(0, 0); }
    else if (a === 'cancel') { S.edit = null; render(); }
    else if (a === 'save') {
      var v = function (k) { return document.getElementById('pe-' + k).value; }, o = { id: id || undefined, sec: v('sec'), grp: v('grp'), bil: document.getElementById('pe-bil').checked, ecole: v('ecole'), sexe: v('sexe'), tel: v('tel'), eg: v('eg') === '' ? '' : parseFloat(v('eg')), ef: v('ef') === '' ? '' : parseFloat(v('ef')) };
      F_TXT.forEach(function (f) { o[f[0]] = v(f[0]); });
      var n = P.norm(o); if (!n.nom) { toast('Indiquez le nom de l’agent'); return; }
      n.tel = CC.parsePhones(n.tel).map(CC.fmtPhone).join(' / ') || n.tel;
      if (id) items = items.map(function (x) { return x.id === id ? n : x; }); else items.push(n);
      save(); S.edit = null; render(); toast('Fiche enregistrée');
    }
    else if (a === 'del') { if (confirm('Supprimer cette fiche ?')) { items = items.filter(function (x) { return x.id !== id; }); save(); S.edit = null; render(); toast('Fiche supprimée'); } }
    else if (a === 'import') document.getElementById('filePers').click();
    else if (a === 'xlsx') { download(window.PersExport.excel(items), 'MEP_Personnel_IAEB_' + stamp() + '.xlsx'); }
    else if (a === 'docx') { window.docx.Packer.toBlob(window.PersExport.word(items)).then(function (bl) { download(bl, 'Statistiques_Personnel_IAEB_' + stamp() + '.docx'); }).catch(function (er) { toast('Export impossible : ' + er.message); }); }
    else if (a === 'json') download(new Blob([JSON.stringify({ kind: 'iaeb-personnel', version: 1, items: items })], { type: 'application/json' }), 'Personnel_IAEB_sauvegarde_' + stamp() + '.json');
    else if (a === 'loadjson') document.getElementById('filePersJson').click();
    else if (a === 'clear') { if (confirm('Effacer toute la mise en place du personnel de cet appareil ?\n\nPensez à exporter une sauvegarde avant.')) { items = []; save(); render(); toast('Personnel effacé'); } }
  });
  tabbar.addEventListener('click', function (e) { var b = e.target.closest('button[data-t]'); if (!b) return; S.tab = b.getAttribute('data-t'); S.edit = null; S.focusQ = false; render(); window.scrollTo(0, 0); });
  document.getElementById('filePers').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) importBook(f); });
  document.getElementById('filePersJson').addEventListener('change', function (e) {
    var f = e.target.files[0]; e.target.value = ''; if (!f) return;
    f.text().then(function (t) { var o = JSON.parse(t); if (!o || !Array.isArray(o.items)) throw new Error('fichier non reconnu'); if (items.length && !confirm('Remplacer les agents actuels par cette sauvegarde ?')) return; items = o.items.map(P.norm); save(); render(); toast(items.length + ' agents restaurés'); }).catch(function (er) { toast('Restauration impossible : ' + er.message); });
  });

  window.Pers = {
    render: function () { items = load(); S.edit = pending; if (pending) S.tab = 'fic'; pending = null; S.focusQ = false; render(); },
    items: function () { return items; },
    count: function () { return items.length; },
    edit: function (id) { pending = id; }
  };
})();
