import test from "node:test";
import assert from "node:assert/strict";
import { sample } from "../server/seed.ts";
import { context, dates, type Grid } from "../core/model.ts";
import { generate, recommend } from "../core/engine.ts";
import { validate, percent } from "../core/validate.ts";
const m = "2026-07",
  date = m + "-10",
  s = sample();
test("Calendar logic and leap year", () => {
  assert.equal(dates("2028-02").length, 29);
  const { need } = context(s);
  assert.deepEqual(
    [0, 1, 2, 4].map((i) => need(s.rules[i], m + "-15")),
    [1, 0, 0, 0],
  );
  assert.deepEqual(
    [0, 1, 2, 4].map((i) => need(s.rules[i], m + "-05")),
    [1, 0, 1, 0],
  );
  const r = structuredClone(s.rules[0]);
  r.weekday[3] = 4;
  assert.equal(need(r, m + "-01"), 4);
  r.dates[m + "-01"] = 0;
  assert.equal(need(r, m + "-01"), 0);
  assert.equal(percent([]), null);
  assert.equal(percent([{ date, rule: "x", staff: ["a"], required: 2 }]), 0);
});
test("Monthly benchmark and realistic staffing", () => {
  const start = performance.now(),
    g = generate(s, m),
    { issues, rows, ...stats } = validate(s, m, g);
  console.log(
    "generation + validation ms",
    Math.round(performance.now() - start),
    stats,
  );
  assert.equal(Object.keys(g).length, 32 * 31);
  assert.equal(stats.critical, 1);
  assert.equal(stats.coverage, 99.91);
  assert.equal(rows.filter((x) => x.required).length, 1116);
  assert.equal(g["e0" + date].status, "L");
  assert.equal(g["e112026-07-18"].status, "CO");
  assert(rows.some((x) => x.required === 2 && x.staff.length === 2));
  assert(Object.values(g).some((c) => c.jobs.length > 1));
  const options = recommend(s, m, g, {}, date, "r0");
  assert.equal(options[0].coverage, 100);
  assert(!options.some((o) => o.person === "e6"));
  const blocked = structuredClone(s);
  blocked.settings.backup = false;
  assert.equal(recommend(blocked, m, g, {}, date, "r0").length, 0);
  assert.equal(validate(s, "2026-08", generate(s, "2026-08")).critical, 0);
});
test("Independent checks reject corrupt schedules", () => {
  const x = sample(),
    g = generate(x, m),
    d = m + "-01",
    key = "e0" + d;
  const problem = (text: string) =>
    assert(
      validate(x, m, g).issues.some((i) => i.message.includes(text)),
      text,
    );
  g[key] = { status: "W", jobs: ["r0", "r1"] };
  x.rules[0].load = 90;
  problem("Workload");
  x.rules[0].exclusive = true;
  problem("Exclusive");
  x.rules[0].shift = "Late";
  problem("shift");
  g[key].jobs.push("r4");
  problem("ineligible");
  g["e0" + date] = { status: "W", jobs: [] };
  problem("absence");
  for (const day of dates(m)) g["e2" + day] = { status: "W", jobs: [] };
  problem("weekly rest");
  problem("Preferred");
});
test("Adjacent months, local changes and locks", () => {
  const x = sample(),
    near: Grid = {};
  for (let n = 25; n <= 30; n++)
    near["e02026-06-" + n] = { status: "W", jobs: [] };
  const g = generate(x, m, "Balanced", {}, near);
  assert.notEqual(g["e0" + m + "-01"].status, "W");
  const k = "e8" + m + "-01";
  g[k].locked = true;
  x.requests.push({
    ...x.requests[0],
    id: "new",
    from: m + "-02",
    to: m + "-02",
  });
  const next = generate(x, m, "Balanced", g, near, true);
  assert.deepEqual(next[k], g[k]);
  assert.equal(next["e0" + m + "-02"].status, "L");
  assert.deepEqual(next["e20" + date], g["e20" + date]);
});
test("Shared staffing survives one absence while a solo process may fail", () => {
  const x = sample(),
    r = x.rules[8];
  r.minimum = 1;
  x.requests.push({
    ...x.requests[0],
    person: "e4",
    from: m + "-02",
    to: m + "-02",
  });
  const g = generate(x, m);
  const v = validate(x, m, g);
  assert(
    v.rows
      .find((row) => row.date === m + "-02" && row.rule === r.id)
      ?.staff.includes("e5"),
  );
  assert(v.issues.some((i) => i.date === date && i.rule === "r0"));
  const reserve = recommend(x, m, g, {}, date, "r0").find(
    (o) => o.person === "e15",
  )!;
  g[reserve.person + date] = reserve.cell;
  const multi = Object.values(g).find(
    (c) =>
      new Set(c.jobs.map((id) => x.rules.find((rule) => rule.id === id)?.brand))
        .size > 1,
  );
  assert(multi);
});
test("A changed preference cannot override an approved absence or maximum streak", () => {
  const x = sample(),
    g = generate(x, m);
  const v = validate(x, m, g);
  assert.equal(v.preference, 100);
  x.settings.max = 2;
  assert(
    validate(x, m, g).issues.some((i) => i.message.includes("Consecutive")),
  );
  for (const strategy of ["Coverage", "Preference"]) {
    const plan = generate(x, m, strategy);
    assert.equal(plan["e0" + date].status, "L");
    assert(
      !validate(x, m, plan).issues.some((i) =>
        i.message.includes("Consecutive"),
      ),
    );
  }
});
