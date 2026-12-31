import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { profileProgress } from "../features/company/schema.ts";
import { dashboardQuery, olderLink } from "../features/dashboard/schema.ts";
test("dashboard accepts precise cursor pairs only and no organization selectors", () => {
  const before = "2026-12-04T12:00:00.123456+00:00",
    cursor = randomUUID();
  assert.deepEqual(
    dashboardQuery.parse(
      Object.fromEntries(
        new URL(
          olderLink({ created_at: before, id: cursor }),
          "http://localhost",
        ).searchParams,
      ),
    ),
    { before, cursor },
  );
  for (const q of [
    { before },
    { cursor },
    { before, cursor: [cursor] },
    { before: "bad", cursor },
    { organization_id: cursor },
    { org: cursor },
  ])
    assert.equal(dashboardQuery.safeParse(q).success, false);
});
test("completion counts coordinates once, including zero, and ignores blank details", () => {
  const org = {
    name: "Grid",
    industry: "Glass",
    city: "City",
    state: "State",
    country: "Country",
    latitude: 0,
    longitude: 0,
    address: "HQ",
    phone: "123",
    email: "example@example.org",
    website: " ",
    description: "",
    logo_path: null,
  };
  assert.deepEqual(profileProgress(org), {
    percent: 75,
    missing: ["website", "description", "logo"],
  });
  assert.equal(
    profileProgress({
      ...org,
      website: "https://example.org",
      logo_path: "logo",
      description: "Glass",
    }).percent,
    100,
  );
  assert.equal(profileProgress({ ...org, latitude: null }).percent, 67);
});
