import { adminAuthService, isStagingTestAdminMode } from "../auth/adminAuthService";

export const API_BASE_URL = (
  // Safe hosted fallback: no client should call its own localhost when a deploy variable is missing.
  import.meta.env.VITE_API_BASE_URL ?? "https://sakhi-staging-api.onrender.com/api/v1"
).replace(/\/+$/, "");

export function getAdminApiBaseUrl(): string {
  return API_BASE_URL;
}

export class AdminApiError extends Error {
  constructor(message: string, readonly statusCode: number) {
    super(message);
    this.name = "AdminApiError";
  }
}

export async function adminApi<T>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  await adminAuthService.rotateSessionIfDue();
  const token = adminAuthService.getToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (isStagingTestAdminMode && token) {
    headers["X-Sakhi-Staging-Admin-Session"] = token;
  }
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (
    isStagingTestAdminMode &&
    options.method &&
    ["POST", "PUT", "PATCH", "DELETE"].includes(options.method) &&
    adminAuthService.getCsrfToken()
  ) {
    headers["X-Sakhi-CSRF"] = adminAuthService.getCsrfToken() as string;
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    credentials: "include",
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
  if (!response.ok) {
    const message = Array.isArray(data.message) ? data.message.join(" ") : data.message;
    throw new AdminApiError(
      message || `Admin API request failed (${response.status}).`,
      response.status,
    );
  }
  return data as T;
}

export async function adminMultipartApi<T>(
  path: string,
  formData: FormData,
  options: { onProgress?: (percent: number) => void } = {},
): Promise<T> {
  await adminAuthService.rotateSessionIfDue();
  const token = adminAuthService.getToken();
  const csrfToken = adminAuthService.getCsrfToken();

  if (typeof XMLHttpRequest !== "undefined") {
    return new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE_URL}${path}`, true);
      xhr.withCredentials = true;
      xhr.setRequestHeader("Accept", "application/json");
      if (isStagingTestAdminMode && token) {
        xhr.setRequestHeader("X-Sakhi-Staging-Admin-Session", token);
      }
      if (isStagingTestAdminMode && csrfToken) {
        xhr.setRequestHeader("X-Sakhi-CSRF", csrfToken);
      }
      if (options.onProgress && xhr.upload) {
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            options.onProgress?.(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
          }
        };
      }
      xhr.onload = () => {
        let parsed: { message?: string | string[] } = {};
        try {
          parsed = JSON.parse(xhr.responseText || "{}") as { message?: string | string[] };
        } catch {
          parsed = {};
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          options.onProgress?.(100);
          resolve(parsed as T);
          return;
        }
        const message = Array.isArray(parsed.message)
          ? parsed.message.join(" ")
          : parsed.message;
        reject(
          new AdminApiError(
            message || `Binary asset upload failed (${xhr.status}).`,
            xhr.status || 500,
          ),
        );
      };
      xhr.onerror = () => {
        reject(new AdminApiError("Network error while uploading binary asset.", 0));
      };
      xhr.send(formData);
    });
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  if (isStagingTestAdminMode && token) {
    headers["X-Sakhi-Staging-Admin-Session"] = token;
  }
  if (isStagingTestAdminMode && csrfToken) {
    headers["X-Sakhi-CSRF"] = csrfToken;
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: formData,
    credentials: "include",
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
  if (!response.ok) {
    const message = Array.isArray(data.message) ? data.message.join(" ") : data.message;
    throw new AdminApiError(
      message || `Binary asset upload failed (${response.status}).`,
      response.status,
    );
  }
  options.onProgress?.(100);
  return data as T;
}
