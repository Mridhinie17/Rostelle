import { useState } from "react";
import { dates, day, type Cell } from "../core/model";
import { labels, format, type Workspace } from "./client";
import {
  Download,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
export const statuses = {
  W: "Working",
  WO: "Weekly off",
  PH: "Holiday",
  L: "Leave",
  CO: "Comp-off",
  NA: "Unavailable",
};
export function DayEditor({
  s,
  id,
  date,
  preview,
}: {
  s: Workspace;
  id: string;
  date: string;
  preview: (b: any) => void;
}) {
  const c = s.plan!.grid[id + date],
    { name, title } = labels(s);
  const [cell, set] = useState<Cell>({ ...c, locked: !!c.locked });
  return (
    <>
      <h3>
        {name(id)} · {date}
      </h3>
      <p>
        Current · {statuses[c.status]} {c.jobs.map(title).join(", ")}
      </p>
      {["L", "CO", "NA"].includes(c.status) ? (
        <p>Manage availability and approved absences in People or Changes.</p>
      ) : (
        <>
          <select
            value={cell.status}
            onChange={(e) =>
              set({
                ...cell,
                status: e.target.value as Cell["status"],
                jobs: [],
              })
            }
          >
            {[
              "W",
              "WO",
              ...(s.holidays.some((h) => h.date === date) ? ["PH"] : []),
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {cell.status === "W" &&
            s.allocations
              .filter((a) => a.person === id)
              .map((a) => (
                <label key={a.id}>
                  <input
                    type="checkbox"
                    checked={cell.jobs.includes(a.rule)}
                    onChange={(e) =>
                      set({
                        ...cell,
                        jobs: e.target.checked
                          ? [...cell.jobs, a.rule]
                          : cell.jobs.filter((x) => x !== a.rule),
                      })
                    }
                  />
                  {title(a.rule)} · {a.kind}
                </label>
              ))}
        </>
      )}
      <label>
        <input
          type="checkbox"
          checked={cell.locked}
          onChange={() => set({ ...cell, locked: !cell.locked })}
        />
        Lock this day during regeneration
      </label>
      <footer>
        <button
          className="gold"
          onClick={() => {
            if (!c.locked || confirm("Override this locked entry?"))
              preview({
                action: "edit",
                date,
                person: id,
                cell,
                unlock: !!c.locked,
              });
          }}
        >
          Preview impact
        </button>
      </footer>
    </>
  );
}
export function Roster({
  s,
  m,
  initial,
  edit,
  url,
}: {
  s: Workspace;
  m: string;
  initial: any;
  edit: (id: string, d: string) => void;
  url: string;
}) {
  const { name, title } = labels(s),
    [view, change] = useState(
      initial.view || (innerWidth <= 700 ? "Daily" : "Company"),
    ),
    [showFilters, reveal] = useState(false),
    [coverage, showCoverage] = useState(false),
    [filter, set] = useState<any>(initial),
    [search, find] = useState(""),
    [only, toggle] = useState(false);
  const views: any = {
    Pod: s.pods,
    Brand: s.brands,
    Process: s.processes,
    Employee: s.people,
  };
  const ds = view === "Daily" ? [filter.Daily || m + "-01"] : dates(m);
  const rules = s.rules.filter(
    (r) =>
      (!filter.Brand || r.brand === filter.Brand) &&
      (!filter.Process || r.process === filter.Process) &&
      (!filter.Pod ||
        s.brands.find((b) => b.id === r.brand)?.pod === filter.Pod) &&
      (!filter.Employee ||
        s.allocations.some(
          (a) => a.rule === r.id && a.person === filter.Employee,
        )),
  );
  const v = s.report!,
    g = s.plan!.grid;
  const gaps = v.issues.filter((x) => !x.warning);
  const people = s.people.filter(
    (p) =>
      (!filter.Pod || p.pod === filter.Pod) &&
      (!filter.Employee || p.id === filter.Employee) &&
      p.name.toLowerCase().includes(search.toLowerCase()) &&
      ((!filter.Brand && !filter.Process) ||
        s.allocations.some(
          (a) => a.person === p.id && rules.some((r) => r.id === a.rule),
        )) &&
      (!only ||
        gaps.some(
          (i) =>
            i.person === p.id ||
            s.allocations.some((a) => a.person === p.id && a.rule === i.rule),
        )),
  );
  const allDays = dates(m),
    index = allDays.indexOf(ds[0]);
  const changeDate = (n: number) => set({ ...filter, Daily: allDays[n] });
  const dailyRows = v.rows.filter(
    (x) =>
      x.date === ds[0] &&
      rules.some((r) => r.id === x.rule) &&
      (!only || x.required > x.staff.length),
  );
  const header = (
    <thead>
      <tr>
        <th>{m}</th>
        {ds.map((d) => (
          <th key={d}>
            {"SMTWTFS"[day(d)]}
            <br />
            {d.slice(-2)}
          </th>
        ))}
      </tr>
    </thead>
  );
  return (
    <>
      <div className="line tabs rosterTabs">
        {["Company", ...Object.keys(views), "Daily"].map((x) => (
          <button
            key={x}
            className={view === x ? "selected" : ""}
            onClick={() => {
              change(x);
              showCoverage(false);
              set(views[x] ? { [x]: views[x][0]?.id } : {});
            }}
          >
            {x}
          </button>
        ))}
        <a href={"/api/export?" + url} download={"Rostelle-" + m + ".csv"}>
          <Download /> CSV
        </a>
      </div>
      <div className="rosterTools">
        <button
          aria-expanded={showFilters}
          onClick={() => reveal(!showFilters)}
        >
          <SlidersHorizontal /> Filters{" "}
          {only || search || Object.keys(views).some((k) => filter[k])
            ? "•"
            : ""}
        </button>
        <a href={"/api/export?" + url} download={"Rostelle-" + m + ".csv"}>
          <Download />
          CSV
        </a>
      </div>
      <div
        className={
          "line filters rosterFilters" + (showFilters ? " expanded" : "")
        }
      >
        <input
          placeholder="Search employees"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        {Object.keys(views).map((k) => (
          <select
            key={k}
            aria-label={k}
            value={filter[k] || ""}
            onChange={(e) => set({ ...filter, [k]: e.target.value })}
          >
            <option value="">All · {k}</option>
            {views[k].map((x: any) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        ))}
        {view === "Daily" && (
          <select
            className="desktopDate"
            value={ds[0]}
            onChange={(e) => set({ ...filter, Daily: e.target.value })}
          >
            {dates(m).map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        )}
        <label>
          <input
            type="checkbox"
            checked={only}
            onChange={() => toggle(!only)}
          />
          Issues only
        </label>
        <button
          onClick={() => {
            set({});
            find("");
            toggle(false);
            change("Company");
          }}
        >
          Clear filters
        </button>
      </div>
      {view === "Daily" && (
        <section className="agenda">
          <div className="dayPicker">
            <button
              aria-label="Previous day"
              disabled={index === 0}
              onClick={() => changeDate(index - 1)}
            >
              <ChevronLeft />
            </button>
            <select
              aria-label="Roster date"
              value={ds[0]}
              onChange={(e) => set({ ...filter, Daily: e.target.value })}
            >
              {allDays.map((d) => (
                <option key={d} value={d}>
                  {new Date(d).toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                </option>
              ))}
            </select>
            <button
              aria-label="Next day"
              disabled={index === allDays.length - 1}
              onClick={() => changeDate(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="agendaSwitch">
            <button
              className={!coverage ? "selected" : ""}
              onClick={() => showCoverage(false)}
            >
              Staff · {people.length}
            </button>
            {v.rows.length > 0 && (
              <button
                className={coverage ? "selected" : ""}
                onClick={() => showCoverage(true)}
              >
                Coverage ·{" "}
                {dailyRows.filter((x) => x.required > x.staff.length).length}{" "}
                gaps
              </button>
            )}
          </div>
          {!coverage
            ? people.map((p) => {
                const c = g[p.id + ds[0]];
                if (!c) return null;
                return (
                  <button
                    className="duty"
                    key={p.id}
                    onClick={() => edit(p.id, ds[0])}
                  >
                    <div>
                      <b>{p.name}</b>
                      <small>
                        {c.jobs
                          .map(
                            (j) =>
                              title(j) +
                              (s.allocations.some(
                                (a) =>
                                  a.rule === j &&
                                  a.person === p.id &&
                                  a.kind !== "Primary",
                              )
                                ? " (backup)"
                                : ""),
                          )
                          .join(", ") || name(p.pod)}
                      </small>
                    </div>
                    <span className={c.status}>
                      {statuses[c.status]}
                      {c.locked ? " ◆" : ""}
                    </span>
                    <ChevronRight />
                  </button>
                );
              })
            : dailyRows.map((x) => (
                <div key={x.rule} className="duty">
                  <div>
                    <b>{title(x.rule)}</b>
                    <small>
                      {x.staff.map(name).join(", ") ||
                        (x.required ? "Unstaffed" : "Closed")}
                    </small>
                  </div>
                  <span
                    className={
                      !x.required
                        ? ""
                        : x.staff.length < x.required
                          ? "bad"
                          : "W"
                    }
                  >
                    {x.required ? x.staff.length + " / " + x.required : "—"}
                  </span>
                </div>
              ))}
          {!(coverage ? dailyRows.length : people.length) && (
            <p>No matches for these filters.</p>
          )}
        </section>
      )}
      <div className={view === "Daily" ? "monthly dailyTable" : "monthly"}>
        <div className="line legend">
          {Object.entries(statuses).map(([x, y]) => (
            <span key={x}>
              <b className={x}>{x}</b> {y}
            </span>
          ))}
          <span>✧ Backup · ! Issue · ◆ Locked · W· Other duties</span>
        </div>
        <div className="gridbox">
          <table>
            {header}
            <tbody>
              {people.map((p) => (
                <tr key={p.id}>
                  <th>
                    {p.name}
                    <small>
                      {name(p.pod)} ·{" "}
                      {s.allocations
                        .filter(
                          (a) => a.person === p.id && a.kind === "Primary",
                        )
                        .map((a) => title(a.rule))
                        .join(", ") || "Relief"}
                    </small>
                  </th>
                  {ds.map((d) => {
                    const c = g[p.id + d];
                    if (!c) return <td key={d}>—</td>;
                    const relevant = c.jobs.filter((j) =>
                      rules.some((r) => r.id === j),
                    );
                    const backup = relevant.some((j) =>
                      s.allocations.some(
                        (a) =>
                          a.rule === j &&
                          a.person === p.id &&
                          a.kind !== "Primary",
                      ),
                    );
                    return (
                      <td key={d}>
                        <button
                          className={c.status}
                          title={
                            p.name +
                            " · " +
                            d +
                            " · " +
                            c.jobs.map(title).join(", ")
                          }
                          onClick={() => edit(p.id, d)}
                        >
                          {c.status}
                          {c.status === "W" &&
                          (filter.Brand || filter.Process) &&
                          !relevant.length
                            ? "·"
                            : ""}
                          {backup ? "✧" : ""}
                          {c.locked ? "◆" : ""}
                          {gaps.some((i) => i.date === d && i.person === p.id)
                            ? "!"
                            : ""}
                        </button>
                        {view === "Daily" && c.jobs.map(title).join(", ")}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {!people.length && <p>No matches. Clear filters to start again.</p>}
        </div>
        {v.rows.length > 0 && (
          <>
            <h3>Process coverage</h3>
            <p>
              Staffed / required · A dash indicates closure. Use Daily for
              names.
            </p>
            <div className="gridbox">
              <table>
                {header}
                <tbody>
                  {rules
                    .filter(
                      (r) =>
                        v.rows.some((x) => x.rule === r.id) &&
                        (!only || gaps.some((i) => i.rule === r.id)),
                    )
                    .map((r) => (
                      <tr key={r.id}>
                        <th>{title(r.id)}</th>
                        {ds.map((d) => {
                          const x = v.rows.find(
                            (x) => x.date === d && x.rule === r.id,
                          )!;
                          return (
                            <td
                              title={x.staff.map(name).join(", ")}
                              key={d}
                              className={
                                !x.required
                                  ? ""
                                  : x.staff.length < x.required
                                    ? "bad"
                                    : "W"
                              }
                            >
                              {x.required
                                ? x.staff.length + "/" + x.required
                                : "—"}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  );
}
