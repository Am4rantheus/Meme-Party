'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { after, test } = require('node:test');

const root = path.join(__dirname, '..');
const validator = path.join(root, 'tools', 'validate-meme-templates.js');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'meme-party-templates-'));
after(() => fs.rmSync(directory, { recursive: true, force: true }));

function runValidator() {
  return spawnSync(process.execPath, [validator, directory], { encoding: 'utf8' });
}

test('accepts sidecars with in-bounds boxes', () => {
  fs.writeFileSync(path.join(directory, 'template.jpg'), '');
  fs.writeFileSync(path.join(directory, 'template.json'), JSON.stringify({
    texts: ['fixed text'],
    boxes: [{ x: 5, y: 4, w: 90, h: 18 }]
  }));
  const result = runValidator();
  assert.equal(result.status, 0, result.stderr);
});

test('reports out-of-bounds boxes and orphan sidecars', () => {
  fs.writeFileSync(path.join(directory, 'template.json'), JSON.stringify({
    boxes: [{ x: 80, y: 5, w: 25, h: 15 }]
  }));
  fs.writeFileSync(path.join(directory, 'orphan.json'), '{}');
  const result = runValidator();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /outside the image bounds/);
  assert.match(result.stderr, /no matching template image/);
});
