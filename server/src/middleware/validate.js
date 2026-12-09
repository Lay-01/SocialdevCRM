import { ZodError } from "zod";

/**
 * Validates `request[ property ]` against a zod schema before the controller
 * runs. Failures become a 422 with a per-field error map the UI can render.
 */
export function validate(schema, property = "body") {
  return (request, _response, next) => {
    try {
      request.validated = schema.parse(request[property] ?? {});
      return next();
    } catch (error) {
      if (error instanceof ZodError) {
        const fields = {};
        error.issues.forEach((issue) => {
          const key = issue.path.join(".") || "_";
          fields[key] ??= issue.message;
        });
        return next(
          Object.assign(new Error("Validation failed"), {
            statusCode: 422,
            code: "VALIDATION_ERROR",
            fields,
          })
        );
      }
      return next(error);
    }
  };
}

/** Wraps async controllers so rejections reach the centralized error handler. */
export function asyncHandler(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}
