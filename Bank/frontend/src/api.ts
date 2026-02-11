const API_URL = (import.meta as any).env?.VITE_API_URL || "http://localhost:8080";

type RequestOpts = {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
};

export function getToken() {
  return localStorage.getItem("token") || "";
}

export function setToken(t: string) {
  if (t) localStorage.setItem("token", t);
  else localStorage.removeItem("token");
}

export function clearToken() {
  localStorage.removeItem("token");
}

async function request(path: string, opts: RequestOpts = {}) {
  const url = path.startsWith("http") ? path : `${API_URL}${path}`;
  const headers: Record<string, string> = {
    ...(opts.headers || {}),
  };

  // JSON body by default (если body строка — считаем что это уже готовое тело)
  const hasBody = opts.body !== undefined && opts.body !== null;
  let body: any = opts.body;
  if (hasBody && typeof opts.body === "object" && !(opts.body instanceof Blob)) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
    body = JSON.stringify(opts.body);
  }

  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(url, {
    method: opts.method || "GET",
    headers,
    body,
  });

  const text = await res.text();

  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const msg = (data && (data.message || data.error)) || res.statusText || "Request failed";
    const err: any = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  // низкоуровневый GET, если нужно
  get: (path: string) => request(path),

  login: async (username: string, password: string) => {
    const data = await request("/api/login", { method: "POST", body: { username, password } });
    if (data?.token) setToken(data.token);
    return data;
  },

  logout: async () => {
    try {
      await request("/api/logout", { method: "POST" });
    } finally {
      setToken("");
    }
  },

  register: (username: string, password: string) =>
    request("/api/register", { method: "POST", body: { username, password } }),

  me: () => request("/api/me"),

  listUsers: () => request("/api/users"),
  createUser: (username: string, password: string, role: string) =>
    request("/api/users", { method: "POST", body: { username, password, role } }),
  deleteUser: (id: number) => request(`/api/users/${id}`, { method: "DELETE" }),

  listRecords: (year?: number) => request(`/api/records${year ? `?year=${year}` : ""}`),
  // Создать клиента (запись)
  createRecord: (payload: any) => request("/api/records", { method: "POST", body: payload }),
  // Алиас для совместимости со страницей Clients (там использовалось addRecord)
  addRecord: (payload: any) => request("/api/records", { method: "POST", body: payload }),
  updateRecord: (payload: any) => request("/api/records", { method: "PUT", body: payload }),
  // backend: DELETE /api/records { accounts: [...] }
  deleteRecords: (accounts: string[]) => request("/api/records", { method: "DELETE", body: { accounts } }),

  // backend: PUT /api/records/category
  updateCategoryByName: (full_name: string, category: string) =>
    request("/api/records/category", { method: "PUT", body: { full_name, category } }),

  // backend: /api/reports/*
  reportMonth: (year: number, month: number) => request(`/api/reports/month?year=${year}&month=${month}`),
  reportTotals: (year: number) => request(`/api/reports/totals?year=${year}`),

  getRecordOne: (account_no: string, year?: number) =>
    request(`/api/records/${encodeURIComponent(account_no)}${year ? `?year=${year}` : ""}`),

  listAudit: (limit = 200) => request(`/api/audit?limit=${limit}`),

  // Импорт из текстового файла: frontend читает .txt и отправляет содержимое сюда (Content-Type: text/plain)
  // backend: POST /api/records/import  (body: text/plain)
  importText: (text: string, year?: number) =>
    request(`/api/records/import${year ? `?year=${year}` : ""}`, {
      method: "POST",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: text,
    }),
};
