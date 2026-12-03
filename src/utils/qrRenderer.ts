// Custom QR Code renderer (Canvas & SVG) powered by qrcode's exact module matrix.
// Supports qr.me-grade styling: dot shapes, corner square/dot shapes, gradients, center logo, and frames.

import QRCode from "qrcode";

export type QrDotStyle =
  | "square"
  | "rounded"
  | "dots"
  | "classy"
  | "classy-rounded"
  | "diamond";

export type QrCornerSquareStyle = "square" | "extra-rounded" | "dot";
export type QrCornerDotStyle = "square" | "rounded" | "dot";
export type QrFrameStyle = "none" | "bottom-label" | "top-label" | "card-bottom" | "scan-badge";
export type QrEccLevel = "L" | "M" | "Q" | "H";

export interface QrStyleConfig {
  dotStyle: QrDotStyle;
  cornerSquareStyle: QrCornerSquareStyle;
  cornerDotStyle: QrCornerDotStyle;
  fgColor: string;
  useGradient: boolean;
  fgColorEnd: string;
  gradientAngle: number; // degrees
  bgColor: string;
  transparentBg: boolean;
  customCornerColors: boolean;
  cornerSquareColor: string;
  cornerDotColor: string;
  ecc: QrEccLevel;
  quietZone: number; // modules (2..6)
  logoDataUrl: string | null;
  logoSizeRatio: number; // 0.16..0.32
  logoShape: "rounded" | "circle";
  frameStyle: QrFrameStyle;
  frameText: string;
  frameColor: string;
  frameTextColor: string;
}

export const DEFAULT_QR_STYLE: QrStyleConfig = {
  dotStyle: "rounded",
  cornerSquareStyle: "extra-rounded",
  cornerDotStyle: "dot",
  fgColor: "#1e1b4b",
  useGradient: true,
  fgColorEnd: "#4f46e5",
  gradientAngle: 135,
  bgColor: "#ffffff",
  transparentBg: false,
  customCornerColors: false,
  cornerSquareColor: "#4f46e5",
  cornerDotColor: "#0ea5e9",
  ecc: "H",
  quietZone: 3,
  logoDataUrl: null,
  logoSizeRatio: 0.22,
  logoShape: "rounded",
  frameStyle: "bottom-label",
  frameText: "SCAN ME",
  frameColor: "#4f46e5",
  frameTextColor: "#ffffff",
};

export interface QrStylePreset {
  id: string;
  nameVi: string;
  nameEn: string;
  previewGradient: string;
  config: Partial<QrStyleConfig>;
}

