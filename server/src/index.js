import app from "./app.js";
import env from "./config/env.js";

/**
 * HTTP entry point. Keeps bootstrap concerns (listen, error handling of the
 * server itself) separate from application wiring (app.js).
 */
const server = app.listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.log(
    `[server] The Social Dev CRM API listening on http://localhost:${env.port} (${env.nodeEnv})`
  );
});

/** Fail cleanly when the port is already taken (e.g. a stale dev process). */
server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    // eslint-disable-next-line no-console
    console.error(
      `[server] Port ${env.port} is already in use. Stop the other process first:\n` +
        `         PowerShell: Get-Process node | Stop-Process -Force\n` +
        `         or find it: netstat -ano | findstr :${env.port}`
    );
    process.exit(1);
  }
  throw error;
});

/** Graceful shutdown — finish in-flight requests before exiting. */
function shutdown(signal) {
  // eslint-disable-next-line no-console
  console.log(`[server] ${signal} received, shutting down…`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
