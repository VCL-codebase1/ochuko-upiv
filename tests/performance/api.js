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
  },
  thresholds: {
    'http_req_duration{scenario:routing}': ['p(95)<250', 'p(99)<500'],
    'http_req_duration{scenario:verification}': ['p(95)<500'],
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
