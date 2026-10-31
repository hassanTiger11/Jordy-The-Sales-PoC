import { createContext, useContext, useCallback } from "react";
import type { ReactNode } from "react";
import { useAuth, UserButton } from "@clerk/react";
import type { AppConfig } from "../../shared/domain";
import { browserDemoEnabled, browserDemoRequest } from "./browser-demo";
type RequestOptions = { method?: string; body?: unknown };
type Session = {
  config: AppConfig;
  ready: boolean;
  signedIn: boolean;
  identity: string;
  request: <T>(path: string, options?: RequestOptions) => Promise<T>;
  userControl: ReactNode;
};
const Context = createContext<Session | null>(null);
async function requestJSON<T>(
  path: string,
  options: RequestOptions = {},
  token?: string | null,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: options.method || "GET",
    credentials: "include",
    headers: {
      ...(options.body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(options.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });
  const json = await response
    .json()
    .catch(() => ({ error: "The API returned an unreadable response." }));
  if (!response.ok)
    throw new Error(json.error || "The request could not be completed.");
  return json as T;
}
function LiveSession({
  config,
  children,
}: {
  config: AppConfig;
  children: ReactNode;
}) {
  const { isLoaded, isSignedIn, getToken, userId } = useAuth();
  const request = useCallback(
    async <T,>(path: string, options?: RequestOptions) =>
      requestJSON<T>(path, options, await getToken()),
    [getToken],
  );
  return (
    <Context.Provider
      value={{
        config,
        ready: !!isLoaded,
        signedIn: !!isSignedIn,
        identity: userId || "anonymous",
        request,
        userControl: <UserButton />,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function SessionProvider({
  config,
  children,
}: {
  config: AppConfig;
  children: ReactNode;
}) {
  if (config.mode === "live")
    return <LiveSession config={config}>{children}</LiveSession>;
  return (
    <Context.Provider
      value={{
        config,
        ready: true,
        signedIn: true,
        identity: "demo",
        request: browserDemoEnabled ? browserDemoRequest : requestJSON,
        userControl: <span className="user-avatar">H</span>,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSession() {
  const context = useContext(Context);
  if (!context) throw new Error("Session is unavailable");
  return context;
}
