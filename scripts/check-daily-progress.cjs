// Run with: node --experimental-strip-types --test scripts/check-daily-progress.cjs
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { test } = require('node:test');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { homeThreadsQuery, progressCounts, setTaskCompletion } = require('../src/utils/thread-progress.ts');
const { saveSession, subscribeToDailyCelebration, publishDailyCelebration } = require('../src/utils/daily-celebration.ts');
const { filteredGravity, gravityTilt } = require('../src/utils/liquid-tilt.ts');

test('tilt follows gravity, rejects missing data, and filters hand movement and noise', () => {
  const gravity = filteredGravity({ accelerationIncludingGravity: { x: 2, y: -9, z: 0 }, acceleration: { x: 2, y: 1, z: 0 } }, null);
  assert.deepEqual(gravity, { x: 0, y: 10 });
  assert.equal(gravityTilt(gravity, 0), 0);
  assert.equal(filteredGravity({ accelerationIncludingGravity: { x: NaN, y: 0, z: 0 }, acceleration: { x: 0, y: 0, z: 0 } }, null), null);
  assert.equal(filteredGravity({}, gravity), null);
  const sample = (x, y) => ({ accelerationIncludingGravity: { x, y, z: 0 }, acceleration: { x: 0, y: 0, z: 0 } });
  const smoothed = filteredGravity(sample(4, -10), gravity);
  assert.equal(smoothed.x, 1);
  assert.ok(gravityTilt(smoothed, 0) > 0);
  assert.ok(gravityTilt(smoothed, 0) < Math.atan2(4, 10));
  assert.equal(gravityTilt({ x: -5, y: 5 }, 0), -Math.PI / 4);
  assert.equal(gravityTilt({ x: 5, y: 5 }, 0), Math.PI / 4);
});

test('flat phones stay horizontal and crossing upside down follows the shortest arc', () => {
  assert.equal(gravityTilt({ x: 0.1, y: -0.2 }, 1), 0);
  const previous = Math.PI - 0.01;
  const next = gravityTilt({ x: -0.1, y: -10 }, previous);
  assert.ok(next > Math.PI);
  assert.ok(Math.abs(next - previous) < 0.03);
});

