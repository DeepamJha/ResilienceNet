import { parseEnv } from "./lib/env";
import { createApp } from "./app";
import { prisma } from "./lib/prisma";

const { PORT } = parseEnv();
const server = createApp().listen(PORT, "127.0.0.1", () =>
  console.info(JSON.stringify({ event: "listening", port: PORT })),
);
function stop() {
  server.close(() => void prisma.$disconnect());
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
