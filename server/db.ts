import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { schemas, type Data, type Plan } from "../core/model.ts";
import { sample } from "./seed.ts";
export type State = Data & {
  revision: number;
  plans: Plan[];
  events: any[];
  notices: any[];
};
export type User = { id: string; role: string; person: string };
const tables = [
  ...Object.keys(schemas),
  "plans",
  "events",
  "notices",
] as (keyof Omit<State, "settings" | "revision">)[];
export function fresh(): State {
  return { ...sample(), revision: 0, plans: [], events: [], notices: [] };
}
export async function connect(url = process.env.DATABASE_URL) {
  if (url)
    return drizzle(
      new pg.Pool({
        connectionString: url,
        max: 2,
        idleTimeoutMillis: 5000,
        allowExitOnIdle: true,
      }),
    );
  if (process.env.VERCEL) throw Error("Configure DATABASE_URL");
  const { PGlite } = await import("@electric-sql/pglite");
  const adapter = await import("drizzle-orm/pglite");
  return adapter.drizzle(
    new PGlite(process.env.MEMORY ? "memory://" : ".local"),
  ) as unknown as ReturnType<typeof drizzle>;
}
export type Tx = Pick<ReturnType<typeof drizzle>, "execute">;
export async function load(tx: Tx, lock = false): Promise<State> {
  if (lock) await tx.execute(sql`select id from workspace for update`);
  const columns = tables.map((t) =>
    sql.raw(
      `(select coalesce(jsonb_agg(data order by id),'[]') from ${t}) as ${t}`,
    ),
  );
  const s = (
    await tx.execute(
      sql`select revision,settings,${sql.join(columns, sql.raw(","))} from workspace`,
    )
  ).rows[0] as State;
  if (!s) throw Error("Run npm run seed");
  for (const list of [s.plans, s.events, s.notices])
    list.sort((a, b) => b.at.localeCompare(a.at));
  return s;
}
export async function save(tx: Tx, s: State, old?: State) {
  await tx.execute(
    sql`insert into workspace values(1,${s.revision},${JSON.stringify(s.settings)}::jsonb) on conflict(id) do update set revision=excluded.revision,settings=excluded.settings`,
  );
  for (const t of tables) {
    const before = new Map<string, string>(
      (old?.[t] ?? []).map((r: any) => [r.id, JSON.stringify(r)]),
    );
    const updates = s[t].filter((r: any) => {
      const changed = before.get(r.id) !== JSON.stringify(r);
      before.delete(r.id);
      return changed;
    });
    if (before.size)
      await tx.execute(
        sql`delete from ${sql.identifier(t)} where id in (select jsonb_array_elements_text(${JSON.stringify([...before.keys()])}::jsonb))`,
      );
    if (updates.length)
      await tx.execute(
        sql`insert into ${sql.identifier(t)} (id,data) select value->>'id',value from jsonb_array_elements(${JSON.stringify(updates)}::jsonb) on conflict(id) do update set data=excluded.data`,
      );
  }
}
