import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { connect, save, fresh } from "./db.ts";
import { accounts } from "./auth.ts";
export async function setup(
  db: Awaited<ReturnType<typeof connect>>,
  seed: boolean,
) {
  await db.transaction(async (tx) => {
    const ddl = readFileSync("migrations/001.sql", "utf8");
    for (const statement of ddl.split(/;\n(?=create|do |$)/))
      if (statement.trim()) await tx.execute(sql.raw(statement));
    if (
      seed &&
      !(await tx.execute(sql`select id from workspace`)).rows.length
    ) {
      await save(tx, fresh());
      await accounts(tx);
    }
  });
}
if (process.argv[1].endsWith("setup.ts")) {
  const db = await connect(
    process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL,
  );
  await setup(db, process.argv.includes("seed"));
  if ("close" in db.$client) await (db.$client as any).close();
  else await db.$client.end();
  console.log("Database ready");
}
