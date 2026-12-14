import { useState } from "react";
import {
  Users,
  ShieldAlert,
  ChartNoAxesCombined,
  CalendarCheck2,
  ArrowUpRight,
} from "lucide-react";
import { dates } from "../core/model";
import { percent } from "../core/validate";
import { labels, format, pct, type Workspace } from "./client";
export function Dashboard({
  s,
  m,
  go,
  issues,
}: {
  s: Workspace;
  m: string;
  go: (p: string, f?: any) => void;
  issues: React.ReactNode;
}) {
  const v = s.report!,
    ds = dates(m),
    [active, set] = useState(0),
    i = Math.min(active, ds.length - 1),
    { name } = labels(s);
  const daily = ds.map((d) => ({
    staff: s.people.filter((p) => s.plan!.grid[p.id + d]?.status === "W")
      .length,
    coverage: percent(v.rows.filter((x) => x.date === d)),
  }));
  const leaves = s.requests
    .filter(
      (x) => x.status === "Approved" && x.from <= ds.at(-1)! && x.to >= ds[0],
    )
    .sort((a, b) => a.from.localeCompare(b.from));
  const stats = [
    [
      "Process coverage",
      pct(v.coverage),
      v.rows.filter((x) => x.required && x.staff.length >= x.required).length +
        " of " +
        v.rows.filter((x) => x.required).length +
        " process-days",
    ],
    [
      "Critical issues",
      v.critical,
      new Set(v.issues.filter((i) => i.rule).map((i) => i.rule)).size +
        " understaffed processes",
    ],
    [
      "Employees",
      s.people.filter((e) => e.active).length,
      s.pods.length + " pods · " + s.brands.length + " brands",
    ],
    ["Avg. daily staff", v.average, v.backups + " backup assignments"],
  ];
  return (
    <>
      <div className="metrics">
        {[CalendarCheck2, ShieldAlert, Users, ChartNoAxesCombined].map(
          (Icon, n) => (
            <button
              key={n}
              onClick={() => go(["Roster", "Conflicts", "People", "Roster"][n])}
            >
              <div>
                <Icon />
                {stats[n][0]}
              </div>
              <strong>{stats[n][1]}</strong>
              <small>{stats[n][2]}</small>
            </button>
          ),
        )}
      </div>
      <div className="dash">
        <section>
          <h3>
            Daily coverage{" "}
            <small>
              {format(ds[i])} · {pct(daily[i].coverage)} covered ·{" "}
              {daily[i].staff} working
            </small>
          </h3>
          <div className="plot">
            {daily.map((x, n) => (
              <button
                aria-label={format(ds[n]) + " " + pct(x.coverage)}
                key={n}
                onFocus={() => set(n)}
                onMouseEnter={() => set(n)}
                onClick={() => go("Roster", { view: "Daily", Daily: ds[n] })}
              >
                <i
                  style={{ height: (x.staff / s.people.length) * 100 + "%" }}
                />
                <b
                  style={{
                    bottom: (x.coverage ?? 0) + "%",
                    background: x.coverage === 100 ? "#d4ae65" : "#df8075",
                  }}
                />
                <small>{!(n % 5) ? n + 1 : ""}</small>
              </button>
            ))}
          </div>
          <small>
            ● Gold line · coverage &nbsp; ▮ Sage bars · staffing &nbsp; ◆ Coral
            · shortfall
          </small>
        </section>
        <section>
          <h3>
            Pod coverage{" "}
            <small>
              {
                Object.values(s.plan!.approvals).filter(
                  (a) => a.result === "Approved",
                ).length
              }
              /{s.pods.length} approved
            </small>
          </h3>
          {s.pods.map((p, n) => {
            const score = percent(
              v.rows.filter(
                (x) =>
                  s.brands.find(
                    (b) => b.id === s.rules.find((r) => r.id === x.rule)?.brand,
                  )?.pod === p.id,
              ),
            );
            return (
              <button
                key={p.id}
                className="pod"
                onClick={() => go("Roster", { view: "Pod", Pod: p.id })}
              >
                {p.name}
                <span>
                  <i
                    style={{
                      width: (score ?? 0) + "%",
                      background: ["#80B5A1", "#8EA6D1", "#B69ACB", "#65B8B6"][
                        n % 4
                      ],
                    }}
                  />
                </span>
                {pct(score)}
              </button>
            );
          })}
          <small>Off-day preferences met · {pct(v.preference)}</small>
        </section>
        <section>
          <h3>
            Needs attention{" "}
            <button onClick={() => go("Conflicts")}>
              All conflicts <ArrowUpRight />
            </button>
          </h3>
          {issues}
        </section>
        <section>
          <h3>
            Planned absences <small>{leaves.length} this month</small>
          </h3>
          {leaves.slice(0, 4).map((x) => (
            <div className="row" key={x.id}>
              {name(x.person)}
              <small>
                {x.kind} · {format(x.from)}
              </small>
            </div>
          ))}
          {!leaves.length && <small>No approved absences</small>}
        </section>
        <section>
          <h3>Recent changes</h3>
          {s.events
            .filter((x) => x.month === m)
            .slice(0, 3)
            .map((x) => (
              <div className="row" key={x.id}>
                {x.action} {x.detail}
                <small>
                  {x.by} · {format(x.at)}
                </small>
              </div>
            ))}
        </section>
      </div>
    </>
  );
}
