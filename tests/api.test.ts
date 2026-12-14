import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "../server/setup.ts";
import { connect, load } from "../server/db.ts";
import { app } from "../server/app.ts";
import { sql } from "drizzle-orm";
process.env.MEMORY = "1";
test("Embedded PostgreSQL, real Fastify sessions, workflow and concurrency", async () => {
  const db = await connect(""),
    api = app(db);
  await setup(db, true);
  await setup(db, true);
  const state = await load(db);
  assert.equal(state.people.length, 32);
  const result = await db.execute(
    sql.raw(
      "select count(*) as n from (select brand from allocations join rules on rule=rules.id where allocations.data->>'kind'='Primary' group by brand having count(distinct person)=1) singles",
    ),
  );
  assert.equal(Number(result.rows[0].n) / state.brands.length, 0.8);
  let cookie = "",
    revision = 0;
  async function call(path: string, body?: any, status = 200) {
    const r = await api.inject({
      url: "/api/" + path + "?month=2026-07",
      method: body ? "POST" : "GET",
      headers: { cookie, "x-rostelle": "1" },
      payload: body,
    });
    assert.equal(r.statusCode, status, r.body.slice(0, 130));
    if (path === "export") return r.body;
    if (r.cookies.length) cookie = "rostelle=" + r.cookies[0].value;
    const x = r.json();
    revision = x.revision ?? revision;
    return x;
  }
  const login = async (id: string) => {
    await call("login", { id, password: "RostelleDemo!" });
    return call("state");
  };
  const apply = (action: string, args = {}, code = 200) =>
    call("apply", { action, revision, ...args }, code);
  await call("state", undefined, 401);
  await login("manager");
  const initial = await apply("generate", { strategy: "Balanced" });
  assert.equal(initial.report.critical, 1);
  await apply("publish", {}, 400);
  await apply("generate", { revision: 0, strategy: "Balanced" }, 409);
  const change = { person: "e15", date: "2026-07-10", rule: "r0" };
  const x = await call("preview", { action: "resolve", revision, ...change });
  assert.equal(x.report.coverage, 100);
  assert.equal((await call("state")).report.critical, 1);
  await apply("resolve", change);
  assert.match(await call("export"), /Aanya/);
  await apply("submit");
  await apply("publish", {}, 400);
  for (let i = 1; i <= 4; i++) {
    const lead = await login("lead" + i);
    assert.equal(lead.people.length, 8);
    await apply("review", { result: "Approved" });
  }
  await login("manager");
  const pub = await apply("publish");
  assert.equal(pub.plan.status, "Published");
  const emp = await login("employee");
  assert.equal(emp.people.length, 1);
  assert(emp.notices.length);
  await apply("reset", { confirm: "RESET" }, 403);
  await apply("request", {
    record: { kind: "Leave", from: "2026-07-02", to: "2026-07-02" },
  });
  let data = await login("manager");
  const record = {
    ...data.requests.find((x: any) => x.status === "Pending"),
    status: "Approved",
  };
  data = await apply("save", { table: "requests", record });
  assert.equal(data.plan.grid["e02026-07-02"].status, "L");
  assert.equal(data.plan.status, "Draft");
  assert.equal(data.history[1].status, "Published");
  for (const table of ["pods", "people", "rules", "allocations"]) {
    const r = data[table][0];
    data = await apply("save", {
      table,
      record: {
        ...r,
        ...(r.name
          ? { name: r.name + " II" }
          : table === "rules"
            ? { minimum: 2 }
            : { kind: "Backup" }),
      },
    });
  }
  data = await apply("edit", {
    person: "e0",
    date: "2026-07-02",
    cell: { status: "L", jobs: [], locked: true },
  });
  assert(data.plan.grid["e02026-07-02"].locked);
  await call("register", {
    id: "newmgr",
    password: "NewPassword1!",
    role: "Manager",
  });
  let regState = await call("state");
  assert.equal(regState.user.id, "newmgr");
  assert.equal(regState.user.role, "Manager");
  await call("logout", {});
  await call("login", { id: "newmgr", password: "NewPassword1!" });
  regState = await call("state");
  assert.equal(regState.user.id, "newmgr");
  await call(
    "register",
    { id: "NewMgr", password: "NewPassword1!", role: "Manager" },
    409,
  );
  await call("register", {
    id: "priya.nair",
    password: "NewPassword2!",
    role: "Employee",
    name: "Priya Nair",
  });
  let empReg = await call("state");
  assert.equal(empReg.user.id, "priya.nair");
  assert.equal(empReg.user.role, "Employee");
  assert.equal(empReg.people[0].name, "Priya Nair");
  await call("logout", {});
  await call("login", { id: "priya.nair", password: "NewPassword2!" });
  empReg = await call("state");
  assert.equal(empReg.people[0].name, "Priya Nair");
  await call("login", { id: "newmgr", password: "NewPassword1!" });
  await apply("reset", { confirm: "RESET" });
  assert.equal((await load(db)).plans.length, 0);
  await call("login", { id: "newmgr", password: "NewPassword1!" });
  await api.close();
});
