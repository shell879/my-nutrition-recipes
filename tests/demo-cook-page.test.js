const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'recipe-builder-demo', 'cook', 'index.html'), 'utf8');
const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
assert.match(html, /href="\/recipe-builder-demo\/"/);
assert.match(html, /select Cook, then choose Open full page/);

function runPage(search, handoff) {
  const message = { hidden: true };
  const root = {};
  const calls = [];
  const document = {
    title: 'Cook mode',
    querySelector(selector) {
      return selector === '#cookPageMessage' ? message : root;
    },
  };
  const CookMode = {
    loadHandoff(scope, id) {
      calls.push(['load', scope, id]);
      return handoff;
    },
    mount(element, options) {
      calls.push(['mount', element, options.scope]);
      return { show(drink) { calls.push(['show', drink]); } };
    },
  };
  vm.runInNewContext(script, {
    document, location: { search }, URLSearchParams, CookMode,
    fetch() { throw new Error('Cook page must not fetch demo recipes'); },
  });
  return { message, root, calls, document };
}

for (const search of ['', '?id=1', '?id=missing']) {
  const result = runPage(search, null);
  assert.equal(result.message.hidden, false);
  assert.equal(result.calls.some(([action]) => action === 'mount'), false);
}

const recipe = { id: 1, name: 'Edited recipe' };
const result = runPage('?id=1', recipe);
assert.equal(result.message.hidden, true);
assert.equal(result.document.title, 'Edited recipe · Cook mode');
assert.deepEqual(result.calls, [
  ['load', 'demo', '1'],
  ['mount', result.root, 'demo'],
  ['show', recipe],
]);
