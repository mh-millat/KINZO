import http from "k6/http";
import { check, sleep } from "k6";

// Usage:
//   k6 run -e BASE_URL=http://localhost:3000 scripts/load-test-k6.js
//
// Models high-read storefront traffic toward ~200k target users.
// Keep SSLCOMMERZ deferred; test authenticated COD checkout only in staging with test accounts.

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  stages: [
    { duration: "30s", target: 25 },
    { duration: "1m", target: 100 },
    { duration: "1m", target: 200 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<600", "p(99)<1200"],
  },
};

export default function () {
  const health = http.get(`${BASE_URL}/api/health`);
  check(health, { "health 200": (r) => r.status === 200 });

  const home = http.get(`${BASE_URL}/`);
  check(home, { "homepage 200": (r) => r.status === 200 });

  const brands = http.get(`${BASE_URL}/api/brands`);
  check(brands, { "brands 200": (r) => r.status === 200 });

  const categories = http.get(`${BASE_URL}/api/categories`);
  check(categories, { "categories 200": (r) => r.status === 200 });

  const products = http.get(`${BASE_URL}/api/store/products`);
  check(products, { "store products 200": (r) => r.status === 200 });

  sleep(1);
}
