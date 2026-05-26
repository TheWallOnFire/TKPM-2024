/* eslint-disable */
import http from 'k6/http';
import { check, sleep } from 'k6';
import crypto from 'k6/crypto';
import encoding from 'k6/encoding';
import { Rate } from 'k6/metrics';

// Custom metric to track actual 500 server errors
export const serverErrors = new Rate('server_errors');

export const options = {
  stages: [
    { duration: '5s', target: 5 },   // Ramp up to 5 users over 5s
    { duration: '10s', target: 10 }, // Spike to 10 concurrent users for 10s
    { duration: '5s', target: 0 },   // Ramp down to 0
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],  // 95% of requests must complete below 500ms
    server_errors: ['rate<0.01'],      // Server Error rate (500) must be less than 1%
  },
};

const SECRET = 'super_secret_jwt_key_ticketbox_2024';
const CONCERT_ID = 'e0000000-0000-0000-0000-000000000001'; // Anh Trai Say Hi
const TICKET_TYPE_ID = 'd0000000-0000-0000-0000-000000000002'; // VIP Ticket

function generateJWT() {
  const header = { alg: 'HS256', typ: 'JWT' };
  
  // Use real user IDs from seed database (b0000000-...-000000000001 to 000000000020)
  const userIndex = (__VU % 20) + 1;
  const randomId = `b0000000-0000-0000-0000-${userIndex.toString().padStart(12, '0')}`;
  
  const payload = {
    id: randomId,
    email: `loaduser_${randomId}@ticketbox.vn`,
    role: 'AUDIENCE',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };

  const encodedHeader = encoding.b64encode(JSON.stringify(header), 'rawurl');
  const encodedPayload = encoding.b64encode(JSON.stringify(payload), 'rawurl');
  const signature = crypto.hmac('sha256', SECRET, `${encodedHeader}.${encodedPayload}`, 'base64rawurl');
  
  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

export default function () {
  const token = generateJWT();
  const url = 'http://backend-test:5000/api/orders';

  const payload = JSON.stringify({
    concertId: CONCERT_ID,
    items: [
      {
        ticketTypeId: TICKET_TYPE_ID,
        quantity: 1, // Buy 1 ticket per request
      },
    ],
    idempotencyKey: `idem-${__VU}-${__ITER}-${Date.now()}`,
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
  };

  const res = http.post(url, payload, params);

  // Track server errors (status 500+)
  serverErrors.add(res.status >= 500);

  // Assertions
  // 200 = Success, 400 = Sold out / validation error, 429 = Rate limited (expected under load)
  check(res, {
    'is status 200, 400, or 429': (r) => r.status === 200 || r.status === 400 || r.status === 429,
    'transaction time < 500ms': (r) => r.timings.duration < 500,
  });

  // Delay to simulate real user behavior and respect rate limits
  sleep(0.5 + Math.random() * 0.5);
}
