import { useState } from "react";
import { labels, type Workspace } from "./client";
import { Trash2 } from "lucide-react";
const days = [0, 1, 2, 3, 4, 5, 6];
export const types: Record<string, string> = {
  people: "employee",
  pods: "pod",
  brands: "brand",
  processes: "process",
  rules: "requirement",
  allocations: "allocation",
  holidays: "holiday",
  requests: "absence",
  settings: "policy",
};
const captions: Record<string, string> = {
  lead: "Pod lead",
  code: "Code",
  days: "Working days",
  preferred: "Preferred days off",
  rest: "Minimum weekly rest days",
  shifts: "Eligible shifts (comma separated)",
  holidays: "Open on public holidays",
  load: "Daily workload (%)",
  minimum: "Minimum staff",
  exclusive: "Exclusive responsibility",
  rule: "Brand & process",
  person: "Employee",
  kind: "Type",
  max: "Maximum consecutive days",
  capacity: "Daily capacity (%)",
  backup: "Enable backup coverage",
  mixed: "Allow compatible split shifts",
  preference: "Preference weight",
  fairness: "Fairness weight",
  comp: "Accept comp-off requests",
};
export function Editor({
  s,
  k,
  row,
  m,
  preview,
}: {
  s: Workspace;
  k: string;
  row: any;
  m: string;
  preview: (b: any) => void;
}) {
  const date = m + "-01",
    pod = s.pods[0]?.id,
    { title } = labels(s);
  const defaults: any = {
    people: {
      name: "",
      code: "",
      pod,
      active: true,
      days,
      preferred: [0],
      rest: 1,
      shifts: ["Day"],
    },
    pods: { name: "", lead: "" },
    brands: { name: "", pod, active: true },
    processes: { name: "", code: "" },
    rules: {
      brand: s.brands[0]?.id,
      process: s.processes[0]?.id,
      days,
      holidays: true,
      minimum: 1,
      shift: "Day",
      load: 50,
      exclusive: false,
      weekday: {},
      dates: {},
    },
    allocations: {
      person: s.people[0]?.id,
      rule: s.rules[0]?.id,
      kind: "Primary",
    },
    holidays: { name: "", date },
    requests: {
      person: s.people[0]?.id,
      kind: "Leave",
      from: date,
      to: date,
      status: s.user.role === "Manager" ? "Approved" : "Pending",
      comment: "",
    },
    settings: s.settings,
  };
  const [v, set] = useState<any>({ ...defaults[k], ...row }),
    update = (key: string, x: any) => set({ ...v, [key]: x });
  const choices: any = {
    pod: s.pods,
    lead: [
      { id: "", name: "Unassigned" },
      ...s.people.filter((p) => p.pod === v.id && p.active),
    ],
    brand: s.brands,
    process: s.processes,
    person: s.people,
    rule: s.rules.map((r) => ({ id: r.id, name: title(r.id) })),
    kind:
      k === "requests"
        ? ["Leave", "Comp-off", "Sick leave", "Unavailable"]
        : ["Primary", "Backup", "Reserve"],
    status: ["Pending", "Approved", "Rejected"],
  };
  const [when, setWhen] = useState(date),
    [to, setTo] = useState(date),
    [min, setMin] = useState(1);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        preview({
          action:
            k === "settings"
              ? "settings"
              : s.user.role !== "Manager"
                ? "request"
                : "save",
          table: k,
          record: {
            ...v,
            ...(k === "people" && typeof v.shifts === "string"
              ? { shifts: v.shifts.split(",").map((x: string) => x.trim()) }
              : {}),
          },
        });
      }}
    >
      <div className="fields">
        {Object.keys(defaults[k]).map((key) => {
          if (
            (s.user.role !== "Manager" &&
              ["person", "status", "comment"].includes(key)) ||
            ["dates", "weekday"].includes(key)
          )
            return null;
          const val = v[key],
            opts = choices[key];
          return (
            <label key={key}>
              {captions[key] || key[0].toUpperCase() + key.slice(1)}
              {opts ? (
                <select
                  value={val}
                  onChange={(e) => update(key, e.target.value)}
                >
                  {opts.map((x: any) => (
                    <option key={x.id ?? x} value={x.id ?? x}>
                      {x.name ?? x}
                    </option>
                  ))}
                </select>
              ) : ["days", "preferred"].includes(key) ? (
                <div className="week">
                  {days.map((n) => (
                    <button
                      type="button"
                      key={n}
                      className={val.includes(n) ? "selected" : ""}
                      onClick={(e) => {
                        e.preventDefault();
                        update(
                          key,
                          val.includes(n)
                            ? val.filter((x: number) => x !== n)
                            : [...val, n],
                        );
                      }}
                    >
                      {"SMTWTFS"[n]}
                    </button>
                  ))}
                </div>
              ) : typeof val === "boolean" ? (
                <input
                  type="checkbox"
                  checked={val}
                  onChange={() => update(key, !val)}
                />
              ) : (
                <input
                  required={key !== "comment"}
                  type={
                    ["from", "to", "date"].includes(key)
                      ? "date"
                      : typeof val === "number"
                        ? "number"
                        : "text"
                  }
                  value={val}
                  onChange={(e) =>
                    update(
                      key,
                      typeof val === "number"
                        ? +e.target.value
                        : e.target.value,
                    )
                  }
                />
              )}
            </label>
          );
        })}
      </div>
      {k === "rules" && (
        <details>
          <summary>Staffing overrides · 0 closes the process</summary>
          <div className="fields">
            {days.map((n) => (
              <label key={n}>
                {
                  [
                    "Sunday",
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                  ][n]
                }
                <input
                  type="number"
                  min="0"
                  placeholder="Default"
                  value={v.weekday[n] ?? ""}
                  onChange={(e) => {
                    const w = { ...v.weekday };
                    if (!e.target.value) delete w[n];
                    else w[n] = +e.target.value;
                    update("weekday", w);
                  }}
                />
              </label>
            ))}
          </div>
          <label>
            From
            <input
              type="date"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <label>
            Minimum
            <input
              type="number"
              min="0"
              value={min}
              onChange={(e) => setMin(+e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const x = { ...v.dates };
              for (
                let d = when, i = 0;
                d && d <= to && i < 366;
                i++,
                  d = new Date(+new Date(d) + 86400000)
                    .toISOString()
                    .slice(0, 10)
              )
                x[d] = min;
              update("dates", x);
            }}
          >
            Set range (up to 366 days)
          </button>
          {Object.keys(v.dates).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                const x = { ...v.dates };
                delete x[d];
                update("dates", x);
              }}
            >
              {d} · {v.dates[d]} ×
            </button>
          ))}
        </details>
      )}
      {k === "allocations" && (
        <p>
          Backups are assigned automatically. Reserves require manual
          confirmation.
        </p>
      )}
      {k === "people" && row?.id && (
        <p>
          Responsibilities ·{" "}
          {s.allocations
            .filter((a) => a.person === row.id)
            .map((a) => title(a.rule))
            .join(", ") || "None"}
        </p>
      )}
      <footer>
        {row?.id && (
          <button
            type="button"
            className="danger"
            onClick={() => {
              if (confirm("Preview removal of this record?"))
                preview({ action: "delete", table: k, record: v });
            }}
          >
            <Trash2 />
            Remove
          </button>
        )}
        <button className="gold">Preview impact</button>
      </footer>
    </form>
  );
}