test('checklists drive home indicators, weighted progress, and final-tick events across restarts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'thread-progress-'));
  const path = join(dir, 'threads.db');
  let db = new DatabaseSync(path);
  const connection = {
    runAsync(sql, ...params) { return db.prepare(sql).run(...params); },
    getFirstAsync(sql, ...params) { return db.prepare(sql).get(...params); },
    async withExclusiveTransactionAsync(write) {
      db.exec('BEGIN EXCLUSIVE');
      try {
        await write(connection);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const rows = () => db.prepare(homeThreadsQuery).all();
  function check(completed, total) {
    const fraction = total ? completed / total : 0;
    assert.deepEqual(progressCounts(rows()), {
      completed, total, percent: fraction * 100, fill: 0.01 + 0.99 * fraction,
    });
  }
  let events = 0;
  const unsubscribe = subscribeToDailyCelebration(() => events++);
  const tick = async (thread, task, value = 1) => {
    const previous = events;
    const changed = await setTaskCompletion(connection, thread, task, value, publishDailyCelebration);
    return { changed, celebrate: events > previous };
  };
  try {
    db.exec(`PRAGMA foreign_keys = ON;
      CREATE TABLE threads(id INTEGER PRIMARY KEY, name TEXT);
      CREATE TABLE sessions(id INTEGER PRIMARY KEY, thread_id INTEGER REFERENCES threads ON DELETE CASCADE,
        saved_at TEXT, accomplished TEXT, blocker TEXT, next_step TEXT);
      CREATE TABLE tasks(id INTEGER PRIMARY KEY, thread_id INTEGER REFERENCES threads ON DELETE CASCADE,
        completed INTEGER DEFAULT 0);`);
    check(0, 0);
    db.exec("INSERT INTO threads VALUES (1,'A'),(2,'B'),(3,'C')");
    check(0, 3);
    db.exec('INSERT INTO tasks VALUES (1,1,0),(2,1,0),(3,2,0)');
    const counts = (id) => {
      const row = rows().find(row => row.id === id);
      return [row.completed_count, row.task_count];
    };
    assert.deepEqual(counts(1), [0, 2]);
    assert.deepEqual(counts(3), [0, 0]);
    assert.equal((await tick(1, 1)).celebrate, false);
    assert.deepEqual(counts(1), [1, 2]);
    check(0, 3);
    assert.equal((await tick(1, 2)).celebrate, false);
    assert.deepEqual(counts(1), [2, 2]);
    check(1, 3);
    assert.equal((await tick(2, 3)).celebrate, false);
    check(2, 3); // Third thread has an empty checklist.
    await saveSession(connection, { threadId: 3, accomplished: 'read', blocker: '', nextStep: 'practice' });
    check(2, 3);
    db.exec('INSERT INTO tasks VALUES (4,3,0)');
    assert.deepEqual(await tick(3, 4), { changed: true, celebrate: true });
    check(3, 3);
    assert.deepEqual(await tick(3, 4), { changed: false, celebrate: false });
    assert.deepEqual(await tick(1, 4), { changed: false, celebrate: false });
    db.close();
    db = new DatabaseSync(path);
    check(3, 3);
    assert.equal(rows().find(row => row.id === 3).next_step, 'practice');
    assert.equal((await tick(1, 1, 0)).celebrate, false);
    check(2, 3);
    assert.equal((await tick(1, 1)).celebrate, true);
    db.exec('INSERT INTO tasks VALUES (5,1,0)');
    check(2, 3);
    db.exec('DELETE FROM tasks WHERE id = 5');
    check(3, 3);
    db.exec("INSERT INTO threads VALUES (4,'D')");
    check(3, 4);
    db.exec('DELETE FROM threads WHERE id = 4');
    check(3, 3);
    db.exec('DELETE FROM tasks WHERE thread_id = 3');
    check(2, 3);
    db.exec('DELETE FROM threads');
    check(0, 0);
    assert.equal(events, 2);
  } finally {
    unsubscribe();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('task schema supports fresh install and v1 migration with scoped cascade deletion', () => {
  const fresh = new DatabaseSync(':memory:');
  try {
    fresh.exec(`PRAGMA foreign_keys = ON;
      CREATE TABLE threads (id INTEGER PRIMARY KEY, name TEXT);
      CREATE TABLE sessions (id INTEGER PRIMARY KEY, thread_id INTEGER REFERENCES threads(id) ON DELETE CASCADE);
      CREATE TABLE tasks (id INTEGER PRIMARY KEY, thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE, title TEXT NOT NULL, completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)));
      CREATE INDEX tasks_by_thread ON tasks(thread_id, id);
      PRAGMA user_version = 2;
      INSERT INTO threads VALUES (1, 'Piano'), (2, 'Website');
      INSERT INTO sessions VALUES (1, 1);`);
    fresh.prepare('INSERT INTO tasks (thread_id, title) VALUES (?, ?)').run(1, 'Warm up');
    fresh.prepare('INSERT INTO tasks (thread_id, title, completed) VALUES (?, ?, ?)').run(1, 'Practice scales', 1);
    fresh.prepare('INSERT INTO tasks (thread_id, title) VALUES (?, ?)').run(2, 'Review homepage');
    assert.deepEqual(fresh.prepare('SELECT title, completed FROM tasks WHERE thread_id = 1 ORDER BY id').all().map((row) => ({ title: row.title, completed: row.completed })), [
      { title: 'Warm up', completed: 0 }, { title: 'Practice scales', completed: 1 },
    ]);
    fresh.prepare('DELETE FROM threads WHERE id = ?').run(1);
    assert.equal(fresh.prepare('SELECT count(*) AS count FROM tasks WHERE thread_id = 1').get().count, 0);
    assert.equal(fresh.prepare('SELECT title FROM tasks').get().title, 'Review homepage');
  } finally { fresh.close(); }

  const upgraded = new DatabaseSync(':memory:');
  try {
    upgraded.exec(`PRAGMA foreign_keys = ON;
      CREATE TABLE threads (id INTEGER PRIMARY KEY, name TEXT);
      CREATE TABLE sessions (id INTEGER PRIMARY KEY, thread_id INTEGER REFERENCES threads(id) ON DELETE CASCADE, accomplished TEXT);
      INSERT INTO threads VALUES (7, 'Existing');
      INSERT INTO sessions VALUES (9, 7, 'Still here');
      PRAGMA user_version = 1;
      CREATE TABLE tasks (id INTEGER PRIMARY KEY, thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE, title TEXT NOT NULL, completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)));
      CREATE INDEX tasks_by_thread ON tasks(thread_id, id);
      PRAGMA user_version = 2;`);
    assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version, 2);
    assert.equal(upgraded.prepare('SELECT name FROM threads WHERE id = 7').get().name, 'Existing');
    assert.equal(upgraded.prepare('SELECT accomplished FROM sessions WHERE id = 9').get().accomplished, 'Still here');
    assert.equal(upgraded.prepare('SELECT count(*) AS count FROM tasks').get().count, 0);
  } finally { upgraded.close(); }
});

test('SkSL compiles in Skia and exposes the expected uniforms', async () => {
  const CanvasKit = await require('canvaskit-wasm/bin/full/canvaskit.js')();
  const { LIQUID_SHADER: source, SPHERE_SIZE: size } = require('../src/components/liquid-sphere-shader.ts');
  let error = '';
  const effect = CanvasKit.RuntimeEffect.Make(source, (message) => { error = message; });
  assert.ok(effect, error);
  assert.equal(effect.getUniformCount(), 6);
  // Render the actual shader at different angles. Rotating the liquid may move
  // pixels, but its total color coverage inside the circle must stay constant.
  const surface = CanvasKit.MakeSurface(size, size);
  assert.ok(surface);
  const canvas = surface.getCanvas();
  const coverage = (fill, tilt) => {
    canvas.clear(CanvasKit.TRANSPARENT);
    const shader = effect.makeShader([0, fill, 0, tilt, 0x26 / 255, 0x3c / 255, 0x35 / 255, 0xdb / 255, 0xe5 / 255, 0xd8 / 255]);
    const paint = new CanvasKit.Paint();
    paint.setShader(shader);
    paint.setAntiAlias(true);
    canvas.drawCircle(size / 2, size / 2, size / 2, paint);
    const pixels = canvas.readPixels(0, 0, { width: size, height: size, colorType: CanvasKit.ColorType.RGBA_8888, alphaType: CanvasKit.AlphaType.Unpremul, colorSpace: CanvasKit.ColorSpace.SRGB });
    assert.ok(pixels);
    let amount = 0;
    for (let i = 0; i < pixels.length; i += 4) amount += pixels[i] * pixels[i + 3] / 255;
    shader.delete();
    paint.delete();
    return amount / (size * size * 255);
  };
  for (const fill of [0.01, 0.25, 0.505, 0.8, 1]) {
    const horizontal = coverage(fill, 0);
    for (const tilt of [-1.2, -0.4, 0.4, 1.2, Math.PI]) {
      assert.ok(Math.abs(coverage(fill, tilt) - horizontal) < 0.003, `Fill coverage changed at fill=${fill}, tilt=${tilt}`);
    }
  }
  surface.delete();
  effect.delete();
});
