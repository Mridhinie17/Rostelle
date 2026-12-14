import { context, dates, day, add, type Data, type Grid } from "./model.ts";
export type Issue = {
  date: string;
  person?: string;
  rule?: string;
  warning?: boolean;
  message: string;
};
export type Coverage = {
  date: string;
  rule: string;
  required: number;
  staff: string[];
};
export function percent(rows: Coverage[]) {
  const open = rows.filter((r) => r.required);
  return open.length
    ? Math.floor(
        (open.filter((r) => r.staff.length >= r.required).length * 10000) /
          open.length,
      ) / 100
    : null;
}
export function validate(s: Data, m: string, g: Grid, near: Grid = {}) {
  const { need, off, kind, hol, job } = context(s),
    issues: Issue[] = [],
    rows: Coverage[] = [],
    ds = dates(m);
  let preferences = 0,
    missed = 0,
    backups = 0,
    workers = 0;
  const loads: number[] = [],
    rests: number[] = [],
    valid = new Set<string>();
  for (const p of s.people) {
    let load = 0,
      rest = 0;
    const working = (d: string) =>
      (g[p.id + d] ?? near[p.id + d])?.status === "W";
    for (const date of ds) {
      const person = p.id,
        key = person + date,
        c = g[key],
        forced = off(p, date);
      const fail = (message: string) => issues.push({ date, person, message });
      if (!c) {
        if (p.active) fail("Missing schedule");
        continue;
      }
      if (
        forced
          ? forced !== c.status
          : !["WO", "W", ...(hol.has(date) ? ["PH"] : [])].includes(c.status)
      ) {
        fail("Availability or absence mismatch");
        continue;
      }
      if (c.status !== "W") {
        if (c.jobs.length) fail("Assignments on a non-working day");
        rest++;
      }
      if (!p.active) continue;
      if (p.preferred.includes(day(date))) {
        preferences++;
        if (working(date)) {
          missed++;
          issues.push({
            person,
            date,
            message: "Preferred day off missed",
            warning: true,
          });
        }
      }
      if (!working(date)) continue;
      workers++;
      const start = add(date, -((day(date) + 6) % 7));
      if (
        Array.from({ length: 7 }, (_, i) => working(add(start, i))).filter(
          Boolean,
        ).length >
        7 - Math.max(s.settings.rest, p.rest)
      ) {
        fail("Insufficient weekly rest");
        continue;
      }
      let streak = 1;
      for (const dir of [-1, 1])
        for (let i = 1; i <= s.settings.max && working(add(date, i * dir)); i++)
          streak++;
      if (streak > s.settings.max) {
        fail("Consecutive work limit exceeded");
        continue;
      }
      const jobs = c.jobs.map(job);
      if (
        new Set(c.jobs).size !== jobs.length ||
        jobs.some(
          (r) =>
            !r ||
            !kind(person, r.id) ||
            !need(r, date) ||
            (!s.settings.backup && kind(person, r.id) !== "Primary"),
        )
      ) {
        fail("Duplicate, closed or ineligible assignment");
        continue;
      }
      if (
        jobs.some((r) => !p.shifts.includes(r.shift)) ||
        (!s.settings.mixed && new Set(jobs.map((r) => r.shift)).size > 1)
      ) {
        fail("Incompatible shifts");
        continue;
      }
      if (jobs.length > 1 && jobs.some((r) => r.exclusive)) {
        fail("Exclusive duties overlap");
        continue;
      }
      const total = jobs.reduce((a, r) => a + r.load, 0);
      if (total > s.settings.capacity) {
        fail("Workload exceeds capacity");
        continue;
      }
      load += total;
      backups += jobs.filter((r) => kind(person, r.id) !== "Primary").length;
      valid.add(key);
    }
    if (p.active) {
      loads.push(load);
      rests.push(rest);
    }
  }
  for (const date of ds)
    for (const r of s.rules) {
      const required = need(r, date),
        staff = s.people
          .filter(
            (p) => valid.has(p.id + date) && g[p.id + date].jobs.includes(r.id),
          )
          .map((p) => p.id);
      rows.push({ date, rule: r.id, required, staff });
      if (required > staff.length) {
        const reasons = s.people
          .filter(
            (p) => kind(p.id, r.id) === "Primary" && !staff.includes(p.id),
          )
          .map(
            (p) =>
              p.name +
              " · " +
              (g[p.id + date]?.status === "W"
                ? "other duties or invalid assignment"
                : (g[p.id + date]?.status ?? "inactive")),
          );
        issues.push({
          date,
          rule: r.id,
          message:
            staff.length +
            " of " +
            required +
            " staffed. " +
            (reasons.join(", ") || "Additional eligible staff needed"),
        });
      }
    }
  const spread = (a: number[]) =>
    a.length ? Math.max(...a) - Math.min(...a) : 0;
  return {
    rows,
    issues,
    coverage: percent(rows),
    critical: issues.filter((i) => !i.warning).length,
    preference: preferences
      ? Math.round(100 - (100 * missed) / preferences)
      : null,
    backups,
    average: +(workers / ds.length).toFixed(1),
    restSpread: spread(rests),
    loadSpread: spread(loads) / 100,
  };
}
