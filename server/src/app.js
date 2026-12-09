import express from "express";
import helmet from "helmet";
import cors from "cors";
import env from "./config/env.js";
import apiRouter from "./routes/index.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

/** Express application assembly — middleware + routes only, no listening. */
const app = express();

// Security headers (XSS protection, content-type sniffing prevention, etc.)
app.use(helmet());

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

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
