import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNames, drawNames, makeInvitation, openInvitation, parseInvitation, invitationUrl, readInvitationHash, addParticipant, formatLinks } from '../gift-draw/core.js';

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
  assert.equal(url.hash, '#draw=' + token + '&theme=classic');
});
test('invalid format, version and tampering are rejected', async () => {
  const token = await makeInvitation('Anna', 'Ben');
  const parts = token.split('.');
  parts[3] = (parts[3][0] === 'A' ? 'B' : 'A') + parts[3].slice(1);
  await assert.rejects(openInvitation(parts.join('.'), 'Anna'));
  for (const bad of ['', 'v2' + token.slice(2), token + '.', 'v1.a.b.c', 'x'.repeat(3001)]) assert.throws(() => parseInvitation(bad));
});

test('badges validate individual names and normalize duplicates', () => {
  const names = addParticipant([], ' Änna M. ');
  assert.deepEqual(names, ['Änna M.']);
  assert.throws(() => addParticipant(names, 'änna  m.'), /duplicateName/);
  assert.throws(() => addParticipant(names, ' '), /emptyName/);
  assert.throws(() => addParticipant(names, 'x'.repeat(101)), /longName/);
  assert.throws(() => addParticipant(Array.from({length:50},(_,i)=>'N'+i), 'extra'), /maxNames/);
});
test('new invitation labels are URL-safe and are not trusted as identity', async () => {
  const name = 'Zoë # & 李';
  const token = await makeInvitation(name, 'Ben');
  const url = new URL(invitationUrl('https://tools.malaber.de/gift-draw/',token,'birthday',name));
  assert.ok(url.href.endsWith('#'+encodeURIComponent(name)));
  assert.equal(url.search,'');
  assert.deepEqual(readInvitationHash(url.hash),{token,theme:'birthday'});
  assert.deepEqual(readInvitationHash('#draw='+token),{token,theme:'christmas'});
  assert.deepEqual(readInvitationHash('#draw='+token+'&theme=bad#wrong'),{token,theme:'classic'});
  await assert.rejects(openInvitation(token,'wrong'));
  assert.equal((await openInvitation(token,name)).recipient,'Ben');
  assert.equal(formatLinks([{giver:name,url:url.href}]),name+'\n'+url.href);
});
