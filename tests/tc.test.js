const test = require('node:test');
const assert = require('node:assert');
const TC = require('../js/tc-core.js');

const close = (a, b) => Math.abs(a - b) < 0.01;

test('maquette fr-pri SIL (programmes) : totaux et taux recalculés', () => {
  const D = TC.emptyData();
  const f = [[57, 89, 122], [36, 56, 75], [33, 46, 70]];            // 3 premières disciplines
  f.forEach((v, i) => v.forEach((x, t) => TC.setCell(D, 'fr-pri', 'prog', 'sil', 'r' + i, t, x)));
  const out = TC.compute(D, 'fr-pri', 'prog', 'sil');
  assert.ok(close(out[0].pct[0], 45.238));            // 57/126
  const tot = out[out.length - 1];
  assert.strictEqual(tot.row.t, 'g');
  assert.strictEqual(tot.q, 494);
  assert.strictEqual(tot.f[0], 57 + 36 + 33);
  assert.ok(close(tot.pct[0], 126 / 494 * 100));
});

test('heures : la ligne Intégration/Évaluation/Remédiation suit la même règle que les autres (390 h à tous les trimestres)', () => {
  const D = TC.emptyData();
  const rows = TC.sectionFor('fr-pri', 'heu', 'sil').rows;
  const aier = rows.filter(r => /Intégration/i.test(r.label))[0];
  assert.ok(aier && aier.qt === undefined);
  TC.setCell(D, 'fr-pri', 'heu', 'sil', aier.id, 0, 90);
  TC.setCell(D, 'fr-pri', 'heu', 'sil', aier.id, 2, 385);
  const out = TC.compute(D, 'fr-pri', 'heu', 'sil');
  const o = out.filter(x => x.id === aier.id)[0];
  assert.strictEqual(o.q2, null);
  assert.deepStrictEqual(o.qT, [390, 390, 390]);
  assert.ok(close(o.pct[0], 90 / 390 * 100));
  assert.ok(close(o.pct[2], 385 / 390 * 100));
  const tot = out.slice(-1)[0];
  assert.deepStrictEqual(tot.qT, [1080, 1080, 1080]);
});

test('sous-totaux : « Total English/Literature » (Class 1) et rubriques hors total', () => {
  const D = TC.emptyData();
  const rows = TC.sectionFor('en-pri', 'prog', 'c1').rows;
  const tot = rows.filter(r => /Total English/.test(r.label))[0];
  assert.strictEqual(tot.t, 's');
  tot.of.forEach((id, i) => TC.setCell(D, 'en-pri', 'prog', 'c1', id, 0, i + 1));
  const o = TC.compute(D, 'en-pri', 'prog', 'c1').filter(x => x.id === tot.id)[0];
  assert.strictEqual(o.q, 70);
  assert.strictEqual(o.f[0], 1 + 2 + 3 + 4);
  const g = TC.compute(D, 'en-pri', 'prog', 'c1').slice(-1)[0];
  assert.strictEqual(g.q, 337);
});

test('rubrique sans quota (« / ») : exclue des calculs', () => {
  const rows = TC.sectionFor('fr-pre', 'heu', 'a1').rows;
  const nlc = rows.filter(r => /nationale/.test(r.label))[0];
  const o = TC.compute(TC.emptyData(), 'fr-pre', 'heu', 'a1').filter(x => x.id === nlc.id)[0];
  assert.strictEqual(o.na, true);
  assert.strictEqual(o.pct[0], null);
});

test('saisie : heures « 13h30 », décimales, valeurs invalides', () => {
  assert.strictEqual(TC.parseInput('13h30'), 13.5);
  assert.strictEqual(TC.parseInput('13,5'), 13.5);
  assert.strictEqual(TC.parseInput('85'), 85);
  assert.strictEqual(TC.parseInput(''), null);
  assert.strictEqual(TC.parseInput('/'), '/');
  assert.ok(Number.isNaN(TC.parseInput('abc')));
  assert.ok(Number.isNaN(TC.parseInput('12h75')));
  assert.strictEqual(TC.toInput(13.5, 'h'), '13h30');
  assert.strictEqual(TC.fmtV(34.5, 'h', 'fr'), '34 H 30');
  assert.strictEqual(TC.fmtV(172.5, 'h', 'en'), '172h30');
  assert.strictEqual(TC.fmtP(45.238), '45,24');
});

test('contrôles : plus de 100 % et valeurs cumulées décroissantes', () => {
  const D = TC.emptyData();
  TC.setCell(D, 'fr-pri', 'prog', 'sil', 'r0', 0, 130);   // quota 126
  TC.setCell(D, 'fr-pri', 'prog', 'sil', 'r0', 1, 100);
  const w = TC.validate(D);
  assert.ok(w.some(x => /dépasse 100/.test(x.msg)));
  assert.ok(w.some(x => /inférieur à T1/.test(x.msg)));
  assert.strictEqual(TC.validate(TC.emptyData()).length, 0);
});

test('normalisation : valeurs négatives ou inconnues ignorées', () => {
  const D = TC.normalize({ forms: { 'fr-pri': { prog: { sil: { r0: { f: [-3, 5, 'x'] }, zz: { f: [1, 1, 1] } } } } } });
  assert.deepStrictEqual(D.forms['fr-pri'].prog.sil.r0.f, [null, 5, null]);
  assert.strictEqual(D.forms['fr-pri'].prog.sil.zz, undefined);
});

test('trimestre : 1 par défaut, conservé à l’import, valeurs invalides ignorées', () => {
  assert.strictEqual(TC.emptyData().trim, 1);
  assert.strictEqual(TC.normalize({ trim: 2 }).trim, 2);
  assert.strictEqual(TC.normalize({ trim: 7 }).trim, 1);
});
