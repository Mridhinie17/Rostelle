import { useState, useEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  PanelsTopLeft,
  CalendarDays,
  TriangleAlert,
  GitPullRequest,
  Users,
  Layers,
  BriefcaseBusiness,
  Workflow,
  Settings,
  Bell,
  PanelLeft,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  LogOut,
  History,
  Check,
  ArrowRight,
} from "lucide-react";
import { Login, Brand } from "./Login";
import { Dashboard } from "./Dashboard";
import { Roster, DayEditor } from "./Roster";
import { Editor, types } from "./Editor";
import { Directory } from "./Directory";
import { api, labels, pct, format, type Workspace } from "./client";
import { dates } from "../core/model";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/playfair-display/latin-500-italic.css";
import "./style.css";
const pages = [
  "Overview",
  "Roster",
  "Conflicts",
  "Changes",
  "People",
  "Pods",
  "Brands",
  "Processes",
  "Settings",
];
const icons = [
  PanelsTopLeft,
  CalendarDays,
  TriangleAlert,
  GitPullRequest,
  Users,
  Layers,
  BriefcaseBusiness,
  Workflow,
  Settings,
];
function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current!.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <h3>
        {title}
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </h3>
      {children}
    </dialog>
  );
}
function App() {
  const [s, update] = useState<Workspace>(),
    [busy, wait] = useState(true),
    [msg, say] = useState(""),
    [m, month] = useState("2026-07"),
    [page, setPage] = useState("Overview"),
    [modal, open] = useState<any>(),
    [small, collapse] = useState(innerWidth <= 900),
    [tab, setTab] = useState(""),
    [filter, setFilter] = useState<any>({}),
    [version, setVersion] = useState(""),
    [severity, select] = useState("Critical");
  useEffect(() => {
    const resize = () => collapse(innerWidth <= 900);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const url = "month=" + m + (version ? "&version=" + version : "");
  async function run(fn: () => Promise<void>) {
    wait(true);
    say("");
    try {
      await fn();
    } catch (e: any) {
      if (e.message === "Sign in") update(undefined);
      else say(e.message);
    } finally {
      wait(false);
    }
  }
  function go(p: string, f: any = {}) {
    window.scrollTo(0, 0);
    if (p !== "Roster") setVersion("");
    setPage(p);
    setFilter(f);
    setTab("");
    open(null);
    if (innerWidth <= 900) collapse(true);
  }
  function receive(x: Workspace) {
    update(x);
    if (x.user.role !== "Manager" && page === "Overview") go("Roster");
  }
  useEffect(() => {
    run(async () => receive(await api("state?" + url)));
  }, [url]);
  useEffect(() => {
    if (!s || modal || busy) return;
    const t = setInterval(async () => {
      try {
        const x = await api("state?" + url);
        if (x.revision !== s.revision) receive(x);
      } catch {}
    }, 30000);
    return () => clearInterval(t);
  }, [s, modal, busy, url]);
  useEffect(() => {
    const t = setTimeout(() => say(""), 5000);
    return () => clearTimeout(t);
  }, [msg]);
  const notice = (
    <>
      {msg && (
        <button className="toast" onClick={() => say("")}>
          {msg} ×
        </button>
      )}
      {busy && <div className="loading" />}
    </>
  );
  if (!s)
    return (
      <>
        {notice}
        <Login
          busy={busy}
          onError={say}
          login={(id, password) =>
            run(async () => {
              await api("login", { id, password });
              receive(await api("state?" + url));
            })
          }
          register={(payload) =>
            run(async () => {
              await api("register", payload);
              receive(await api("state?" + url));
            })
          }
        />
      </>
    );
  const u = s.user,
    manager = u.role === "Manager",
    lead = u.role === "Lead",
    v = s.report,
    p = s.plan,
    { name, title } = labels(s),
    unread = s.notices.filter((x) => !x.read).length;
  const post = (path: string, b: any) =>
    api(path + "?month=" + m, { ...b, revision: s.revision });
  function apply(b: any, next?: string, newMonth?: string) {
    run(async () => {
      const x = await post("apply", b);
      update(x);
      setVersion("");
      open(null);
      say("Saved · " + b.action);
      if (next) go(next);
      if (newMonth) month(newMonth);
    });
  }
  function preview(b: any) {
    run(async () => {
      const x = await post("preview", b);
      open({ type: "Impact preview", b, x });
    });
  }
  function edit(k: string, row?: any) {
    open({ type: (row ? "Edit " : "New ") + types[k], k, row });
  }
  function generate() {
    run(async () => {
      const plans = [];
      for (const strategy of ["Balanced", "Coverage", "Preference"])
        plans.push(await post("preview", { action: "generate", strategy }));
      open({ type: "Generate roster", plans });
    });
  }
  const nav = manager
    ? pages
    : lead
      ? pages.slice(1, 5)
      : ["Roster", "Changes"];
  const action = manager && !version && ["Overview", "Roster"].includes(page);
  function resolve(i: any) {
    run(async () =>
      open({
        type: "Resolve coverage",
        i,
        options: await api(
          "recommend?month=" + m + "&date=" + i.date + "&rule=" + i.rule,
        ),
      }),
    );
  }
  function issues(limit = false) {
    const rows =
      v?.issues.filter((i) =>
        limit
          ? !i.warning
          : (!filter.Pod ||
              s!.brands.some(
                (b) =>
                  b.pod === filter.Pod &&
                  b.id === s!.rules.find((r) => r.id === i.rule)?.brand,
              )) &&
            (severity === "Critical" ? !i.warning : i.warning),
      ) ?? [];
    return (
      <>
        {rows.slice(0, limit ? 3 : undefined).map((i, n) => (
          <div className="row" key={n}>
            <div>
              <b>
                {i.rule ? title(i.rule) : name(i.person!)} · {format(i.date)}
              </b>
              <small>{i.message}</small>
            </div>
            <span className={i.warning ? "amber" : "danger"}>
              {i.warning ? "Warning" : "Critical"}
            </span>
            {manager && !version && i.rule && (
              <button onClick={() => resolve(i)}>Resolve</button>
            )}
            {i.person && (
              <button
                onClick={() =>
                  go("Roster", { view: "Employee", Employee: i.person })
                }
              >
                Review
              </button>
            )}
          </div>
        ))}
        {!rows.length && (
          <p>
            <Check /> No {limit ? "critical" : severity.toLowerCase()} issues
          </p>
        )}
      </>
    );
  }
  const type = modal?.type;
  function content() {
    if (modal.k)
      return (
        <Editor s={s!} k={modal.k} row={modal.row} m={m} preview={preview} />
      );
    if (type === "Edit day")
      return (
        <DayEditor s={s!} id={modal.id} date={modal.date} preview={preview} />
      );
    if (type === "Impact preview") {
      const x: Workspace = modal.x,
        b = modal.b,
        n = x.report;
      const changed = [
        ...x.people,
        ...s!.people.filter((e) => !x.people.some((y) => y.id === e.id)),
      ].filter((e) =>
        dates(m).some(
          (d) =>
            x.plan?.grid[e.id + d]?.status !== p?.grid[e.id + d]?.status ||
            x.plan?.grid[e.id + d]?.jobs.join() !==
              p?.grid[e.id + d]?.jobs.join(),
        ),
      );
      const removed =
        v?.rows.filter(
          (y) =>
            y.required &&
            !n?.rows.some((r) => r.rule === y.rule && r.date === y.date),
        ) ?? [];
      const affected =
        n?.rows.filter((r) => {
          const old = v?.rows.find(
            (y) => y.date === r.date && y.rule === r.rule,
          );
          return (
            old?.required !== r.required ||
            old.staff.slice().sort().join() !== r.staff.slice().sort().join()
          );
        }) ?? [];
      return (
        <>
          <p>
            Unsaved · {b.action} {b.table} {b.record?.name} {b.record?.status}
          </p>
          {manager && n && (
            <>
              <h3>
                {pct(v?.coverage)} → {pct(n.coverage)} coverage
              </h3>
              <p>
                {v?.critical} → {n.critical} critical issues ·{" "}
                {affected.length + removed.length} process-days changed
              </p>
              <p>
                {changed.map((e) => e.name).join(", ") ||
                  "No employee schedule changes"}
              </p>
              <details>
                <summary>Affected responsibilities</summary>
                {removed.map((r) => (
                  <p key={r.rule + r.date}>
                    {format(r.date)} · {title(r.rule)} · Removed
                  </p>
                ))}
                {affected.map((r) => (
                  <p key={r.rule + r.date}>
                    {format(r.date)} · {labels(x).title(r.rule)} ·{" "}
                    {r.staff.length}/{r.required}
                  </p>
                ))}
              </details>
              {n.issues
                .filter(
                  (i) =>
                    !i.warning &&
                    !v?.issues.some(
                      (y) =>
                        i.date === y.date &&
                        i.rule === y.rule &&
                        i.person === y.person,
                    ),
                )
                .slice(0, 10)
                .map((i, j) => (
                  <p key={j} className="danger">
                    {format(i.date)} ·{" "}
                    {i.rule
                      ? labels(x).title(i.rule)
                      : labels(x).name(i.person!)}{" "}
                    · {i.message}
                  </p>
                ))}
              {modal.x.suggestions?.map((i: any) => (
                <p key={i.date + i.rule}>
                  {labels(x).title(i.rule)} · {format(i.date)} ·{" "}
                  {i.candidates.length
                    ? "Eligible cover: " +
                      i.candidates.map(labels(x).name).join(", ")
                    : "No feasible additional cover"}
                </p>
              ))}
              <p>
                New drafts require fresh approvals. Configuration changes
                recheck all generated months. Review remaining gaps in
                Conflicts.
              </p>
            </>
          )}
          <footer>
            <button className="gold" onClick={() => apply(b)}>
              Confirm &amp; apply
            </button>
          </footer>
        </>
      );
    }
    if (type === "Generate roster")
      return (
        <>
          <p>
            Compare drafts for {m}. Critical issues block publication. Locked
            days are preserved.
          </p>
          {modal.plans.map((x: Workspace) => {
            const r = x.report!;
            return (
              <section key={x.plan!.strategy}>
                <h3>
                  {x.plan!.strategy}
                  <button
                    className="gold"
                    onClick={() =>
                      apply(
                        { action: "generate", strategy: x.plan!.strategy },
                        "Roster",
                      )
                    }
                  >
                    Use plan
                  </button>
                </h3>
                <p>
                  {pct(r.coverage)} covered · {r.critical} critical ·{" "}
                  {pct(r.preference)} preferences met
                </p>
                <small>
                  {r.backups} backups ·{" "}
                  {
                    Object.keys(x.plan!.grid).filter(
                      (k) =>
                        JSON.stringify(x.plan!.grid[k]) !==
                        JSON.stringify(p?.grid[k]),
                    ).length
                  }{" "}
                  changed days · Rest spread {r.restSpread} days · Workload
                  spread {r.loadSpread.toFixed(1)} days
                </small>
              </section>
            );
          })}
        </>
      );
    if (type === "Resolve coverage")
      return (
        <>
          <h3>
            {title(modal.i.rule)} · {format(modal.i.date)}
          </h3>
          <p>{modal.i.message}</p>
          {modal.options.length ? (
            modal.options.map((o: any) => (
              <section key={o.person}>
                <b>
                  {name(o.person)} ·{" "}
                  {name(s!.people.find((e) => e.id === o.person)!.pod)}
                </b>
                <p>
                  Available · {o.role} · Compatible{" "}
                  {s!.rules.find((r) => r.id === modal.i.rule)?.shift} shift ·{" "}
                  {o.load}% → {o.after}%
                </p>
                <p>Existing duties retained · {pct(o.coverage)} overall</p>
                <button
                  className="gold"
                  onClick={() =>
                    preview({
                      action: "resolve",
                      person: o.person,
                      rule: modal.i.rule,
                      date: modal.i.date,
                    })
                  }
                >
                  Preview assignment
                </button>
              </section>
            ))
          ) : (
            <p>
              No eligible resource fits current capacity, shift, availability
              and rest rules. Review allocations or adjust other duties.
            </p>
          )}
        </>
      );
    if (type === "Notifications")
      return (
        <>
          {!s!.notices.length && <p>You're all caught up.</p>}
          <button onClick={() => apply({ action: "read" })}>
            Mark all as read
          </button>
          {s!.notices.map((n) => (
            <button
              className="row"
              key={n.id}
              onClick={() => {
                apply({ action: "read", id: n.id }, n.page, n.month);
              }}
            >
              {n.read ? "" : "● "}
              {n.message}
              <small>{new Date(n.at).toLocaleString()}</small>
            </button>
          ))}
        </>
      );
    if (type === "Profile")
      return (
        <>
          <p>
            {u.id} · {u.role}
          </p>
          <button
            onClick={() =>
              run(async () => {
                await api("logout", {});
                update(undefined);
                go("Overview");
                setVersion("");
              })
            }
          >
            <LogOut />
            Sign out
          </button>
        </>
      );
    if (type === "Version history")
      return s!.history.map((h) => (
        <button
          className="row"
          key={h.id}
          onClick={() => {
            setVersion(h.id === s!.history[0].id ? "" : h.id);
            open(null);
          }}
        >
          {h.status} · {h.strategy}
          <small>{new Date(h.at).toLocaleString()}</small>
        </button>
      ));
    if (type === "Review roster")
      return (
        <>
          {s!.pods.map((x) => (
            <p key={x.id}>
              {x.name} · {p?.approvals[x.id]?.result || "Awaiting review"}{" "}
              {p?.approvals[x.id]?.comment}
            </p>
          ))}
          {lead ? (
            <footer>
              {["Returned", "Approved"].map((result) => (
                <button
                  key={result}
                  onClick={() => {
                    const comment = prompt("Review comment (optional)", "");
                    if (comment !== null)
                      apply({ action: "review", result, comment });
                  }}
                >
                  {result === "Approved" ? "Approve" : "Return"}
                </button>
              ))}
            </footer>
          ) : (
            <>
              <p>
                Resolve all critical issues and obtain each pod’s approval
                before publishing.
              </p>
              <button
                className="gold"
                onClick={() =>
                  apply({
                    action: p?.status === "Draft" ? "submit" : "publish",
                  })
                }
              >
                {p?.status === "Draft" ? "Request approvals" : "Publish roster"}
              </button>
            </>
          )}
        </>
      );
    return <p>{modal.text}</p>;
  }
  return (
    <div className={small ? "app small" : "app"}>
      {notice}
      {!small && (
        <button
          className="scrim"
          aria-label="Dismiss menu"
          onClick={() => collapse(true)}
        />
      )}
      <aside>
        <Brand />
        {pages.map((x, i) => {
          const Icon = icons[i];
          return (
            nav.includes(x) && (
              <div key={x}>
                {[0, 4, 8].includes(i) && (
                  <div className="kicker">
                    {i === 0
                      ? "Workspace"
                      : i === 4
                        ? "Management"
                        : "Configuration"}
                  </div>
                )}
                <button
                  title={x}
                  className={page === x ? "selected" : ""}
                  onClick={() => go(x)}
                >
                  <Icon />
                  <span>{x}</span>
                  {i === 2 && !!v?.critical && <em>{v.critical}</em>}
                </button>
              </div>
            )
          );
        })}
        <small>Rostelle · Demo workspace</small>
      </aside>
      <main>
        <header>
          <button
            aria-label="Toggle navigation"
            onClick={() => collapse(!small)}
          >
            <PanelLeft />
          </button>
          <div className="phoneLogo">
            <Brand />
          </div>
          <span>{page}</span>
          <input
            aria-label="Month"
            type="month"
            value={m}
            onChange={(e) => {
              if (/^20\d\d-\d\d$/.test(e.target.value)) {
                month(e.target.value);
                setVersion("");
                setFilter({});
              }
            }}
          />
          <button
            aria-label="Notifications"
            onClick={() => open({ type: "Notifications" })}
          >
            <Bell />
            {unread || ""}
          </button>
          <button
            aria-label="Profile"
            onClick={() => open({ type: "Profile" })}
          >
            <b className="avatar">{u.id.slice(0, 2).toUpperCase()}</b>
            <span>{u.role}</span>
            <ChevronDown />
          </button>
        </header>
        <article>
          <div className="line heading">
            <h1>{page}</h1>
            <span className="pill">{p?.status || "Not generated"}</span>
            {manager && p && page === "Roster" && (
              <button onClick={() => open({ type: "Version history" })}>
                <History />
                History
              </button>
            )}
            {((action && p && p.status !== "Published") ||
              (lead &&
                p?.status === "Pending Approval" &&
                !p.approvals[s.pod!])) && (
              <button onClick={() => open({ type: "Review roster" })}>
                Review roster
              </button>
            )}
            {action && (
              <button className="gold" onClick={generate}>
                <Sparkles />
                {p ? "Regenerate" : "Generate roster"}
              </button>
            )}
          </div>
          {version && (
            <button onClick={() => setVersion("")}>
              Viewing history · Return to current version <ArrowRight />
            </button>
          )}
          {!p && ["Overview", "Roster", "Conflicts"].includes(page) && (
            <section>
              <h3>No roster for {m}</h3>
              {manager && (
                <div className="metrics">
                  {[
                    ["People", s.people.length],
                    ["Brands", s.brands.length],
                    ["Pods", s.pods.length],
                    ["Processes", s.processes.length],
                  ].map(([x, y]) => (
                    <button key={x} onClick={() => go(String(x))}>
                      {x}
                      <strong>{y}</strong>
                    </button>
                  ))}
                </div>
              )}
              <p>
                {manager
                  ? "Generate a draft to review staffing and coverage."
                  : "Ask your operations manager to generate a schedule."}
              </p>
            </section>
          )}
          {p && page === "Overview" && (
            <Dashboard s={s} m={m} go={go} issues={issues(true)} />
          )}
          {p && page === "Roster" && (
            <Roster
              key={m + JSON.stringify(filter)}
              s={s}
              m={m}
              url={url}
              initial={filter}
              edit={(id, date) =>
                manager && !version
                  ? open({ type: "Edit day", id, date })
                  : open({
                      type: date,
                      text:
                        name(id) +
                        " · " +
                        p.grid[id + date].status +
                        " · " +
                        p.grid[id + date].jobs.map(title).join(", "),
                    })
              }
            />
          )}
          {p && page === "Conflicts" && (
            <section>
              <div className="line tabs">
                {["Critical", "Warnings"].map((x) => (
                  <button
                    key={x}
                    className={severity === x ? "selected" : ""}
                    onClick={() => select(x)}
                  >
                    {x}
                  </button>
                ))}
              </div>
              {issues()}
            </section>
          )}
          {page === "Settings" && (
            <div className="line">
              <button onClick={() => edit("settings", s.settings)}>
                Scheduling rules
              </button>
              <button
                className="danger"
                onClick={() => {
                  if (
                    prompt("Replace shared demo data? Type RESET") === "RESET"
                  )
                    apply({ action: "reset", confirm: "RESET" });
                }}
              >
                Reset demo data
              </button>
            </div>
          )}
          {pages.indexOf(page) >= 3 && (
            <Directory
              key={page}
              page={page}
              s={s}
              edit={edit}
              go={go}
              tab={tab}
              setTab={setTab}
            />
          )}
        </article>
      </main>
      <nav className="phoneNav" aria-label="Quick navigation">
        {nav.slice(0, 4).map((x) => {
          const Icon = icons[pages.indexOf(x)];
          return (
            <button
              key={x}
              aria-current={x === page ? "page" : undefined}
              onClick={() => go(x)}
            >
              <Icon />
              {x}
            </button>
          );
        })}
        {nav.length > 4 && (
          <button aria-expanded={!small} onClick={() => collapse(!small)}>
            <Menu />
            More
          </button>
        )}
      </nav>
      {modal && (
        <Dialog
          key={type}
          title={type}
          close={() => {
            if ((!modal.k && !modal.b) || confirm("Discard unsaved changes?"))
              open(null);
          }}
        >
          {content()}
          {notice}
        </Dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
