export interface ValidatedAssetResult {
  valid: boolean;
  detectedMime: string;
  widthPx: number;
  heightPx: number;
  byteSize: number;
  aspectRatio: string;
  dataUrl: string;
  error?: string;
}

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function matchesBytes(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, idx) => bytes[offset + idx] === byte);
}

function detectImageMimeFromMagicBytes(bytes: Uint8Array): string | null {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (matchesBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (matchesBytes(bytes, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  // WebP: RIFF....WEBP
  if (
    matchesBytes(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
    matchesBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  // SVG (UTF-8 text check for <svg)
  const headText = new TextDecoder().decode(bytes.slice(0, 256)).trim().toLowerCase();
  if (headText.startsWith("<svg") || (headText.startsWith("<?xml") && headText.includes("<svg"))) {
    return "image/svg+xml";
  }
  return null;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function formatAspectRatio(w: number, h: number): string {
  if (!w || !h) return "unknown";
  const divisor = gcd(w, h);
  return `${Math.round(w / divisor)}:${Math.round(h / divisor)}`;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

function loadImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    img.onerror = () => reject(new Error("Image appears corrupt or unreadable."));
    img.src = dataUrl;
  });
}

export async function validateVisualAssetFile(
  file: File,
  options: { maxBytes?: number; minWidth?: number; minHeight?: number } = {},
): Promise<ValidatedAssetResult> {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  if (file.size === 0) {
    return {
      valid: false,
      detectedMime: "",
      widthPx: 0,
      heightPx: 0,
      byteSize: 0,
      aspectRatio: "",
      dataUrl: "",
      error: "The selected file is empty.",
    };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      detectedMime: file.type,
      widthPx: 0,
      heightPx: 0,
      byteSize: file.size,
      aspectRatio: "",
      dataUrl: "",
      error: `File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit.`,
    };
  }

  const headerSlice = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  const detectedMime = detectImageMimeFromMagicBytes(headerSlice);
  if (!detectedMime) {
    return {
      valid: false,
      detectedMime: file.type || "unknown",
      widthPx: 0,
      heightPx: 0,
      byteSize: file.size,
      aspectRatio: "",
      dataUrl: "",
      error: "Unsupported or unrecognized image format. Only valid PNG, JPEG, WebP, or SVG files are allowed.",
    };
  }

  try {
    const dataUrl = await readAsDataUrl(file);
    const { width, height } = await loadImageDimensions(dataUrl);
    if (width <= 0 || height <= 0) {
      return {
        valid: false,
        detectedMime,
        widthPx: 0,
        heightPx: 0,
        byteSize: file.size,
        aspectRatio: "",
        dataUrl: "",
        error: "Image dimensions could not be verified.",
      };
    }
    if (options.minWidth && width < options.minWidth) {
      return {
        valid: false,
        detectedMime,
        widthPx: width,
        heightPx: height,
        byteSize: file.size,
        aspectRatio: formatAspectRatio(width, height),
        dataUrl: "",
        error: `Image width (${width}px) is below minimum required ${options.minWidth}px.`,
      };
    }
    if (options.minHeight && height < options.minHeight) {
      return {
        valid: false,
        detectedMime,
        widthPx: width,
        heightPx: height,
        byteSize: file.size,
        aspectRatio: formatAspectRatio(width, height),
        dataUrl: "",
        error: `Image height (${height}px) is below minimum required ${options.minHeight}px.`,
      };
    }
    return {
      valid: true,
      detectedMime,
      widthPx: width,
      heightPx: height,
      byteSize: file.size,
      aspectRatio: formatAspectRatio(width, height),
      dataUrl,
    };
  } catch (err) {
    return {
      valid: false,
      detectedMime,
      widthPx: 0,
      heightPx: 0,
      byteSize: file.size,
      aspectRatio: "",
      dataUrl: "",
      error: err instanceof Error ? err.message : "Failed to decode image.",
    };
  }
}
