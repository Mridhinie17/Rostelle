import {
  context,
  add,
  dates,
  day,
  type Data,
  type Grid,
  type Person,
  type Rule,
} from "./model.ts";
import { validate } from "./validate.ts";
export function planner(s: Data, g: Grid, near: Grid) {
  const ctx = context(s),
    { job, kind, off, need } = ctx;
  function fits(p: Person, d: string, r: Rule) {
    const c = g[p.id + d],
      role = kind(p.id, r.id);
    if (
      !role ||
      (!s.settings.backup && role !== "Primary") ||
      !c ||
      c.locked ||
      off(p, d) ||
      !need(r, d) ||
      !p.shifts.includes(r.shift) ||
      c.jobs.includes(r.id)
    )
      return false;
    const jobs = c.jobs.map(job);
    if (
      jobs.some(
        (x) =>
          !x ||
          r.exclusive ||
          x.exclusive ||
          (!s.settings.mixed && x.shift !== r.shift),
      ) ||
      jobs.reduce((n, x) => n + x.load, r.load) > s.settings.capacity
    )
      return false;
    if (c.status === "W") return true;
    const works = (i: number) => {
      const key = p.id + add(d, i);
      return (g[key] ?? near[key])?.status === "W";
    };
    let streak = 1;
    for (const dir of [1, -1])
      for (let i = 1; i <= s.settings.max && works(dir * i); i++) streak++;
    if (streak > s.settings.max) return false;
    let count = 1;
    for (let i = -((day(d) + 6) % 7); i < 7 - ((day(d) + 6) % 7); i++)
      if (i && works(i)) count++;
    return count <= 7 - Math.max(p.rest, s.settings.rest);
  }
  return { ...ctx, fits };
}
export function generate(
  s: Data,
  m: string,
  strategy = "Balanced",
  prior: Grid = {},
  near: Grid = {},
  local = false,
) {
  const g: Grid = {},
    ds = dates(m),
    { need, hol, off, job, kind, fits } = planner(s, g, near);
  const scores = new Map(s.people.map((p) => [p.id, { load: 0, weekend: 0 }]));
  for (const d of ds)
    for (const p of s.people) {
      const k = p.id + d;
      g[k] = prior[k]?.locked
        ? structuredClone(prior[k])
        : { status: off(p, d) ?? (hol.has(d) ? "PH" : "WO"), jobs: [] };
    }
  const candidates = new Map(
    s.rules.map((r) => [r.id, s.people.filter((p) => kind(p.id, r.id))]),
  );
  function assign(p: Person, d: string, r: Rule) {
    const cell = g[p.id + d],
      score = scores.get(p.id)!;
    if (cell.status !== "W" && [0, 6].includes(day(d))) score.weekend++;
    cell.status = "W";
    cell.jobs.push(r.id);
    score.load += r.load;
  }
  if (local)
    for (const d of ds)
      for (const p of s.people)
        for (const id of prior[p.id + d]?.jobs ?? []) {
          const r = job(id);
          if (r && fits(p, d, r)) assign(p, d, r);
        }
  for (const d of ds) {
    const open = s.rules.filter((r) => need(r, d));
    const slack = (r: Rule) =>
      candidates
        .get(r.id)!
        .filter((p) => kind(p.id, r.id) !== "Reserve" && fits(p, d, r)).length -
      need(r, d);
    const order = open
      .map((r) => ({ r, n: slack(r) }))
      .sort((a, b) => a.n - b.n || b.r.load - a.r.load);
    for (const { r } of order) {
      const pool = candidates.get(r.id)!;
      let remaining =
        need(r, d) - pool.filter((p) => g[p.id + d].jobs.includes(r.id)).length;
      function cost(p: Person) {
        const a = scores.get(p.id)!;
        return (
          (kind(p.id, r.id) === "Primary"
            ? 0
            : strategy === "Coverage"
              ? 200
              : 50) +
          (p.preferred.includes(day(d))
            ? s.settings.preference *
              (strategy === "Preference"
                ? 12
                : strategy === "Coverage"
                  ? 11
                  : 5)
            : 0) +
          (p.pod === s.brands.find((b) => b.id === r.brand)?.pod ? 0 : 15) +
          ((a.load / 1000 + ([0, 6].includes(day(d)) ? a.weekend : 0)) *
            s.settings.fairness) /
            10
        );
      }
      if (remaining > 0)
        for (const p of pool
          .filter((p) => kind(p.id, r.id) !== "Reserve" && fits(p, d, r))
          .sort((a, b) => cost(a) - cost(b))) {
          assign(p, d, r);
          if (!--remaining) break;
        }
    }
  }
  return g;
}
export function recommend(
  s: Data,
  m: string,
  g: Grid,
  near: Grid,
  d: string,
  id: string,
) {
  const { fits, job, kind } = planner(s, g, near),
    r = job(id),
    before = validate(s, m, g, near);
  if (!before.issues.some((i) => i.rule === id && i.date === d)) return [];
  return s.people
    .filter((p) => fits(p, d, r))
    .flatMap((p) => {
      const c = g[p.id + d],
        load = c.jobs.reduce((a, x) => a + job(x).load, 0);
      const cell = { ...c, status: "W" as const, jobs: [...c.jobs, id] };
      const after = validate(s, m, { ...g, [p.id + d]: cell }, near);
      if (
        after.critical > before.critical ||
        after.issues.some(
          (i) => !i.warning && i.person === p.id && i.date === d,
        )
      )
        return [];
      return [
        {
          person: p.id,
          role: kind(p.id, id),
          load,
          after: load + r.load,
          cell,
          coverage: after.coverage,
        },
      ];
    })
    .sort((a, b) => a.load - b.load);
}
