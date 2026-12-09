/**
 * Vercel serverless entry point.
 *
 * The existing Express app (server/src/app.js) is exported as the request
 * handler; vercel.json rewrites every /api/* request to this function.
 * No app.listen() here — Vercel invokes the exported handler per request.
 */
import app from "../server/src/app.js";

export default app;
