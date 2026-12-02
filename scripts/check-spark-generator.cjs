// Run with: node --test scripts/check-spark-generator.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const ts = require('typescript');

// Load the existing TypeScript modules without a server or extra dependencies.
require.extensions['.ts'] = (module, filename) => {
  module._compile(ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, filename);
};
const { generateIdea } = require('../src/server/spark-generator.ts');
const { POST } = require('../src/app/api/ideas+api.ts');
const completion = (idea = 'Build a tiny bookmark search. Start by indexing three saved links.') =>
  Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ idea }) } }] });
const request = body => new Request('https://spark.test/api/ideas', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

test('Spark provider integration', async t => {
  const saved = { ...process.env };
  t.after(() => {
    for (const name of ['LLM_BASE_URL', 'LLM_MODEL', 'LLM_API_KEY']) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  });
  t.mock.method(console, 'warn', () => {});
  process.env.LLM_MODEL = 'configured-model';
  process.env.LLM_API_KEY = 'test-server-key';

  await t.test('normalizes base and complete endpoint URLs and sends the configured request', async t => {
    for (const [base, expected] of [
      ['https://provider.test', 'https://provider.test/v1/chat/completions'],
      ['https://provider.test/v1/', 'https://provider.test/v1/chat/completions'],
      ['https://provider.test/openai/v1', 'https://provider.test/openai/v1/chat/completions'],
      ['https://provider.test/v1/chat/completions', 'https://provider.test/v1/chat/completions'],
      ['https://provider.test/v1/chat/completions/?version=1', 'https://provider.test/v1/chat/completions?version=1'],
    ]) {
      process.env.LLM_BASE_URL = base;
      t.mock.method(global, 'fetch', async (url, options) => {
        assert.equal(url, expected);
        assert.equal(options.method, 'POST');
        assert.equal(options.headers.Authorization, 'Bearer test-server-key');
        assert.equal(options.headers['Content-Type'], 'application/json');
        assert.ok(options.signal instanceof AbortSignal);
        const body = JSON.parse(options.body);
        assert.equal(body.model, 'configured-model');
        assert.equal(body.max_completion_tokens, 2048);
        assert.deepEqual(body.response_format, { type: 'json_object' });
        assert.equal(body.messages[0].role, 'system');
        assert.equal(body.messages[1].role, 'user');
        assert.match(body.messages[1].content, /project/);
        return completion();
      });
      const result = await generateIdea('build');
      assert.ok(result.idea.length <= 1200);
      assert.ok(Number.isInteger(result.cursor) && result.cursor >= 0 && result.cursor <= 65535);
      t.mock.restoreAll();
    }
  });

  await t.test('selects a prompt per topic and rejects a repeated completion', async t => {
    const prompts = new Set();
    t.mock.method(global, 'fetch', async (_, options) => {
      prompts.add(JSON.parse(options.body).messages[1].content);
      return completion();
    });
    for (const topic of ['learn', 'build', 'smarter']) await generateIdea(topic);
    assert.equal(prompts.size, 3);
    const first = await generateIdea('learn');
    await assert.rejects(generateIdea('learn', first.cursor), /repeated/i);
  });

  await t.test('fails before fetching for missing or invalid configuration', async t => {
    const upstream = t.mock.method(global, 'fetch', async () => completion());
    for (const name of ['LLM_BASE_URL', 'LLM_MODEL', 'LLM_API_KEY']) {
      const value = process.env[name];
      delete process.env[name];
      await assert.rejects(generateIdea('learn'), /configuration/);
      process.env[name] = value;
    }
    process.env.LLM_BASE_URL = 'file:///tmp/provider';
    await assert.rejects(generateIdea('learn'), /configuration/);
    process.env.LLM_BASE_URL = 'https://provider.test/v1';
    assert.equal(upstream.mock.callCount(), 0);
  });

  await t.test('rejects failed, malformed, empty, oversized and truncated completions without retrying', async t => {
    for (const response of [
      new Response('private provider details', { status: 401 }),
      new Response('not JSON'), Response.json({}), completion(''), completion('x'.repeat(1201)),
      Response.json({ choices: [{ finish_reason: 'length', message: { content: '{"idea":"partial"}' } }] }),
      Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'not JSON' } }] }),
    ]) {
      const upstream = t.mock.method(global, 'fetch', async () => response);
      await assert.rejects(generateIdea('learn'));
      assert.equal(upstream.mock.callCount(), 1);
      t.mock.restoreAll();
    }
  });

  await t.test('passes bounded progress context and rejects invalid API context', async t => {
    const context = [{ name: 'Learning', tasks: [{ title: 'Read', completed: true }], session: { accomplished: 'Chapter 1', blocker: '', next_step: 'Practice' } }];
    t.mock.method(global, 'fetch', async (_, options) => {
      const messages = JSON.parse(options.body).messages;
      assert.match(messages[2].content, /Chapter 1/);
      assert.match(messages[2].content, /completed/);
      return completion();
    });
    assert.equal((await POST(request({ topic: 'learn', context }))).status, 200);
    assert.equal((await POST(request({ topic: 'learn', context: [{ name: 'Invalid' }] }))).status, 400);
    assert.equal((await POST(request({ topic: 'build', context: Array(4).fill(context[0]) }))).status, 400);
  });

  await t.test('classifies authentication, model and provider-limit errors without exposing provider bodies', async t => {
    for (const [status, code] of [[401, 'provider_auth'], [403, 'provider_auth'], [404, 'provider_model'], [429, 'provider_limit'], [500, 'provider_failure']]) {
      t.mock.method(global, 'fetch', async () => new Response('private provider details', { status }));
      await assert.rejects(generateIdea('learn'), { code, upstreamStatus: status });
      t.mock.restoreAll();
    }
  });

  await t.test('aborts a slow upstream request after 15 seconds', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    t.mock.method(global, 'fetch', (_, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }));
    const pending = assert.rejects(generateIdea('build'), { code: 'timeout' });
    t.mock.timers.tick(15_000);
    await pending;
  });

  await t.test('existing API returns validated ideas and keeps upstream failures private', async t => {
    t.mock.method(global, 'fetch', async () => completion());
    const success = await POST(request({ topic: 'build' }));
    assert.equal(success.status, 200);
    assert.equal(success.headers.get('cache-control'), 'no-store');
    assert.equal(typeof (await success.json()).cursor, 'number');
    t.mock.restoreAll();
    t.mock.method(global, 'fetch', async () => { throw new Error('private provider details'); });
    const failure = await POST(request({ topic: 'learn' }));
    assert.equal(failure.status, 502);
    assert.deepEqual(await failure.json(), { error: 'The backend could not reach the AI provider. Please try again.', code: 'provider_network' });
    assert.equal((await POST(request({ topic: 'invalid' }))).status, 400);
  });
});
