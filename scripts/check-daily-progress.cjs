// Run with: node --experimental-strip-types --test scripts/check-daily-progress.cjs
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { test } = require('node:test');
const { localDayWindow, progressCounts, completedBySession, shouldCelebrateSessionSave, DAILY_PROGRESS_QUERY } = require('../src/utils/daily-progress.ts');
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

test('local days follow device timezone and daylight saving boundaries', () => {
  const original = process.env.TZ;
  try {
    process.env.TZ = 'Asia/Karachi';
    const day = localDayWindow(new Date('2026-12-02T12:00:00Z'));
    assert.equal(day.start, '2026-12-01T19:00:00.000Z');
    assert.equal(day.end, '2026-12-02T19:00:00.000Z');
    assert.equal(localDayWindow(new Date(day.midnight)).start, day.end);
    process.env.TZ = 'America/New_York';
    for (const [date, hours] of [['2026-03-08T12:00:00Z', 23], ['2026-11-01T12:00:00Z', 25]]) {
      const window = localDayWindow(new Date(date));
      assert.equal((Date.parse(window.end) - Date.parse(window.start)) / 3_600_000, hours);
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test('SQL counts threads once, includes midnight, excludes next midnight, and preserves history', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE threads (id INTEGER PRIMARY KEY);
      CREATE TABLE sessions (thread_id INTEGER, saved_at TEXT);
      INSERT INTO threads VALUES (1), (2), (3), (4);
      INSERT INTO sessions VALUES
        (1, '2026-12-01 19:00:00'), (1, '2026-12-02 09:00:00'),
        (2, '2026-12-01 18:59:59'), (3, '2026-12-02 19:00:00'),
        (4, '2026-12-02T18:59:59.999Z'), (99, '2026-12-02 10:00:00');`);
    const rows = db.prepare(DAILY_PROGRESS_QUERY).all('2026-12-01T19:00:00Z', '2026-12-02T19:00:00Z');
    assert.deepEqual(progressCounts(rows), { worked: 2, total: 4, fill: 0.505 });
    assert.equal(db.prepare('SELECT count(*) AS count FROM sessions').get().count, 6);
    assert.equal(progressCounts([]).fill, 0.01);
    assert.equal(progressCounts([{ id: 1, worked_today: 0 }]).fill, 0.01);
    assert.equal(progressCounts([{ id: 1, worked_today: 1 }]).fill, 1);
  } finally { db.close(); }
});

test('celebration needs a newly worked thread, not launch, deletion, or day rollover', () => {
  const previous = { day: 'today', threads: [{ id: 1, worked_today: 1 }, { id: 2, worked_today: 0 }] };
  const completed = { day: 'today', threads: [{ id: 1, worked_today: 1 }, { id: 2, worked_today: 1 }] };
  assert.equal(completedBySession(previous, completed), true);
  assert.equal(completedBySession(null, completed), false);
  assert.equal(completedBySession(completed, completed), false);
  assert.equal(completedBySession(previous, { ...completed, day: 'tomorrow' }), false);
  assert.equal(completedBySession(previous, { day: 'today', threads: [{ id: 1, worked_today: 1 }] }), false);
  assert.equal(completedBySession(previous, { day: 'today', threads: [] }), false);
});

test('save-time completion only fires for the first session on the final unfinished thread', () => {
  assert.equal(shouldCelebrateSessionSave([{ id: 1, worked_today: 0 }, { id: 2, worked_today: 0 }], 1), false);
  assert.equal(shouldCelebrateSessionSave([{ id: 1, worked_today: 1 }, { id: 2, worked_today: 0 }], 2), true);
  assert.equal(shouldCelebrateSessionSave([{ id: 1, worked_today: 1 }, { id: 2, worked_today: 1 }], 1), false);
  assert.equal(shouldCelebrateSessionSave([{ id: 1, worked_today: 0 }], 99), false);
  assert.equal(shouldCelebrateSessionSave([], 1), false);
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
  const source = readFileSync(require.resolve('../src/components/liquid-sphere-shader.ts'), 'utf8').split('`')[1];
  let error = '';
  const effect = CanvasKit.RuntimeEffect.Make(source, (message) => { error = message; });
  assert.ok(effect, error);
  assert.equal(effect.getUniformCount(), 6);
  // Render the actual shader at different angles. Rotating the liquid may move
  // pixels, but its total color coverage inside the circle must stay constant.
  const surface = CanvasKit.MakeSurface(136, 136);
  assert.ok(surface);
  const canvas = surface.getCanvas();
  const coverage = (fill, tilt) => {
    canvas.clear(CanvasKit.TRANSPARENT);
    const shader = effect.makeShader([0, fill, 0, tilt, 0x26 / 255, 0x3c / 255, 0x35 / 255, 0xdb / 255, 0xe5 / 255, 0xd8 / 255]);
    const paint = new CanvasKit.Paint();
    paint.setShader(shader);
    paint.setAntiAlias(true);
    canvas.drawCircle(68, 68, 68, paint);
    const pixels = canvas.readPixels(0, 0, { width: 136, height: 136, colorType: CanvasKit.ColorType.RGBA_8888, alphaType: CanvasKit.AlphaType.Unpremul, colorSpace: CanvasKit.ColorSpace.SRGB });
    assert.ok(pixels);
    let amount = 0;
    for (let i = 0; i < pixels.length; i += 4) amount += pixels[i] * pixels[i + 3] / 255;
    shader.delete();
    paint.delete();
    return amount / (136 * 136 * 255);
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
