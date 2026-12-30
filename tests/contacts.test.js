const test = require('node:test'), assert = require('node:assert');
const C = require('../js/contacts-core.js');

test('numéros : formats variés, plusieurs numéros, valeurs vides', () => {
  assert.deepStrictEqual(C.parsePhones('697 98 81 09 / 671 44 78 05'), ['697988109', '671447805']);
  assert.deepStrictEqual(C.parsePhones(676111404), ['676111404']);
  assert.deepStrictEqual(C.parsePhones('+237 699 38 66 86'), ['699386686']);
  assert.deepStrictEqual(C.parsePhones('Non renseigné'), []);
  assert.strictEqual(C.telUri('698754219'), 'tel:+237698754219');
  assert.strictEqual(C.fmtPhone('698754219'), '698 75 42 19');
});

test('import de lignes de tableur : catégories et contacts', () => {
  const it = C.fromRows([['ANNUAIRE'], ['N°', 'École', 'Directeur / Directrice', 'Téléphone'], ['PRIMAIRE PUBLIC'], ['1', 'A', 'X', '698 75 42 19'], ['2', 'B', 'Y', 'Non renseigné'], ['MATERNELLE'], ['1', 'C', 'Z', 676111404]]);
  assert.strictEqual(it.length, 3);
  assert.strictEqual(it[1].cat, 'PRIMAIRE PUBLIC'); assert.deepStrictEqual(it[1].tels, []);
  assert.strictEqual(it[2].cat, 'MATERNELLE'); assert.deepStrictEqual(it[2].tels, ['676111404']);
});

test('fusion, recherche, export CSV puis réimport', () => {
  const a = C.fromRows([['École', 'Directeur', 'Téléphone'], ['Ecole Un', 'P', '698 75 42 19']]);
  const m = C.merge(a, C.fromRows([['École', 'Directeur', 'Téléphone'], ['ECOLE UN', 'Q', '697 00 00 00'], ['Ecole Deux', 'R', '']]));
  assert.strictEqual(m.added, 1); assert.strictEqual(m.updated, 1); assert.strictEqual(m.items[0].nom, 'Q');
  assert.strictEqual(C.search(m.items, 'ecole deux').length, 1);
  assert.strictEqual(C.search(m.items, '697 00').length, 1);
  const back = C.fromCsv(C.toCsv(m.items));
  assert.deepStrictEqual(back.map(x => [x.cat, x.ecole, x.nom, x.tels]), m.items.map(x => [x.cat, x.ecole, x.nom, x.tels]));
});
