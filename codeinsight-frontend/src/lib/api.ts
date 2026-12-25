import type { Analyse, ImportGitHubProjectInput } from "@/lib/types";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api${path}`, {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });

  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("json") ? await response.json() : await response.text();
  if (!response.ok) {
    const detail = typeof payload === "object" && payload !== null
      ? payload.error ?? payload.message ?? payload.erreur
      : payload;
    throw new ApiError(typeof detail === "string" && detail ? detail : `La requête a échoué (${response.status}).`, response.status);
  }
  return payload as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, {
    method: "POST",
    body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
  }),
  importGitHub: (input: ImportGitHubProjectInput) => request<Analyse>("/projets/github", {
    method: "POST",
    body: JSON.stringify({
      nom: input.nom?.trim() ?? "",
      url: input.url.trim(),
      branche: input.branche?.trim() ?? "",
    }),
  }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
