import { accounts } from "./accounts.ts";
import express from "express";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { rooms } from "./rooms.ts";
if (!existsSync("dist/index.html"))
  throw Error("Lance npm run build avant npm start");
const app = express();
app.use("/api/account", accounts().api);
app.use(express.static("dist"));
const http = createServer(app);
rooms(http);
const port = Number(process.env.PORT ?? 3000);
http.listen(port, "0.0.0.0", () => console.log("RIFT · port " + port));
