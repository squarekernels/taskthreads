// Deployed-backend verification, using only fresh disposable workspaces.
// No credentials, deployment URLs or raw errors are logged.
import assert from 'node:assert/strict';
import { ConvexClient } from 'convex/browser';
import { anyApi as api } from 'convex/server';
process.loadEnvFile('.env.local');
const clients = Array.from({ length: 3 }, () => new ConvexClient(process.env.EXPO_PUBLIC_CONVEX_URL, { logger: false }));
const [a, b, isolated] = clients;
const cleanup = new Set();
const timeout = setTimeout(() => { console.error('FAIL: Live verification timed out.'); process.exitCode = 1; void Promise.all(clients.map(c => c.close())); }, 45000);
async function issue(c) {
  const result = await c.action(api.credentials.issueDevice, {});
  assert.ok(result.device, 'Device issuance failed');
  return result.device;
}
async function create(c, device) {
  const result = await c.action(api.credentials.create, { device });
  assert.ok(result.workspaceId, 'Workspace creation failed');
  cleanup.add(result.workspaceId);
  return result.workspaceId;
}
function watch(c, workspaceId) {
  let latest; const waiters = [];
  const unsubscribe = c.onUpdate(api.workspaces.snapshot, { workspaceId }, value => {
    latest = value;
    for (const waiter of [...waiters]) if (waiter.predicate(value)) { waiters.splice(waiters.indexOf(waiter), 1); waiter.resolve(value); }
  });
  return { unsubscribe, wait(predicate) { if (latest !== undefined && predicate(latest)) return Promise.resolve(latest); return new Promise(resolve => waiters.push({ predicate, resolve })); } };
}
async function verifyGlobal() {
  // Token buckets refill during network round trips; do not assume 61 serial
  // requests must exhaust a 60/minute bucket. Bound attempts and wall clock.
  for (let i = 0; i < 180; i++) {
    const result = await a.action(api.credentials.join, { device: `unregistered-rotation-${i}`, code: 'INVALID' });
    assert.ok(result.error === 'device' || result.error === 'rate_limit');
    if (result.error === 'rate_limit') {
      console.log('PASS: Live global invite limiter rejected attempts with rotating unregistered device values.');
      return;
    }
  }
  throw new Error('Global budget not reached within probe bounds');
}
try {
  if (process.argv.includes('--global-only')) { await verifyGlobal(); } else {
  const da = await issue(a); const db = await issue(b); const dc = await issue(isolated);
  const wa = await create(a, da); const wc = await create(isolated, dc);
  const initial = await a.query(api.workspaces.snapshot, { workspaceId: wa });
  assert.deepEqual(initial.threads, []);
  const joined = await b.action(api.credentials.join, { device: db, code: initial.inviteCode });
  assert.ok(joined.workspaceId); const wb = joined.workspaceId;
  const watchA = watch(a, wa); const watchB = watch(b, wb);
  const threadId = await a.mutation(api.data.createThread, { workspaceId: wa, name: 'Live disposable check' });
  await watchB.wait(s => s?.threads.length === 1);
  await b.mutation(api.data.renameThread, { workspaceId: wb, threadId, name: 'Renamed remotely' });
  await watchA.wait(s => s?.threads[0]?.name === 'Renamed remotely');
  await a.mutation(api.data.saveTask, { workspaceId: wa, threadId, title: 'Shared checklist' });
  const tasks = await watchB.wait(s => s?.tasks.length === 1); const taskId = tasks.tasks[0].id;
  await b.mutation(api.data.saveTask, { workspaceId: wb, threadId, taskId, title: 'Edited checklist' });
  await watchA.wait(s => s?.tasks[0]?.title === 'Edited checklist');
  assert.deepEqual(await b.mutation(api.data.tick, { workspaceId: wb, taskId, completed: true }), { changed: true, celebrate: true });
  await watchA.wait(s => s?.threads[0]?.completed === 1);
  await a.mutation(api.data.tick, { workspaceId: wa, taskId, completed: false });
  await watchB.wait(s => s?.threads[0]?.completed === 0);
  await b.mutation(api.data.recordSession, { workspaceId: wb, threadId, accomplished: 'Done', blocker: '', nextStep: 'Next synced step' });
  await watchA.wait(s => s?.threads[0]?.next_step === 'Next synced step');
  assert.deepEqual((await isolated.query(api.workspaces.snapshot, { workspaceId: wc })).threads, []);
  await assert.rejects(isolated.mutation(api.data.tick, { workspaceId: wc, taskId, completed: true }));
  await assert.rejects(isolated.mutation(api.data.renameThread, { workspaceId: wc, threadId, name: 'forbidden' }));
  await a.mutation(api.data.deleteTask, { workspaceId: wa, taskId });
  await watchB.wait(s => s?.tasks.length === 0);
  await b.mutation(api.data.deleteThread, { workspaceId: wb, threadId });
  await watchA.wait(s => s?.threads.length === 0 && s.sessions.length === 0);
  console.log('PASS: Two independent live WebSocket clients received thread/task CRUD, ticks, sessions and derived completion automatically. Third workspace isolated.');
  // Same saved bearer in a brand-new connection reads the same data.
  const reopened = new ConvexClient(process.env.EXPO_PUBLIC_CONVEX_URL, { logger: false });
  try { assert.equal((await reopened.query(api.workspaces.snapshot, { workspaceId: wa })).inviteCode, initial.inviteCode); }
  finally { await reopened.close(); }
  console.log('PASS: Capability reused on a fresh client connection (not an AsyncStorage/phone restart test).');
  for (let i = 0; i < 4; i++) assert.equal((await b.action(api.credentials.join, { device: db, code: 'INVALID' })).error, 'invalid_code');
  assert.equal((await b.action(api.credentials.join, { device: db, code: 'INVALID' })).error, 'rate_limit');
  console.log('PASS: Live per-device limiter persists failed attempts. Global limiter checked in automated backend tests.');
  await a.mutation(api.workspaces.remove, { workspaceId: wa }); cleanup.delete(wa);
  await watchB.wait(s => s === null);
  assert.equal((await isolated.action(api.credentials.join, { device: dc, code: initial.inviteCode })).error, 'invalid_code');
  watchA.unsubscribe(); watchB.unsubscribe();
  console.log('PASS: Deletion pushed missing-workspace signal to the other client and invalidated its invite. Automatic app recovery still requires phone verification.');

  }
} catch {
  console.error('FAIL: Live backend checks did not complete. Ensure your existing convex dev process has pushed the functions. No synchronization claim should be inferred.');
  process.exitCode = 1;
} finally {
  for (const workspaceId of cleanup) { try { await a.mutation(api.workspaces.remove, { workspaceId }); } catch { console.error('Disposable workspace cleanup could not be confirmed.'); } }
  clearTimeout(timeout); await Promise.all(clients.map(c => c.close()));
}
