/* eslint-disable */
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';

http.setResponseCallback(http.expectedStatuses(
  { min: 200, max: 399 },
  400,
  401,
  409,
  429
));

export const serverErrors = new Rate('server_errors');
export const orderAttempts = new Counter('order_attempts');
export const orderCreated = new Counter('order_created');
export const soldOutOrRejected = new Counter('order_rejected_expected');

const MODE = __ENV.MODE || 'smoke';
const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';
const CONCERT_ID = __ENV.CONCERT_ID || 'e0000000-0000-0000-0000-000000000001';
const TICKET_TYPE_ID = __ENV.TICKET_TYPE_ID || 'd0000000-0000-0000-0000-000000000001';
const LOGIN_EMAIL = __ENV.LOGIN_EMAIL || 'user@ticketbox.vn';
const LOGIN_PASSWORD = __ENV.LOGIN_PASSWORD || '123456Aa';
const THINK_TIME = Number(__ENV.THINK_TIME || 0.5);

function buildOptions() {
  const commonThresholds = {
    server_errors: ['rate<0.02'],
    checks: ['rate>0.90'],
    http_req_duration: ['p(95)<1200', 'p(99)<2500'],
  };

  const modes = {
    smoke: {
      scenarios: {
        smoke: { executor: 'constant-vus', vus: 2, duration: '30s', exec: 'mixedJourney' },
      },
      thresholds: commonThresholds,
    },
    browse: {
      scenarios: {
        browse: { executor: 'ramping-vus', stages: [
          { duration: '30s', target: 50 },
          { duration: '1m', target: 100 },
          { duration: '30s', target: 0 },
        ], exec: 'browseJourney' },
      },
      thresholds: commonThresholds,
    },
    booking: {
      scenarios: {
        booking: { executor: 'ramping-vus', stages: [
          { duration: '30s', target: 50 },
          { duration: '1m', target: 100 },
          { duration: '30s', target: 0 },
        ], exec: 'bookingJourney' },
      },
      thresholds: commonThresholds,
    },
    race: {
      scenarios: {
        race: { executor: 'constant-vus', vus: Number(__ENV.VUS || 50), duration: __ENV.DURATION || '20s', exec: 'raceBookingJourney' },
      },
      thresholds: {
        server_errors: ['rate<0.02'],
        checks: ['rate>0.80'],
      },
    },
    stress: {
      scenarios: {
        stress: { executor: 'ramping-vus', stages: [
          { duration: '1m', target: 100 },
          { duration: '2m', target: 500 },
          { duration: '2m', target: 1000 },
          { duration: '1m', target: 0 },
        ], exec: 'mixedJourney' },
      },
      thresholds: commonThresholds,
    },
    spike: {
      scenarios: {
        spike: { executor: 'ramping-vus', stages: [
          { duration: '10s', target: 50 },
          { duration: '10s', target: Number(__ENV.VUS || 1000) },
          { duration: '30s', target: Number(__ENV.VUS || 1000) },
          { duration: '10s', target: 0 },
        ], exec: 'mixedJourney' },
      },
      thresholds: commonThresholds,
    },
    soak: {
      scenarios: {
        soak: { executor: 'constant-vus', vus: Number(__ENV.VUS || 100), duration: __ENV.DURATION || '30m', exec: 'mixedJourney' },
      },
      thresholds: commonThresholds,
    },
  };

  return modes[MODE] || modes.smoke;
}

export const options = buildOptions();

export function setup() {
  const loginRes = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify({
    email: LOGIN_EMAIL,
    password: LOGIN_PASSWORD,
  }), jsonHeaders());

  let token = null;
  try {
    token = loginRes.json('token');
  } catch (_) {
    token = null;
  }

  return { token };
}

function jsonHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return { headers };
}

function track(res) {
  serverErrors.add(res.status >= 500);
  return res;
}

function uniqueSuffix() {
  return `${__VU}-${__ITER}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loginJourney() {
  group('login', () => {
    const res = track(http.post(`${BASE_URL}/api/auth/login`, JSON.stringify({
      email: LOGIN_EMAIL,
      password: LOGIN_PASSWORD,
    }), jsonHeaders()));
    check(res, {
      'login returns token': r => r.status === 200 && !!r.json('token'),
    });
  });
  sleep(THINK_TIME);
}

export function browseJourney() {
  group('browse concerts', () => {
    const list = track(http.get(`${BASE_URL}/api/concerts?page=1&limit=10`));
    check(list, {
      'concert list ok': r => r.status === 200,
      'concert list has body': r => Array.isArray(r.json('concerts')),
    });

    const detail = track(http.get(`${BASE_URL}/api/concerts/${CONCERT_ID}`));
    check(detail, { 'concert detail ok': r => r.status === 200 });

    const ticketTypes = track(http.get(`${BASE_URL}/api/concerts/${CONCERT_ID}/ticket-types`));
    check(ticketTypes, { 'ticket types ok': r => r.status === 200 });
  });
  sleep(THINK_TIME + Math.random());
}

export function bookingJourney() {
  browseJourney();
  createGuestOrder(TICKET_TYPE_ID);
  sleep(THINK_TIME);
}

export function raceBookingJourney() {
  createGuestOrder(TICKET_TYPE_ID);
  sleep(0.05);
}

export function mixedJourney(data) {
  const roll = Math.random();
  if (roll < 0.15) {
    loginJourney();
  } else if (roll < 0.75) {
    browseJourney();
  } else {
    bookingJourney(data);
  }
}

function createGuestOrder(ticketTypeId) {
  orderAttempts.add(1);
  const suffix = uniqueSuffix();
  const payload = {
    concertId: CONCERT_ID,
    items: [{ ticketTypeId, quantity: 1 }],
    guestName: `Load Test ${suffix}`,
    guestEmail: `load-${suffix}@ticketbox.test`,
    guestPhone: `09${String((__VU * 100000 + __ITER) % 100000000).padStart(8, '0')}`,
    idempotencyKey: `load-${suffix}`,
  };

  const res = track(http.post(`${BASE_URL}/api/orders`, JSON.stringify(payload), jsonHeaders()));
  check(res, {
    'order created or expected rejection': r => [201, 200, 400, 409, 429].includes(r.status),
  });

  if (res.status === 201 || res.status === 200) {
    orderCreated.add(1);
  } else if ([400, 409, 429].includes(res.status)) {
    soldOutOrRejected.add(1);
  }
}
