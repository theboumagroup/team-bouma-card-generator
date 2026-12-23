import { test, expect } from '@playwright/test';
import { randomUUID, randomBytes, webcrypto } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { service, hostedOutcome } from '../../printing/server.mjs';
import { initializeJournal, validPair } from '../../printing/office.mjs';

const origin = 'https://app.bouma.ca';
const headers = { origin, 'content-type': 'application/json' };
const workspace = randomUUID();
const key = randomBytes(32).toString('hex');
const subtle = webcrypto.subtle;
const secret = await subtle.importKey(
  'raw',
  Buffer.from(key, 'hex'),
  'AES-GCM',
  false,
  ['encrypt', 'decrypt']
);
const aes = (iv, type) => ({
  name: 'AES-GCM',
  iv,
  additionalData: Buffer.from('bouma-office-' + type + '-v1')
});
async function encrypt(job) {
  const iv = randomBytes(12);
  const bytes = await subtle.encrypt(
    aes(iv, 'request'),
    secret,
    Buffer.from(JSON.stringify(job))
  );
  return JSON.stringify({
    box: Buffer.concat([iv, Buffer.from(bytes)]).toString('base64')
  });
}
async function decode(response) {
  expect(response.status).toBe(200);
  const bytes = Buffer.from((await response.json()).box, 'base64');
  return JSON.parse(
    Buffer.from(
      await subtle.decrypt(
        aes(bytes.subarray(0, 12), 'receipt'),
        secret,
        bytes.subarray(12)
      )
    )
  );
}
let jobs, pair, dir, server, url, called, confirmed, run;
const request = () => ({
  id: randomUUID(),
  workspace,
  issued: Date.now(),
  jobs
});
const post = (body, h = headers, path = '/office') =>
  fetch(url + path, { method: 'POST', body, headers: h });
async function start(config) {
  if (server) await new Promise((resolve) => server.close(resolve));
  server = service(
    'local-secret',
    async (job, hosted) => {
      called.push([job.kind, job.mode, hosted]);
      return run(job);
    },
    config
  );
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port;
}
test.beforeEach(async ({ page }) => {
  jobs = await page.evaluate(() =>
    ['card', 'label'].map((kind) => {
      const canvas = document.createElement('canvas');
      canvas.width = kind === 'card' ? 1800 : 930;
      canvas.height = kind === 'card' ? 1200 : 270;
      return { kind, x: 0, y: 0, png: canvas.toDataURL().split(',')[1] };
    })
  );
  dir = mkdtempSync(join(tmpdir(), 'bouma-test-'));
  called = [];
  confirmed = [];
  run = () => 'queued';
  pair = {
    journal: join(dir, 'office.log'),
    key,
    workspace,
    confirm: async (kinds) => {
      confirmed.push(kinds);
      return true;
    }
  };
  initializeJournal(pair);
  await start(pair);
});
test.afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  server = undefined;
  rmSync(dir, { recursive: true });
});

test('CORS limited to production POST, no credentials, challenge proves helper without printing', async () => {
  const opts = {
    origin,
    'access-control-request-method': 'POST',
    'access-control-request-headers': 'content-type',
    'access-control-request-private-network': 'true'
  };
  const preflight = (patch) =>
    fetch(url + '/office', {
      method: 'OPTIONS',
      headers: { ...opts, ...patch }
    });
  const response = await preflight({});
  expect(response.status).toBe(204);
  expect(response.headers.get('access-control-allow-origin')).toBe(origin);
  expect(response.headers.get('access-control-allow-private-network')).toBe(
    'true'
  );
  expect(response.headers.get('access-control-allow-credentials')).toBeNull();
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(
    (
      await preflight({
        'access-control-request-headers': 'authorization, content-type'
      })
    ).status
  ).toBe(403);
  const challenge = { ...request(), jobs: [] };
  const data = await encrypt(challenge);
  expect(await decode(await post(data))).toEqual({
    id: challenge.id,
    workspace,
    results: {}
  });
  for (const patch of [
    { origin: 'https://trial.bouma.ca' },
    { origin: origin + '.invalid' },
    { origin: 'null' },
    { origin: url },
    { authorization: 'Bearer local-secret' },
    { cookie: 'x=y' },
    { 'content-type': 'text/plain' }
  ]) {
    const denied = await post(data, { ...headers, ...patch });
    expect(denied.status).toBe(403);
    expect(denied.headers.get('access-control-allow-origin')).toBeNull();
  }
  for (const path of ['/print', '/status', '/office?debug']) {
    expect(
      (
        await post(
          data,
          { ...headers, authorization: 'Bearer local-secret' },
          path
        )
      ).status
    ).toBe(403);
  }
  await start(undefined);
  expect((await post(data)).status).toBe(403);
  expect(called).toEqual([]);
  expect(confirmed).toEqual([]);
});

