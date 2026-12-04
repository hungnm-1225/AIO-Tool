// Smart OCR pre-processing & post-processing utilities (zero-config automatic pipeline):
// - Automatic QR-code detection & masking via jsQR so QR dots never turn into OCR garbage
// - Crop support (normalized 0..1 rect)
// - Auto dark-background detection & inversion (for dark banners / dark-mode screenshots)
// - Built-in word & line confidence filtering to strip low-confidence graphic noise

import jsQR from "jsqr";

export interface CropRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

export interface OcrWordItem {
  text: string;
  confidence: number;
}

export interface OcrLineItem {
  text: string;
  confidence: number;
  words: OcrWordItem[];
}

export interface PreparedOcrImage {
  blob: Blob;
  isDarkBg: boolean;
  wasInverted: boolean;
  detectedQrText: string | null;
}

/**
 * Mild 3x3 unsharp mask to restore crisp serif/beak details on upscaled glyphs
 * (prevents '1' from blurring into 'I' and 'a' from blurring into 'o').
 */
function applyUnsharpMask(data: Uint8ClampedArray, w: number, h: number, amount = 0.55) {
  const copy = new Uint8ClampedArray(data);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const c = copy[idx + ch];
        const avg =
          (copy[((y - 1) * w + x) * 4 + ch] +
            copy[((y + 1) * w + x) * 4 + ch] +
            copy[(y * w + x - 1) * 4 + ch] +
            copy[(y * w + x + 1) * 4 + ch]) *
          0.25;
        const v = c + (c - avg) * amount;
        data[idx + ch] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
      }
    }
  }
}

/**
 * Prepares an image for Tesseract OCR:
 * - Applies optional normalized crop rectangle
 * - Upscales small screenshots to >= 1400px (and caps huge photos at 2600px)
 * - Detects dark backgrounds (mean luminance < 115) and optionally inverts to black-on-white
 * - Applies contrast stretching when requested or on dark banners
 */
