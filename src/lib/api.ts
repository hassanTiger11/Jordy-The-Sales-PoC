import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useSession } from "./session";
import type { WorkspaceView } from "../../shared/domain";
export function useWorkspace() {
  const { request, identity, signedIn } = useSession();
  return useQuery({
    queryKey: ["workspace", identity],
    queryFn: () => request<WorkspaceView>("/workspace"),
    enabled: signedIn,
  });
}
export function useAction<T = Record<string, unknown>>() {
  const { request, identity } = useSession(),
    client = useQueryClient();
  return useMutation({
    mutationFn: (input: { path: string; method?: string; body?: unknown }) =>
      request<T>(input.path, {
        method: input.method || "POST",
        body: input.method === "GET" ? undefined : (input.body ?? {}),
      }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ["workspace", identity] }),
    onError: (e: Error) => toast.error(e.message),
  });
}
