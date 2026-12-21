const $ = (id) => document.getElementById(id);
const value = (id) => $(id).value.trim();
const postal = () =>
  value('postal')
    .toUpperCase()
    .replace(/\s/g, '')
    .replace(/^(.{3})(.{3})$/, '$1 $2');
export function mailingLines() {
  const locality = [value('city'), value('province').toUpperCase()]
    .filter(Boolean)
    .join(' ');
  return [
    ...value('address').split('\n'),
    value('extra'),
    [locality, postal()].filter(Boolean).join('  ')
  ].filter(Boolean);
}

function labelImage() {
  const preview = $('labelPreview').getContext('2d');
  preview.clearRect(0, 0, 2100, 675);
  const canvas = document.createElement('canvas');
  canvas.width = 930;
  canvas.height = 270;
  const ctx = canvas.getContext('2d');
  try {
    if (!['mailName', 'address', 'city', 'province', 'postal'].every(value))
      throw Error(
        'Enter a mailing name, current street, municipality, province and postal code for labels.'
      );
    if (
      !/^(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)$/i.test(value('province')) ||
      !/^[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ] \d[ABCEGHJKLMNPRSTVWXYZ]\d$/.test(
        postal()
      )
    )
      throw Error(
        'Use a Canadian province abbreviation and postal code such as ON and L1N 1A1.'
      );
    const lines = [value('mailName'), ...mailingLines()];
    for (let pt = 15; pt >= 8; pt -= 0.5) {
      const px = (pt * 300) / 72;
      ctx.font = px + 'px Arial, sans-serif';
      const step = px * 1.25;
      if (lines.length > 4 || lines.length * step > canvas.height) continue;
      const metrics = lines.map((line) => ctx.measureText(line));
      const top = -metrics[0].actualBoundingBoxAscent;
      const bottom =
        (lines.length - 1) * step + metrics.at(-1).actualBoundingBoxDescent;
      const baseline = (canvas.height - bottom - top) / 2;
      if (
        metrics.some((m, i) => {
          const y = baseline + i * step;
          return (
            m.width > 910 ||
            m.actualBoundingBoxLeft > 8 ||
            m.actualBoundingBoxRight > 918 ||
            y - m.actualBoundingBoxAscent < 4 ||
            y + m.actualBoundingBoxDescent > canvas.height - 4
          );
        })
      ) continue;
      lines.forEach((line, i) => ctx.fillText(line, 10, baseline + i * step));
      // Nominal stock at 600 dpi, with the driver image at its physical offset.
      preview.drawImage(canvas, 156, 68, 1860, 540);
      preview.canvas.setAttribute('aria-label', lines.join(', '));
      $('labelHint').textContent = 'Arial ' + pt + ' pt';
      return canvas;
    }
    throw Error(
      'Address does not fit. Shorten long lines and use at most four lines.'
    );
  } catch (e) {
    preview.canvas.setAttribute('aria-label', 'Incomplete label');
    $('labelHint').textContent = e.message;
    return null;
  }
}

export function setupPrinting(capture, settings) {
  const token = location.hash.match(/^#print=([a-f0-9]{64})$/)?.[1];
  if (token) history.replaceState(null, '', location.pathname);
  const kinds = ['card', 'label'];
  const last = {};
  let busy = false,
    availability = {};
  document.querySelector('.recipients').addEventListener('input', labelImage);
  labelImage();
  async function post(path, data) {
    const res = await fetch('/' + path, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(45000)
    });
    if (!res.ok) throw Error();
    return res.json();
  }
  function controls() {
    for (const k of kinds) $(k).disabled = busy || availability[k] !== 'ready';
    $('both').disabled = $('card').disabled || $('label').disabled;
    $('refresh').disabled = busy || !token;
  }
  async function check() {
    busy = true;
    controls();
    for (const k of kinds) $(k + 'Ready').textContent = 'Checking...';
    try {
      availability = token ? await post('status', {}) : {};
    } catch {
      availability = {};
    }
    for (const k of kinds)
      $(k + 'Ready').textContent = !token
        ? 'Open the private link from npm run print.'
        : availability[k] === 'ready'
        ? 'Ready'
        : 'Unavailable. Check helper, queue and stock settings.';
    busy = false;
    controls();
  }
  async function submit(selected) {
    if (busy) return;
    busy = true;
    controls();
    const editor = document.querySelector('.editor');
    editor.inert = true;
    try {
      const id = crypto.randomUUID();
      const jobs = [];
      for (const kind of selected) {
        const result = $(kind + 'Result');
        try {
          const { x, y } = kind === 'card' ? settings() : { x: 0, y: 0 };
          const image = kind === 'card' ? await capture(false) : labelImage();
          if (!image) throw Error($('labelHint').textContent);
          const png = image.toDataURL().split(',')[1];
          const signature = await crypto.subtle.digest(
            'SHA-256',
            new TextEncoder().encode([x, y, png].join(','))
          );
          const key = Array.from(new Uint8Array(signature)).join('.');
          if (
            last[kind] === key &&
            !confirm(
              'This ' + kind + ' may already be queued. Print another copy?'
            )
          )
            return;
          jobs.push({ kind, id, x, y, png, key });
        } catch (e) {
          result.textContent = e.message;
          return;
        }
      }
      await Promise.all(
        jobs.map(async ({ key, ...job }) => {
          const k = job.kind,
            result = $(k + 'Result');
          result.textContent = 'Submitting...';
          let state;
          try {
            state = (await post('print', job)).state;
          } catch {
            state = 'unknown';
          }
          if (state !== 'unavailable') last[k] = key;
          else availability[k] = 'unavailable';
          if (state === 'unavailable')
            $(k + 'Ready').textContent = 'Unavailable';
          result.textContent =
            state === 'queued'
              ? 'Accepted by Windows. Physical output unconfirmed.'
              : state === 'unavailable'
              ? 'Not submitted. Check printers, then retry only this ' + k + '.'
              : 'Submission uncertain. Check the Windows queue and output before retrying.';
        })
      );
    } finally {
      editor.inert = false;
      busy = false;
      controls();
    }
  }
  $('refresh').onclick = check;
  for (const k of kinds) $(k).onclick = () => submit([k]);
  $('both').onclick = () => submit(kinds);
  check();
}
