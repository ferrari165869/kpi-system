const BASE = "/api";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { field: string; message: string }[],
    public body?: unknown,
  ) {
    super(message);
  }
}

export const tokenStore = {
  get(): string | null {
    try { return localStorage.getItem("kpi_token"); } catch { return null; }
  },
  set(t: string) {
    try { localStorage.setItem("kpi_token", t); } catch { /* хувийн цонхонд хадгалахгүй */ }
  },
  clear() {
    try { localStorage.removeItem("kpi_token"); } catch { /* */ }
  },
};

interface Opts {
  method?: string;
  body?: unknown;
  form?: FormData;
}

async function request(path: string, opts: Opts): Promise<Response> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(BASE + path, { method: opts.method ?? "GET", headers, body });
  if (res.status === 401 && token && !path.startsWith("/auth/login")) {
    tokenStore.clear();
    window.dispatchEvent(new Event("kpi-unauthorized"));
  }
  return res;
}

async function fail(res: Response): Promise<never> {
  let msg = `Алдаа ${res.status}`;
  let details: ApiError["details"];
  let body: unknown;
  try {
    const j = await res.json();
    body = j;
    msg = j.error ?? msg;
    details = Array.isArray(j.details) ? j.details : undefined;
  } catch { /* JSON биш */ }
  throw new ApiError(res.status, msg, details, body);
}

export async function api<T = unknown>(path: string, opts: Opts = {}): Promise<T> {
  const res = await request(path, opts);
  if (!res.ok) return fail(res);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// Хэрэглэгчийн нэгэн зэрэг буцаадаг алдааны мессеж (талбарын дэлгэрэнгүйтэй)
export function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    const d = e.details?.map((x) => x.message).join("; ");
    return d ? `${e.message}: ${d}` : e.message;
  }
  return e instanceof Error ? e.message : "Тодорхойгүй алдаа";
}

export async function download(path: string, fileName: string) {
  const res = await request(path, {});
  if (!res.ok) return fail(res);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
