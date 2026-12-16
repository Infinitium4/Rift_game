import { defineConfig } from "vite";
import { rooms } from "./server/rooms.ts";
export default defineConfig({
  plugins: [
    {
      name: "rift-online",
      configureServer(server) {
        if (server.httpServer)
          rooms(server.httpServer as import("node:http").Server);
      },
    },
  ],
});
