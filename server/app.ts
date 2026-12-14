import Fastify from "fastify";
import cookie from "@fastify/cookie";
import { randomBytes, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { adjacent, dates, schemas } from "../core/model.ts";
import { recommend } from "../core/engine.ts";
import { connect, load, save, type User } from "./db.ts";
import { matches, digest, hashPassword } from "./auth.ts";
import { act, check, view, month } from "./service.ts";
export function app(db: Awaited<ReturnType<typeof connect>>) {
  const api = Fastify({ bodyLimit: 64000 });
  api.register(cookie);
  api.setErrorHandler((e: any, req, res) => {
    const status =
      e instanceof z.ZodError
        ? 400
        : (e.statusCode ?? (e.cause?.code === "23503" ? 409 : 500));
    if (status === 500) console.error(e.message.slice(0, 80));
    res
      .code(status)
      .send({
        error:
          status === 500
            ? "Server error"
            : e instanceof z.ZodError
              ? "Check fields · " + e.issues[0].message
              : e.cause
                ? "Record in use. Deactivate instead."
                : e.message,
      });
  });
  api.all("/api/:path", async (req, res) => {
    res.header("Cache-Control", "no-store");
    const path = (req.params as any).path,
      b: any = req.body ?? {},
      query: any = req.query,
      post = req.method === "POST";
    if (post)
      check(
        req.headers["content-type"]?.startsWith("application/json") &&
          req.headers["x-rostelle"] === "1",
        "Invalid request",
        403,
      );
    const token = digest(req.cookies.rostelle ?? "");
    async function issueSession(
      tx: Pick<typeof db, "execute">,
      accountId: string,
    ) {
      const key = randomBytes(32).toString("hex");
      await tx.execute(
        sql`insert into sessions values(${digest(key)},${accountId},now()+interval '12 hours')`,
      );
      res.setCookie("rostelle", key, {
        httpOnly: true,
        secure: !!process.env.VERCEL,
        sameSite: "lax",
        path: "/",
        maxAge: 43200,
      });
    }
    if (post && path === "login") {
      const row = (
        await db.execute(
          sql`select * from users where id=${z.string().max(80).parse(b.id)} or person=(select id from people where data->>'code'=${b.id} limit 1) order by (id=${b.id}) desc limit 1`,
        )
      ).rows[0] as any;
      check(
        row && matches(z.string().max(80).parse(b.password), row.password),
        "Invalid login",
        401,
      );
      await issueSession(db, row.id);
      return { ok: true };
    }
    if (post && path === "register") {
      const input = z
        .object({
          id: z
            .string()
            .trim()
            .regex(
              /^[a-zA-Z0-9._-]{2,40}$/,
              "Username must be 2–40 characters (letters, numbers, ., _, -)",
            ),
          password: z
            .string()
            .min(6, "Password must be at least 6 characters")
            .max(80),
          role: z.enum(["Manager", "Employee"]).default("Manager"),
          name: z.string().trim().max(80).optional(),
        })
        .parse(b);
      if (input.role === "Employee")
        check(input.name && input.name.length > 0, "Full name is required");
      const hashed = hashPassword(input.password);
      await db.transaction(async (tx) => {
        const existingUser = (
          await tx.execute(
            sql`select 1 from users where lower(id)=lower(${input.id}) limit 1`,
          )
        ).rows[0];
        const existingCode = (
          await tx.execute(
            sql`select 1 from people where lower(data->>'code')=lower(${input.id}) limit 1`,
          )
        ).rows[0];
        check(!existingUser && !existingCode, "Username already exists", 409);

        let personId: string | null = null;
        if (input.role === "Employee") {
          const ws = (
            await tx.execute(sql`select id from workspace for update`)
          ).rows[0];
          check(ws, "Workspace is not initialized", 400);
          const pod = (
            await tx.execute(sql`select id from pods order by id limit 1`)
          ).rows[0] as { id: string } | undefined;
          check(
            pod,
            "No pods available yet. Register as Manager first.",
            400,
          );
          personId = randomUUID();
          const code = "EMP-" + randomBytes(3).toString("hex").toUpperCase();
          const person = schemas.people.parse({
            id: personId,
            name: input.name,
            code,
            pod: pod.id,
            active: true,
            days: [0, 1, 2, 3, 4, 5, 6],
            preferred: [0],
            rest: 1,
            shifts: ["Day", "Late"],
          });
          await tx.execute(
            sql`insert into people (id, data) values (${personId}, ${JSON.stringify(person)}::jsonb)`,
          );
          await tx.execute(sql`update workspace set revision = revision + 1`);
        }

        await tx.execute(
          sql`insert into users (id, password, role, person) values (${input.id}, ${hashed}, ${input.role}, ${personId})`,
        );

        await issueSession(tx, input.id);
      });
      return { ok: true };
    }
    if (post && path === "logout") {
      await db.execute(sql`delete from sessions where id=${token}`);
      res.clearCookie("rostelle", { path: "/" });
      return { ok: true };
    }
    const m = month.parse(query.month);
    return db.transaction(async (tx) => {
      const u = (
        await tx.execute(
          sql`select users.id,role,person from users join sessions on users.id=account where sessions.id=${token} and expires>now()`,
        )
      ).rows[0] as User;
      check(u, "Sign in", 401);
      const s = await load(tx, path === "apply");
      if (u.person) {
        check(
          s.people.some((e) => e.active && e.id === u.person),
          "Inactive account",
          401,
        );
        u.role = s.pods.some((p) => p.lead === u.person) ? "Lead" : "Employee";
      }
      if (!post) {
        const data = view(s, u, m, query.version);
        if (path === "state") return data;
        if (path === "export") {
          check(data.plan, "No roster");
          const csv = (v: string) =>
            '"' + v.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"';
          return res.type("text/csv").send(
            [
              ["Employee", ...dates(m)],
              ...data.people.map((e) => [
                e.name,
                ...dates(m).map((d) => {
                  const c = data.plan!.grid[e.id + d];
                  return [
                    c?.status,
                    ...(c?.jobs ?? []).map((id) => {
                      const r = data.rules.find((x) => x.id === id);
                      return (
                        data.brands.find((x) => x.id === r?.brand)?.name +
                        " " +
                        data.processes.find((x) => x.id === r?.process)?.code
                      );
                    }),
                  ].join(" ");
                }),
              ]),
            ]
              .map((r) => r.map(csv).join(","))
              .join("\r\n"),
          );
        }
        if (path === "recommend") {
          check(u.role === "Manager" && data.plan, "Manager only", 403);
          return recommend(
            s,
            m,
            data.plan.grid,
            adjacent(s.plans, m),
            z.iso.date().parse(query.date),
            query.rule,
          );
        }
      }
      check(post && ["apply", "preview"].includes(path), "Unknown route", 404);
      check(
        s.revision === b.revision,
        "Workspace changed. Refresh and try again.",
        409,
      );
      const old = structuredClone(s);
      act(s, u, m, b);
      if (path === "apply") {
        if (b.action === "reset")
          await tx.execute(
            sql`delete from users where length(id)=36 or (person is not null and length(person)=36)`,
          );
        if (b.action === "delete" && b.table === "people")
          await tx.execute(
            sql`delete from users where id not in ('employee','lead1','lead2','lead3','lead4') and person=${b.record.id}`,
          );
        s.revision++;
        await save(tx, s, old);
        if (b.action === "reset" || b.table === "people")
          await tx.execute(
            sql`insert into users select p.id,u.password,'Employee',p.id from people p cross join users u where u.id='employee' and not exists(select 1 from users other where other.person=p.id) on conflict do nothing`,
          );
      }
      const response = view(s, u, m);
      if (
        path === "preview" &&
        b.action !== "generate" &&
        u.role === "Manager" &&
        response.report &&
        response.plan
      ) {
        const unresolved = response.report.issues
          .filter((i) => i.rule && !i.warning)
          .slice(0, 3);
        const suggestions = unresolved.map((i) => ({
          ...i,
          candidates: recommend(
            s,
            m,
            response.plan!.grid,
            adjacent(s.plans, m),
            i.date,
            i.rule!,
          ).map((x) => x.person),
        }));
        return { ...response, suggestions };
      }
      return response;
    });
  });
  return api;
}
