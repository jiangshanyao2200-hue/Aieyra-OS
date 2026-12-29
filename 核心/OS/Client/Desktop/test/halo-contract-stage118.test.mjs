import test from 'node:test';
import assert from 'node:assert/strict';
import { validateHalo, validateSelection } from '../../../Halo/contract/definition.mjs';

test('validateHalo accepts valid classic definition and validateSelection rejects control chars in name', () => {
  const validDef = { schema: 'aieyra.halo/1', preset: 'classic' };
  assert.deepEqual(validateHalo(validDef), validDef);

  const baseSel = {
    id: 'acme.halo',
    digest: 'a'.repeat(64),
    version: '1.0.0',
    name: 'Clean Halo',
    definition: validDef,
  };
  assert.equal(validateSelection(baseSel).name, 'Clean Halo');

  for (const badName of ['Bad\nName', 'Bad\x00Name', 'Bad\x1b[31mName', 'Bad\x7fName']) {
    assert.throws(
      () => validateSelection({ ...baseSel, name: badName }),
      /光圈包身份无效/,
      `validateSelection must reject control chars in ${JSON.stringify(badName)}`
    );
  }
});
