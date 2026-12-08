import http from 'k6/http';
import { check, sleep } from 'k6';

// Usage:
// k6 run -e API_URL=https://YOUR_API_ID.execute-api.eu-central-1.amazonaws.com/prod load-test/load_test.js

export const options = {
  stages: [
    { duration: '20s', target: 25 },  // Warm up
    { duration: '40s', target: 80 },  // Traffic spike -> proves Lambda auto-scaling & triggers CloudWatch Alarm
    { duration: '20s', target: 0 },   // Cool down
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<1500'],
  },
};

const API_URL = __ENV.API_URL || 'https://example.com';

export default function () {
  const res = http.get(`${API_URL}/courses`);
  check(res, {
    'status is 200': (r) => r.status === 200,
    'returns courses JSON': (r) => r.body && r.body.includes('courses'),
  });
  sleep(0.5);
}
