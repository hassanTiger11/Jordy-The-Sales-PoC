import { config, validateConfig } from "./config.js";
import { connectStore } from "./store.js";
import { createApp } from "./app.js";
validateConfig();
await connectStore();
const server = createApp().listen(config.port, config.host, () =>
  console.log(
    `Jordy API: http://localhost:${config.port} (${config.demo ? "demo" : "live"})`,
  ),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.close(() => process.exit(0)));
