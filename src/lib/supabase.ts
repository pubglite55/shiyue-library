import type { LibrarySnapshot } from "@/src/types";

const SUPABASE_URL = "https://tcikjnktptabugtanxsx.supabase.co";
const SUPABASE_KEY = "sb_publishable_UTBig9xGkwWJ3MFR_2XkBg_wkrRJuHA";
const SESSION_KEY = "shiye-session-v1";

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "request_failed", status = 0) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export function getSessionToken(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSessionToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(SESSION_KEY, token);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage can be unavailable in hardened browsers; the in-memory session still works for this page.
  }
}

export interface RpcEnvelope {
  ok: boolean;
  code?: string;
  message?: string;
  token?: string;
  state?: LibrarySnapshot;
}

export async function callRpc<T>(
  name: string,
  args: Record<string, unknown>,
  timeoutMs = 30000,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(args),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError("请求超时，请稍后重试。", "timeout");
    }
    throw new ApiError("网络请求失败，请检查网络后重试。", "network_error");
  } finally {
    window.clearTimeout(timer);
  }

  const text = await response.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new ApiError("账号服务返回了无效响应。", "invalid_response", response.status);
  }
  if (!response.ok) {
    throw new ApiError("账号服务暂时不可用，请稍后重试。", "http_error", response.status);
  }
  if (!data || typeof data !== "object") {
    throw new ApiError("账号服务返回了无效响应。", "invalid_response", response.status);
  }
  return data as T;
}