export const QR_PRESETS: QrStylePreset[] = [
  {
    id: "indigo-modern",
    nameVi: "Indigo Hiện Đại",
    nameEn: "Indigo Modern",
    previewGradient: "linear-gradient(135deg, #1e1b4b, #4f46e5)",
    config: {
      dotStyle: "rounded",
      cornerSquareStyle: "extra-rounded",
      cornerDotStyle: "dot",
      fgColor: "#1e1b4b",
      useGradient: true,
      fgColorEnd: "#4f46e5",
      gradientAngle: 135,
      bgColor: "#ffffff",
      transparentBg: false,
      customCornerColors: false,
      frameStyle: "bottom-label",
      frameColor: "#4f46e5",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "classic-clean",
    nameVi: "Cổ Điển Tối Giản",
    nameEn: "Classic Minimal",
    previewGradient: "linear-gradient(135deg, #0f172a, #334155)",
    config: {
      dotStyle: "square",
      cornerSquareStyle: "square",
      cornerDotStyle: "square",
      fgColor: "#0f172a",
      useGradient: false,
      bgColor: "#ffffff",
      transparentBg: false,
      customCornerColors: false,
      frameStyle: "none",
    },
  },
  {
    id: "emerald-dots",
    nameVi: "Chấm Tròn Ngọc",
    nameEn: "Emerald Dots",
    previewGradient: "linear-gradient(135deg, #065f46, #10b981)",
    config: {
      dotStyle: "dots",
      cornerSquareStyle: "dot",
      cornerDotStyle: "dot",
      fgColor: "#065f46",
      useGradient: true,
      fgColorEnd: "#10b981",
      gradientAngle: 45,
      bgColor: "#ffffff",
      transparentBg: false,
      customCornerColors: true,
      cornerSquareColor: "#047857",
      cornerDotColor: "#059669",
      frameStyle: "scan-badge",
      frameColor: "#059669",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "vietqr-bank",
    nameVi: "Chuyển Khoản VietQR",
    nameEn: "VietQR Bank",
    previewGradient: "linear-gradient(135deg, #1d4ed8, #0284c7)",
    config: {
      dotStyle: "classy-rounded",
      cornerSquareStyle: "extra-rounded",
      cornerDotStyle: "rounded",
      fgColor: "#1e3a8a",
      useGradient: true,
      fgColorEnd: "#0284c7",
      gradientAngle: 135,
      bgColor: "#ffffff",
      transparentBg: false,
      customCornerColors: true,
      cornerSquareColor: "#1d4ed8",
      cornerDotColor: "#dc2626",
      frameStyle: "card-bottom",
      frameText: "QUÉT MÃ CHUYỂN KHOẢN",
      frameColor: "#1d4ed8",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "sunset-pop",
    nameVi: "Hoàng Hôn Nổi Bật",
    nameEn: "Sunset Pop",
    previewGradient: "linear-gradient(135deg, #e11d48, #f97316)",
    config: {
      dotStyle: "classy",
      cornerSquareStyle: "extra-rounded",
      cornerDotStyle: "dot",
      fgColor: "#be123c",
      useGradient: true,
      fgColorEnd: "#f97316",
      gradientAngle: 120,
      bgColor: "#fffbeb",
      transparentBg: false,
      customCornerColors: false,
      frameStyle: "top-label",
      frameColor: "#e11d48",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "dark-neon",
    nameVi: "Dark Neon",
    nameEn: "Dark Neon",
    previewGradient: "linear-gradient(135deg, #0f172a, #06b6d4)",
    config: {
      dotStyle: "diamond",
      cornerSquareStyle: "extra-rounded",
      cornerDotStyle: "dot",
      fgColor: "#38bdf8",
      useGradient: true,
      fgColorEnd: "#a855f7",
      gradientAngle: 135,
      bgColor: "#0f172a",
      transparentBg: false,
      customCornerColors: false,
      frameStyle: "bottom-label",
      frameColor: "#1e293b",
      frameTextColor: "#38bdf8",
    },
  },
];

interface QrMatrix {
  size: number;
  get: (row: number, col: number) => boolean;
}

function getQrMatrix(data: string, ecc: QrEccLevel): QrMatrix {
  const qr = QRCode.create(data || "https://aio-tool.local", {
    errorCorrectionLevel: ecc,
  });
  const size = qr.modules.size;
  return {
    size,
    get: (r, c) => Boolean(qr.modules.get(r, c)),
  };
}

function isFinderModule(r: number, c: number, size: number): boolean {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= size - 7;
  const inBottomLeft = r >= size - 7 && c < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function isInLogoExclusion(
  r: number,
  c: number,
  size: number,
  hasLogo: boolean,
  logoSizeRatio: number
): boolean {
  if (!hasLogo) return false;
  const half = (size * logoSizeRatio) / 2 + 0.6;
  const center = size / 2;
  return Math.abs(r + 0.5 - center) < half && Math.abs(c + 0.5 - center) < half;
}

interface LayoutMetrics {
  canvasW: number;
  canvasH: number;
  qrBoxX: number;
  qrBoxY: number;
  qrBoxSize: number;
  labelBandY: number;
  labelBandH: number;
}

function computeLayout(exportSize: number, style: QrStyleConfig): LayoutMetrics {
  const hasFrame = style.frameStyle !== "none";
  if (!hasFrame) {
    return {
      canvasW: exportSize,
      canvasH: exportSize,
      qrBoxX: 0,
      qrBoxY: 0,
      qrBoxSize: exportSize,
      labelBandY: 0,
      labelBandH: 0,
    };
  }
  const pad = Math.round(exportSize * 0.055);
  const labelH = Math.round(exportSize * 0.145);
  const qrSize = exportSize - pad * 2;
  const canvasH = qrSize + pad * 2 + labelH;
  const isTop = style.frameStyle === "top-label";
  return {
    canvasW: exportSize,
    canvasH,
    qrBoxX: pad,
    qrBoxY: isTop ? pad + labelH : pad,
    qrBoxSize: qrSize,
    labelBandY: isTop ? pad * 0.5 : pad + qrSize + pad * 0.35,
    labelBandH: labelH,
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | [number, number, number, number]
) {
  const [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r];
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function createCanvasFill(
  ctx: CanvasRenderingContext2D,
  style: QrStyleConfig,
  x: number,
  y: number,
  size: number
): string | CanvasGradient {
  if (!style.useGradient) return style.fgColor;
  const rad = ((style.gradientAngle - 90) * Math.PI) / 180;
  const cx = x + size / 2;
  const cy = y + size / 2;
  const half = size / 2;
  const dx = Math.cos(rad) * half;
  const dy = Math.sin(rad) * half;
  const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  grad.addColorStop(0, style.fgColor);
  grad.addColorStop(1, style.fgColorEnd);
  return grad;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

export async function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  data: string,
  style: QrStyleConfig,
  exportSize = 512
): Promise<void> {
  const matrix = getQrMatrix(data, style.ecc);
  const layout = computeLayout(exportSize, style);
  canvas.width = layout.canvasW;
  canvas.height = layout.canvasH;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, layout.canvasW, layout.canvasH);

  // 1. Frame & background
  const hasFrame = style.frameStyle !== "none";
  if (hasFrame) {
    const outerR = Math.round(exportSize * 0.055);
    const isCard = style.frameStyle === "card-bottom";
    drawRoundedRectPath(ctx, 0, 0, layout.canvasW, layout.canvasH, outerR);
    ctx.fillStyle = isCard ? (style.transparentBg ? "#ffffff" : style.bgColor) : style.frameColor;
    ctx.fill();

    if (isCard) {
      ctx.lineWidth = Math.max(3, Math.round(exportSize * 0.01));
      ctx.strokeStyle = style.frameColor;
      ctx.stroke();

      // Colored bottom banner
      const bannerH = layout.labelBandH + Math.round(exportSize * 0.02);
      const bannerY = layout.canvasH - bannerH;
      drawRoundedRectPath(ctx, 0, bannerY, layout.canvasW, bannerH, [0, 0, outerR, outerR]);
      ctx.fillStyle = style.frameColor;
      ctx.fill();
    }

    // Inner QR box background
    if (!style.transparentBg) {
      drawRoundedRectPath(
        ctx,
        layout.qrBoxX,
        layout.qrBoxY,
        layout.qrBoxSize,
        layout.qrBoxSize,
        Math.round(exportSize * 0.035)
      );
      ctx.fillStyle = style.bgColor;
      ctx.fill();
    }
  } else if (!style.transparentBg) {
    ctx.fillStyle = style.bgColor;
    ctx.fillRect(0, 0, layout.canvasW, layout.canvasH);
  }

  // 2. QR modules
  const qz = style.quietZone;
  const totalModules = matrix.size + qz * 2;
  const cell = layout.qrBoxSize / totalModules;
  const originX = layout.qrBoxX + qz * cell;
  const originY = layout.qrBoxY + qz * cell;
  const qrPixelSize = matrix.size * cell;

  const fgFill = createCanvasFill(ctx, style, originX, originY, qrPixelSize);
  const hasLogo = Boolean(style.logoDataUrl);

  ctx.fillStyle = fgFill;

  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.get(r, c)) continue;
      if (isFinderModule(r, c, matrix.size)) continue;
      if (isInLogoExclusion(r, c, matrix.size, hasLogo, style.logoSizeRatio)) continue;

      const x = originX + c * cell;
      const y = originY + r * cell;
      const s = cell;

      switch (style.dotStyle) {
        case "square":
          ctx.fillRect(x, y, s + 0.35, s + 0.35);
          break;
        case "dots":
          ctx.beginPath();
          ctx.arc(x + s / 2, y + s / 2, s * 0.44, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "diamond":
          ctx.beginPath();
          ctx.moveTo(x + s / 2, y + s * 0.05);
          ctx.lineTo(x + s * 0.95, y + s / 2);
          ctx.lineTo(x + s / 2, y + s * 0.95);
          ctx.lineTo(x + s * 0.05, y + s / 2);
          ctx.closePath();
          ctx.fill();
          break;
        case "rounded":
          drawRoundedRectPath(ctx, x + s * 0.05, y + s * 0.05, s * 0.9, s * 0.9, s * 0.32);
          ctx.fill();
          break;
        case "classy":
          drawRoundedRectPath(ctx, x + s * 0.03, y + s * 0.03, s * 0.94, s * 0.94, [
            s * 0.45,
            0,
            s * 0.45,
            0,
          ]);
          ctx.fill();
          break;
        case "classy-rounded":
          drawRoundedRectPath(ctx, x + s * 0.04, y + s * 0.04, s * 0.92, s * 0.92, [
            s * 0.45,
            s * 0.14,
            s * 0.45,
            s * 0.14,
          ]);
          ctx.fill();
          break;
      }
    }
  }

  // 3. Draw 3 Finder Patterns (Corner Square + Corner Dot)
  const finders: Array<[number, number]> = [
    [0, 0],
    [0, matrix.size - 7],
    [matrix.size - 7, 0],
  ];
  const cornerSqFill = style.customCornerColors ? style.cornerSquareColor : fgFill;
  const cornerDotFill = style.customCornerColors ? style.cornerDotColor : fgFill;

  for (const [fr, fc] of finders) {
    const fx = originX + fc * cell;
    const fy = originY + fr * cell;
    const outerSize = 7 * cell;
    const strokeW = cell;

    // Outer ring
    ctx.strokeStyle = cornerSqFill;
    ctx.lineWidth = strokeW;
    if (style.cornerSquareStyle === "dot") {
      ctx.beginPath();
      ctx.arc(fx + outerSize / 2, fy + outerSize / 2, outerSize / 2 - strokeW / 2, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const r = style.cornerSquareStyle === "extra-rounded" ? cell * 1.9 : 0;
      drawRoundedRectPath(
        ctx,
        fx + strokeW / 2,
        fy + strokeW / 2,
        outerSize - strokeW,
        outerSize - strokeW,
        r
      );
      ctx.stroke();
    }

    // Inner 3x3 dot
    const ix = fx + 2 * cell;
    const iy = fy + 2 * cell;
    const iSize = 3 * cell;
    ctx.fillStyle = cornerDotFill;
    if (style.cornerDotStyle === "dot") {
      ctx.beginPath();
      ctx.arc(ix + iSize / 2, iy + iSize / 2, iSize / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const r = style.cornerDotStyle === "rounded" ? cell * 0.85 : 0;
      drawRoundedRectPath(ctx, ix, iy, iSize, iSize, r);
      ctx.fill();
    }
  }

  // 4. Center Logo
  if (style.logoDataUrl) {
    try {
      const img = await loadImage(style.logoDataUrl);
      const logoBox = qrPixelSize * style.logoSizeRatio;
      const pad = logoBox * 0.14;
      const bgSize = logoBox + pad * 2;
      const bgX = originX + (qrPixelSize - bgSize) / 2;
      const bgY = originY + (qrPixelSize - bgSize) / 2;

      ctx.save();
      if (style.logoShape === "circle") {
        ctx.beginPath();
        ctx.arc(bgX + bgSize / 2, bgY + bgSize / 2, bgSize / 2, 0, Math.PI * 2);
        ctx.fillStyle = style.transparentBg ? "#ffffff" : style.bgColor;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(bgX + bgSize / 2, bgY + bgSize / 2, logoBox / 2, 0, Math.PI * 2);
        ctx.clip();
      } else {
        drawRoundedRectPath(ctx, bgX, bgY, bgSize, bgSize, bgSize * 0.22);
        ctx.fillStyle = style.transparentBg ? "#ffffff" : style.bgColor;
        ctx.fill();
        drawRoundedRectPath(
          ctx,
          bgX + pad,
          bgY + pad,
          logoBox,
          logoBox,
          logoBox * 0.18
        );
        ctx.clip();
      }
      // Preserve aspect ratio with contain fit
      const ratio = Math.min(logoBox / img.width, logoBox / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      const drawX = originX + (qrPixelSize - drawW) / 2;
      const drawY = originY + (qrPixelSize - drawH) / 2;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();
    } catch {
      // ignore broken logo image
    }
  }

  // 5. Frame Label Text
  if (hasFrame && style.frameText.trim()) {
    const label = style.frameText.trim();
    const fontSize = Math.round(
      Math.min(exportSize * 0.068, (exportSize * 0.85) / Math.max(6, label.length * 0.62))
    );
    ctx.font = `800 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const centerY =
      style.frameStyle === "top-label"
        ? layout.qrBoxY / 2
        : layout.qrBoxY + layout.qrBoxSize + (layout.canvasH - (layout.qrBoxY + layout.qrBoxSize)) / 2;

    if (style.frameStyle === "scan-badge") {
      const textW = ctx.measureText(label).width;
      const pillW = Math.min(layout.canvasW * 0.86, textW + fontSize * 1.4);
      const pillH = fontSize * 1.65;
      drawRoundedRectPath(
        ctx,
        (layout.canvasW - pillW) / 2,
        centerY - pillH / 2,
        pillW,
        pillH,
        pillH / 2
      );
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fill();
    }

    ctx.fillStyle = style.frameTextColor;
    ctx.fillText(label, layout.canvasW / 2, centerY);
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Exports a crisp vector SVG string matching the Canvas style configuration.
 */
export function renderQrToSvg(data: string, style: QrStyleConfig, exportSize = 512): string {
  const matrix = getQrMatrix(data, style.ecc);
  const layout = computeLayout(exportSize, style);
  const qz = style.quietZone;
  const totalModules = matrix.size + qz * 2;
  const cell = layout.qrBoxSize / totalModules;
  const originX = layout.qrBoxX + qz * cell;
  const originY = layout.qrBoxY + qz * cell;
  const qrPixelSize = matrix.size * cell;
  const hasLogo = Boolean(style.logoDataUrl);

  const defs: string[] = [];
  let fgRef = style.fgColor;
  if (style.useGradient) {
    const rad = ((style.gradientAngle - 90) * Math.PI) / 180;
    const x1 = (50 - Math.cos(rad) * 50).toFixed(1);
    const y1 = (50 - Math.sin(rad) * 50).toFixed(1);
    const x2 = (50 + Math.cos(rad) * 50).toFixed(1);
    const y2 = (50 + Math.sin(rad) * 50).toFixed(1);
    defs.push(
      `<linearGradient id="qr-fg" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">` +
        `<stop offset="0%" stop-color="${style.fgColor}"/>` +
        `<stop offset="100%" stop-color="${style.fgColorEnd}"/>` +
        `</linearGradient>`
    );
    fgRef = "url(#qr-fg)";
  }

  const shapes: string[] = [];
  const hasFrame = style.frameStyle !== "none";
  if (hasFrame) {
    const outerR = Math.round(exportSize * 0.055);
    const isCard = style.frameStyle === "card-bottom";
    shapes.push(
      `<rect x="0" y="0" width="${layout.canvasW}" height="${layout.canvasH}" rx="${outerR}" fill="${
        isCard ? (style.transparentBg ? "#ffffff" : style.bgColor) : style.frameColor
      }"${isCard ? ` stroke="${style.frameColor}" stroke-width="${Math.max(3, Math.round(exportSize * 0.01))}"` : ""}/>`
    );
    if (isCard) {
      const bannerH = layout.labelBandH + Math.round(exportSize * 0.02);
      const bannerY = layout.canvasH - bannerH;
      shapes.push(
        `<rect x="0" y="${bannerY}" width="${layout.canvasW}" height="${bannerH}" rx="${outerR}" fill="${style.frameColor}"/>`
      );
    }
    if (!style.transparentBg) {
      shapes.push(
        `<rect x="${layout.qrBoxX}" y="${layout.qrBoxY}" width="${layout.qrBoxSize}" height="${layout.qrBoxSize}" rx="${Math.round(
          exportSize * 0.035
        )}" fill="${style.bgColor}"/>`
      );
    }
  } else if (!style.transparentBg) {
    shapes.push(
      `<rect x="0" y="0" width="${layout.canvasW}" height="${layout.canvasH}" fill="${style.bgColor}"/>`
    );
  }

  // Modules
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.get(r, c)) continue;
      if (isFinderModule(r, c, matrix.size)) continue;
      if (isInLogoExclusion(r, c, matrix.size, hasLogo, style.logoSizeRatio)) continue;

      const x = originX + c * cell;
      const y = originY + r * cell;
      const s = cell;

      if (style.dotStyle === "dots") {
        shapes.push(
          `<circle cx="${(x + s / 2).toFixed(2)}" cy="${(y + s / 2).toFixed(2)}" r="${(
            s * 0.44
          ).toFixed(2)}" fill="${fgRef}"/>`
        );
      } else if (style.dotStyle === "diamond") {
        const pts = `${(x + s / 2).toFixed(2)},${(y + s * 0.05).toFixed(2)} ${(
          x +
          s * 0.95
        ).toFixed(2)},${(y + s / 2).toFixed(2)} ${(x + s / 2).toFixed(2)},${(
          y +
          s * 0.95
        ).toFixed(2)} ${(x + s * 0.05).toFixed(2)},${(y + s / 2).toFixed(2)}`;
        shapes.push(`<polygon points="${pts}" fill="${fgRef}"/>`);
      } else {
        const rx =
          style.dotStyle === "square"
            ? 0
            : style.dotStyle === "rounded"
            ? s * 0.32
            : s * 0.28;
        const inset = style.dotStyle === "square" ? 0 : s * 0.04;
        const sizeAdj = style.dotStyle === "square" ? s + 0.25 : s - inset * 2;
        shapes.push(
          `<rect x="${(x + inset).toFixed(2)}" y="${(y + inset).toFixed(2)}" width="${sizeAdj.toFixed(
            2
          )}" height="${sizeAdj.toFixed(2)}" rx="${rx.toFixed(2)}" fill="${fgRef}"/>`
        );
      }
    }
  }

  // Finder patterns
  const finders: Array<[number, number]> = [
    [0, 0],
    [0, matrix.size - 7],
    [matrix.size - 7, 0],
  ];
  const cornerSqFill = style.customCornerColors ? style.cornerSquareColor : fgRef;
  const cornerDotFill = style.customCornerColors ? style.cornerDotColor : fgRef;

  for (const [fr, fc] of finders) {
    const fx = originX + fc * cell;
    const fy = originY + fr * cell;
    const outerSize = 7 * cell;
    if (style.cornerSquareStyle === "dot") {
      shapes.push(
        `<circle cx="${(fx + outerSize / 2).toFixed(2)}" cy="${(fy + outerSize / 2).toFixed(
          2
        )}" r="${(outerSize / 2 - cell / 2).toFixed(2)}" fill="none" stroke="${cornerSqFill}" stroke-width="${cell.toFixed(
          2
        )}"/>`
      );
    } else {
      const r = style.cornerSquareStyle === "extra-rounded" ? cell * 1.9 : 0;
      shapes.push(
        `<rect x="${(fx + cell / 2).toFixed(2)}" y="${(fy + cell / 2).toFixed(2)}" width="${(
          outerSize - cell
        ).toFixed(2)}" height="${(outerSize - cell).toFixed(2)}" rx="${r.toFixed(
          2
        )}" fill="none" stroke="${cornerSqFill}" stroke-width="${cell.toFixed(2)}"/>`
      );
    }

    const ix = fx + 2 * cell;
    const iy = fy + 2 * cell;
    const iSize = 3 * cell;
    if (style.cornerDotStyle === "dot") {
      shapes.push(
        `<circle cx="${(ix + iSize / 2).toFixed(2)}" cy="${(iy + iSize / 2).toFixed(2)}" r="${(
          iSize / 2
        ).toFixed(2)}" fill="${cornerDotFill}"/>`
      );
    } else {
      const r = style.cornerDotStyle === "rounded" ? cell * 0.85 : 0;
      shapes.push(
        `<rect x="${ix.toFixed(2)}" y="${iy.toFixed(2)}" width="${iSize.toFixed(
          2
        )}" height="${iSize.toFixed(2)}" rx="${r.toFixed(2)}" fill="${cornerDotFill}"/>`
      );
    }
  }

  // Embedded Logo in SVG
  if (style.logoDataUrl) {
    const logoBox = qrPixelSize * style.logoSizeRatio;
    const pad = logoBox * 0.14;
    const bgSize = logoBox + pad * 2;
    const bgX = originX + (qrPixelSize - bgSize) / 2;
    const bgY = originY + (qrPixelSize - bgSize) / 2;
    const bgColor = style.transparentBg ? "#ffffff" : style.bgColor;
    if (style.logoShape === "circle") {
      defs.push(
        `<clipPath id="qr-logo-clip"><circle cx="${(bgX + bgSize / 2).toFixed(2)}" cy="${(
          bgY +
          bgSize / 2
        ).toFixed(2)}" r="${(logoBox / 2).toFixed(2)}"/></clipPath>`
      );
      shapes.push(
        `<circle cx="${(bgX + bgSize / 2).toFixed(2)}" cy="${(bgY + bgSize / 2).toFixed(
          2
        )}" r="${(bgSize / 2).toFixed(2)}" fill="${bgColor}"/>`
      );
    } else {
      defs.push(
        `<clipPath id="qr-logo-clip"><rect x="${(bgX + pad).toFixed(2)}" y="${(bgY + pad).toFixed(
          2
        )}" width="${logoBox.toFixed(2)}" height="${logoBox.toFixed(2)}" rx="${(
          logoBox * 0.18
        ).toFixed(2)}"/></clipPath>`
      );
      shapes.push(
        `<rect x="${bgX.toFixed(2)}" y="${bgY.toFixed(2)}" width="${bgSize.toFixed(
          2
        )}" height="${bgSize.toFixed(2)}" rx="${(bgSize * 0.22).toFixed(2)}" fill="${bgColor}"/>`
      );
    }
    shapes.push(
      `<image href="${style.logoDataUrl}" x="${(bgX + pad).toFixed(2)}" y="${(bgY + pad).toFixed(
        2
      )}" width="${logoBox.toFixed(2)}" height="${logoBox.toFixed(
        2
      )}" preserveAspectRatio="xMidYMid meet" clip-path="url(#qr-logo-clip)"/>`
    );
  }

  // Frame Label Text
  if (hasFrame && style.frameText.trim()) {
    const label = style.frameText.trim();
    const fontSize = Math.round(
      Math.min(exportSize * 0.068, (exportSize * 0.85) / Math.max(6, label.length * 0.62))
    );
    const centerY =
      style.frameStyle === "top-label"
        ? layout.qrBoxY / 2
        : layout.qrBoxY + layout.qrBoxSize + (layout.canvasH - (layout.qrBoxY + layout.qrBoxSize)) / 2;
    shapes.push(
      `<text x="${layout.canvasW / 2}" y="${centerY.toFixed(
        1
      )}" text-anchor="middle" dominant-baseline="central" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="${fontSize}" fill="${
        style.frameTextColor
      }">${escapeXml(label)}</text>`
    );
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.canvasW} ${layout.canvasH}" width="${layout.canvasW}" height="${layout.canvasH}">`,
    defs.length ? `<defs>${defs.join("")}</defs>` : "",
    ...shapes,
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");
}
