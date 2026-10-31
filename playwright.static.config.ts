import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  metadata: { staticDemo: true },
  use: { ...base.use, baseURL: "http://127.0.0.1:5181" },
  webServer: {
    command:
      "npm exec vite -- preview --host 127.0.0.1 --port 5181 --strictPort",
    url: "http://127.0.0.1:5181",
    reuseExistingServer: false,
    timeout: 30000,
  },
});
