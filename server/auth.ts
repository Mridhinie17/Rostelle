import {
  randomBytes,
  scryptSync,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { sql } from "drizzle-orm";
import type { Tx } from "./db.ts";
export const digest = (t: string) =>
  createHash("sha256").update(t).digest("hex");
function hash(pass: string, salt: string) {
  return scryptSync(pass, salt, 32);
}
export const matches = (pass: string, stored: string) => {
  const [salt, key] = stored.split(":");
  return timingSafeEqual(hash(pass, salt), Buffer.from(key, "hex"));
};
export async function accounts(tx: Tx) {
  for (const [id, role, person] of [
    ["manager", "Manager", null],
    ["employee", "Employee", "e0"],
    ...[0, 1, 2, 3].map((i) => ["lead" + (i + 1), "Lead", "e" + (8 * i + 6)]),
  ]) {
    const salt = randomBytes(16).toString("hex");
    await tx.execute(
      sql`insert into users values(${id},${salt + ":" + hash("RostelleDemo!", salt).toString("hex")},${role},${person}) on conflict do nothing`,
    );
  }
  await tx.execute(
    sql`insert into users select p.id,u.password,'Employee',p.id from people p cross join users u where u.id='employee' and not exists(select 1 from users other where other.person=p.id) on conflict do nothing`,
  );
}
