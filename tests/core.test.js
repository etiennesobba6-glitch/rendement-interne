const test = require('node:test');
const assert = require('node:assert');
const RI = require('../js/core.js');
const Obs = require('../js/observations.js');
const Rep = require('../js/report.js');

function filled() {
  const d = RI.emptyData();
  // Francophones SIL (valeurs de référence : 3651 / 7015 = 52,05 %)
  Object.assign(d.eff.fra.SIL, { eg: 9480, ef: 7169, pg: 7015, pf: 7000 });
  Object.assign(d.eff.ang.SIL, { eg: 181, ef: 311, pg: 172, pf: 297 });
  Object.assign(d.eff.pri.SIL, { eg: 206, ef: 221, pg: 200, pf: 216 });
  Object.assign(d.eff.inf.SIL, { eg: 797, ef: 653, pg: 615, pf: 514 });
  d.adm['1A'].fra.SIL = { g: 3651, f: 4000 };
  d.adm['1A'].ang.SIL = { g: 132, f: 214 };
  d.adm['1A'].pri.SIL = { g: 177, f: 201 };
  d.adm['1A'].inf.SIL = { g: 420, f: 345 };
  return d;
}

test('taux de réussite = admis / présents, arrondi à 2 décimales', () => {
  const t = RI.getTable(filled(), 'fra', '1A');
  assert.strictEqual(t.rows[0].pct[0], 52.05);
  assert.strictEqual(RI.fmtP(t.rows[0].pct[0]), '52,05');
});

test('public = francophones + anglophones ; IAEB = public + privé + informel', () => {
  const d = filled();
  const pub = RI.getTable(d, 'pub', '1A').rows[0];
  assert.deepStrictEqual(pub.eff.slice(0, 2), [9480 + 181, 7169 + 311]);
  assert.strictEqual(pub.adm[0], 3651 + 132);
  const iaeb = RI.getTable(d, 'iaeb', '1A').rows[0];
  assert.strictEqual(iaeb.eff[0], 9480 + 181 + 206 + 797);
  assert.strictEqual(iaeb.pres[1], 7000 + 297 + 216 + 514);
  assert.strictEqual(iaeb.adm[2], iaeb.adm[0] + iaeb.adm[1]);
});

test('cellules vides : pas de taux, pas de division par zéro', () => {
  const t = RI.getTable(RI.emptyData(), 'fra', '1A');
  assert.strictEqual(t.rows[0].pct[2], null);
  assert.strictEqual(RI.fmtP(null), '–');
});

test('contrôles : présents > effectifs et admis > présents sont des erreurs', () => {
  const d = filled();
  d.eff.fra.CP = { eg: 100, ef: 100, pg: 120, pf: 90 };
  d.adm['1A'].fra.CP = { g: 50, f: 95 };
  const errs = RI.validate(d).filter(x => x.level === 'error');
  assert.ok(errs.some(x => /présents garçons \(120\) > effectifs garçons \(100\)/.test(x.msg)));
  assert.ok(errs.some(x => /admises filles \(95\) > présentes filles \(90\)/.test(x.msg)));
  assert.strictEqual(RI.validate(filled()).filter(x => x.level === 'error').length, 0);
});

test('complétude : 96 effectifs/présents + 528 admis = 624 champs', () => {
  assert.strictEqual(RI.completeness(RI.emptyData()).all.total, 624);
});

test('normalize / nextPeriod : en-tête conservé, chiffres vidés', () => {
  const d = filled(); d.header.annee = '2026/2027'; d.header.trimestre = 1;
  const n = RI.nextPeriod(d);
  assert.strictEqual(n.header.trimestre, 2);
  assert.strictEqual(n.header.annee, '2026/2027');
  assert.strictEqual(n.eff.fra.SIL.eg, 9480);   // inscrits reportés
  assert.strictEqual(n.eff.fra.SIL.pg, d.eff.fra.SIL.pg); // présents reportés
  assert.strictEqual(n.adm['1A'].fra.SIL.g, null);         // admis vidés
  assert.strictEqual(n.obs['1A'].text, '');
  n.eff.fra.SIL.eg = 1; assert.strictEqual(d.eff.fra.SIL.eg, 9480); // copie indépendante
  const r = RI.normalize(JSON.parse(JSON.stringify(d)));
  assert.strictEqual(r.eff.fra.SIL.eg, 9480);
  assert.strictEqual(RI.normalize({ eff: { fra: { SIL: { eg: '-4' } } } }).eff.fra.SIL.eg, null);
});

test('observations générées et modèle de rapport complet', () => {
  const d = filled();
  assert.match(Obs.generateObs(d, '1A'), /Résultats/);
  const rep = Rep.buildReport(d);
  assert.strictEqual(rep.competences.length, 11);
  assert.strictEqual(rep.competences[0].pages.length, 2);
  assert.strictEqual(rep.competences[0].pages[0].tables.length, 3);
  assert.strictEqual(rep.synthese.rows.length, 11);
  assert.strictEqual(rep.competences[0].pages[0].tables[0].rows[0].cells.length, 13);
});

test('export Word : produit un fichier .docx valide', async (t) => {
  let D, X;
  try { D = require('docx'); X = require('../js/export-docx.js'); } catch (e) { return t.skip('bibliothèque docx absente'); }
  const buf = await D.Packer.toBuffer(X.buildDocx(Rep.buildReport(filled())));
  assert.strictEqual(buf.slice(0, 2).toString(), 'PK');
});
