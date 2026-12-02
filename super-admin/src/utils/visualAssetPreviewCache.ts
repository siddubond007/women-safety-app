import { API_BASE_URL } from "../services/api/adminApi";
import { adminAuthService, isStagingTestAdminMode } from "../services/auth/adminAuthService";

const ASSET_UUID_RE =
  /\/visual-config\/assets\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

const previewObjectUrlCache = new Map<string, string>();
const inflightRequests = new Map<string, Promise<string>>();

export function extractVisualAssetId(rawUrl: string): string | null {
  const match = ASSET_UUID_RE.exec((rawUrl ?? "").trim());
  return match?.[1]?.toLowerCase() ?? null;
}

export function getCachedVisualAssetObjectUrl(assetId: string): string | null {
  return previewObjectUrlCache.get(assetId.trim().toLowerCase()) ?? null;
}

export function seedVisualAssetPreviewCache(assetId: string, blob: Blob): string {
  const key = assetId.trim().toLowerCase();
  const existing = previewObjectUrlCache.get(key);
  if (existing) {
    return existing;
  }
  const objectUrl = URL.createObjectURL(blob);
  previewObjectUrlCache.set(key, objectUrl);
  return objectUrl;
}

export function evictVisualAssetPreviewCache(assetId: string): void {
  const key = assetId.trim().toLowerCase();
  const existing = previewObjectUrlCache.get(key);
  if (existing) {
    URL.revokeObjectURL(existing);
    previewObjectUrlCache.delete(key);
  }
}

export async function fetchAdminVisualAssetObjectUrl(assetId: string): Promise<string> {
  const key = assetId.trim().toLowerCase();
  const cached = previewObjectUrlCache.get(key);
  if (cached) return cached;

  const existingInflight = inflightRequests.get(key);
  if (existingInflight) return existingInflight;

  const promise = (async () => {
    await adminAuthService.rotateSessionIfDue();
    const token = adminAuthService.getToken();
    const headers: Record<string, string> = {};
    if (isStagingTestAdminMode && token) {
      headers["X-Sakhi-Staging-Admin-Session"] = token;
    }
    const response = await fetch(
      `${API_BASE_URL}/admin-review/visual-config/assets/${encodeURIComponent(key)}/content`,
      {
        method: "GET",
        headers,
        credentials: "include",
      },
    );
    if (!response.ok) {
      throw new Error(`Asset preview unavailable (${response.status})`);
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    previewObjectUrlCache.set(key, objectUrl);
    return objectUrl;
  })().finally(() => {
    inflightRequests.delete(key);
  });

  inflightRequests.set(key, promise);
  return promise;
}
