import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const origin = "http://localhost:3000";
const body = {
  email: "buyer@example.invalid",
  fullName: "Sample Buyer",
  password: "Example1-Only",
  confirm: "Example1-Only",
  terms: true,
};
const verified = { user: { email_confirmed_at: "2026-01-01" }, session: {} };

function fixture(result, member = null) {
  const reply = async () => result;
  const client = {
    auth: {
      signUp: reply,
      resend: reply,
      signInWithPassword: reply,
      exchangeCodeForSession: reply,
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe() {} } },
      }),
    },
    from(table) {
      assert.equal(table, "organization_members");
      return {
        select: () => ({ maybeSingle: async () => ({ data: member }) }),
      };
    },
  };
  const deps = {
    "server-only": {},
    "next/headers": { cookies: async () => ({ set() {} }) },
    "@/lib/supabase/server": { getServerClient: async (options) => { if(result.retryAfter) options.onThrottle(result.retryAfter); return client; } },
    "@/lib/supabase/session": {},
    "@/lib/security/origin": { siteOrigin: () => origin },
    "@/lib/security/redirects": require("../lib/security/redirects.ts"),
    "@/features/account/validation": require("../features/account/validation.ts"),
    "@/lib/auth/recovery": {},
    "./recovery": {},
  };
  function load(path) {
    const code = ts.transpileModule(readFileSync(path, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
    const exports = {};
    new Function("exports", "require", code)(
      exports,
      (name) => deps[name] ?? require(name),
    );
    return exports;
  }
  const operations = (deps["@/lib/auth/operations"] = load(
    "lib/auth/operations.ts",
  ));
  const callback = load("app/auth/callback/route.ts");
  return {
    submit: (mode = "signup") => operations.perform(mode, body, origin),
    verify: () =>
      callback.GET(new Request(origin + "/auth/callback?code=mock-code")),
  };
}

test("signup waits for verification and handles auto-confirmed sessions", async () => {
  for (const [data, next] of [
    [{ user: { identities: [{}] } }, "/verify-email"],
    [verified, "/company/profile"],
  ]) {
    const response = await fixture({ data }).submit();
    assert.equal((await response.json()).next, next);
  }
});

test("signup handles duplicate, missing user, email quota and provider throttle", async () => {
  for (const [result, status, error] of [
    [{ data: { user: { identities: [] } } }, 409, "SIGNUP_CONFLICT"],
    [{ error: { code: "user_already_exists" } }, 409, "SIGNUP_CONFLICT"],
    [{ data: { user: null } }, 503, "UNAVAILABLE"],
    [
      { error: { status: 429, code: "over_email_send_rate_limit" } },
      429,
      "EMAIL_LIMIT",
    ],
    [{ error: { status: 429 } }, 429, "RATE_LIMIT_EXCEEDED"],
  ]) {
    const response = await fixture(result).submit();
    assert.equal(response.status, status);
    assert.equal((await response.json()).error, error);
    if (status === 429) assert.equal(response.headers.get("Retry-After"), null);
  }
});

test("signup and resend distinguish mail delivery failure from throttling and database errors", async () => {
  for (const mode of ["signup", "resend"]) {
    for (const [error, status, code] of [
      [{ status: 500, code: "unexpected_failure", message: "Error sending confirmation email" }, 502, "EMAIL_DELIVERY_FAILED"],
      [{ status: 500, message: '525 "5.7.1 Unauthorized IP address"' }, 502, "EMAIL_DELIVERY_FAILED"],
      [{ status: 400, code: "email_address_not_authorized" }, 502, "EMAIL_DELIVERY_FAILED"],
      [{ status: 400, code: "email_address_invalid" }, 400, "EMAIL_ADDRESS_INVALID"],
      [{ status: 403, code: "signup_disabled" }, 403, "SIGNUP_DISABLED"],
      [{ status: 429, message: "Error sending confirmation email" }, 429, "RATE_LIMIT_EXCEEDED"],
      [{ status: 500, message: "Database error saving new user" }, 503, "UNAVAILABLE"],
    ]) {
      const response = await fixture({ error }).submit(mode);
      assert.equal(response.status, status);
      assert.deepEqual(await response.json(), { error: code });
    }
  }
});

test("login and callback route by membership and reject expired verification", async () => {
  for (const member of [null, { organization_id: "existing" }]) {
    const app = fixture({ data: verified }, member);
    const target = member ? "/dashboard" : "/company/profile";
    assert.equal((await (await app.submit("login")).json()).next, target);
    assert.equal(
      new URL((await app.verify()).headers.get("location")).pathname,
      target,
    );
  }
  const expired = await fixture({ error: {} }).verify();
  assert.equal(
    expired.headers.get("location"),
    origin + "/verify-email?status=expired",
  );
});

test("resend respects provider time and avoids inventing a quota reset",async()=>{
  for(const [result,expected] of [
    [{error:{code:"over_email_send_rate_limit",status:429}},null],
    [{error:{code:"over_email_send_rate_limit",status:429},retryAfter:"287"},"287"],
    [{error:{status:429,message:"You can only request this after 39 seconds."}},"39"],
  ]) {
    const response = await fixture(result).submit("resend");
    assert.equal(response.status,429);
    assert.equal(response.headers.get("Retry-After"),expected);
  }
});
