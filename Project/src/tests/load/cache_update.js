import http from 'k6/http';
import { check, sleep } from 'k6';

// This script continuously hits the concert detail endpoint to measure 
// response time and ensure caching is working under load.
// To fully test US7 (cache updates within 5s after payment), 
// you would run this script in the background while another script or user
// performs a successful payment, then observe if the remaining tickets 
// count drops in the k6 output or by monitoring the backend.

export const options = {
  stages: [
    { duration: '30s', target: 200 }, // Ramp up to 200 users
    { duration: '1m', target: 200 },  // Stay at 200 users for 1 min
    { duration: '30s', target: 0 },   // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<500'], // 95% of requests under 500ms
  },
};

export default function () {
  // Use a fixed concert ID for testing, replace with actual ID
  const concertId = __ENV.CONCERT_ID || 'some-valid-concert-id';
  const url = `http://localhost:5000/api/concerts/${concertId}`;
  
  const res = http.get(url);

  check(res, {
    'status is 200': (r) => r.status === 200,
    // We could extract the remaining tickets if we wanted to log it
    // 'has ticket types': (r) => r.json('concert.ticketTypes').length > 0
  });

  sleep(1);
}
