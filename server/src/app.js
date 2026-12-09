import express from "express";
import helmet from "helmet";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import env from "./config/env.js";
import apiRouter from "./routes/index.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

/** Express application assembly — middleware + routes only, no listening. */
const app = express();

// Security headers (XSS protection, content-type sniffing prevention, etc.)
// workerSrc/childSrc additionally allow blob:/data: workers: the Altcha
// widget solves its proof-of-work in a Blob-URL Web Worker, which the
// default script-src 'self' fallback would otherwise block.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        workerSrc: ["'self'", "blob:", "data:"],
        childSrc: ["'self'", "blob:", "data:"],
      },
    },
  })
);

// CORS locked to known client origins from environment
app.use(
  cors({
    origin: env.clientOrigins,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
    credentials: true,
  })
);

// Body parsing with a hard size limit to blunt oversized-payload abuse
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));

// All business routes under /api
app.use("/api", apiRouter);

// Production single-service hosting: when the Vite client has been built into
// client/dist, serve it from this same origin (so relative /api calls work
// with no CORS split). API paths always fall through to the JSON 404 below.
const clientDist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../client/dist"
);
if (fs.existsSync(path.join(clientDist, "index.html"))) {
  app.use(express.static(clientDist, { index: false }));
  app.get("*", (request, response, next) => {
    if (request.path.startsWith("/api/")) return next();
    return response.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
