'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { test } = require('node:test');

const root = path.join(__dirname, '..');

function request(port, route, method = 'GET', body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : JSON.stringify(body);
    const req = http.request({
      host: '127.0.0.1',
      port,
      path: route,
      method,
      headers: data ? { 'Content-Type': 'application/json' } : {}
    }, res => {
      let response = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { response += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: response }));
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function postJson(port, route, body) {
  const response = await request(port, route, 'POST', body);
  assert.equal(response.status, 200);
  return JSON.parse(response.body);
}

async function getState(port, player) {
  const query = new URLSearchParams({
    code: player.code,
    playerId: player.playerId,
    token: player.token
  });
  const response = await request(port, `/api/state?${query}`);
  assert.equal(response.status, 200);
  return JSON.parse(response.body);
}

test('one shuffled room tag is shared across each round', async t => {
  const portServer = net.createServer();
  portServer.listen(0, '127.0.0.1');
  await once(portServer, 'listening');
  const port = portServer.address().port;
  await new Promise(resolve => portServer.close(resolve));

  const child = spawn(process.execPath, ['server.js', String(port)], {
    cwd: root,
    env: { ...process.env, MEME_DIR: path.join(root, 'memes') },
    stdio: 'ignore'
  });
  t.after(async () => {
    if (child.exitCode !== null) return;
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  });

  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (child.exitCode !== null) throw new Error('Game server exited before starting.');
    try {
      const response = await request(port, '/');
      if (response.status === 200) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.equal(ready, true, 'Game server did not start in time.');
  const gamePage = await request(port, '/');
  const templatePage = await request(port, '/test');
  assert.match(gamePage.body, /Runden-Tag:/);
  assert.equal(templatePage.status, 200);
  assert.match(templatePage.body, /Vorlagen-Testmodus/);

  const host = await postJson(port, '/api/create', {
    name: 'Host',
    settings: { rounds: 3, tags: ['Schule', 'Tiere', 'Klassiker'] }
  });
  const guest = await postJson(port, '/api/join', {
    code: host.code,
    name: 'Guest'
  });
  assert.equal(host.ok, true);
  assert.equal(guest.ok, true);

  const action = player => ({
    code: player.code,
    playerId: player.playerId,
    token: player.token
  });
  assert.equal((await postJson(port, '/api/action', {
    ...action(host),
    type: 'start'
  })).ok, true);

  const tags = [];
  for (let round = 1; round <= 3; round++) {
    const hostState = await getState(port, host);
    const guestState = await getState(port, { ...guest, code: host.code });
    assert.equal(hostState.round, round);
    assert.deepEqual(hostState.tags, ['Schule', 'Tiere', 'Klassiker']);
    assert.equal(typeof hostState.roundTag, 'string');
    assert.ok(hostState.tags.includes(hostState.roundTag));
    assert.deepEqual(guestState.tags, hostState.tags);
    assert.equal(guestState.roundTag, hostState.roundTag);
    tags.push(hostState.roundTag);

    if (round < 3) {
      assert.equal((await postJson(port, '/api/action', {
        ...action(host),
        type: 'skip'
      })).ok, true);
    }
  }
  assert.equal(new Set(tags).size, 3, 'Tags should not repeat before all selected tags are used.');
});
