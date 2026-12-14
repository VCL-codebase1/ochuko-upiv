import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

const failures = new Counter('unexpected_responses');
export const options = {
  scenarios: {
    routing: {
      executor: 'constant-vus',
      vus: 5,
      duration: '20s',
      exec: 'routing',
    },
    verification: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 10,
      exec: 'verification',
    },
    education: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 10,
      exec: 'education',
    },
    privacy: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 10,
      exec: 'privacy',
    },
    safety: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: 10,
      exec: 'safety',
    },
  },
  thresholds: {
    'http_req_duration{scenario:routing}': ['p(95)<250', 'p(99)<500'],
    'http_req_duration{scenario:verification}': ['p(95)<500'],
    'http_req_duration{scenario:education}': ['p(95)<500'],
    'http_req_duration{scenario:privacy}': ['p(95)<500'],
    'http_req_duration{scenario:safety}': ['p(95)<500'],
    unexpected_responses: ['count==0'],
    checks: ['rate==1'],
  },
};

const base = __ENV.BASE_URL || 'http://127.0.0.1:3000';
function observe(response, expected, code) {
  const valid = check(response, {
    'expected status': (result) => result.status === expected,
    'expected problem code': (result) => result.json('code') === code,
  });
  failures.add(valid ? 0 : 1);
}
export function routing() {
  observe(http.get(base + '/ci-missing-route'), 404, 'not_found');
}
export function verification() {
  observe(
    http.get(base + '/v1/public/verify/ci-fixture'),
    503,
    'verification_unavailable',
  );
}

export function education() {
  const response = http.get(base + '/v1/public/education?locale=en');
  const valid = check(response, {
    'education collection succeeds': (result) => result.status === 200,
    'education collection is bounded': (result) =>
      Array.isArray(result.json('items')) &&
      result.json('items').length <= 4 &&
      result.json('page.hasMore') === false,
  });
  failures.add(valid ? 0 : 1);
}

export function privacy() {
  // No unapproved legal copy is seeded into the running CI database.
  observe(
    http.get(base + '/v1/public/privacy-notice?locale=en'),
    404,
    'not_found',
  );
}

export function safety() {
  const response = http.get(base + '/v1/public/safety-alerts?limit=20');
  const valid = check(response, {
    'safety collection succeeds': (result) => result.status === 200,
    'safety collection is bounded': (result) =>
      Array.isArray(result.json('items')) &&
      result.json('items').length <= 20 &&
      result.json('page.limit') === 20 &&
      result.json('page.hasMore') === false,
  });
  failures.add(valid ? 0 : 1);
}
