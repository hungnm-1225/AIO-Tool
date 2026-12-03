// Robust multi-pass QR code decoder capable of reading:
// - Standard black-on-white QR codes
// - Inverted / Dark Neon QR codes (light/gradient dots on dark background)
// - Styled QR codes (diamond dots, circular dots, rounded corners, frames with text)

import jsQR from "jsqr";

/**
 * Computes Otsu's optimal global threshold (0..255) for a grayscale array.
 */
function computeOtsuThreshold(gray: Uint8Array): number {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;

  const total = gray.length;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) {
      maxVar = between;
      threshold = t;
    }
  }
  return threshold;
}

/**
 * Builds an RGBA buffer from a binary mask (0 = black module, 255 = white background).
 */
function maskToRgba(mask: Uint8Array): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(mask.length * 4);
  for (let i = 0; i < mask.length; i++) {
    const v = mask[i];
    const p = i * 4;
    rgba[p] = v;
    rgba[p + 1] = v;
    rgba[p + 2] = v;
    rgba[p + 3] = 255;
  }
  return rgba;
}

/**
 * 3x3 morphological dilation of black pixels (value 0) on white background (255).
 * Bridges tiny diagonal gaps between diamond/circle dots in styled QR codes.
 */
function dilateDarkMask(mask: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  out.fill(255);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (
        mask[idx] === 0 ||
        mask[idx - 1] === 0 ||
        mask[idx + 1] === 0 ||
        mask[idx - w] === 0 ||
        mask[idx + w] === 0
      ) {
        out[idx] = 0;
      }
    }
  }
  return out;
}

/**
 * Applies a 3x3 box blur to a grayscale image (smooths diamond/dot gaps while preserving 1:1:3:1:1 finder proportions).
 */
function boxBlurGray(gray: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(gray.length);
  for (let y = 0; y < h; y++) {
    const y0 = y > 0 ? y - 1 : 0;
    const y2 = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const x0 = x > 0 ? x - 1 : 0;
      const x2 = x < w - 1 ? x + 1 : w - 1;
      const sum =
        gray[y0 * w + x0] + gray[y0 * w + x] + gray[y0 * w + x2] +
        gray[y * w + x0] + gray[y * w + x] + gray[y * w + x2] +
        gray[y2 * w + x0] + gray[y2 * w + x] + gray[y2 * w + x2];
      out[y * w + x] = Math.round(sum / 9);
    }
  }
  return out;
}

function thresholdMask(gray: Uint8Array, threshold: number, invert: boolean): Uint8Array {
  const mask = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const isBright = gray[i] >= threshold;
    mask[i] = invert ? (isBright ? 0 : 255) : isBright ? 255 : 0;
  }
  return mask;
}

/**
 * Pure multi-pass jsQR decoder on raw RGBA pixel data.
 * Handles normal, inverted (dark neon), gradient, and diamond/dot styled QR codes.
 */
