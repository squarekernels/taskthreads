// Run with: node --test scripts/check-spark-client.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename);
const { fetchSparkIdea } = require('../src/utils/spark-request.ts');
const { loadSparkContext } = require('../src/utils/spark-context.ts');

test('client sends the same captured request on Retry and renders long valid ideas', async t => {
  const sent = [];
  const context = [{ name: 'Garden', tasks: [{ title: 'Sow', completed: true }], session: null }];
  const request = { topic: 'build', cursor: 42, context };
  let attempt = 0;
  const longIdea = 'A useful step. '.repeat(60);
  t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(url, '/api/ideas');
    assert.equal(options.headers['Content-Type'], 'application/json');
    sent.push(options.body);
    return ++attempt === 1 ? Response.json({ code: 'provider_failure' }, { status: 502 })
      : Response.json({ idea: longIdea, cursor: 43 });
  });
  await assert.rejects(fetchSparkIdea(request, new AbortController().signal), { kind: 'provider_failure' });
  const result = await fetchSparkIdea(request, new AbortController().signal);
  assert.equal(result.idea, longIdea.trim());
  assert.equal(sent[0], sent[1]);
});

test('client distinguishes backend, empty, invalid and provider failures', async t => {
  for (const [response, kind] of [
    [Response.json({ code: 'configuration' }, { status: 503 }), 'configuration'],
    [Response.json({ code: 'provider_auth' }, { status: 502 }), 'provider_auth'],
    [Response.json({}, { status: 429 }), 'rate_limit'],
    [new Response('<html>Not found</html>', { status: 404 }), 'backend'],
    [Response.json({ idea: ' ', cursor: 1 }), 'empty_response'],
    [Response.json({ idea: 'x'.repeat(1201), cursor: 1 }), 'invalid_response'],
  ]) {
    t.mock.method(global, 'fetch', async () => response);
    await assert.rejects(fetchSparkIdea({ topic: 'learn' }, new AbortController().signal), { kind });
    t.mock.restoreAll();
  }
});

test('client distinguishes network loss and cancellation', async t => {
  t.mock.method(global, 'fetch', async () => { throw new TypeError('network failure'); });
  await assert.rejects(fetchSparkIdea({ topic: 'smarter' }, new AbortController().signal), { kind: 'network' });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(fetchSparkIdea({ topic: 'smarter' }, controller.signal), { kind: 'timeout' });
});

test('progress context includes completed tasks and sessions, bounded to three threads', async () => {
  const queried = [];
  const db = {
    async getAllAsync(query, id) {
      queried.push(id);
      assert.match(query, /ORDER BY completed, id LIMIT 6/);
      return [{ title: 'x'.repeat(400), completed: 1 }];
    },
    async getFirstAsync() { return { accomplished: 'Done', blocker: 'Blocked', next_step: 'Practice' }; },
  };
  const context = await loadSparkContext(db, [1, 2, 3, 4].map(id => ({ id, name: 'n'.repeat(200) })));
  assert.deepEqual(queried, [1, 2, 3]);
  assert.equal(context[0].name.length, 160);
  assert.equal(context[0].tasks[0].title.length, 280);
  assert.equal(context[0].tasks[0].completed, true);
  assert.equal(context[0].session.next_step, 'Practice');
});

test('shared workspace context sends only bounded current workspace data', () => {
  const { sharedSparkContext } = require('../src/utils/shared-spark-context.ts');
  const snapshot = {
    inviteCode: 'PRIVATECODE',
    threads: ['a', 'b', 'c', 'd'].map(id => ({ id, name: 'n'.repeat(200) })),
    tasks: Array.from({ length: 9 }, (_, id) => ({ id: String(id), threadId: 'a', title: 't'.repeat(400), completed: id === 0 ? 1 : 0 })),
    sessions: [{ id: 's1', threadId: 'a', accomplished: 'old', blocker: '', next_step: 'old' }, { id: 's2', threadId: 'a', accomplished: 'a'.repeat(400), blocker: '', next_step: 'latest' }],
  };
  const context = sharedSparkContext(snapshot);
  assert.equal(context.length, 3);
  assert.equal(context[0].name.length, 160);
  assert.equal(context[0].tasks.length, 6);
  assert.equal(context[0].tasks[0].title.length, 280);
  assert.equal(context[0].session.next_step, 'latest');
  assert.equal(context[0].session.accomplished.length, 280);
  assert.ok(!JSON.stringify(context).includes('PRIVATECODE'));
});
