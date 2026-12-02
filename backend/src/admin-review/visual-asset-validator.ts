import { BadRequestException } from "@nestjs/common";
import { createHash } from "node:crypto";

export type SupportedVisualMime = "image/png" | "image/jpeg" | "image/webp";

export interface ValidatedBinaryVisualAsset {
  mimeType: SupportedVisualMime;
  safeFileName: string;
  byteSize: number;
  widthPx: number;
  heightPx: number;
  aspectRatio: string;
  sha256Checksum: string;
}

export const MAX_VISUAL_ASSET_BYTES = 5 * 1024 * 1024; // 5 MB
export const MIN_VISUAL_ASSET_DIMENSION = 16;
export const MAX_VISUAL_ASSET_DIMENSION = 4096;

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function formatAspectRatio(w: number, h: number): string {
  const d = gcd(w, h);
  return `${Math.round(w / d)}:${Math.round(h / d)}`;
}

function sanitizeAndVerifyFileName(originalName: string, detectedMime: SupportedVisualMime): string {
  const raw = String(originalName ?? "").trim();
  if (!raw || raw.includes("\0") || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new BadRequestException("Invalid asset file name.");
  }
  const lower = raw.toLowerCase();
  const extMatch = lower.match(/\.(png|jpe?g|webp)$/);
  if (!extMatch) {
    throw new BadRequestException("Asset file extension must be .png, .jpg, .jpeg, or .webp.");
  }
  const ext = extMatch[1]!;
  if (
    (detectedMime === "image/png" && ext !== "png") ||
    (detectedMime === "image/jpeg" && ext !== "jpg" && ext !== "jpeg") ||
    (detectedMime === "image/webp" && ext !== "webp")
  ) {
    throw new BadRequestException(
      `File extension (.${ext}) does not match actual binary content (${detectedMime}).`,
    );
  }
  const base = raw
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 64) || "visual_asset";
  const normalizedExt = detectedMime === "image/png" ? "png" : detectedMime === "image/webp" ? "webp" : "jpg";
  return `${base}.${normalizedExt}`;
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } {
  // PNG signature (8 bytes) + IHDR length (4 bytes = 13) + "IHDR" (4 bytes) + width (4B) + height (4B)
  if (buf.length < 24 || buf.toString("ascii", 12, 16) !== "IHDR") {
    throw new BadRequestException("Corrupt or truncated PNG header.");
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    throw new BadRequestException("Corrupt JPEG header.");
  }
  let offset = 2;
  while (offset + 4 <= buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    let marker = buf[offset + 1]!;
    while (marker === 0xff && offset + 2 < buf.length) {
      offset += 1;
      marker = buf[offset + 1]!;
    }
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    if (offset + 4 > buf.length) break;
    const segmentLength = buf.readUInt16BE(offset + 2);
    if (segmentLength < 2 || offset + 2 + segmentLength > buf.length) {
      throw new BadRequestException("Corrupt or truncated JPEG segment.");
    }
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof) {
      if (segmentLength < 7 || offset + 9 > buf.length) {
        throw new BadRequestException("Truncated JPEG SOF frame.");
      }
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }
    offset += 2 + segmentLength;
  }
  throw new BadRequestException("Could not determine JPEG image dimensions.");
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } {
  if (buf.length < 30 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
    throw new BadRequestException("Corrupt or truncated WebP header.");
  }
  const chunkType = buf.toString("ascii", 12, 16);
  if (chunkType === "VP8X") {
    const width = 1 + buf.readUIntLE(24, 3);
    const height = 1 + buf.readUIntLE(27, 3);
    return { width, height };
  }
  if (chunkType === "VP8 ") {
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) {
      throw new BadRequestException("Corrupt lossy WebP keyframe header.");
    }
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height };
  }
  if (chunkType === "VP8L") {
    if (buf[20] !== 0x2f) {
      throw new BadRequestException("Corrupt lossless WebP header.");
    }
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }
  throw new BadRequestException("Unsupported WebP chunk layout.");
}

function detectMimeByMagicBytes(buf: Buffer): SupportedVisualMime | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function validateBinaryVisualAsset(file: {
  originalname: string;
  mimetype?: string;
  buffer: Buffer;
  size?: number;
}): ValidatedBinaryVisualAsset {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new BadRequestException("Uploaded image file is empty.");
  }
  const byteSize = file.buffer.length;
  if (byteSize > MAX_VISUAL_ASSET_BYTES) {
    throw new BadRequestException(
      `Image file size (${(byteSize / (1024 * 1024)).toFixed(2)} MB) exceeds the 5 MB limit.`,
    );
  }

  const detectedMime = detectMimeByMagicBytes(file.buffer);
  if (!detectedMime) {
    throw new BadRequestException(
      "Unsupported or unrecognized binary image format. Only valid PNG, JPEG, and WebP images are permitted.",
    );
  }

  const safeFileName = sanitizeAndVerifyFileName(file.originalname, detectedMime);
  const dims =
    detectedMime === "image/png"
      ? parsePngDimensions(file.buffer)
      : detectedMime === "image/jpeg"
        ? parseJpegDimensions(file.buffer)
        : parseWebpDimensions(file.buffer);

  if (
    !Number.isInteger(dims.width) ||
    !Number.isInteger(dims.height) ||
    dims.width < MIN_VISUAL_ASSET_DIMENSION ||
    dims.height < MIN_VISUAL_ASSET_DIMENSION ||
    dims.width > MAX_VISUAL_ASSET_DIMENSION ||
    dims.height > MAX_VISUAL_ASSET_DIMENSION
  ) {
    throw new BadRequestException(
      `Image dimensions (${dims.width}x${dims.height}px) must be between ${MIN_VISUAL_ASSET_DIMENSION}px and ${MAX_VISUAL_ASSET_DIMENSION}px.`,
    );
  }

  const sha256Checksum = createHash("sha256").update(file.buffer).digest("hex");

  return {
    mimeType: detectedMime,
    safeFileName,
    byteSize,
    widthPx: dims.width,
    heightPx: dims.height,
    aspectRatio: formatAspectRatio(dims.width, dims.height),
    sha256Checksum,
  };
}
