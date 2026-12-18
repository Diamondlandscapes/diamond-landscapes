// node scripts/startup-order.test.mjs
// Startup order: app-seed.js calls load().then → applyRole → switchTab.
// IndexedDB can resolve while a later classic script is still downloading.
// switchTab builds its render map immediately, so a missing renderAttendance
// throws before the dashboard paints. renderDashboard then calls
// stopsForToday and countDoneToday with no typeof guard.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

function classicScripts(html) {
  const out = [];
  const re = /<script\b([^>]*)>/gi;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1];
    const src = /src="([^"]+)"/.exec(attrs);
    if (!src) continue;
    if (/type\s*=\s*["']module["']/i.test(attrs)) continue;
    if (/\basync\b/i.test(attrs) || /\bdefer\b/i.test(attrs)) continue;
    const file = src[1].split('?')[0];
    if (file.startsWith('scripts/')) out.push(file);
  }
  return out;
}

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const order = classicScripts(html);
const core = fs.readFileSync(path.join(root, 'scripts/app-core.js'), 'utf8');
const seed = fs.readFileSync(path.join(root, 'scripts/app-seed.js'), 'utf8');
const attendance = fs.readFileSync(path.join(root, 'scripts/attendance-ui.js'), 'utf8');
const weeks = fs.readFileSync(path.join(root, 'scripts/route-weeks.js'), 'utf8');

function indexOf(file) {
  const i = order.indexOf(file);
  assert.notEqual(i, -1, file + ' is not a blocking classic script in index.html');
  return i;
}

t('load().then is the startup gap in app-seed.js', () => {
  assert.match(seed, /load\(\)\.then\s*\(/);
  assert.match(seed, /applyRole\s*\(\s*['"]manager['"]\s*\)/);
});

t('switchTab reads renderAttendance while building the map', () => {
  assert.match(core, /attendance\s*:\s*renderAttendance\b/);
  assert.match(attendance, /function\s+renderAttendance\s*\(/);
});

t('renderDashboard calls week helpers with no guard', () => {
  assert.match(core, /function\s+renderDashboard\s*\(/);
  assert.match(core, /stopsForToday\s*\(/);
  assert.match(core, /countDoneToday\s*\(/);
  assert.match(weeks, /function\s+stopsForToday\s*\(/);
  assert.match(weeks, /function\s+countDoneToday\s*\(/);
});

t('attendance and route weeks load before app-seed', () => {
  const seedAt = indexOf('scripts/app-seed.js');
  const attendanceAt = indexOf('scripts/attendance-ui.js');
  const weeksAt = indexOf('scripts/route-weeks.js');
  assert.ok(attendanceAt < seedAt, 'scripts/attendance-ui.js loads after app-seed.js (' + attendanceAt + ' > ' + seedAt + ')');
  assert.ok(weeksAt < seedAt, 'scripts/route-weeks.js loads after app-seed.js (' + weeksAt + ' > ' + seedAt + ')');
});

t('app-boot stays after app-seed', () => {
  assert.ok(indexOf('scripts/app-boot.js') > indexOf('scripts/app-seed.js'));
});

console.log(n + ' passed');
