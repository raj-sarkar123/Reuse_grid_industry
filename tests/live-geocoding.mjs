import { photon } from "../lib/geocoding/photon.ts";
import assert from "node:assert/strict";
process.env.NODE_ENV = "development";
const places = await photon({ text: "Pune, Maharashtra, India" });
assert.ok(places?.length && places.some((p) => p.address.includes("Pune")));
const point = places[0];
assert.ok(
  point.latitude > 17 &&
    point.latitude < 20 &&
    point.longitude > 72 &&
    point.longitude < 75,
);
await new Promise((resolve) => setTimeout(resolve, 2500));
const nearby = await photon(point);
assert.ok(nearby?.[0]?.address);
console.log("Live Photon search and reverse lookup passed");
