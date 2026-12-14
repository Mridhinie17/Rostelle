import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9-]{1,50}$/),
  name = z.string().trim().min(1).max(80),
  days = z.array(z.int().min(0).max(6)).max(7),
  count = z.int().min(0).max(100),
  positive = count.min(1);
const base = { id, name },
  employee = { ...base, pod: id, active: z.boolean() };
export const schemas = {
  pods: z.object({ ...base, lead: z.union([id, z.literal("")]) }),
  people: z.object({
    ...employee,
    code: name,
    days,
    preferred: days,
    rest: z.int().min(1).max(6),
    shifts: z.array(name).min(1),
  }),
  brands: z.object(employee),
  processes: z.object({ ...base, code: name }),
  rules: z.object({
    id,
    brand: id,
    process: id,
    days,
    holidays: z.boolean(),
    minimum: positive,
    weekday: z.record(z.string().regex(/^[0-6]$/), count),
    dates: z.record(z.iso.date(), count),
    shift: name,
    load: positive,
    exclusive: z.boolean(),
  }),
  allocations: z.object({
    id,
    person: id,
    rule: id,
    kind: z.enum(["Primary", "Backup", "Reserve"]),
  }),
  holidays: z.object({ ...base, date: z.iso.date() }),
  requests: z.object({
    id,
    person: id,
    from: z.iso.date(),
    to: z.iso.date(),
    kind: z.enum(["Leave", "Comp-off", "Unavailable", "Sick leave"]),
    status: z.enum(["Pending", "Approved", "Rejected"]),
    comment: z.string().max(200),
  }),
};
export const settings = z.object({
  rest: z.int().min(1).max(6),
  max: z.int().min(1).max(14),
  capacity: positive,
  backup: z.boolean(),
  preference: count,
  fairness: count,
  mixed: z.boolean(),
  comp: z.boolean(),
});
export type Key = keyof typeof schemas;
export type Data = { [K in Key]: z.infer<(typeof schemas)[K]>[] } & {
  settings: z.infer<typeof settings>;
};
export type Rule = Data["rules"][number];
export type Person = Data["people"][number];
export type Cell = {
  status: "W" | "WO" | "PH" | "CO" | "L" | "NA";
  jobs: string[];
  locked?: boolean;
};
export type Grid = Record<string, Cell>;
export type Plan = {
  id: string;
  month: string;
  grid: Grid;
  status: string;
  at: string;
  approvals: Record<
    string,
    { by: string; at: string; result: string; comment: string }
  >;
  strategy: string;
  snapshot?: Data;
};
export const dates = (m: string) =>
  Array.from(
    { length: new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate() },
    (_, i) => m + "-" + String(i + 1).padStart(2, "0"),
  );
export const day = (d: string) => new Date(d).getUTCDay(),
  add = (d: string, n: number) =>
    new Date(+new Date(d) + 86400000 * n).toISOString().slice(0, 10);
export function context(s: Data) {
  const rules = new Map(s.rules.map((r) => [r.id, r])),
    alloc = new Map(
      s.allocations.map((a) => [a.person + ":" + a.rule, a.kind]),
    ),
    hol = new Set(s.holidays.map((h) => h.date)),
    active = new Set(s.brands.filter((b) => b.active).map((b) => b.id));
  function need(r: Rule, d: string) {
    return !active.has(r.brand)
      ? 0
      : (r.dates[d] ??
          (!r.days.includes(day(d)) || (hol.has(d) && !r.holidays)
            ? 0
            : (r.weekday[day(d)] ?? r.minimum)));
  }
  function off(p: Person, d: string): Cell["status"] | undefined {
    const a = s.requests.find(
      (a) =>
        a.person === p.id &&
        a.status === "Approved" &&
        a.from <= d &&
        a.to >= d,
    );
    return a
      ? a.kind === "Comp-off"
        ? "CO"
        : a.kind === "Unavailable"
          ? "NA"
          : "L"
      : !p.active || !p.days.includes(day(d))
        ? "NA"
        : undefined;
  }
  const kind = (p: string, r: string) => alloc.get(p + ":" + r);
  return { need, off, kind, hol, job: (id: string) => rules.get(id)! };
}
export function adjacent(plans: Plan[], m: string) {
  const g: Grid = {},
    seen = new Set([m]);
  for (const p of plans)
    if (!seen.has(p.month)) {
      seen.add(p.month);
      Object.assign(g, p.grid);
    }
  return g;
}
