import { createReadStream, existsSync } from "node:fs";
import { app } from "./app.ts";
import { connect } from "./db.ts";

const server = app(await connect());
const mime: Record<string, string> = {
  js: "text/javascript",
  css: "text/css",
  png: "image/png",
  svg: "image/svg+xml",
  woff: "font/woff",
  woff2: "font/woff2",
  webmanifest: "application/manifest+json",
};
if (!existsSync("dist/index.html")) throw new Error("Run npm run build first");
server.get("/", async (_, r) =>
  r.type("text/html").send(createReadStream("dist/index.html")),
);
server.get("/*", async (req, r) => {
  const file = (req.params as { "*": string })["*"];
  const type = mime[file.split(".").at(-1)!];
  if (
    !/^(assets\/)?[\w-]+\.[a-z0-9]+$/.test(file) ||
    !type ||
    !existsSync("dist/" + file)
  )
    return r.code(404).send();
  if (file.startsWith("assets/"))
    r.header("Cache-Control", "public, max-age=31536000, immutable");
  return r.type(type).send(createReadStream("dist/" + file));
});
console.log(
  "Rostelle listening on",
  await server.listen({
    port: Number(process.env.PORT || 3000),
    host: "0.0.0.0",
  }),
);
