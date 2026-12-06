import test from 'node:test';
import assert from 'node:assert/strict';
import { copyText, selectCopyText } from '../gift-draw/clipboard.js';
import { formatLinks } from '../gift-draw/core.js';

const links = [
  {giver:'Änna',url:'https://tools.malaber.de/gift-draw/#draw=token&theme=classic#%C3%84nna'},
  {giver:'李',url:'https://tools.malaber.de/gift-draw/#draw=other&theme=birthday#%E6%9D%8E'}
];

function fakeDocument(command) {
  const calls = [];
  const field = {
    value: '',
    focus: () => calls.push('focus'),
    select: () => calls.push('select'),
    setSelectionRange: (start,end) => calls.push(['range',start,end]),
    remove: () => calls.push('remove')
  };
  const doc = {
    activeElement: {focus: () => calls.push('restore')},
    createElement: tag => { assert.equal(tag,'textarea'); return field; },
    body: {append: el => {assert.equal(el,field); calls.push('append');}},
    execCommand: command === undefined ? undefined : name => {
      assert.equal(name,'copy');
      calls.push(['copy',field.value]);
      return command();
    }
  };
  return {doc,calls,field};
}

test('single and multiline copy preserve exact text including URL fragments and Unicode', async () => {
  for (const text of [links[0].url,formatLinks(links)]) {
    const {doc,calls} = fakeDocument(() => true);
    const pending = copyText(text,doc,{clipboard:{writeText:()=>assert.fail('unnecessary async copy')}});
    assert.deepEqual(calls,['append','focus','select',['range',0,text.length],['copy',text],'remove','restore']);
    assert.equal(await pending,true);
  }
});
test('modern clipboard runs synchronously on fallback and reports success only after resolution', async () => {
  for (const command of [undefined,()=>false,()=>{throw Error('not supported');}]) {
    const {doc} = fakeDocument(command);
    let received;
    const pending = copyText(formatLinks(links),doc,{clipboard:{writeText: text => {received=text; return Promise.resolve();}}});
    assert.equal(received,formatLinks(links));
    assert.equal(await pending,true);
  }
});
test('denial or missing clipboard APIs returns false for manual selection', async () => {
  const {doc,field,calls} = fakeDocument(()=>false);
  assert.equal(await copyText(links[0].url,doc,{}),false);
  assert.equal(await copyText(links[0].url,doc,{clipboard:{writeText:()=>Promise.reject(Error('denied'))}}),false);
  field.value = formatLinks(links);
  selectCopyText(field);
  assert.deepEqual(calls.slice(-3),['focus','select',['range',0,field.value.length]]);
});
