// Pruebas de la IP para los frenos contra abusos. Correr: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { clientIp, ipBucket } from "./client-ip.ts";

test("la IP sale de x-real-ip y, si no, del primer valor de x-forwarded-for", () => {
  assert.equal(clientIp(new Headers({ "x-real-ip": "181.50.1.2", "x-forwarded-for": "1.1.1.1" })), "181.50.1.2");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": " 181.50.1.2 , 10.0.0.1" })), "181.50.1.2");
  assert.equal(clientIp(new Headers()), null);
});

test("una IPv4 se cuenta tal cual", () => {
  assert.equal(ipBucket("181.50.1.2"), "181.50.1.2");
  assert.equal(ipBucket(null), null);
});

test("una IPv6 se cuenta por su /64, escrita de cualquier forma", () => {
  const bucket = "2800:e2:2780:1a3::/64";
  assert.equal(ipBucket("2800:e2:2780:1a3:9d4c:1b2e:7f00:1"), bucket);
  assert.equal(ipBucket("2800:00e2:2780:01a3:0000:0000:0000:0002"), bucket);
  assert.equal(ipBucket("2800:e2:2780:1a3::5"), bucket);
  assert.equal(ipBucket("2800:E2:2780:1A3::abcd%eth0"), bucket);
  assert.equal(ipBucket("2800:e2::1"), "2800:e2:0:0::/64");
  assert.equal(ipBucket("::1"), "0:0:0:0::/64");
});
