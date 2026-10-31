import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import "@fontsource/manrope/latin-400.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/manrope/latin-800.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "./index.css";
import App from "./App";
import { SessionProvider } from "./lib/session";
import type { AppConfig } from "../shared/domain";
import { browserDemoEnabled, browserDemoConfig } from "./lib/browser-demo";
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30000, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});
function Bootstrap() {
  const [config, setConfig] = useState<AppConfig | null>(
    browserDemoEnabled ? browserDemoConfig : null,
  );
  const [error, setError] = useState(false);
  useEffect(() => {
    if (browserDemoEnabled) return;
    let cancelled = false;
    const fetchConfig = async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const response = await fetch("/api/config");
          if (!response.ok) throw new Error();
          const result = await response.json();
          if (!cancelled) setConfig(result);
          return;
        } catch {
          if (attempt === 4) {
            if (!cancelled) setError(true);
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }
    };
    void fetchConfig();
    return () => {
      cancelled = true;
    };
  }, []);
  if (error)
    return (
      <main className="boot-screen">
        <h1>Jordy needs its API.</h1>
        <p>
          {window.location.hostname === "localhost" ||
          window.location.hostname === "127.0.0.1" ? (
            <>
              Start the application with <code>npm run dev</code> so both the
              website and API are available.
            </>
          ) : (
            <>
              The API is unavailable. For the shareable demo, redeploy using{" "}
              <code>npm run build:demo</code> and publish the <code>dist</code>{" "}
              folder.
            </>
          )}
        </p>
        <button
          className="button primary"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      </main>
    );
  if (!config)
    return (
      <div className="boot-screen" role="status">
        <span className="loader" />
        Opening Jordy…
      </div>
    );
  const content = (
    <SessionProvider config={config}>
      <App />
      <Toaster richColors position="bottom-right" closeButton />
    </SessionProvider>
  );
  const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  if (config.mode === "live") {
    if (!key || !config.authConfigured)
      return (
        <main className="boot-screen">
          <h1>Finish authentication setup</h1>
          <p>
            Add the Clerk publishable and secret keys described in the README,
            then restart Jordy.
          </p>
        </main>
      );
    return (
      <ClerkProvider
        publishableKey={key}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        afterSignOutUrl="/"
      >
        {content}
      </ClerkProvider>
    );
  }
  return content;
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Bootstrap />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
