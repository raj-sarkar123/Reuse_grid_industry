import test from "node:test";
import assert from "node:assert/strict";
import { schemas } from "../features/account/validation.ts";
import { destination, protectedPath } from "../lib/security/redirects.ts";
import {
  clientIp,
  limits,
  developmentLimit,
} from "../lib/security/rate-limit.ts";
test("only protected internal destinations", () => {
  for (const path of [
    "https://example.org",
    "//example.org",
    "/dashboard/../login",
    "/company/%2e%2e/login",
    "/listings\\other",
    "/login",
    "/companies",
    "/dashboard%2fnext",
  ])
    assert.equal(destination(path), "/dashboard");
  assert.equal(
    destination("/company/profile?view=info"),
    "/company/profile?view=info",
  );
  assert.equal(protectedPath("/companies/one"), false);
});
test("form validation and untrusted fields", () => {
  const password = "a long passphrase";
  const values = {
    fullName: "Test Person",
    email: "Test@example.org",
    password,
    confirm: password,
    terms: true,
    role: "admin",
  };
  const result = schemas.signup.parse(values);
  assert.equal(result.email, "test@example.org");
  assert.ok(!("role" in result));
  for (const mutation of [
    { fullName: " " },
    { email: "wrong" },
    { password: "small", confirm: "small" },
    { confirm: "different" },
    { terms: false },
  ])
    assert.equal(
      schemas.signup.safeParse({ ...values, ...mutation }).success,
      false,
    );
  assert.ok(!schemas.reset.safeParse({ password, confirm: "wrong" }).success);
  assert.ok(!schemas.forgot.safeParse({ email: "bad" }).success);
});
test("development windows and trusted IP boundary", () => {
  process.env.NODE_ENV = "test";
  delete process.env.AUTH_TRUSTED_IP_HEADER;
  const headers = new Headers({ "x-forwarded-for": "192.0.2.1" });
  assert.throws(() => clientIp(headers));
  process.env.AUTH_TRUSTED_IP_HEADER = "x-client-ip";
  headers.set("x-client-ip", "192.0.2.2");
  assert.equal(clientIp(headers), "192.0.2.2");
  for (const [key, [count, seconds]] of Object.entries(limits)) {
    for (let i = 0; i < count; i++)
      assert.equal(developmentLimit(key, count, seconds, 100), 0);
    assert.equal(developmentLimit(key, count, seconds, 100), seconds);
    assert.equal(
      developmentLimit(key, count, seconds, 100 + seconds * 1000),
      0,
    );
  }
  process.env.NODE_ENV = "production";
  assert.throws(() => developmentLimit("x", 5, 60));
});
