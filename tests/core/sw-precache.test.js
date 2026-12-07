import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

function listJs(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listJs(full));
    else if (name.endsWith('.js')) out.push(relative(ROOT, full).split('\\').join('/'));
  }
  return out;
}

function precacheList() {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const block = sw.match(/const PRECACHE = \[([\s\S]*?)\];/);
  assert.ok(block, 'sw.js must define const PRECACHE = [...]');
  return [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1].replace(/^\.\//, ''));
}

test('service worker precaches every app file', () => {
  const listed = new Set(precacheList());
  const required = ['', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', ...listJs(join(ROOT, 'src'))];
  for (const f of required) assert.ok(listed.has(f), `missing from PRECACHE: ${f || './'}`);
  for (const f of listed) {
    if (f === '') continue;
    assert.ok(statSync(join(ROOT, f)).isFile(), `PRECACHE lists a file that does not exist: ${f}`);
  }
});

test('cache name carries the app version', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.match(sw, new RegExp(`const VERSION = '${pkg.version.replace(/\./g, '\\.')}'`));
  assert.match(sw, /joseon-pixel-studio-v\$\{VERSION\}/);
});

test('manifest names the app', () => {
  const m = JSON.parse(readFileSync(join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.name, '조선 픽셀 스튜디오');
  assert.equal(m.short_name, '픽셀공방');
  assert.equal(m.start_url, './');
  assert.equal(m.display, 'standalone');
});
