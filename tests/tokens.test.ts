import { afterEach, describe, expect, it } from "vitest";
import { encryptTokens, decryptTokens } from "../server/google.js";
import { config } from "../server/config.js";
const original = config.encryptionKey;
afterEach(() => {
  config.encryptionKey = original;
});
describe("Google credential encryption", () => {
  it("round-trips refresh tokens without plaintext persistence and rejects tampering", () => {
    config.encryptionKey = "a".repeat(64);
    const secret = {
      access_token: "test-access",
      refresh_token: "test-refresh",
    };
    const encrypted = encryptTokens(secret);
    expect(encrypted).not.toContain("test-refresh");
    expect(decryptTokens(encrypted)).toEqual(secret);
    const [iv, tag, body] = encrypted.split(".");
    const changed = Buffer.from(body, "base64url");
    changed[0] ^= 1;
    expect(() =>
      decryptTokens([iv, tag, changed.toString("base64url")].join(".")),
    ).toThrow();
  });
  it("fails closed when no encryption key exists", () => {
    config.encryptionKey = undefined;
    expect(() => encryptTokens({ access_token: "test" })).toThrow(
      "not configured",
    );
  });
});
