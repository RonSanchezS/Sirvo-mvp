import { isBusinessErrorCode, type RpcErrorCode } from "./errors";
import { createBrowserSupabaseClient } from "./supabase/browser";

export type RpcResult<T> =
  | { ok: true; data: T | null }
  | { ok: false; code: RpcErrorCode; retryable: boolean };

export async function callRpc<T = unknown>(
  name: string,
  args?: Record<string, unknown>,
): Promise<RpcResult<T>> {
  const { data, error, status } = await createBrowserSupabaseClient().rpc(name, args);

  if (!error) return { ok: true, data: data as T | null };

  if (error.code === "P0001") {
    const code = isBusinessErrorCode(error.message) ? error.message : "unknown";
    return { ok: false, code, retryable: false };
  }

  // A fetch failure has no HTTP status. Cancellation and malformed requests
  // are also reported with status 0, but should not be retried.
  if (
    status === 0 &&
    /^(?:FetchError:|NetworkError:|TypeError: (?:failed to fetch|fetch failed|load failed|networkerror|network request failed))/i.test(error.message) &&
    !error.hint?.startsWith("Request was aborted")
  ) {
    return { ok: false, code: "network", retryable: true };
  }

  return { ok: false, code: "unknown", retryable: status >= 500 && status < 600 };
}