export function decodeRgbaMultiPass(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): string | null {
  // Pass 1: Direct jsQR (fast path for standard QR codes)
  const direct = jsQR(rgba, width, height, { inversionAttempts: "attemptBoth" });
  if (direct?.data) return direct.data;

  // Compute max-channel + luminance hybrid grayscale (boosts saturated neon/purple/cyan dots on dark bg)
  const pixelCount = width * height;
  const gray = new Uint8Array(pixelCount);
  let minVal = 255;
  let maxVal = 0;
  for (let i = 0; i < pixelCount; i++) {
    const p = i * 4;
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxCh = r > g ? (r > b ? r : b) : g > b ? g : b;
    const v = Math.round(lum * 0.5 + maxCh * 0.5);
    gray[i] = v;
    if (v < minVal) minVal = v;
    if (v > maxVal) maxVal = v;
  }

  // Stretch contrast to 0..255
  const range = Math.max(1, maxVal - minVal);
  for (let i = 0; i < pixelCount; i++) {
    gray[i] = Math.round(((gray[i] - minVal) * 255) / range);
  }

  const otsu = computeOtsuThreshold(gray);

  let darkCount = 0;
  for (let i = 0; i < pixelCount; i++) {
    if (gray[i] < otsu) darkCount++;
  }
  const isDarkBg = darkCount > pixelCount * 0.52;
  const invertOrder = isDarkBg ? [true, false] : [false, true];

  // Pass 2: High-contrast Otsu binarized (inverted first if dark bg)
  for (const inv of invertOrder) {
    const mask = thresholdMask(gray, otsu, inv);
    const res = jsQR(maskToRgba(mask), width, height, { inversionAttempts: "dontInvert" });
    if (res?.data) return res.data;
  }

  // Pass 3: Soft 3x3 box blur + multi-threshold (connects diamond/dot corners without breaking 1:1:3:1:1 finder ratio)
  const blurred = boxBlurGray(gray, width, height);
  const blurThresholds = [otsu, Math.max(25, otsu - 35), Math.min(230, otsu + 35)];
  for (const inv of invertOrder) {
    for (const th of blurThresholds) {
      const mask = thresholdMask(blurred, th, inv);
      const res = jsQR(maskToRgba(mask), width, height, { inversionAttempts: "dontInvert" });
      if (res?.data) return res.data;
    }
  }

  // Pass 4: Morphological dilation fallback for very sparse dot/diamond QRs
  for (const inv of invertOrder) {
    const dilated = dilateDarkMask(thresholdMask(gray, otsu, inv), width, height);
    const res = jsQR(maskToRgba(dilated), width, height, { inversionAttempts: "dontInvert" });
    if (res?.data) return res.data;
  }

  return null;
}

/**
 * Decodes a QR code from an HTMLImageElement using:
 * 1. Browser-native BarcodeDetector (if available) on original & inverted canvas
 * 2. Multi-scale + multi-pass jsQR (1000px, 600px, 420px)
 * 3. Cropped QR region (excluding top/bottom frame text banners)
 */
export async function decodeQrFromImageElement(img: HTMLImageElement): Promise<string | null> {
  const BarcodeDetectorCtor =
    typeof window !== "undefined" ? (window as any).BarcodeDetector : undefined;
  const detector = BarcodeDetectorCtor
    ? new BarcodeDetectorCtor({ formats: ["qr_code"] })
    : null;

  // 1. Native BarcodeDetector on raw image
  if (detector) {
    try {
      const codes = await detector.detect(img);
      if (codes.length > 0 && codes[0].rawValue) return codes[0].rawValue;
    } catch {
      // fall through to canvas pipeline
    }
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  const tryRegionAtScale = async (
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    maxDim: number
  ): Promise<string | null> => {
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const decoded = decodeRgbaMultiPass(imgData.data, w, h);
    if (decoded) return decoded;

    // Also try BarcodeDetector on inverted canvas (helps Chrome/Edge on dark neon QRs)
    if (detector && maxDim >= 600) {
      const inv = new Uint8ClampedArray(imgData.data.length);
      for (let i = 0; i < imgData.data.length; i += 4) {
        inv[i] = 255 - imgData.data[i];
        inv[i + 1] = 255 - imgData.data[i + 1];
        inv[i + 2] = 255 - imgData.data[i + 2];
        inv[i + 3] = 255;
      }
      ctx.putImageData(new ImageData(inv, w, h), 0, 0);
      try {
        const codes = await detector.detect(canvas);
        if (codes.length > 0 && codes[0].rawValue) return codes[0].rawValue;
      } catch {
        // ignore
      }
    }
    return null;
  };

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;

  // 2. Multi-scale full image passes (downscaling naturally bridges diamond/dot gaps)
  for (const maxDim of [1000, 600, 420]) {
    const res = await tryRegionAtScale(0, 0, iw, ih, maxDim);
    if (res) return res;
  }

  // 3. Framed QR fallback: crop out bottom or top label banner if image is tall
  if (ih > iw * 1.08) {
    const cropH = Math.round(iw * 1.02);
    const topRes = await tryRegionAtScale(0, 0, iw, Math.min(ih, cropH), 600);
    if (topRes) return topRes;
    const botRes = await tryRegionAtScale(0, Math.max(0, ih - cropH), iw, Math.min(ih, cropH), 600);
    if (botRes) return botRes;
  }

  return null;
}
