/**
 * 404 handler — must be registered after all routes.
 * Responds with JSON so API consumers never get HTML error pages.
 */
export function notFoundHandler(request, response) {
  response.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: `Route ${request.method} ${request.originalUrl} does not exist.`,
    },
  });
}