test('reject untrusted payloads, unpaired workspace, malformed dimensions and stale requests', async () => {
  const base = request();
  const box = await encrypt(base);
  expect((await post(JSON.stringify(base))).status).toBe(400);
  const bytes = Buffer.from(JSON.parse(box).box, 'base64');
  bytes[30] ^= 1;
  expect(
    (await post(JSON.stringify({ box: bytes.toString('base64') }))).status
  ).toBe(400);
  for (const patch of [
    { workspace: randomUUID() },
    { issued: Date.now() - 61000 },
    { issued: Date.now() + 60000 },
    { id: 'x' },
    { printer: 'Other' },
    { jobs: [jobs[0], jobs[0]] },
    { jobs: [{ ...jobs[0], kind: 'label' }] },
    { jobs: [{ ...jobs[0], x: 7 }] },
    { jobs: [{ ...jobs[1], mode: 'status' }] }
  ]) {
    expect((await post(await encrypt({ ...base, ...patch }))).status).toBe(400);
  }
  expect(called).toEqual([]);
  expect(confirmed).toEqual([]);
});

test('simultaneous and restarted replay rejected, one local confirmation, no images retained', async () => {
  const base = request();
  const data = await encrypt(base);
  const responses = await Promise.all([post(data), post(data)]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(await decode(responses.find((r) => r.ok))).toEqual({
    id: base.id,
    workspace,
    results: { card: 'submitted', label: 'submitted' }
  });
  const journal = readFileSync(pair.journal, 'utf8');
  expect(journal).toContain(base.id + ':card,label');
  for (const value of [workspace, key, jobs[0].png.slice(0, 24)])
    expect(journal).not.toContain(value);
  await start(pair);
  expect(
    (await post(await encrypt({ ...base, jobs: jobs.slice(1) }))).status
  ).toBe(409);
  expect(called).toEqual([
    ['card', 'print', true],
    ['label', 'print', true]
  ]);
  expect(confirmed).toEqual([['card', 'label']]);
});

for (const kind of ['card', 'label'])
  test('separate ' + kind + ' failure and explicit single retry', async () => {
    run = (job) => (job.kind === kind ? 'unavailable' : 'queued');
    const response = await decode(await post(await encrypt(request())));
    expect(response.results).toEqual({
      card: 'submitted',
      label: 'submitted',
      [kind]: 'unavailable'
    });
    run = () => 'queued';
    const retry = await decode(
      await post(
        await encrypt({
          ...request(),
          jobs: jobs.filter((j) => j.kind === kind)
        })
      )
    );
    expect(retry.results).toEqual({ [kind]: 'submitted' });
    expect(called.map(([k]) => k)).toEqual(['card', 'label', kind]);
  });

test('decline consumes job, interruption remains uncertain and fenced after restart', async () => {
  const decline = await encrypt(request());
  pair.confirm = async () => false;
  expect((await decode(await post(decline))).results).toEqual({
    card: 'failed',
    label: 'failed'
  });
  pair.confirm = async () => true;
  expect((await post(decline)).status).toBe(409);
  expect(called).toEqual([]);
  run = (job) => {
    if (job.kind === 'label') throw Error();
    return 'unknown';
  };
  const data = await encrypt(request());
  expect((await decode(await post(data))).results).toEqual({
    card: 'uncertain',
    label: 'uncertain'
  });
  await start(pair);
  expect((await post(data)).status).toBe(409);
  expect(called).toHaveLength(2);
});

test('lost HTTP result cannot resubmit after restart', async () => {
  const data = await encrypt({ ...request(), jobs: jobs.slice(0, 1) });
  run = () => {
    server.closeAllConnections();
    return 'queued';
  };
  await expect(post(data)).rejects.toThrow();
  await start(pair);
  expect((await post(data)).status).toBe(409);
  expect(called).toHaveLength(1);
});

test('journal cannot be silently recreated, corrupted, reset or rebound', async () => {
  expect(validPair({ key, workspace })).toBe(true);
  expect(validPair({ key, workspace, trial: true })).toBe(false);
  expect(validPair({ key: 'short', workspace })).toBe(false);
  expect(() => initializeJournal(pair)).toThrow();
  const data = await encrypt(request());
  const initial = readFileSync(pair.journal, 'utf8');
  for (const content of [
    '',
    initial + 'partial',
    initial + randomUUID() + ':card:' + '0'.repeat(64) + '\n'
  ]) {
    writeFileSync(pair.journal, content);
    expect((await post(data)).status).toBe(400);
  }
  rmSync(pair.journal);
  expect((await post(data)).status).toBe(400);
  initializeJournal({ ...pair, workspace: randomUUID() });
  expect((await post(data)).status).toBe(400);
  expect(called).toEqual([]);
  expect(confirmed).toEqual([]);
});

test('only explicit driver evidence confirms queue acceptance or pre-submit rejection', () => {
  expect(hostedOutcome(0, 'submitting\nqueued\n')).toBe('queued');
  expect(hostedOutcome(1, 'rejected\n')).toBe('unavailable');
  for (const code of [0, 1, null]) {
    for (const output of ['', 'submitting', 'submitting\nrejected', 'queued']) {
      expect(hostedOutcome(code, output)).toBe('unknown');
    }
  }
});

test('loss of a reservation while waiting for approval prevents submission', async () => {
  pair.confirm = async () => {
    rmSync(pair.journal);
    return true;
  };
  expect((await decode(await post(await encrypt(request())))).results).toEqual({
    card: 'failed',
    label: 'failed'
  });
  expect(called).toEqual([]);
});
