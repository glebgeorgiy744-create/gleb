import assert from 'node:assert/strict';
import test from 'node:test';
import { identifierPattern, validateContactUpdate, validateMessage } from '../../src/api/validation.ts';

test('contact update checks exact keys, revision and UTF-16 length', () => {
  const valid = { name: 'x'.repeat(120), expectedRevision: 0 };
  assert.deepEqual(validateContactUpdate(valid), valid);
  for (const value of [
    null, [], {}, { ...valid, revision: 1 }, { ...valid, name: ' ' }, { ...valid, name: 'x'.repeat(121) },
    ...[-1, Infinity, 1.5, '0', Number.MAX_SAFE_INTEGER + 1].map(expectedRevision => ({ ...valid, expectedRevision })),
  ]) {
    assert.throws(() => validateContactUpdate(value), { code: 'invalid_input' });
  }
});

test('message keeps exact text and validates operation and contact ID rules', () => {
  const valid = { operationId: 'Op_1-test', text: ' Synthetic text. ' };
  assert.deepEqual(validateMessage(valid), valid);
  assert.equal(identifierPattern.test('a'.repeat(64)), true);
  for (const operationId of ['', 'a'.repeat(65), 'has space', 'x/', 'x\\', '%2f', 1]) {
    assert.throws(() => validateMessage({ ...valid, operationId }), { code: 'invalid_input' });
  }
  for (const text of ['', '\n  ', 'a'.repeat(4001), false]) {
    assert.throws(() => validateMessage({ ...valid, text }), { code: 'invalid_input' });
  }
  assert.throws(() => validateMessage({ ...valid, role: 'bot' }), { code: 'invalid_input' });
});
