import { useEffect, useState, type CSSProperties } from "react";
import {
  extractVisualAssetId,
  fetchAdminVisualAssetObjectUrl,
  getCachedVisualAssetObjectUrl,
} from "../../utils/visualAssetPreviewCache";

interface VisualAssetImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
}

export function VisualAssetImage({
  src,
  fallbackSrc,
  alt,
  className,
  style,
}: VisualAssetImageProps) {
  const trimmed = (src ?? "").trim();
  const assetId = extractVisualAssetId(trimmed);
  const cachedUrl = assetId ? getCachedVisualAssetObjectUrl(assetId) : null;

  const [fetched, setFetched] = useState<{
    key: string;
    objectUrl: string;
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    if (!assetId || cachedUrl) return;
    let active = true;
    fetchAdminVisualAssetObjectUrl(assetId)
      .then((objectUrl) => {
        if (active) {
          setFetched({ key: assetId, objectUrl, failed: false });
        }
      })
      .catch(() => {
        if (active) {
          setFetched({ key: assetId, objectUrl: "", failed: true });
        }
      });
    return () => {
      active = false;
    };
  }, [assetId, cachedUrl]);

  const resolvedUrl = !trimmed
    ? ""
    : assetId
      ? cachedUrl ?? (fetched?.key === assetId ? fetched.objectUrl : "")
      : trimmed;
  const hasFailed = !trimmed
    ? false
    : assetId
      ? fetched?.key === assetId && fetched.failed
      : fetched?.key === trimmed && fetched.failed;

  const effectiveUrl = !hasFailed && resolvedUrl ? resolvedUrl : (fallbackSrc ?? "").trim();

  if (!effectiveUrl) {
    return null;
  }

  return (
    <img
      src={effectiveUrl}
      alt={alt}
      className={className}
      style={style}
      onError={() => {
        if (trimmed && effectiveUrl !== fallbackSrc) {
          setFetched({ key: assetId ?? trimmed, objectUrl: "", failed: true });
        }
      }}
    />
  );
}
