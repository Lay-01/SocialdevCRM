import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { rateLimit } from "../src/middleware/rateLimit.js";

function call(middleware, ip) {
  let error;
  const headers = {};
  middleware(
    { ip },
    { set: (name, value) => { headers[name] = value; } },
    (nextError) => { error = nextError; }
  );
  return { error, headers };
}

describe("rateLimit", () => {
  it("allows requests up to the configured limit and reports the cooldown", () => {
    const middleware = rateLimit({ windowMs: 60_000, max: 2 });

    assert.equal(call(middleware, "192.0.2.1").error, undefined);
    assert.equal(call(middleware, "192.0.2.1").error, undefined);

    const limited = call(middleware, "192.0.2.1");
    assert.equal(limited.error.statusCode, 429);
    assert.equal(limited.error.code, "RATE_LIMITED");
    assert.equal(limited.headers["Retry-After"], "60");
  });

  it("tracks separate client addresses independently", () => {
    const middleware = rateLimit({ windowMs: 60_000, max: 1 });

    assert.equal(call(middleware, "192.0.2.1").error, undefined);
    assert.equal(call(middleware, "192.0.2.2").error, undefined);
    assert.equal(call(middleware, "192.0.2.1").error.statusCode, 429);
  });
});
