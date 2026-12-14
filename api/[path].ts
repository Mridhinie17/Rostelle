import type { IncomingMessage, ServerResponse } from "node:http";
import { app } from "../server/app.ts";
import { connect } from "../server/db.ts";
const ready = connect().then(async (db) => {
  const server = app(db);
  await server.ready();
  return server;
});
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const server = await ready;
  server.server.emit("request", req, res);
}
