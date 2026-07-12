import http from 'k6/http';
import { check, sleep } from 'k6';

// 80,000 requests in 5 minutes.
// To achieve this, we can set up a scenario with a constant arrival rate.
// 80000 / (5 * 60) = 266.66 requests per second.
// However, the user story mentions "70% in the first minute" (56,000 req in 1 min = 933 req/s)
// and the remaining 30% (24,000 req) in the next 4 minutes (100 req/s).

export const options = {
  scenarios: {
    burst_first_minute: {
      executor: 'constant-arrival-rate',
      rate: 933,
      timeUnit: '1s',
      duration: '1m',
      preAllocatedVUs: 1000,
      maxVUs: 3000,
    },
    steady_remaining_minutes: {
      executor: 'constant-arrival-rate',
      rate: 100,
      timeUnit: '1s',
      duration: '4m',
      startTime: '1m', // Starts after the burst
      preAllocatedVUs: 200,
      maxVUs: 500,
    },
  },
  thresholds: {
    // 99% of valid requests (HTTP 200) should be under 2s
    'http_req_duration{status:200}': ['p(99)<2000'],
  },
};

export default function () {
  // We hit a public endpoint to simulate traffic, e.g., viewing a concert
  // We should pick a known concert ID or just the list API
  const url = 'http://localhost:5000/api/concerts';
  
  const res = http.get(url);

  // According to Acceptance Scenario:
  // Gateway/Rate Limiter might respond with HTTP 429 for excess requests
  // Valid requests receive HTTP 200
  check(res, {
    'is status 200 or 429': (r) => r.status === 200 || r.status === 429,
  });

  // Since we are pushing from the same IP (localhost), 
  // Rate Limit (100 req/min/IP) will definitely trigger 429 immediately.
  // This satisfies the 429 requirement.
}
