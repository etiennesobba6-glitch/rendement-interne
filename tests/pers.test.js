const test = require('node:test'), assert = require('node:assert');
const P = require('../js/pers-core.js');
const mk = (o) => P.norm(Object.assign({ sec: 'EPP', ecole: 'ECOLE A', nom: 'X', sexe: 'M', grade: 'IEMP', mat: '123456-A' }, o));

test('statistiques : grades, rattachements et sexe', () => {
  const items = [mk({}), mk({ sexe: 'F', grade: 'MPEPS' }), mk({ grade: 'IC1' }), mk({ sexe: 'F', grade: 'ICR 2 ' }), mk({ grade: 'MC' }), mk({ grade: 'ICR26' }), mk({ sexe: '' })];
  const g = P.stats(items).find(b => b.id === 'ep').groups[2].g;
  assert.deepStrictEqual([g.IEMP.M, g.MEPS.F, g['IC0-5'].M, g.ICR2.F, g['MP/MC'].M], [1, 1, 1, 1, 1]);
  assert.strictEqual(g.F.M + g.F.F, 2); assert.strictEqual(g.C.M + g.C.F, 2); assert.strictEqual(g.T.M + g.T.F, 5); // ICR26 et sexe vide non comptés
});

test('contrôles : doublon de matricule, école sans directeur, directeur et niveau III', () => {
  const items = [mk({ nom: 'A', fonction: 'Dir.' }), mk({ nom: 'B', mat: '123456-A', classe: 'CM2' }), mk({ nom: 'C', ecole: 'ECOLE B', mat: '' })];
  const c = P.controls(items, new Date(2026, 0, 1)).map(x => x.cat);
  assert.ok(c.includes('Matricule en double')); assert.ok(c.includes('École sans directeur'));
  assert.ok(P.isDirector(items[0]) && !P.isDirector(items[1])); assert.ok(P.isNiveau3(items[1]) && !P.isNiveau3(items[0]));
  assert.ok(P.isNiveau3(mk({ classe: 'CM1/CM2' })) && P.isNiveau3(mk({ classe: 'CL5' })) && !P.isNiveau3(mk({ classe: 'CE2' })));
});

test('niveaux du primaire (I, II, III), classes multigrades et sections anglophones', () => {
  const L = (classe, sec) => P.levelsOf(mk({ classe, sec: sec || 'EPP' }));
  assert.deepStrictEqual(L('SIL'), [1]); assert.deepStrictEqual(L('CP B'), [1]); assert.deepStrictEqual(L('CE1-CE2'), [2]); assert.deepStrictEqual(L('CM1/2'), [3]);
  assert.deepStrictEqual(L('SIL-CE2'), [1, 2]); assert.deepStrictEqual(L('CE2-CM2'), [2, 3]); assert.deepStrictEqual(L('CL1-CL5'), [1, 2, 3]);
  assert.deepStrictEqual(L('CL5'), [3]); assert.deepStrictEqual(L('CL3/4'), [2]); assert.deepStrictEqual(L('CMII B'), [3]);
  assert.deepStrictEqual(L('N1', 'EMP'), []); assert.deepStrictEqual(L('', 'EPP'), []);
});
