export type SupportedVisualMime = "image/png" | "image/jpeg" | "image/webp";

export interface ValidatedAssetResult {
  valid: boolean;
  detectedMime: SupportedVisualMime | string;
  widthPx: number;
  heightPx: number;
  byteSize: number;
  aspectRatio: string;
  error?: string;
}

export const DEFAULT_MAX_VISUAL_ASSET_BYTES = 5 * 1024 * 1024; // 5 MB
export const MIN_VISUAL_ASSET_DIMENSION = 16;
export const MAX_VISUAL_ASSET_DIMENSION = 4096;

function matchesBytes(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, idx) => bytes[offset + idx] === byte);
}

export function detectImageMimeFromMagicBytes(bytes: Uint8Array): SupportedVisualMime | null {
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
  return null;
}

function validateFileNameAndExtension(fileName: string, detectedMime: SupportedVisualMime): string | null {
  const raw = (fileName ?? "").trim();
  if (!raw || raw.includes("\0") || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    return "Invalid asset file name.";
  }
  const match = raw.toLowerCase().match(/\.(png|jpe?g|webp)$/);
  if (!match) {
    return "File extension must be .png, .jpg, .jpeg, or .webp.";
  }
  const ext = match[1]!;
  if (
    (detectedMime === "image/png" && ext !== "png") ||
    (detectedMime === "image/jpeg" && ext !== "jpg" && ext !== "jpeg") ||
    (detectedMime === "image/webp" && ext !== "webp")
  ) {
    return `File extension (.${ext}) does not match actual binary image format (${detectedMime}).`;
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

function loadImageDimensionsFromBlob(file: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      URL.revokeObjectURL(objectUrl);
      resolve({ width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Image appears corrupt or unreadable."));
    };
    img.src = objectUrl;
  });
}

export async function validateVisualAssetFile(
  file: File,
  options: {
    maxBytes?: number;
    minWidth?: number;
    minHeight?: number;
    maxWidth?: number;
    maxHeight?: number;
  } = {},
): Promise<ValidatedAssetResult> {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_VISUAL_ASSET_BYTES;
  const minWidth = options.minWidth ?? MIN_VISUAL_ASSET_DIMENSION;
  const minHeight = options.minHeight ?? MIN_VISUAL_ASSET_DIMENSION;
  const maxWidth = options.maxWidth ?? MAX_VISUAL_ASSET_DIMENSION;
  const maxHeight = options.maxHeight ?? MAX_VISUAL_ASSET_DIMENSION;

  if (file.size === 0) {
    return {
      valid: false,
      detectedMime: "",
      widthPx: 0,
      heightPx: 0,
      byteSize: 0,
      aspectRatio: "",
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
      error: `File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit.`,
    };
  }

  const headerSlice = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const detectedMime = detectImageMimeFromMagicBytes(headerSlice);
  if (!detectedMime) {
    return {
      valid: false,
      detectedMime: file.type || "unknown",
      widthPx: 0,
      heightPx: 0,
      byteSize: file.size,
      aspectRatio: "",
      error: "Unsupported or unrecognized binary image format. Only valid PNG, JPEG, and WebP images are permitted.",
    };
  }

  const nameError = validateFileNameAndExtension(file.name, detectedMime);
  if (nameError) {
    return {
      valid: false,
      detectedMime,
      widthPx: 0,
      heightPx: 0,
      byteSize: file.size,
      aspectRatio: "",
      error: nameError,
    };
  }

  try {
    const { width, height } = await loadImageDimensionsFromBlob(file);
    if (width <= 0 || height <= 0) {
      return {
        valid: false,
        detectedMime,
        widthPx: 0,
        heightPx: 0,
        byteSize: file.size,
        aspectRatio: "",
        error: "Image dimensions could not be verified.",
      };
    }
    if (width < minWidth || height < minHeight) {
      return {
        valid: false,
        detectedMime,
        widthPx: width,
        heightPx: height,
        byteSize: file.size,
        aspectRatio: formatAspectRatio(width, height),
        error: `Image dimensions (${width}×${height}px) must be at least ${minWidth}×${minHeight}px.`,
      };
    }
    if (width > maxWidth || height > maxHeight) {
      return {
        valid: false,
        detectedMime,
        widthPx: width,
        heightPx: height,
        byteSize: file.size,
        aspectRatio: formatAspectRatio(width, height),
        error: `Image dimensions (${width}×${height}px) exceed the ${maxWidth}×${maxHeight}px maximum.`,
      };
    }
    return {
      valid: true,
      detectedMime,
      widthPx: width,
      heightPx: height,
      byteSize: file.size,
      aspectRatio: formatAspectRatio(width, height),
    };
  } catch (err) {
    return {
      valid: false,
      detectedMime,
      widthPx: 0,
      heightPx: 0,
      byteSize: file.size,
      aspectRatio: "",
      error: err instanceof Error ? err.message : "Failed to decode image.",
    };
  }
}
