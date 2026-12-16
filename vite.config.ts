import { accounts } from "./server/accounts.ts";
import { defineConfig } from "vite";
import { rooms } from "./server/rooms.ts";
export default defineConfig({
  plugins: [
    {
      name: "rift-online",
      configureServer(server) {
        const auth = accounts();
        server.middlewares.use("/api/account", auth.api);
        server.httpServer?.once("close", () => auth.close());
        if (server.httpServer)
          rooms(server.httpServer as import("node:http").Server);
      },
    },
  ],
});
