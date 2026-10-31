import { afterEach, describe, expect, it } from "vitest";
import { config, validateConfig } from "../server/config.js";

const original = { ...config };
const originalCookie = process.env.COOKIE_SECRET;
afterEach(() => {
  Object.assign(config, original);
  if (originalCookie === undefined) delete process.env.COOKIE_SECRET;
  else process.env.COOKIE_SECRET = originalCookie;
});

function publicDemo() {
  Object.assign(config, {
    production: true,
    demo: true,
    allowPublicDemo: true,
    origin: "https://jordy-demo.example",
    googleRedirect: "https://jordy-demo.example/api/google/callback",
    cookieSecret: "test-cookie-secret-with-at-least-32-characters",
    encryptionKey: undefined,
    clerkSecret: undefined,
    clerkPublishable: undefined,
    mongodb: undefined,
  });
  process.env.COOKIE_SECRET = config.cookieSecret;
}

describe("hosted-demo configuration boundaries", () => {
  it("requires explicit opt-in before serving an anonymous demo in production", () => {
    publicDemo();
    config.allowPublicDemo = false;
    expect(() => validateConfig()).toThrow("ALLOW_PUBLIC_DEMO=true");
  });
  it("supports the public simulated demo without live provider credentials", () => {
    publicDemo();
    expect(() => validateConfig()).not.toThrow();
  });
  it("requires HTTPS and a stable cookie secret for the public demo", () => {
    publicDemo();
    delete process.env.COOKIE_SECRET;
    expect(() => validateConfig()).toThrow("stable COOKIE_SECRET");
    process.env.COOKIE_SECRET = config.cookieSecret;
    config.origin = "http://jordy-demo.example";
    expect(() => validateConfig()).toThrow("HTTPS");
  });
  it("does not let the demo opt-in bypass real-account requirements", () => {
    publicDemo();
    config.demo = false;
    expect(() => validateConfig()).toThrow("Live mode requires");
  });
});
