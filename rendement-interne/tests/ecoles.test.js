const test = require('node:test'), assert = require('node:assert');
const E = require('../js/ecoles-core.js');
function row(n, vals) { const r = []; r[0] = n; vals.forEach((v, i) => r[i + 1] = v); return r; }
const pad = (n) => Array.from({ length: n }, () => []);
function book() {
  const ident = pad(4).concat([row('LES ECOLES PRIMAIRES PUBLIQUES', []), row('LES ECOLES PRIMAIRES FRANCOPHONES', []),
    row('ECOLE TEST UN', ['2000', 0, 1, 1, 0, 0, 1, 0, 2, 0, 0, 1, 0, 1, 0, 0, 1, 2, 0, 0, 100, 5, 20, 40]),
    row('TEST DEUX G', ['2010', 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 50, 3, 0, 0]),
    row('Total EPF', []), row('LES ECOLES PRIMAIRES PRIVEES', []), row('LES ECOLES PRIMAIRES CATHOLIQUES', []), row('COLLEGE PRIVE', ['2001']), row('Total', [])]);
  const cours = pad(4).concat([row('LES ECOLES PRIMAIRES FRANCOPHONES', []),
    row('ECOLE TEST UN', [10, 10, 20, 5, 5, 10, 5, 5, 10, 5, 5, 10, 5, 5, 10, 5, 5, 10, 35, 35, 70]),
    row('TEST DEUX GUIDER', [10, 10, 20, 5, 5, 10, 5, 5, 10, 5, 5, 10, 5, 5, 10, 5, 5, 10, 35, 35, 70]), row('Total EPF', [])]);
  return { names: ['Identification EP', 'Effectifs par cours et sexe EP'], sheets: { 'Identification EP': ident, 'Effectifs par cours et sexe EP': cours } };
}
test('import annuaire : groupes, appariement par nom abrégé', () => {
  const r = E.parseAnnuaire(book());
  assert.strictEqual(r.items.length, 3);
  const s = r.items.find(x => x.nom === 'TEST DEUX G');
  assert.strictEqual(E.effCours(s).t, 70);
  assert.strictEqual(r.items.find(x => x.nom === 'COLLEGE PRIVE').sec, 'EPV');
  assert.strictEqual(r.items[0].sub, 'fra');
  assert.strictEqual(r.report.sansEffectif.length, 1);
});
test('riEff : inscrits par classe, présents seulement si saisis', () => {
  const items = E.parseAnnuaire(book()).items;
  let R = E.riEff(items);
  assert.strictEqual(R.eff.fra.SIL.eg, 20); assert.strictEqual(R.eff.fra.CE1.ef, 10); assert.strictEqual(R.eff.fra.SIL.pg, null);
  items[0].pres.SIL = { g: 7, f: 3 };
  R = E.riEff(items); assert.strictEqual(R.presents.fra, true); assert.strictEqual(R.eff.fra.SIL.pg, 7); assert.strictEqual(R.eff.fra.CP.pg, 0);
});
test('synthèse et année suivante', () => {
  const items = E.parseAnnuaire(book()).items;
  const t = E.synth(items, 'EP').find(x => x.id === 'TOT'); assert.strictEqual(t.v.g + t.v.f, 140);
  E.nextYear(items); assert.strictEqual(items[0].cours.CP.g, 10); assert.strictEqual(items[0].cours.SIL.g, null);
});
test('contrôles : présents > inscrits', () => {
  const items = E.parseAnnuaire(book()).items; items[0].pres.CP = { g: 99, f: 0 };
  assert.ok(E.controls(items).some(c => /Présents supérieurs/.test(c.msg)));
});