export async function prepareImageForOcr(
  file: File,
  options: {
    crop?: CropRect | null;
    enhanceContrast: boolean;
    autoInvertDark: boolean;
  }
): Promise<PreparedOcrImage> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Cannot decode image"));
      i.src = url;
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;

    const sx = options.crop ? Math.round(options.crop.x * natW) : 0;
    const sy = options.crop ? Math.round(options.crop.y * natH) : 0;
    const sw = options.crop ? Math.max(8, Math.round(options.crop.w * natW)) : natW;
    const sh = options.crop ? Math.max(8, Math.round(options.crop.h * natH)) : natH;

    // Upscale small images/crops so Tesseract sees crisp glyphs (~30-60px tall)
    let scale = 1;
    const maxEdge = Math.max(sw, sh);
    if (maxEdge < 1200) scale = Math.min(2.5, 1600 / maxEdge);
    else if (maxEdge > 2600) scale = 2600 / maxEdge;

    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return { blob: file, isDarkBg: false, wasInverted: false, detectedQrText: null };

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

    // Auto-detect and mask QR code regions so Tesseract never tries to read QR dots as garbage text
    let detectedQrText: string | null = null;
    try {
      const scanScale = Math.min(1, 800 / Math.max(w, h));
      const swScan = Math.max(1, Math.round(w * scanScale));
      const shScan = Math.max(1, Math.round(h * scanScale));
      const scanCanvas = document.createElement("canvas");
      scanCanvas.width = swScan;
      scanCanvas.height = shScan;
      const scanCtx = scanCanvas.getContext("2d", { willReadFrequently: true });
      if (scanCtx) {
        scanCtx.drawImage(canvas, 0, 0, swScan, shScan);
        const scanData = scanCtx.getImageData(0, 0, swScan, shScan);
        const qrFound = jsQR(scanData.data, swScan, shScan, { inversionAttempts: "attemptBoth" });
        if (qrFound?.location) {
          if (qrFound.data) detectedQrText = qrFound.data;
          const loc = qrFound.location;
          const xs = [
            loc.topLeftCorner.x,
            loc.topRightCorner.x,
            loc.bottomLeftCorner.x,
            loc.bottomRightCorner.x,
          ].map((v) => v / scanScale);
          const ys = [
            loc.topLeftCorner.y,
            loc.topRightCorner.y,
            loc.bottomLeftCorner.y,
            loc.bottomRightCorner.y,
          ].map((v) => v / scanScale);
          const pad = Math.max(4, Math.round((Math.max(...xs) - Math.min(...xs)) * 0.04));
          const rx = Math.max(0, Math.floor(Math.min(...xs) - pad));
          const ry = Math.max(0, Math.floor(Math.min(...ys) - pad));
          const rw = Math.min(w - rx, Math.ceil(Math.max(...xs) - Math.min(...xs) + pad * 2));
          const rh = Math.min(h - ry, Math.ceil(Math.max(...ys) - Math.min(...ys) + pad * 2));
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(rx, ry, rw, rh);
        }
      }
    } catch {
      // ignore QR masking errors
    }

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const pixelCount = w * h;

    // Sharpen upscaled images to preserve fine glyph strokes ('1' vs 'I', 'a' vs 'o', Vietnamese diacritics)
    if (scale > 1.05) {
      applyUnsharpMask(d, w, h, 0.55);
      ctx.putImageData(imgData, 0, 0);
    }

    // Estimate mean luminance to detect dark-background images (banners, dark-mode UI)
    let lumSum = 0;
    const stride = Math.max(1, Math.floor(pixelCount / 15000));
    let sampled = 0;
    for (let i = 0; i < pixelCount; i += stride) {
      const p = i * 4;
      lumSum += 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
      sampled++;
    }
    const meanLum = sampled > 0 ? lumSum / sampled : 200;
    const isDarkBg = meanLum < 118;
    const shouldInvert = options.autoInvertDark && isDarkBg;

    if (shouldInvert || options.enhanceContrast) {
      const contrast = shouldInvert ? 1.45 : 1.32;
      const intercept = 128 * (1 - contrast);
      for (let i = 0; i < d.length; i += 4) {
        // Blend luminance + max channel on dark images so glowing cyan/green/yellow text pops cleanly
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const maxCh = r > g ? (r > b ? r : b) : g > b ? g : b;
        let gray = shouldInvert ? lum * 0.45 + maxCh * 0.55 : lum;
        if (shouldInvert) gray = 255 - gray;
        const v = Math.max(0, Math.min(255, Math.round(gray * contrast + intercept)));
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    return { blob: blob || file, isDarkBg, wasInverted: shouldInvert, detectedQrText };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Extracts structured lines & words with per-word confidence from Tesseract v7 Page blocks.
 */
export function extractOcrLinesFromBlocks(blocks: any[] | null | undefined): OcrLineItem[] {
  if (!Array.isArray(blocks)) return [];
  const lines: OcrLineItem[] = [];
  for (const block of blocks) {
    for (const para of block?.paragraphs || []) {
      for (const line of para?.lines || []) {
        const words: OcrWordItem[] = (line?.words || [])
          .map((w: any) => ({
            text: String(w?.text || "").trim(),
            confidence: typeof w?.confidence === "number" ? w.confidence : 0,
          }))
          .filter((w: OcrWordItem) => w.text.length > 0);
        if (words.length > 0) {
          lines.push({
            text: String(line?.text || "").trim(),
            confidence: typeof line?.confidence === "number" ? line.confidence : 0,
            words,
          });
        }
      }
    }
  }
  return lines;
}

const VALID_ALNUM_RE = /[\p{L}\p{N}]/u;
const NOISE_PUNCT_RE = /^[|`~^_*=+<>{}[\]\\©®™"'.,:;!?-]+$/;
// Structured codes (bank account numbers, order IDs, phone numbers, URLs) often receive
// lower Tesseract confidence because they are not dictionary words — preserve them aggressively.
const CODE_OR_NUMBER_RE = /^(?=.*\d)[A-Za-z0-9\-_/.]{4,}$/;

function isLikelyGarbageWord(word: OcrWordItem, minConfidence: number): boolean {
  const t = word.text;
  if (!t) return true;

  // Always preserve structured alphanumeric codes / numbers (e.g. 01MMTTT005385136, 0912345678)
  if (CODE_OR_NUMBER_RE.test(t) && word.confidence >= 15) {
    return false;
  }

  // Preserve longer real words (4+ letters) with moderate confidence
  const letterCount = (t.match(/\p{L}/gu) || []).length;
  if (letterCount >= 4 && word.confidence >= Math.max(25, minConfidence - 15)) {
    return false;
  }

  if (word.confidence < minConfidence) return true;

  // Pure punctuation / symbols with low-medium confidence
  if (NOISE_PUNCT_RE.test(t)) {
    if (!/^[-|:/.]$/.test(t) || word.confidence < Math.max(78, minConfidence + 20)) {
      return true;
    }
  }

  // Single stray character without strong confidence
  if (t.length === 1 && !/^\d$/.test(t) && word.confidence < Math.max(75, minConfidence + 20)) {
    return true;
  }

  // Weird mixed symbols inside a short token
  const alnumCount = (t.match(/[\p{L}\p{N}]/gu) || []).length;
  if (alnumCount === 0 && t.length > 1) return true;
  if (t.length >= 2 && alnumCount / t.length < 0.5 && word.confidence < 82) {
    return true;
  }

  return false;
}

/**
 * Filters OCR lines using word-level confidence and anti-QR/logo garbage heuristics.
 * Can be called instantaneously when the user adjusts the confidence slider (no re-OCR needed).
 */
export function filterOcrLines(
  lines: OcrLineItem[],
  minConfidence: number
): { text: string; keptLines: number; droppedLines: number; avgConfidence: number } {
  if (lines.length === 0) {
    return { text: "", keptLines: 0, droppedLines: 0, avgConfidence: 0 };
  }

  const outLines: string[] = [];
  let droppedLines = 0;
  let confSum = 0;
  let confCount = 0;

  for (const line of lines) {
    const keptWords = line.words.filter((w) => !isLikelyGarbageWord(w, minConfidence));

    if (keptWords.length === 0) {
      droppedLines++;
      continue;
    }

    // If a line had mostly garbage words (>65% dropped) and only 1 short low-conf token left, drop the line
    const dropRatio = 1 - keptWords.length / line.words.length;
    const avgWordConf =
      keptWords.reduce((acc, w) => acc + w.confidence, 0) / keptWords.length;

    const joined = keptWords.map((w) => w.text).join(" ").trim();
    if (
      !VALID_ALNUM_RE.test(joined) ||
      (dropRatio > 0.65 && joined.length <= 3 && avgWordConf < 82)
    ) {
      droppedLines++;
      continue;
    }

    outLines.push(joined);
    confSum += avgWordConf;
    confCount++;
  }

  return {
    text: outLines.join("\n"),
    keptLines: outLines.length,
    droppedLines,
    avgConfidence: confCount > 0 ? Math.round(confSum / confCount) : 0,
  };
}

function normalizeSkeleton(str: string): string {
  return str
    .toUpperCase()
    .replace(/[IL|]/g, "1")
    .replace(/O/g, "0");
}

/**
 * Fixes classic OCR digit/letter confusions ('1' vs 'I'/'l', '0' vs 'O') inside
 * digit-heavy codes/account numbers, and cross-checks against any QR payload found
 * in the same image for exact reconciliation.
 */
export function normalizeOcrCodeConfusions(text: string, detectedQrText?: string | null): string {
  let qrAccount: string | null = null;
  if (detectedQrText && detectedQrText.includes("A000000727")) {
    const m = detectedQrText.match(/0006\d{6}01(\d{2})([A-Za-z0-9]+)/);
    if (m) {
      const len = parseInt(m[1], 10);
      if (len > 0) qrAccount = m[2].slice(0, len);
    }
  }

  let out = text.replace(/\b[A-Za-z0-9]{4,}\b/g, (token) => {
    const digits = (token.match(/\d/g) || []).length;
    if (digits < 2) return token;

    if (qrAccount && token.length >= 6) {
      const skToken = normalizeSkeleton(token);
      const skQr = normalizeSkeleton(qrAccount);
      if (skQr === skToken) return qrAccount;
      if (skQr.startsWith(skToken)) return qrAccount.slice(0, token.length);
    }

    let fixed = token;
    fixed = fixed.replace(/(?<=\d)[Il](?=\d)/g, "1");
    fixed = fixed.replace(/^(\d)[Il](?=[A-Z0-9])/g, "$11");
    fixed = fixed.replace(/(?<=\d)O(?=\d)/g, "0");
    return fixed;
  });

  // Rejoin a wrapped trailing digit of a QR account number if split across a newline
  if (qrAccount) {
    const skQr = normalizeSkeleton(qrAccount);
    out = out.replace(/([A-Za-z0-9]{6,})\n(\d{1,3})\b/g, (full, part1, part2) => {
      if (normalizeSkeleton(part1 + part2) === skQr) {
        return qrAccount!;
      }
      return full;
    });
  }

  return out;
}

/**
 * Prepares a compact, crisp JPEG base64 payload (<= 1800px) for fast Gemini Vision OCR
 * while staying comfortably under Vercel's 4.5MB serverless body limit.
 */
export async function prepareImageForGemini(
  file: File,
  crop?: CropRect | null
): Promise<{ imageBase64: string; mimeType: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Cannot decode image"));
      i.src = url;
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    const sx = crop ? Math.round(crop.x * natW) : 0;
    const sy = crop ? Math.round(crop.y * natH) : 0;
    const sw = crop ? Math.max(8, Math.round(crop.w * natW)) : natW;
    const sh = crop ? Math.max(8, Math.round(crop.h * natH)) : natH;

    const maxDim = 1800;
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context error");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, "");
    return { imageBase64: base64, mimeType: "image/jpeg" };
  } finally {
    URL.revokeObjectURL(url);
  }
}
