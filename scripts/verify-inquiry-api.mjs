import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const origin = process.argv[2] || 'http://localhost:3017';
assert.ok(
  ['localhost', '127.0.0.1'].includes(new URL(origin).hostname),
  'Local test only; disable mail credentials before running.',
);
const fixtures = [];
for (const interest of [
  'beratung',
  'nine-x',
  'nine-start',
  'nine-launch',
  'nine-growth',
  'crm',
  'website-ueberarbeiten',
  'webapp',
  'ads',
  'nine-scale',
]) {
  const body = {
    requestId: randomUUID(),
    interest,
    name: 'Lokaler Prozesstest',
    email: randomUUID() + '@example.test',
    phone: '+49 170 1234567',
    website: 'example.test',
    message: 'Nur lokale Prüfung.',
    fax: '',
    price: 1,
    goal: 'forged',
    package: 'forged',
  };
  const send = (payload) =>
    fetch(origin + '/api/website-anfrage', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  const response = await send(body);
  assert.equal(response.status, 201, await response.clone().text());
  assert.deepEqual(await response.json(), {
    accepted: true,
    id: body.requestId,
  });
  assert.equal(
    (await send(body)).status,
    200,
    'Exact retry remains idempotent',
  );
  assert.equal(
    (
      await send({
        ...body,
        interest: interest === 'beratung' ? 'nine-x' : 'beratung',
      })
    ).status,
    409,
    'An accepted interest cannot be overwritten',
  );
  fixtures.push({ id: body.requestId, interest });
}
for (const [path, value] of [
  ['/checkout/nine-start', 'nine-start'],
  ['/checkout/nine-launch', 'nine-launch'],
  ['/checkout/nine-growth', 'nine-growth'],
  ['/checkout/nine-x', 'nine-x'],
  ['/website-erstellen-lassen?paket=unsicher', 'nine-x'],
  ['/website-erstellen-lassen?paket=nine-growth', 'nine-growth'],
  ['/projekt-starten?service=CRM', 'crm'],
  ['/projekt-starten?service=Noch%20unklar', 'beratung'],
  ['/projekt-starten?paket=nine-launch', 'nine-launch'],
]) {
  const response = await fetch(origin + path, { redirect: 'manual' });
  assert.equal(response.status, 307, path);
  assert.equal(
    response.headers.get('location'),
    '/projekt-starten?interesse=' + value,
    path,
  );
}
writeFileSync(
  'outputs/inquiry-api-fixtures.json',
  JSON.stringify(fixtures, null, 2),
);
console.log(
  'PASS: 10 interests stored locally, exact retries, changed-interest conflicts and 9 legacy redirects.',
);
