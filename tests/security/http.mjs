import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000';
const safety = await fetch(base + '/v1/public/safety-alerts?limit=20', {
  headers: { Origin: 'https://untrusted.example.invalid' },
});
assert.equal(safety.status, 200);
assert.equal(safety.headers.get('cache-control'), 'no-store');
assert.equal(safety.headers.get('x-content-type-options'), 'nosniff');
assert.equal(safety.headers.get('access-control-allow-origin'), null);
assert.ok(safety.headers.get('x-correlation-id'));
const safetyBody = await safety.json();
assert.ok(Array.isArray(safetyBody.items));
assert.ok(safetyBody.items.length <= 20);
assert.equal(safetyBody.page.limit, 20);
assert.equal(safetyBody.page.hasMore, false);

for (const [path, body] of [
  ['/v1/public/reports', { description: 'security probe' }],
  ['/v1/public/verify/image', { documentId: randomUUID() }],
]) {
  const unauthenticated = await fetch(base + path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      Origin: 'https://untrusted.example.invalid',
    },
    body: JSON.stringify(body),
  });
  assert.equal(unauthenticated.status, 400);
  assert.match(
    unauthenticated.headers.get('content-type'),
    /^application\/problem\+json/,
  );
  assert.equal(unauthenticated.headers.get('cache-control'), 'no-store');
  assert.equal(
    unauthenticated.headers.get('x-content-type-options'),
    'nosniff',
  );
  assert.equal(
    unauthenticated.headers.get('access-control-allow-origin'),
    null,
  );
  assert.ok(unauthenticated.headers.get('x-correlation-id'));
  const text = await unauthenticated.text();
  assert.doesNotMatch(text, /postgres|stack|password|token/);
  assert.equal(
    JSON.parse(text).correlationId,
    unauthenticated.headers.get('x-correlation-id'),
  );
}

const privacy = await fetch(base + '/v1/public/privacy-notice?locale=en', {
  headers: { Origin: 'https://untrusted.example.invalid' },
});
assert.equal(privacy.status, 404);
assert.match(
  privacy.headers.get('content-type'),
  /^application\/problem\+json/,
);
assert.equal(privacy.headers.get('cache-control'), 'no-store');
assert.equal(privacy.headers.get('x-content-type-options'), 'nosniff');
assert.equal(privacy.headers.get('access-control-allow-origin'), null);
assert.ok(privacy.headers.get('x-correlation-id'));
const privacyBody = await privacy.text();
assert.equal(JSON.parse(privacyBody).code, 'not_found');
assert.equal(
  JSON.parse(privacyBody).correlationId,
  privacy.headers.get('x-correlation-id'),
);
assert.doesNotMatch(
  privacyBody,
  /approval_reference|recorded_by|postgres|stack/,
);
const education = await fetch(base + '/v1/public/education?locale=en', {
  headers: { Origin: 'https://untrusted.example.invalid' },
});
assert.equal(education.status, 200);
assert.equal(education.headers.get('cache-control'), 'no-store');
assert.equal(education.headers.get('x-content-type-options'), 'nosniff');
assert.equal(education.headers.get('access-control-allow-origin'), null);
assert.ok(education.headers.get('x-correlation-id'));
const educationBody = await education.json();
assert.ok(Array.isArray(educationBody.items));
assert.ok(educationBody.items.length <= 4);
assert.equal(educationBody.page.hasMore, false);
const code = 'ci-sensitive-fixture';
const response = await fetch(base + '/v1/public/verify/' + code, {
  headers: { Origin: 'https://untrusted.example.invalid' },
});
assert.equal(response.status, 503);
assert.match(
  response.headers.get('content-type'),
  /^application\/problem\+json/,
);
assert.equal(response.headers.get('cache-control'), 'no-store');
assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN');
assert.equal(response.headers.get('x-powered-by'), null);
assert.equal(response.headers.get('access-control-allow-origin'), null);
assert.ok(response.headers.get('content-security-policy'));
const body = await response.text();
assert.equal(body.includes(code), false);
assert.equal(body.includes('postgres'), false);
assert.equal(body.includes('stack'), false);
assert.equal(
  JSON.parse(body).correlationId,
  response.headers.get('x-correlation-id'),
);
for (let attempt = 0; attempt < 30; attempt++) {
  const result = await fetch(base + '/v1/public/verify/' + code);
  if (result.status === 429) {
    assert.ok(Number(result.headers.get('retry-after')) > 0);
    assert.equal((await result.json()).code, 'rate_limited');
    console.log(
      'HTTP security headers, CORS, redaction and rate limiting passed',
    );
    process.exit(0);
  }
  assert.equal(result.status, 503);
}
throw new Error('Rate limiter did not reject repeated public requests');
