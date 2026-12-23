import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes
} from 'node:crypto';
import {
  closeSync,
  fsyncSync,
  openSync,
  readFileSync,
  writeFileSync
} from 'node:fs';

const origin = 'https://app.bouma.ca';
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const exact = (value, fields) =>
  value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).length === fields.length &&
  fields.every((k) => Object.hasOwn(value, k));
const fresh = (issued) =>
  Number.isSafeInteger(issued) &&
  issued >= Date.now() - 60000 &&
  issued <= Date.now() + 5000;

function unpack(body, key) {
  const outer = JSON.parse(body);
  if (!exact(outer, ['box']) || typeof outer.box !== 'string') throw Error();
  const bytes = Buffer.from(outer.box, 'base64');
  if (bytes.length <= 28 || bytes.toString('base64') !== outer.box)
    throw Error();
  const decipher = createDecipheriv(
    'aes-256-gcm',
    Buffer.from(key, 'hex'),
    bytes.subarray(0, 12)
  );
  decipher.setAAD(Buffer.from('bouma-office-request-v1'));
  decipher.setAuthTag(bytes.subarray(-16));
  return JSON.parse(
    Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()])
  );
}

function receipt(value, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(key, 'hex'), iv);
  cipher.setAAD(Buffer.from('bouma-office-receipt-v1'));
  const bytes = cipher.update(JSON.stringify(value));
  return {
    box: Buffer.concat([
      iv,
      bytes,
      cipher.final(),
      cipher.getAuthTag()
    ]).toString('base64')
  };
}

export function validPair(pair) {
  return (
    exact(pair, ['workspace', 'key']) &&
    typeof pair.workspace === 'string' &&
    uuid.test(pair.workspace) &&
    typeof pair.key === 'string' &&
    /^[a-f0-9]{64}$/.test(pair.key)
  );
}

// A single loopback listener owns this journal. A reservation burns both parts
// before any asynchronous confirmation or possible Windows submission.
function sign({ key, workspace }, value) {
  return createHmac('sha256', Buffer.from(key, 'hex'))
    .update('bouma-office-journal-v1:' + workspace + ':' + value)
    .digest('hex');
}

export function initializeJournal({ journal, key, workspace }) {
  if (!validPair({ key, workspace })) throw Error();
  writeFileSync(journal, sign({ key, workspace }, 'start') + '\n', {
    flag: 'wx',
    flush: true,
    mode: 0o600
  });
}

function checkJournal(pair, id, kinds, verifyReservation = false) {
  const fd = openSync(pair.journal, 'r+');
  try {
    const rows = readFileSync(fd, 'utf8').split('\n');
    let previous = sign(pair, 'start');
    let reserved = false;
    if (rows.pop() !== '' || rows.shift() !== previous) throw Error();
    for (const row of rows) {
      const [nonce, parts, tag, ...extra] = row.split(':');
      if (
        extra.length ||
        !uuid.test(nonce) ||
        !['card', 'label', 'card,label'].includes(parts) ||
        sign(pair, previous + ':' + nonce + ':' + parts) !== tag
      )
        throw Error();
      if (id === nonce) {
        if (reserved || parts !== [...kinds].sort().join(',')) return false;
        reserved = true;
      }
      previous = tag;
    }
    if (verifyReservation) return reserved;
    if (reserved) return false;
    if (id) {
      const data = id + ':' + [...kinds].sort().join(',');
      writeFileSync(fd, data + ':' + sign(pair, previous + ':' + data) + '\n');
      fsyncSync(fd);
    }
    return true;
  } finally {
    closeSync(fd);
  }
}

export function officeRoute(pair, run, valid) {
  let busy = false;
  return async (req, res, reply) => {
    const h = req.headers;
    if (
      !pair ||
      req.socket.remoteAddress !== '127.0.0.1' ||
      h.origin !== origin ||
      'cookie' in h ||
      'authorization' in h ||
      'content-encoding' in h ||
      (req.method === 'POST' && h['content-type'] !== 'application/json') ||
      !['OPTIONS', 'POST'].includes(req.method)
    )
      return reply(403);
    res.setHeader('Access-Control-Allow-Origin', origin);
    if (req.method === 'OPTIONS') {
      if (
        h['access-control-request-method'] !== 'POST' ||
        h['access-control-request-headers']?.toLowerCase() !== 'content-type'
      )
        return reply(403);
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (h['access-control-request-private-network'] === 'true')
        res.setHeader('Access-Control-Allow-Private-Network', 'true');
      return reply(204);
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      if ((size += chunk.length) > 13000000) return reply(413);
      chunks.push(chunk);
    }
    const request = unpack(Buffer.concat(chunks), pair.key);
    if (!exact(request, ['id', 'workspace', 'issued', 'jobs']))
      return reply(400);
    const { id, workspace, issued, jobs } = request;
    if (
      typeof id !== 'string' ||
      !uuid.test(id) ||
      workspace !== pair.workspace ||
      !fresh(issued) ||
      !Array.isArray(jobs) ||
      jobs.length > 2 ||
      jobs.some(
        (job) =>
          !exact(job, ['kind', 'png', 'x', 'y']) ||
          !valid({ ...job, id }) ||
          Buffer.from(job.png, 'base64').toString('base64') !== job.png ||
          (job.kind === 'label' && (job.x !== 0 || job.y !== 0))
      )
    )
      return reply(400);
    const kinds = jobs.map((job) => job.kind);
    if (new Set(kinds).size !== kinds.length) return reply(400);
    const results = {};
    const send = () =>
      reply(200, receipt({ id, workspace, results }, pair.key));
    if (!jobs.length) {
      checkJournal(pair);
      return send();
    }
    if (!checkJournal(pair, id, kinds)) return reply(409);
    for (const kind of kinds) results[kind] = 'failed';
    if (busy || res.destroyed) return send();
    busy = true;
    try {
      if ((await pair.confirm(kinds)) !== true) return send();
      for (const job of jobs) {
        if (res.destroyed || !fresh(issued)) break;
        try {
          if (!checkJournal(pair, id, kinds, true)) break;
        } catch {
          break;
        }
        try {
          const state = await run({ ...job, mode: 'print' }, true);
          results[job.kind] =
            state === 'queued'
              ? 'submitted'
              : state === 'unavailable'
              ? 'unavailable'
              : 'uncertain';
        } catch {
          results[job.kind] = 'uncertain';
        }
      }
      return send();
    } finally {
      busy = false;
    }
  };
}
