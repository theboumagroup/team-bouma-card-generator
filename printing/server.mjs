import { officeRoute } from './office.mjs';
import { windowsPair } from './pairing.mjs';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const script = readFileSync(new URL('./windows.ps1', import.meta.url), 'utf8');
const hostedScript =
  `trap {
  if (!$officeSubmitting) { [Console]::WriteLine('rejected') }
  exit 1
}
` + script;

// A killed process may have spooled before we received any stdout.
export function hostedOutcome(code, output) {
  if (code === 0 && output.trim() === 'submitting\nqueued') return 'queued';
  if (code === 1 && output.trim() === 'rejected') return 'unavailable';
  return 'unknown';
}

export function windows(request, hosted = false) {
  return new Promise((resolve) => {
    const child = spawn(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        hosted ? hostedScript : script
      ],
      {
        windowsHide: true,
        timeout: hosted ? 30000 : 0,
        stdio: ['pipe', 'pipe', 'ignore']
      }
    );
    let output = '';
    child.stdout.on('data', (chunk) => {
      output += chunk;
    });
    child.stdin.on('error', () => {});
    child.on('error', () =>
      resolve(hosted && child.pid ? 'unknown' : 'unavailable')
    );
    child.on('close', (code) =>
      resolve(
        hosted
          ? hostedOutcome(code, output.replaceAll('\r', ''))
          : code === 0
          ? request.mode === 'print'
            ? output.includes('queued')
              ? 'queued'
              : 'unknown'
            : 'ready'
          : output.includes('submitting')
          ? 'unknown'
          : 'unavailable'
      )
    );
    child.stdin.end(JSON.stringify(request));
  });
}

const assets = new Map([
  ['/', 'text/html'],
  ['/card/style.css', 'text/css'],
  ['/dist/card.js', 'text/javascript'],
  ['/js/vendors/html2canvas.min.js', 'text/javascript'],
  ['/LICENSE', 'text/plain'],
  ['/THIRD_PARTY_NOTICES.md', 'text/plain'],
  ...['caveat', 'homemade-apple', 'liu-jian-mao-cao'].map((font) => [
    '/dist/fonts/' + font + '.woff2',
    'font/woff2'
  ])
]);
function valid(job) {
  if (
    !job ||
    !['card', 'label'].includes(job.kind) ||
    typeof job.id !== 'string' ||
    !/^[a-f0-9-]{36}$/.test(job.id) ||
    typeof job.png !== 'string' ||
    ![job.x, job.y].every((v) => Number.isFinite(v) && Math.abs(v) <= 6)
  )
    return false;
  const data = Buffer.from(job.png, 'base64');
  const [w, h] = job.kind === 'card' ? [1800, 1200] : [930, 270];
  return (
    data.length > 32 &&
    data.subarray(0, 16).toString('hex') ===
      '89504e470d0a1a0a0000000d49484452' &&
    data.readUInt32BE(16) === w &&
    data.readUInt32BE(20) === h
  );
}
export function service(token, run = windows, pairing) {
  const office = officeRoute(pairing, run, valid);
  const jobs = new Map();
  return createServer(async (req, res) => {
    const host = '127.0.0.1:' + req.socket.localPort;
    const reply = (code, value) =>
      res
        .writeHead(code, { 'Content-Type': 'application/json' })
        .end(JSON.stringify(value));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' blob: data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
    );
    try {
      if (req.headers.host !== host) return reply(403);
      if (req.url === '/office') return await office(req, res, reply);
      if (req.method === 'GET' && assets.has(req.url)) {
        const file = req.url === '/' ? '/index.html' : req.url;
        const bytes = readFileSync(new URL('..' + file, import.meta.url));
        return res
          .writeHead(200, { 'Content-Type': assets.get(req.url) })
          .end(bytes);
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== 'http://' + host ||
        req.headers.authorization !== 'Bearer ' + token ||
        req.headers['content-type'] !== 'application/json'
      )
        return reply(403);
      if (req.url === '/status')
        return reply(
          200,
          Object.fromEntries(
            await Promise.all(
              ['card', 'label'].map(async (kind) => [
                kind,
                await run({ mode: 'status', kind, x: 0, y: 0 })
              ])
            )
          )
        );
      if (req.url !== '/print') return reply(404);
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        if ((size += chunk.length) > 13000000) return reply(413);
        chunks.push(chunk);
      }
      const job = JSON.parse(Buffer.concat(chunks));
      if (!valid(job)) return reply(400);
      const key = job.kind + job.id;
      if (!jobs.has(key)) {
        const { kind, x, y, png } = job;
        jobs.set(key, run({ kind, x, y, png, mode: 'print' }));
      }
      const state = await jobs.get(key);
      if (state === 'unavailable') jobs.delete(key);
      reply(200, { state });
    } catch {
      reply(400);
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const token = randomBytes(32).toString('hex');
  service(token, windows, windowsPair()).listen(5000, '127.0.0.1', () =>
    console.log(
      'Private print link (Ctrl+C to stop)\nhttp://127.0.0.1:5000/#print=' +
        token
    )
  );
}
