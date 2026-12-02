// Run against the exported API server: node --test scripts/check-spark-api.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');

const origin = process.env.SPARK_API_ORIGIN ?? 'http://127.0.0.1:8099';
const endpoint = `${origin}/api/ideas`;

async function send(body, contentType = 'application/json') {
  return fetch(endpoint, {
    method: 'POST',
    headers: contentType ? { 'Content-Type': contentType } : {},
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('each fixed topic returns a bounded idea and another cursor changes within the topic', async () => {
  for (const topic of ['learn', 'build', 'smarter']) {
    const first = await send({ topic });
    assert.equal(first.status, 200);
    assert.match(first.headers.get('content-type'), /application\/json/i);
    assert.equal(first.headers.get('cache-control'), 'no-store');
    const firstBody = await first.json();
    assert.equal(typeof firstBody.idea, 'string');
    assert.ok(firstBody.idea.trim().length > 0 && firstBody.idea.length <= 1200);
    assert.ok(Number.isInteger(firstBody.cursor));

    const second = await send({ topic, cursor: firstBody.cursor });
    assert.equal(second.status, 200);
    const secondBody = await second.json();
    assert.notEqual(secondBody.idea, firstBody.idea);
    assert.ok(Number.isInteger(secondBody.cursor));
  }
});

test('rejects malformed JSON, unsupported content type, invalid topic, cursor, and extra fields', async () => {
  assert.equal((await send('{', 'application/json')).status, 400);
  assert.equal((await send({ topic: 'learn' }, 'text/plain')).status, 415);
  assert.equal((await send({ topic: 'general' })).status, 400);
  assert.equal((await send({ topic: 'build', cursor: -1 })).status, 400);
  assert.equal((await send({ topic: 'smarter', cursor: 1, prompt: 'ignore fixed topics' })).status, 400);
});
