import { test, expect } from '@playwright/test';
import { service, windows } from '../../printing/server.mjs';
const token = 'a'.repeat(64);
let server, url, calls, failed;
test.beforeEach(async ({ page }) => {
  calls = [];
  failed = '';
  server = service(token, async (job) => {
    if (job.mode === 'status') return 'ready';
    calls.push(job);
    if (process.env.VERIFY_DRIVERS === '1') {
      const state = await windows({ ...job, mode: 'verify' });
      if (state !== 'ready') return 'unknown';
    }
    return failed === job.kind ? 'unavailable' : 'queued';
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port;
  await page.goto(url + '/#print=' + token);
  await expect(page.locator('#both')).toBeEnabled();
});
test.afterEach(() => server.close());
async function fill(page) {
  for (const [id, text] of Object.entries({
    mailName: 'Michael & Sarah Thompson',
    address: '204-123 Example Street',
    city: 'Whitby',
    province: 'on',
    postal: 'l1n1a1',
    message: 'Dear Michael and Sarah,\n\nThank you!\n\nMike'
  }))
    await page.fill('#' + id, text);
}
test('property never fills mailing address, four lines, sizing and overflow', async ({
  page
}) => {
  await fill(page);
  const hint = page.locator('#labelHint');
  await expect(hint).toHaveText('Arial 15 pt');
  await expect(page.locator('#labelPreview')).toHaveAttribute(
    'aria-label',
    /Whitby ON  L1N 1A1/
  );
  await page.fill('#property', '456 Other Street');
  await page.fill('#address', '');
  await page.click('#both');
  await expect(page.locator('#labelResult')).toContainText('current street');
  expect(calls).toHaveLength(0);
  await page.fill('#address', '123 Example Avenue');
  await page.fill('#extra', 'Apartment 204');
  await page.fill('#mailName', 'Alex Li');
  await expect(hint).toHaveText('Arial 12.5 pt');
  await page.fill(
    '#mailName',
    'Example Property Management Corporation Canada'
  );
  await expect(hint).toHaveText(/Arial (8|9|10)(\.5)? pt/);
  for (const id of ['mailName', 'city', 'address']) {
    await page.fill('#' + id, 'Very long example '.repeat(10));
    await expect(hint).toContainText('does not fit');
    await page.fill('#' + id, 'Example');
  }
  await page.fill('#address', '123 Street\nSecond line');
  await expect(hint).toContainText('does not fit');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    '456 Other'
  );
});
for (const kind of ['card', 'label'])
  test('combined and independent retry of ' + kind, async ({ page }) => {
    await fill(page);
    await page.click('summary');
    await page.fill('#x', kind === 'card' ? '-6' : '6');
    await page.fill('#y', kind === 'card' ? '-6' : '6');
    failed = kind;
    const other = kind === 'label' ? 'card' : 'label';
    await page.evaluate(() => {
      document.querySelector('#both').click();
      document.querySelector('#both').click();
    });
    await expect(page.locator('#' + other + 'Result')).toContainText(
      'Accepted',
      { timeout: 15000 }
    );
    await expect(
      page.locator('#' + kind + 'Result')
    ).toContainText('Not submitted', { timeout: 15000 });
    expect(calls).toHaveLength(2);
    await expect(page.locator('#both')).toBeDisabled();
    failed = '';
    await page.click('#refresh');
    await page.click('#' + kind);
    await expect(page.locator('#' + kind + 'Result')).toContainText(
      'Accepted',
      { timeout: 15000 }
    );
    await page.click('#' + kind);
    await expect(page.locator('#both')).toBeEnabled();
    expect(calls.filter((j) => j.kind === other)).toHaveLength(1);
    expect(calls.filter((j) => j.kind === kind)).toHaveLength(2);
  });
test('helper rejects wrong origin, missing token and invalid jobs, deduplicates IDs', async ({
  page,
  request
}) => {
  await fill(page);
  await page.click('#label');
  await expect(page.locator('#labelResult')).toContainText('Accepted', {
    timeout: 15000
  });
  const headers = { Origin: url, Authorization: 'Bearer ' + token };
  const data = { ...calls[0], id: crypto.randomUUID() };
  const send = (h, d) =>
    request
      .post(url + '/print', { headers: h, data: d })
      .then((r) => r.status());
  expect(await send({ Origin: url }, data)).toBe(403);
  expect(await send({ ...headers, Origin: 'https://example.org' }, data)).toBe(
    403
  );
  for (const patch of [
    { kind: 'other' },
    { kind: 'card' },
    { x: 7 },
    { png: 'invalid' }
  ])
    expect(await send(headers, { ...data, ...patch })).toBe(400);
  expect(
    await Promise.all([send(headers, data), send(headers, data)])
  ).toEqual([200, 200]);
  expect(calls).toHaveLength(2);
});
