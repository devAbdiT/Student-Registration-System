/**
 * k6 load test modeling peak registration window opening (500–1,000 VUs).
 *
 * Run against a STAGING environment (never against production):
 *   k6 run -e BASE_URL=https://staging.example.com tests/load/k6-registration-peak.js
 */
import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "30s", target: 100 }, // warm-up
    { duration: "60s", target: 500 }, // target peak: 500 concurrent students
    { duration: "60s", target: 500 }, // hold peak
    { duration: "30s", target: 0 },   // cool-down
  ],
  thresholds: {
    http_req_duration: ["p(95)<800"],
    http_req_failed: ["rate<0.01"],
  },
};

const BASE_URL = (__ENV.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

export default function () {
  // 1. Cached public course catalog (non-personal)
  const catalogRes = http.get(`${BASE_URL}/api/catalog/public?page=1&pageSize=20`);
  check(catalogRes, {
    "catalog status 200": (r) => r.status === 200,
  });

  // 2. Login page render
  const loginPageRes = http.get(`${BASE_URL}/login`);
  check(loginPageRes, {
    "login page 200": (r) => r.status === 200,
  });

  sleep(1);
}
