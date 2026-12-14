import { useState } from "react";
import { Plus, Pencil, ArrowUpRight } from "lucide-react";
import { labels, pct, type Workspace } from "./client";
import { types } from "./Editor";
import { percent } from "../core/validate";
export function Directory({
  page,
  s,
  edit,
  go,
  tab,
  setTab,
}: {
  page: string;
  s: Workspace;
  edit: (k: string, row?: any) => void;
  go: (p: string, f?: any) => void;
  tab: string;
  setTab: (k: string) => void;
}) {
  const [q, search] = useState(""),
    { name, title } = labels(s),
    admin = s.user.role === "Manager";
  const tabs: Record<string, string[]> = {
    People: ["people", "allocations", "requests"],
    Pods: ["pods"],
    Brands: ["brands", "rules", "allocations"],
    Processes: ["processes", "rules"],
    Settings: ["holidays"],
    Changes: ["requests", ...(admin ? ["rules", "events"] : [])],
  };
  const keys = tabs[page],
    k = keys.includes(tab) ? tab : keys[0],
    list: any[] = s[k as keyof Workspace] as any[];
  return (
    <>
      <div className="line tabs">
        {keys.map((x) => (
          <button
            key={x}
            className={x === k ? "selected" : ""}
            onClick={() => {
              setTab(x);
              search("");
            }}
          >
            {(
              {
                rules: "Requirements",
                events: "History",
                requests: "Absences",
              } as any
            )[x] || x}
          </button>
        ))}
      </div>
      <div className="line filters">
        <input
          value={q}
          placeholder="Search records"
          onChange={(e) => search(e.target.value)}
        />
        {k !== "events" && (admin || s.user.role === "Employee") && (
          <button className="gold" onClick={() => edit(k)}>
            <Plus />
            {admin ? "Add" : "Request"} {types[k]}
          </button>
        )}
      </div>
      <section className="directory">
        {list.map((x) => {
          const rules = s.rules.filter((r) =>
            k === "brands"
              ? r.brand === x.id
              : k === "pods"
                ? s.brands.some((b) => b.id === r.brand && b.pod === x.id)
                : k === "processes"
                  ? r.process === x.id
                  : k === "rules"
                    ? r.id === x.id
                    : s.allocations.some(
                        (a) => a.person === x.id && a.rule === r.id,
                      ),
          );
          const alloc = s.allocations.filter((a) =>
              rules.some((r) => r.id === a.rule),
            ),
            primary = [
              ...new Set(
                alloc
                  .filter((a) => a.kind === "Primary")
                  .map((a) => name(a.person)),
              ),
            ];
          const score = s.report
            ? pct(
                percent(
                  s.report.rows.filter((r) =>
                    rules.some((y) => y.id === r.rule),
                  ),
                ),
              )
            : "—";
          const count = s.report?.issues.filter(
            (i) =>
              !i.warning &&
              (i.person === x.id || rules.some((r) => r.id === i.rule)),
          ).length;
          const [heading, desc, status, view] = (
            {
              people: [
                x.name,
                x.code +
                  " · " +
                  name(x.pod) +
                  " · " +
                  (s.pods.some((p) => p.lead === x.id)
                    ? "Pod lead"
                    : "Employee") +
                  " · " +
                  s.allocations
                    .filter((a) => a.person === x.id && a.kind === "Primary")
                    .map((a) => title(a.rule))
                    .join(", "),
                x.active
                  ? (s.requests.find(
                      (r) =>
                        r.person === x.id &&
                        r.status === "Approved" &&
                        r.from <= new Date().toISOString().slice(0, 10) &&
                        r.to >= new Date().toISOString().slice(0, 10),
                    )?.kind || "Active") +
                    " · " +
                    (count ?? "—") +
                    " issues"
                  : "Inactive",
                "Employee",
              ],
              pods: [
                x.name,
                "Lead · " +
                  (name(x.lead) || "Unassigned") +
                  " · " +
                  s.people.filter((p) => p.pod === x.id).length +
                  " employees · " +
                  s.brands.filter((b) => b.pod === x.id).length +
                  " brands · " +
                  (count ?? "—") +
                  " issues",
                score +
                  " · " +
                  (s.plan?.approvals[x.id]?.result || "Awaiting review"),
                "Pod",
              ],
              brands: [
                x.name,
                name(x.pod) +
                  " · " +
                  rules.length +
                  " processes · " +
                  primary.join(", "),
                x.active ? primary.length + " primary · " + score : "Inactive",
                "Brand",
              ],
              processes: [
                x.name,
                x.code +
                  " · " +
                  rules.length +
                  " brands · " +
                  new Set(alloc.map((a) => a.person)).size +
                  " employees",
                score,
                "Process",
              ],
              rules: [
                title(x.id),
                x.days?.map((n: number) => "SMTWTFS"[n]).join(" ") +
                  " · Holidays " +
                  (x.holidays ? "open" : "closed") +
                  " · " +
                  x.shift +
                  " · " +
                  x.load +
                  "% · " +
                  primary.join(", "),
                "Min. " + x.minimum + " · " + score,
              ],
              allocations: [name(x.person), title(x.rule), x.kind],
              holidays: [x.name, x.date, "Public holiday"],
              requests: [
                name(x.person),
                x.kind + " · " + x.from + " → " + x.to + " " + x.comment,
                x.status,
              ],
              events: [
                x.action,
                x.detail + " · " + x.by + " · " + x.month,
                new Date(x.at).toLocaleString(),
              ],
            } as any
          )[k];
          if (
            ![heading, desc, status]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase())
          )
            return null;
          return (
            <div className="row" key={x.id}>
              <div>
                <b>{heading}</b>
                <small>{desc}</small>
              </div>
              <span>{status}</span>
              {view && (
                <button onClick={() => go("Roster", { view, [view]: x.id })}>
                  Roster
                  <ArrowUpRight />
                </button>
              )}
              {admin && k !== "events" && (
                <button
                  aria-label={"Edit " + heading}
                  onClick={() => edit(k, x)}
                >
                  <Pencil />
                </button>
              )}
            </div>
          );
        })}
      </section>
    </>
  );
}
