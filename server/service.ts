import { randomUUID as uid } from "node:crypto";
import { z } from "zod";
import {
  schemas,
  settings,
  adjacent,
  type Key,
  type Plan,
  type Data,
  type Grid,
} from "../core/model.ts";
import { validate } from "../core/validate.ts";
import { generate, recommend } from "../core/engine.ts";
import { fresh, type State, type User } from "./db.ts";
export const month = z.string().regex(/^20\d\d-(0[1-9]|1[012])$/);
export function check(
  ok: unknown,
  message = "Permission denied",
  status = 400,
): asserts ok {
  if (!ok) throw Object.assign(new Error(message), { statusCode: status });
}
const config = (s: State): Data =>
  Object.fromEntries(
    ["settings", ...Object.keys(schemas)].map((k) => [k, s[k as Key]]),
  ) as unknown as Data;
export function view(s: State, u: User, m: string, version?: string) {
  const manager = u.role === "Manager",
    lead = u.role === "Lead",
    pod = lead ? s.pods.find((p) => p.lead === u.person)?.id : undefined;
  const history = s.plans.filter((p) => p.month === m),
    p = version && manager ? history.find((x) => x.id === version) : history[0];
  const a = (version && manager ? p?.snapshot : undefined) ?? config(s),
    near = adjacent(s.plans, m);
  const people = a.people.filter(
      (x) => manager || (lead ? x.pod === pod : x.id === u.person),
    ),
    ids = new Set(people.map((x) => x.id));
  const rules = a.rules.filter(
    (r) =>
      manager ||
      (lead
        ? a.brands.some((b) => b.pod === pod && b.id === r.brand)
        : a.allocations.some((x) => x.person === u.person && x.rule === r.id)),
  );
  const owned = new Set(rules.map((x) => x.id));
  if (lead)
    for (const r of a.rules)
      if (
        !owned.has(r.id) &&
        a.allocations.some((x) => ids.has(x.person) && x.rule === r.id)
      )
        rules.push(r);
  const allowed = new Set(rules.map((x) => x.id));
  const grid: Grid = {};
  if (p)
    for (const [k, c] of Object.entries(p.grid))
      if (ids.has(k.slice(0, -10)))
        grid[k] = { ...c, jobs: c.jobs.filter((j) => allowed.has(j)) };
  let report;
  if (p) {
    const v = validate(a, m, p.grid, near);
    report = manager
      ? v
      : {
          issues: v.issues.filter((i) =>
            i.person ? ids.has(i.person) : lead && owned.has(i.rule!),
          ),
          rows: lead
            ? v.rows
                .filter((r) => owned.has(r.rule))
                .map((r) => ({
                  ...r,
                  staff: r.staff.map((id) => (ids.has(id) ? id : "external")),
                }))
            : [],
        };
  }
  return {
    user: u,
    pod,
    revision: s.revision,
    people,
    rules,
    settings: a.settings,
    holidays: a.holidays,
    processes: a.processes,
    pods: a.pods.filter((x) => manager || people.some((y) => y.pod === x.id)),
    brands: a.brands.filter(
      (b) => manager || rules.some((r) => r.brand === b.id),
    ),
    allocations: a.allocations.filter(
      (x) => ids.has(x.person) && allowed.has(x.rule),
    ),
    requests: (version && manager ? a.requests : s.requests).filter((x) =>
      ids.has(x.person),
    ),
    report,
    plan: p && {
      ...p,
      snapshot: undefined,
      grid,
      approvals: manager
        ? p.approvals
        : lead
          ? { [pod!]: p.approvals[pod!] }
          : {},
    },
    history: manager
      ? history.map(({ at, status, id, strategy }) => ({
          at,
          status,
          id,
          strategy,
        }))
      : [],
    events: manager ? s.events.slice(0, 100) : [],
    notices: s.notices
      .filter((n) => n.target === u.id || n.target === u.person)
      .slice(0, 100),
  };
}
function integrity(s: State) {
  for (const p of s.pods)
    check(
      !p.lead ||
        s.people.some((e) => e.id === p.lead && e.active && e.pod === p.id),
      "Select an active lead within the pod",
    );
  for (const x of [...s.people, ...s.brands])
    check(
      s.pods.some((p) => p.id === x.pod),
      "Pod still in use",
    );
  for (const r of s.rules)
    check(
      s.brands.some((b) => b.id === r.brand) &&
        s.processes.some((p) => p.id === r.process),
      "Remove associated requirements first",
    );
  for (const a of s.allocations)
    check(
      s.rules.some((r) => r.id === a.rule) &&
        s.people.some((p) => p.id === a.person),
      "Remove related allocations first",
    );
  for (const r of s.requests) {
    check(
      s.people.some((p) => p.id === r.person) && r.from <= r.to,
      "Check employee and date range",
    );
    if (r.status === "Approved")
      check(
        !s.requests.some(
          (x) =>
            x !== r &&
            x.status === "Approved" &&
            x.person === r.person &&
            x.from <= r.to &&
            x.to >= r.from,
        ),
        "Overlapping absences",
      );
  }
  for (const keys of [
    s.people.map((x) => x.code),
    s.processes.map((x) => x.code),
    s.rules.map((x) => x.brand + ":" + x.process),
    s.allocations.map((x) => x.rule + ":" + x.person),
  ])
    check(
      keys.length === new Set(keys).size,
      "Duplicate code, requirement or allocation",
    );
}
export function act(s: State, u: User, m: string, b: any) {
  const at = new Date().toISOString(),
    manager = u.role === "Manager",
    pod = s.pods.find((x) => x.lead === u.person),
    a = b.action;
  const current = s.plans.find((p) => p.month === m),
    near = adjacent(s.plans, m);
  const admin = () => check(manager, "Manager access required", 403);
  function notify(target: string, message: string, page = "Roster") {
    if (target)
      s.notices.unshift({
        id: uid(),
        at,
        target,
        message,
        page,
        month: m,
        read: false,
      });
  }
  let detail = "",
    replan = false;
  const ranges: { from: string; to: string }[] = [];
  function draft(month: string, grid: Grid, strategy: string) {
    const prev = s.plans.find((x) => x.month === month);
    if (prev) {
      for (const e of s.people)
        if (
          Object.keys(grid).some(
            (k) =>
              k.slice(0, -10) === e.id &&
              JSON.stringify(grid[k]) !== JSON.stringify(prev.grid[k]),
          )
        )
          notify(e.id, month + " schedule changed");
    }
    const plan: Plan = {
      id: uid(),
      month,
      grid,
      snapshot: structuredClone(config(s)),
      at,
      status: "Draft",
      approvals: {},
      strategy,
    };
    s.plans.unshift(plan);
    const v = validate(s, month, grid, adjacent(s.plans, month));
    if (v.critical)
      notify(
        "manager",
        month + " · " + v.critical + " critical issues",
        "Conflicts",
      );
  }
  if (a === "read") {
    for (const n of s.notices)
      if (
        (n.target === u.id || n.target === u.person) &&
        (!b.id || b.id === n.id)
      )
        n.read = true;
    return;
  }
  if (a === "reset") {
    admin();
    check(b.confirm === "RESET", "Type RESET");
    Object.assign(s, fresh(), { revision: s.revision });
  } else if (a === "request") {
    check(u.person);
    const x = schemas.requests.parse({
      ...b.record,
      id: uid(),
      person: u.person,
      status: "Pending",
      comment: "",
    });
    check(
      x.kind !== "Comp-off" || s.settings.comp,
      "Comp-off requests disabled",
    );
    s.requests.push(x);
    notify("manager", "New " + x.kind + " request", "Changes");
    notify(
      s.pods.find((p) => p.id === s.people.find((e) => e.id === u.person)?.pod)
        ?.lead ?? "",
      "New absence request",
      "Changes",
    );
    detail = x.person + " " + x.from;
  } else if (a === "review") {
    check(
      current &&
        current.status === "Pending Approval" &&
        pod &&
        u.role === "Lead" &&
        !current.approvals[pod.id],
    );
    const result = z.enum(["Approved", "Returned"]).parse(b.result);
    current.approvals[pod.id] = {
      at,
      by: u.id,
      result,
      comment: z
        .string()
        .max(200)
        .parse(b.comment ?? ""),
    };
    if (result === "Returned") current.status = "Draft";
    notify("manager", pod.name + " · " + result);
    detail = pod.name + " " + result;
  } else {
    admin();
    if (a === "generate") {
      const strategy = z
        .enum(["Balanced", "Coverage", "Preference"])
        .parse(b.strategy);
      draft(m, generate(s, m, strategy, current?.grid, near), strategy);
      detail = strategy;
    } else if (a === "save" || a === "delete") {
      check(b.record && typeof b.record === "object", "Missing record");
      const k = z.enum(Object.keys(schemas) as [Key, ...Key[]]).parse(b.table);
      const list: any[] = s[k],
        old = list.find((x) => x.id === b.record.id);
      if (k === "requests" && old) ranges.push(old);
      if (old) list.splice(list.indexOf(old), 1);
      if (a === "save") {
        const row: any = schemas[k].parse({
          ...b.record,
          id: old?.id ?? uid(),
        });
        list.push(row);
        if (k === "requests") ranges.push(row);
        if (k === "requests")
          notify(row.person, row.kind + " · " + row.status, "Changes");
      } else check(old, "Record missing");
      integrity(s);
      replan =
        k !== "requests" ||
        old?.status === "Approved" ||
        b.record.status === "Approved";
      detail =
        k +
        " · " +
        (b.record.name || b.record.person || b.record.brand || b.record.id) +
        " " +
        (b.record.status || "");
    } else if (a === "settings") {
      s.settings = settings.parse(b.record);
      replan = true;
    } else {
      check(current, "Generate a roster first");
      if (a === "edit" || a === "resolve") {
        const date = z.iso.date().parse(b.date),
          key = b.person + date,
          c = current.grid[key];
        check(
          c && date.startsWith(m) && s.people.some((p) => p.id === b.person),
          "Invalid day",
        );
        check(!c.locked || b.unlock, "Explicit unlock required");
        const cell =
          a === "resolve"
            ? recommend(s, m, current.grid, near, date, b.rule).find(
                (x) => x.person === b.person,
              )?.cell
            : z
                .object({
                  status: z.enum(["WO", "PH", "W", "L", "NA", "CO"]),
                  jobs: z.array(z.string()),
                  locked: z.boolean(),
                })
                .parse(b.cell);
        check(cell, "Recommendation no longer available");
        const grid = { ...current.grid, [key]: cell };
        const v = validate(s, m, grid, near);
        check(
          !v.issues.some(
            (i) => i.person === b.person && i.date === date && !i.warning,
          ),
          "Invalid assignment. Check approved absence, workload, rest and shift.",
        );
        draft(m, grid, current.strategy);
        detail = b.person + " " + date + " " + cell.status;
      } else if (a === "submit") {
        check(
          current.status === "Draft" &&
            s.pods.length &&
            s.pods.every((p) => p.lead),
          "Draft and all pod leads required",
        );
        current.status = "Pending Approval";
        current.approvals = {};
        s.pods.forEach((p) => notify(p.lead, "Review requested for " + m));
      } else if (a === "publish") {
        check(
          !validate(s, m, current.grid, near).critical,
          "Resolve mandatory issues before publishing",
        );
        check(
          current.status === "Pending Approval" &&
            s.pods.every((p) => current.approvals[p.id]?.result === "Approved"),
          "All pod approvals required",
        );
        current.status = "Published";
        current.snapshot = config(s);
        current.approvals.manager = {
          at,
          by: u.id,
          result: "Published",
          comment: "",
        };
        s.people.forEach((p) => notify(p.id, m + " roster published"));
      } else check(false, "Unknown operation");
    }
  }
  if (replan)
    for (const month of new Set(s.plans.map((p) => p.month))) {
      if (
        ranges.length &&
        !ranges.some(
          (x) => x.from.slice(0, 7) <= month && x.to.slice(0, 7) >= month,
        )
      )
        continue;
      const old = s.plans.find((p) => p.month === month)!;
      draft(
        month,
        generate(
          s,
          month,
          old.strategy,
          old.grid,
          adjacent(s.plans, month),
          true,
        ),
        old.strategy,
      );
    }
  const outcome = s.plans.find((p) => p.month === m);
  s.events.unshift({
    outcome: outcome?.status ?? "Saved",
    record: b.record?.id,
    id: uid(),
    at,
    by: u.id,
    month: m,
    action: a,
    detail,
    version: s.plans.find((p) => p.month === m)?.id,
  });
}
