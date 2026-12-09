/**
 * Centralized error handler — the ONLY place that sends error responses.
 *
 * Security rules:
 * - Never leaks stack traces or internal details in production responses.
 * - Normalizes every failure into { error: { code, message } }.
 */
export function errorHandler(error, request, response, _next) {
  const statusCode = error.statusCode ?? 500;

  if (statusCode >= 500) {
    // Log server-side; keep the detail out of the client payload.
    console.error(`[error] ${request.method} ${request.originalUrl}:`, error);
  }

  response.status(statusCode).json({
    error: {
      code: error.code ?? (statusCode >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR"),
      // Field-level details from zod validation (422) pass through so forms
      // can highlight the exact inputs that failed.
      ...(error.fields ? { fields: error.fields } : {}),
      message:
        statusCode >= 500 && process.env.NODE_ENV === "production"
          ? "Something went wrong. Please try again."
          : error.message,
    },
  });
}
