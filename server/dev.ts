import { connect } from "./db.ts";
import { app } from "./app.ts";
import { createServer } from "vite";
const db = await connect();
await app(db).listen({ port: 3100 });
await (
  await createServer({
    server: {
      host: "0.0.0.0",
      port: 3000,
      strictPort: true,
      proxy: { "/api": "http://localhost:3100" },
    },
  })
).listen();
console.log("Rostelle ready on 3000");
