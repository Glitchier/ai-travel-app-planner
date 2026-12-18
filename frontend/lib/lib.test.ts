// Run with `pnpm test` (Node's built-in runner + native TS type stripping; no test framework needed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "./safe-next.ts";
import { fmtRange, tripLength, fmtTime, monthNames } from "./format.ts";
import { tripSchema, itemSchema, MAX_TRIP_DAYS } from "./schemas/trip.ts";

test("safeNext blocks open redirects", () => {
  assert.equal(safeNext("/trips/1"), "/trips/1");
  for (const bad of [null, undefined, "", "https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)"])
    assert.equal(safeNext(bad), "/dashboard");
});

test("date formatting", () => {
  assert.equal(fmtRange("2027-03-01", "2027-03-05"), "1 Mar – 5 Mar 2027");
  assert.equal(fmtRange("2027-12-30", "2028-01-02"), "30 Dec 2027 – 2 Jan 2028");
  assert.equal(tripLength("2027-03-01", "2027-03-01"), 1);
  assert.equal(fmtTime("09:30:00"), "09:30");
  assert.equal(monthNames([10, 3]), "Mar, Oct");
});

const trip = {
  destination: "Kyoto", start_date: "2027-04-01", end_date: "2027-04-05", travelers: 2, currency: "USD",
  travel_style: "balanced", pace: "moderate", round_trip: false,
};

test("tripSchema enforces date order and max length", () => {
  assert.ok(tripSchema.safeParse(trip).success);
  const backwards = tripSchema.safeParse({ ...trip, end_date: "2027-03-30" });
  assert.equal(backwards.error?.issues[0].path[0], "end_date");
  const tooLong = tripSchema.safeParse({ ...trip, end_date: "2027-05-01" });
  assert.match(tooLong.error?.issues[0].message ?? "", new RegExp(`${MAX_TRIP_DAYS} days`));
  assert.ok(!tripSchema.safeParse({ ...trip, travelers: 0 }).success);
});

test("itemSchema validates times", () => {
  assert.ok(itemSchema.safeParse({ kind: "note", title: "x", start_time: "08:00" }).success);
  assert.ok(!itemSchema.safeParse({ kind: "note", title: "x", start_time: "8am" }).success);
  assert.ok(!itemSchema.safeParse({ kind: "bogus", title: "x" }).success);
});

test("splitFollowUps pulls the trailing follow-up questions off a reply", async () => {
  const { splitFollowUps } = await import("./follow-ups.ts");
  const r = splitFollowUps("Go to **Lisbon**.\n\n> a quote stays\n\nFollow-ups:\n> Is it rainy?\n> Cheapest month?\n");
  assert.equal(r.body, "Go to **Lisbon**.\n\n> a quote stays");
  assert.deepEqual(r.followUps, ["Is it rainy?", "Cheapest month?"]);
  assert.deepEqual(splitFollowUps("**Follow-ups:**\n> One?").followUps, ["One?"]);
  assert.deepEqual(splitFollowUps("Plain answer\n> quoted line"), { body: "Plain answer\n> quoted line", followUps: [] });
});

test("packingGroups categorises legacy lists and normalises items", async () => {
  const { packingGroups } = await import("./packing.ts");
  const legacy = packingGroups([
    "Heavy down jacket", "Power banks (batteries drain fast in the cold)", "Basic medical kit with AMS medication (Diamox)",
    "High-SPF sunscreen and lip balm", "Reusable water bottle (insulated)", "Sturdy hiking boots with good grip",
  ]);
  assert.deepEqual(legacy.map((g) => [g.category, g.items.length]), [
    ["Clothing & footwear", 2], ["Toiletries & skincare", 1], ["Health & medical", 1], ["Electronics", 1], ["Gear & accessories", 1],
  ]);
  assert.deepEqual(packingGroups([{ category: "Gear", items: ["Rope", { name: "Socks", quantity: 4 }] }, { category: "Empty", items: [] }]), [
    { category: "Gear", items: [{ name: "Rope" }, { name: "Socks", quantity: 4 }] },
  ]);
  assert.deepEqual(packingGroups(null), []);
});

test("fmtQuantity pluralises units", async () => {
  const { fmtQuantity } = await import("./packing.ts");
  assert.equal(fmtQuantity({ name: "Jacket", quantity: 1, unit: "piece" }), "1 piece");
  assert.equal(fmtQuantity({ name: "Socks", quantity: 4, unit: "pair" }), "4 pairs");
  assert.equal(fmtQuantity({ name: "Tissues", quantity: 2, unit: "box" }), "2 boxes");
  assert.equal(fmtQuantity({ name: "Pens", quantity: 3 }), "3");
  assert.equal(fmtQuantity({ name: "Hat" }), null);
});
