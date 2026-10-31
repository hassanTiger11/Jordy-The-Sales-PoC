import dotenv from "dotenv";
import { randomBytes } from "node:crypto";
dotenv.config({ path: [".env.local", ".env"], quiet: true });

const appOrigin = (
  process.env.APP_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  "http://localhost:5173"
).replace(/\/$/, "");

export const config = {
  port: Number(process.env.PORT || 3001),
  host:
    process.env.HOST ||
    (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1"),
  origin: appOrigin,
  demo: process.env.DEMO_MODE !== "false",
  allowPublicDemo: process.env.ALLOW_PUBLIC_DEMO === "true",
  production: process.env.NODE_ENV === "production",
  mongodb: process.env.MONGODB_URI,
  clerkSecret: process.env.CLERK_SECRET_KEY,
  clerkPublishable: process.env.VITE_CLERK_PUBLISHABLE_KEY,
  cookieSecret: process.env.COOKIE_SECRET || randomBytes(32).toString("hex"),
  encryptionKey: process.env.TOKEN_ENCRYPTION_KEY,
  apolloKey: process.env.APOLLO_API_KEY,
  openaiKey: process.env.OPENAI_API_KEY,
  openaiModel: process.env.OPENAI_MODEL || "gpt-4.1-mini",
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,
  googleRedirect:
    process.env.GOOGLE_REDIRECT_URI || `${appOrigin}/api/google/callback`,
};
export function validateConfig() {
  if (config.production && config.demo && !config.allowPublicDemo)
    throw new Error(
      "Set DEMO_MODE=false for live users, or explicitly set ALLOW_PUBLIC_DEMO=true to publish a simulated demo.",
    );
  if (
    config.production &&
    config.demo &&
    (!process.env.COOKIE_SECRET || config.cookieSecret.length < 32)
  )
    throw new Error(
      "A public demo requires a stable COOKIE_SECRET of at least 32 characters.",
    );
  if (
    !config.demo &&
    (!config.clerkSecret ||
      !config.clerkPublishable ||
      !config.mongodb ||
      !config.encryptionKey ||
      !process.env.COOKIE_SECRET)
  ) {
    throw new Error(
      "Live mode requires Clerk keys, MONGODB_URI, COOKIE_SECRET, and TOKEN_ENCRYPTION_KEY. See .env.example.",
    );
  }
  if (config.encryptionKey && !/^[a-f\d]{64}$/i.test(config.encryptionKey))
    throw new Error(
      "TOKEN_ENCRYPTION_KEY must contain 64 hexadecimal characters.",
    );
  if (!config.demo && config.cookieSecret.length < 32)
    throw new Error("COOKIE_SECRET must contain at least 32 characters.");
  if (
    config.production &&
    (!config.origin.startsWith("https://") ||
      !config.googleRedirect.startsWith("https://"))
  )
    throw new Error("Production URLs must use HTTPS.");
}
