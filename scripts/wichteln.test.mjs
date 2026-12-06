import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNames, drawNames, makeInvitation, openInvitation, parseInvitation, invitationUrl } from '../wichteln/core.js';

test('names: whitespace, duplicates, size limits', () => {
  assert.deepEqual(parseNames(' Anna \r\n\n Bén '), ['Anna', 'Bén']);
  for (const input of ['Anna', 'Anna\n anna ', 'Anna M.\nANNA  M.', 'Ａnna\nAnna', 'a'.repeat(101) + '\nB', Array.from({length: 51}, (_, i) => 'Name ' + i).join('\n')]) assert.throws(() => parseNames(input));
});
test('derangements are one-to-one and never self-assign', () => {
  for (const size of [2, 3, 5, 50]) {
    const names = Array.from({length: size}, (_, i) => 'Name ' + i);
    for (let trial = 0; trial < 100; trial++) {
      const pairs = drawNames(names);
      assert.deepEqual(pairs.map(p => p.giver), names);
      assert.deepEqual(pairs.map(p => p.recipient).sort(), [...names].sort());
      assert.ok(pairs.every(p => p.giver !== p.recipient));
    }
  }
});
test('invitation roundtrip, name confirmation, Unicode and repeated opening', async () => {
  const token = await makeInvitation('Änna M.', '李 🎁');
  assert.match(token, /^v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.deepEqual(await openInvitation(token, '  ÄNNA  M. '), { giver: 'Änna M.', recipient: '李 🎁' });
  assert.equal((await openInvitation(token, 'Änna M.')).recipient, '李 🎁');
  await assert.rejects(openInvitation(token, 'Ben'));
  assert.notEqual(await makeInvitation('Änna M.', '李 🎁'), token);
  const url = new URL(invitationUrl('https://tools.malaber.de/wichteln/?old=1#old', token));
  assert.equal(url.search, '');
  assert.equal(url.hash, '#draw=' + token);
});
test('invalid format, version and tampering are rejected', async () => {
  const token = await makeInvitation('Anna', 'Ben');
  const parts = token.split('.');
  parts[3] = (parts[3][0] === 'A' ? 'B' : 'A') + parts[3].slice(1);
  await assert.rejects(openInvitation(parts.join('.'), 'Anna'));
  for (const bad of ['', 'v2' + token.slice(2), token + '.', 'v1.a.b.c', 'x'.repeat(3001)]) assert.throws(() => parseInvitation(bad));
});
