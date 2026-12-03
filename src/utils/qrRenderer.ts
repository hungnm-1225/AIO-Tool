// Custom QR Code renderer (Canvas & SVG) powered by qrcode's exact module matrix.
// Supports me-qr.com-grade styling: 10 visual frames, full text & position customization,
// dot & corner shapes, gradients, built-in vector logos & uploaded logos.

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

export type QrFrameStyle =
  | "none"
  | "bottom-label"
  | "top-label"
  | "card-bottom"
  | "speech-bubble"
  | "ribbon-banner"
  | "corner-brackets"
  | "polaroid"
  | "pill-callout"
  | "phone-mockup";

export type QrTextPosition = "bottom" | "top" | "center";
export type QrFontFamily = "sans" | "serif" | "mono" | "rounded" | "display";
export type QrTextAlign = "left" | "center" | "right";
export type QrEccLevel = "L" | "M" | "Q" | "H";

export interface QrStyleConfig {
  dotStyle: QrDotStyle;
  cornerSquareStyle: QrCornerSquareStyle;
  cornerDotStyle: QrCornerDotStyle;
  fgColor: string;
  useGradient: boolean;
  fgColorEnd: string;
  gradientAngle: number;
  bgColor: string;
  transparentBg: boolean;
  customCornerColors: boolean;
  cornerSquareColor: string;
  cornerDotColor: string;
  ecc: QrEccLevel;
  quietZone: number;
  logoDataUrl: string | null;
  logoSizeRatio: number;
  logoShape: "rounded" | "circle";
  frameStyle: QrFrameStyle;
  frameText: string;
  frameSubtext: string;
  frameTextPosition: QrTextPosition;
  frameFontFamily: QrFontFamily;
  frameTextSize: number; // 0.75 .. 1.35 multiplier
  frameTextBold: boolean;
  frameTextAlign: QrTextAlign;
  frameTextOffsetX: number; // -20 .. +20
  frameTextOffsetY: number; // -20 .. +20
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
  frameStyle: "speech-bubble",
  frameText: "SCAN ME",
  frameSubtext: "",
  frameTextPosition: "bottom",
  frameFontFamily: "sans",
  frameTextSize: 1.0,
  frameTextBold: true,
  frameTextAlign: "center",
  frameTextOffsetX: 0,
  frameTextOffsetY: 0,
  frameColor: "#4f46e5",
  frameTextColor: "#ffffff",
};

const FONT_STACKS: Record<QrFontFamily, string> = {
  sans: 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"JetBrains Mono", Consolas, monospace',
  rounded: '"Segoe UI Rounded", "Nunito", "Arial Rounded MT Bold", system-ui, sans-serif',
  display: 'Impact, "Arial Black", "Segoe UI", sans-serif',
};

// Built-in offline vector logo icons (SVG Data URIs)
function makeSvgIcon(bg: string, pathMarkup: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${bg}"/>${pathMarkup}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export interface QrLogoPreset {
  id: string;
  category: "social" | "utility";
  labelVi: string;
  labelEn: string;
  dataUrl: string;
}

export const QR_LOGO_PRESETS: QrLogoPreset[] = [
  // Popular Social Media Logos (100% offline crisp vector SVGs)
  {
    id: "facebook",
    category: "social",
    labelVi: "Facebook",
    labelEn: "Facebook",
    dataUrl: makeSvgIcon(
      "#1877F2",
      '<path d="M36 52V35h6l1-7h-7v-4c0-2 1-3 3-3h4v-6h-6c-6 0-9 3-9 9v4h-6v7h6v17h8z" fill="#fff"/>'
    ),
  },
  {
    id: "zalo",
    category: "social",
    labelVi: "Zalo",
    labelEn: "Zalo",
    dataUrl: makeSvgIcon(
      "#0068FF",
      '<path d="M12 20c0-4 3-7 7-7h26c4 0 7 3 7 7v18c0 4-3 7-7 7H27l-9 6v-6h-1c-3 0-5-3-5-7V20z" fill="#fff"/><text x="32" y="34" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="14" fill="#0068FF">Zalo</text>'
    ),
  },
  {
    id: "messenger",
    category: "social",
    labelVi: "Messenger",
    labelEn: "Messenger",
    dataUrl: makeSvgIcon(
      "#0084FF",
      '<path d="M32 12c-11 0-20 8.3-20 18.6 0 5.9 2.9 11.1 7.5 14.5V52l6.8-3.7c1.8.5 3.7.8 5.7.8 11 0 20-8.3 20-18.5S43 12 32 12zm2 25l-5-5.4-9.8 5.4 10.8-11.5 5.1 5.4 9.7-5.4L34 37z" fill="#fff"/>'
    ),
  },
  {
    id: "youtube",
    category: "social",
    labelVi: "YouTube",
    labelEn: "YouTube",
    dataUrl: makeSvgIcon(
      "#FF0000",
      '<rect x="10" y="18" width="44" height="28" rx="8" fill="#fff"/><polygon points="27,25 41,32 27,39" fill="#FF0000"/>'
    ),
  },
  {
    id: "tiktok",
    category: "social",
    labelVi: "TikTok",
    labelEn: "TikTok",
    dataUrl: makeSvgIcon(
      "#0F172A",
      '<path d="M38 15c1.5 4.2 5 6.8 9 7.2v6c-3.5-.1-6.5-1.3-9-3.2v13.5c0 7-5.6 12.5-12.5 12.5S13 45.5 13 38.5 18.6 26 25.5 26c1 0 2 .1 2.8.4v6.4c-.8-.3-1.8-.5-2.8-.5-3.4 0-6.2 2.8-6.2 6.2s2.8 6.2 6.2 6.2 6.3-2.7 6.3-6.4V15H38z" fill="#25F4EE" transform="translate(-1.5,-1)"/><path d="M38 15c1.5 4.2 5 6.8 9 7.2v6c-3.5-.1-6.5-1.3-9-3.2v13.5c0 7-5.6 12.5-12.5 12.5S13 45.5 13 38.5 18.6 26 25.5 26c1 0 2 .1 2.8.4v6.4c-.8-.3-1.8-.5-2.8-.5-3.4 0-6.2 2.8-6.2 6.2s2.8 6.2 6.2 6.2 6.3-2.7 6.3-6.4V15H38z" fill="#FE2C55" transform="translate(1.5,1)"/><path d="M38 15c1.5 4.2 5 6.8 9 7.2v6c-3.5-.1-6.5-1.3-9-3.2v13.5c0 7-5.6 12.5-12.5 12.5S13 45.5 13 38.5 18.6 26 25.5 26c1 0 2 .1 2.8.4v6.4c-.8-.3-1.8-.5-2.8-.5-3.4 0-6.2 2.8-6.2 6.2s2.8 6.2 6.2 6.2 6.3-2.7 6.3-6.4V15H38z" fill="#fff"/>'
    ),
  },
  {
    id: "instagram",
    category: "social",
    labelVi: "Instagram",
    labelEn: "Instagram",
    dataUrl: makeSvgIcon(
      "#E1306C",
      '<rect x="14" y="14" width="36" height="36" rx="10" fill="none" stroke="#fff" stroke-width="4"/><circle cx="32" cy="32" r="8.5" fill="none" stroke="#fff" stroke-width="4"/><circle cx="43" cy="21" r="2.6" fill="#fff"/>'
    ),
  },
  {
    id: "telegram",
    category: "social",
    labelVi: "Telegram",
    labelEn: "Telegram",
    dataUrl: makeSvgIcon(
      "#229ED9",
      '<path d="M49 17L13 31c-1.5.6-1.5 2.1-.2 2.5l9 2.8 3.5 11c.4 1.1 1.6 1.2 2.4.5l5-4.8 9.7 7.1c1.3.8 2.4.4 2.7-1.1l5.2-29.5c.4-1.8-.7-3.1-2.3-2.5zM25 36l17-10.7-13.5 12.8-.7 6-2.8-8.1z" fill="#fff"/>'
    ),
  },
  {
    id: "whatsapp",
    category: "social",
    labelVi: "WhatsApp",
    labelEn: "WhatsApp",
    dataUrl: makeSvgIcon(
      "#25D366",
      '<path d="M32 13c-10.5 0-19 8.4-19 18.8 0 3.4.9 6.6 2.6 9.4L13 51l10.1-2.6c2.7 1.4 5.7 2.2 8.9 2.2 10.5 0 19-8.4 19-18.8S42.5 13 32 13zm9.5 26.2c-.4 1.1-2.3 2.1-3.2 2.2-.8.1-1.9.2-3-.2-2.6-.8-6-2.5-8.4-5.4-2.4-2.8-3.9-6.2-4.1-7.4-.2-1.1.5-2.6 1.2-3.2.5-.5 1.2-.6 1.7-.6h1.2c.4 0 .9.2 1.3 1.1l1.5 3.6c.2.5.1 1-.2 1.4l-.9 1.1c-.3.3-.4.7-.1 1.2.8 1.4 2.2 3.1 4.4 4.1.5.2.9.2 1.2-.1l1.4-1.6c.4-.4.9-.5 1.4-.3l3.4 1.6c.5.2.9.5 1 .8.1.4.1 1.7-.3 2.8z" fill="#fff"/>'
    ),
  },
  {
    id: "x-twitter",
    category: "social",
    labelVi: "X (Twitter)",
    labelEn: "X (Twitter)",
    dataUrl: makeSvgIcon(
      "#0F172A",
      '<path d="M36.3 28.8L49 14h-3.1L34.9 26.8 26.2 14H15.5l13.3 19.4L15.5 49h3.1l11.6-13.5L39.5 49h10.7L36.3 28.8zm-4.2 4.9l-1.4-2-10.9-15.6h4.7l8.8 12.6 1.4 2 11.4 16.3h-4.7l-9.3-13.3z" fill="#fff"/>'
    ),
  },
  {
    id: "linkedin",
    category: "social",
    labelVi: "LinkedIn",
    labelEn: "LinkedIn",
    dataUrl: makeSvgIcon(
      "#0A66C2",
      '<circle cx="20" cy="20" r="3.5" fill="#fff"/><rect x="17" y="26.5" width="6" height="20.5" rx="1" fill="#fff"/><path d="M27.5 26.5h5.8v2.9c1.2-1.9 3.4-3.3 6.3-3.3 5 0 7.4 3.2 7.4 8.4V47h-6V35.8c0-2.7-1.1-4.3-3.4-4.3-2.5 0-4.1 1.7-4.1 4.5V47h-6V26.5z" fill="#fff"/>'
    ),
  },
  {
    id: "github",
    category: "social",
    labelVi: "GitHub",
    labelEn: "GitHub",
    dataUrl: makeSvgIcon(
      "#181717",
      '<path d="M32 13c-10.5 0-19 8.5-19 19 0 8.4 5.4 15.5 13 18 .9.2 1.3-.4 1.3-.9v-3.2c-5.3 1.1-6.4-2.5-6.4-2.5-.9-2.2-2.1-2.8-2.1-2.8-1.7-1.2.1-1.2.1-1.2 1.9.1 2.9 2 2.9 2 1.7 2.9 4.4 2.1 5.5 1.6.2-1.2.7-2.1 1.2-2.5-4.2-.5-8.7-2.1-8.7-9.4 0-2.1.7-3.8 2-5.1-.2-.5-.9-2.4.2-5 0 0 1.6-.5 5.2 2a18 18 0 0 1 9.5 0c3.6-2.5 5.2-2 5.2-2 1.1 2.6.4 4.5.2 5 1.2 1.3 2 3 2 5.1 0 7.3-4.5 8.9-8.7 9.4.7.6 1.3 1.8 1.3 3.6v5.3c0 .5.4 1.1 1.3.9 7.6-2.5 13-9.6 13-18 0-10.5-8.5-19-19-19z" fill="#fff"/>'
    ),
  },
  {
    id: "shopee",
    category: "social",
    labelVi: "Shopee",
    labelEn: "Shopee",
    dataUrl: makeSvgIcon(
      "#EE4D2D",
      '<path d="M23 22a9 9 0 0 1 18 0" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><rect x="14" y="22" width="36" height="29" rx="5" fill="#fff"/><text x="32" y="42" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="18" fill="#EE4D2D">S</text>'
    ),
  },

  // Utility Icons
  {
    id: "wifi",
    category: "utility",
    labelVi: "Wi-Fi",
    labelEn: "Wi-Fi",
    dataUrl: makeSvgIcon(
      "#0284c7",
      '<path d="M12 26a28 28 0 0 1 40 0M19 34a18 18 0 0 1 26 0M26 42a8 8 0 0 1 12 0" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><circle cx="32" cy="50" r="3.5" fill="#fff"/>'
    ),
  },
  {
    id: "bank",
    category: "utility",
    labelVi: "Ngân hàng",
    labelEn: "Bank",
    dataUrl: makeSvgIcon(
      "#1d4ed8",
      '<path d="M12 24L32 13l20 11H12zm4 4v18m10-18v18m12-18v18m10-18v18M10 48h44" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>'
    ),
  },
  {
    id: "globe",
    category: "utility",
    labelVi: "Website",
    labelEn: "Web",
    dataUrl: makeSvgIcon(
      "#4f46e5",
      '<circle cx="32" cy="32" r="18" fill="none" stroke="#fff" stroke-width="3.8"/><ellipse cx="32" cy="32" rx="8" ry="18" fill="none" stroke="#fff" stroke-width="3.4"/><path d="M14 32h36M17 22h30M17 42h30" fill="none" stroke="#fff" stroke-width="3.2"/>'
    ),
  },
  {
    id: "phone",
    category: "utility",
    labelVi: "Điện thoại",
    labelEn: "Phone",
    dataUrl: makeSvgIcon(
      "#059669",
      '<path d="M22 15l6 9-4 4a22 22 0 0 0 12 12l4-4 9 6-3 7c-1 2-4 3-7 2C24 47 17 40 13 25c-1-3 0-6 2-7l7-3z" fill="#fff"/>'
    ),
  },
  {
    id: "mail",
    category: "utility",
    labelVi: "Email",
    labelEn: "Email",
    dataUrl: makeSvgIcon(
      "#dc2626",
      '<rect x="12" y="18" width="40" height="28" rx="4" fill="none" stroke="#fff" stroke-width="3.8"/><path d="M13 20l19 15 19-15" fill="none" stroke="#fff" stroke-width="3.8" stroke-linejoin="round"/>'
    ),
  },
  {
    id: "heart",
    category: "utility",
    labelVi: "Yêu thích",
    labelEn: "Heart",
    dataUrl: makeSvgIcon(
      "#e11d48",
      '<path d="M32 50S14 39 14 25a10 10 0 0 1 18-6 10 10 0 0 1 18 6c0 14-18 25-18 25z" fill="#fff"/>'
    ),
  },
  {
    id: "star",
    category: "utility",
    labelVi: "Ngôi sao",
    labelEn: "Star",
    dataUrl: makeSvgIcon(
      "#d97706",
      '<path d="M32 13l5.5 11.5L50 26.3l-9 8.8 2.2 12.6L32 41.7l-11.2 6 2.2-12.6-9-8.8 12.5-1.8z" fill="#fff"/>'
    ),
  },
  {
    id: "cart",
    category: "utility",
    labelVi: "Mua sắm",
    labelEn: "Shop",
    dataUrl: makeSvgIcon(
      "#7c3aed",
      '<path d="M12 17h6l4 22h24l4-15H20" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="25" cy="47" r="3.5" fill="#fff"/><circle cx="43" cy="47" r="3.5" fill="#fff"/>'
    ),
  },
];

export interface QrStylePreset {
  id: string;
  nameVi: string;
  nameEn: string;
  previewGradient: string;
  config: Partial<QrStyleConfig>;
}

export const QR_PRESETS: QrStylePreset[] = [
  {
    id: "speech-indigo",
    nameVi: "Bong Bóng Indigo",
    nameEn: "Indigo Bubble",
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
      frameStyle: "speech-bubble",
      frameText: "SCAN ME",
      frameSubtext: "",
      frameTextPosition: "bottom",
      frameColor: "#4f46e5",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "vietqr-card",
    nameVi: "Thẻ VietQR Ngân Hàng",
    nameEn: "VietQR Bank Card",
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
      frameSubtext: "NAPAS 247 • VietQR",
      frameTextPosition: "bottom",
      frameColor: "#1d4ed8",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "polaroid-clean",
    nameVi: "Thẻ Polaroid",
    nameEn: "Polaroid Card",
    previewGradient: "linear-gradient(135deg, #0f172a, #64748b)",
    config: {
      dotStyle: "dots",
      cornerSquareStyle: "dot",
      cornerDotStyle: "dot",
      fgColor: "#0f172a",
      useGradient: false,
      bgColor: "#ffffff",
      transparentBg: false,
      customCornerColors: false,
      frameStyle: "polaroid",
      frameText: "QUÉT ĐỂ XEM NGAY",
      frameSubtext: "",
      frameTextPosition: "bottom",
      frameFontFamily: "serif",
      frameColor: "#0f172a",
      frameTextColor: "#0f172a",
    },
  },
  {
    id: "phone-emerald",
    nameVi: "Khung Điện Thoại",
    nameEn: "Phone Mockup",
    previewGradient: "linear-gradient(135deg, #065f46, #10b981)",
    config: {
      dotStyle: "rounded",
      cornerSquareStyle: "extra-rounded",
      cornerDotStyle: "dot",
      fgColor: "#065f46",
      useGradient: true,
      fgColorEnd: "#10b981",
      gradientAngle: 45,
      bgColor: "#ffffff",
      transparentBg: false,
      customCornerColors: false,
      frameStyle: "phone-mockup",
      frameText: "SCAN NOW",
      frameSubtext: "",
      frameTextPosition: "bottom",
      frameColor: "#0f172a",
      frameTextColor: "#10b981",
    },
  },
  {
    id: "ribbon-sunset",
    nameVi: "Ruy-Băng Hoàng Hôn",
    nameEn: "Sunset Ribbon",
    previewGradient: "linear-gradient(135deg, #e11d48, #f97316)",
    config: {
      dotStyle: "classy",
      cornerSquareStyle: "extra-rounded",
      cornerDotStyle: "dot",
      fgColor: "#be123c",
      useGradient: true,
      fgColorEnd: "#f97316",
      gradientAngle: 120,
      bgColor: "#ffffff",
      transparentBg: false,
      customCornerColors: false,
      frameStyle: "ribbon-banner",
      frameText: "ƯU ĐÃI ĐẶC BIỆT",
      frameSubtext: "",
      frameTextPosition: "bottom",
      frameColor: "#e11d48",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "brackets-neon",
    nameVi: "Góc Ngắm Dark Neon",
    nameEn: "Dark Viewfinder",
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
      frameStyle: "corner-brackets",
      frameText: "SCAN ME",
      frameSubtext: "",
      frameTextPosition: "bottom",
      frameColor: "#38bdf8",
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

function isInCenterExclusion(
  r: number,
  c: number,
  size: number,
  style: QrStyleConfig
): boolean {
  const center = size / 2;
  if (style.frameTextPosition === "center" && style.frameText.trim()) {
    const halfW = size * 0.34;
    const halfH = size * (style.frameSubtext.trim() ? 0.16 : 0.12);
    return Math.abs(c + 0.5 - center) < halfW && Math.abs(r + 0.5 - center) < halfH;
  }
  if (style.logoDataUrl) {
    const half = (size * style.logoSizeRatio) / 2 + 0.6;
    return Math.abs(r + 0.5 - center) < half && Math.abs(c + 0.5 - center) < half;
  }
  return false;
}

function effectiveTextPosition(style: QrStyleConfig): QrTextPosition {
  if (style.frameStyle === "top-label") return "top";
  return style.frameTextPosition;
}

interface LayoutMetrics {
  canvasW: number;
  canvasH: number;
  qrBoxX: number;
  qrBoxY: number;
  qrBoxSize: number;
  bandX: number;
  bandY: number;
  bandW: number;
  bandH: number;
  textPos: QrTextPosition;
}

function computeLayout(exportSize: number, style: QrStyleConfig): LayoutMetrics {
  const textPos = effectiveTextPosition(style);
  const hasLabel = Boolean(style.frameText.trim() || style.frameSubtext.trim());
  const needsBand =
    (style.frameStyle !== "none" || hasLabel) && textPos !== "center";

  if (style.frameStyle === "none" && !needsBand) {
    return {
      canvasW: exportSize,
      canvasH: exportSize,
      qrBoxX: 0,
      qrBoxY: 0,
      qrBoxSize: exportSize,
      bandX: 0,
      bandY: 0,
      bandW: exportSize,
      bandH: 0,
      textPos,
    };
  }

  const pad =
    style.frameStyle === "polaroid"
      ? Math.round(exportSize * 0.07)
      : style.frameStyle === "phone-mockup"
      ? Math.round(exportSize * 0.085)
      : Math.round(exportSize * 0.06);

  const hasSub = Boolean(style.frameSubtext.trim());
  const baseBandH = needsBand
    ? Math.round(exportSize * (hasSub ? 0.19 : 0.15))
    : 0;
  const topExtra = style.frameStyle === "phone-mockup" ? Math.round(exportSize * 0.065) : 0;
  const bottomExtra = style.frameStyle === "phone-mockup" ? Math.round(exportSize * 0.045) : 0;
  const bubbleGap =
    style.frameStyle === "speech-bubble" && needsBand ? Math.round(exportSize * 0.035) : 0;

  const qrSize = exportSize - pad * 2;
  const canvasH = qrSize + pad * 2 + baseBandH + topExtra + bottomExtra + bubbleGap;

  const isTop = textPos === "top" && needsBand;
  const qrBoxY = isTop ? pad + topExtra + baseBandH + bubbleGap : pad + topExtra;
  const bandY = isTop ? pad + topExtra : qrBoxY + qrSize + bubbleGap + Math.round(pad * 0.25);

  return {
    canvasW: exportSize,
    canvasH,
    qrBoxX: pad,
    qrBoxY,
    qrBoxSize: qrSize,
    bandX: pad,
    bandY,
    bandW: qrSize,
    bandH: baseBandH,
    textPos,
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

function computeTextAnchorX(
  align: QrTextAlign,
  left: number,
  width: number,
  offsetPx: number
): number {
  const padX = width * 0.06;
  if (align === "left") return left + padX + offsetPx;
  if (align === "right") return left + width - padX + offsetPx;
  return left + width / 2 + offsetPx;
}

export async function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  data: string,
  style: QrStyleConfig,
  exportSize = 512
): Promise<void> {
  const needsHighEcc =
    Boolean(style.logoDataUrl) ||
    (style.frameTextPosition === "center" && Boolean(style.frameText.trim()));
  const matrix = getQrMatrix(data, needsHighEcc ? "H" : style.ecc);
  const layout = computeLayout(exportSize, style);
  canvas.width = layout.canvasW;
  canvas.height = layout.canvasH;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, layout.canvasW, layout.canvasH);

  const outerR = Math.round(exportSize * 0.055);
  const innerR = Math.round(exportSize * 0.032);
  const strokeW = Math.max(3, Math.round(exportSize * 0.011));
  const surfaceBg = style.transparentBg ? "rgba(255,255,255,0)" : style.bgColor;

  // 1. Draw Frame Background
  switch (style.frameStyle) {
    case "none": {
      if (!style.transparentBg) {
        ctx.fillStyle = style.bgColor;
        ctx.fillRect(0, 0, layout.canvasW, layout.canvasH);
      }
      break;
    }
    case "bottom-label":
    case "top-label": {
      drawRoundedRectPath(ctx, 0, 0, layout.canvasW, layout.canvasH, outerR);
      ctx.fillStyle = style.frameColor;
      ctx.fill();
      if (!style.transparentBg) {
        drawRoundedRectPath(ctx, layout.qrBoxX, layout.qrBoxY, layout.qrBoxSize, layout.qrBoxSize, innerR);
        ctx.fillStyle = style.bgColor;
        ctx.fill();
      }
      break;
    }
    case "card-bottom": {
      drawRoundedRectPath(ctx, strokeW / 2, strokeW / 2, layout.canvasW - strokeW, layout.canvasH - strokeW, outerR);
      ctx.fillStyle = style.transparentBg ? "#ffffff" : style.bgColor;
      ctx.fill();
      ctx.lineWidth = strokeW;
      ctx.strokeStyle = style.frameColor;
      ctx.stroke();

      if (layout.bandH > 0) {
        const isTop = layout.textPos === "top";
        const bH = layout.bandH + Math.round(exportSize * 0.03);
        const bY = isTop ? 0 : layout.canvasH - bH;
        drawRoundedRectPath(
          ctx,
          0,
          bY,
          layout.canvasW,
          bH,
          isTop ? [outerR, outerR, 0, 0] : [0, 0, outerR, outerR]
        );
        ctx.fillStyle = style.frameColor;
        ctx.fill();
      }
      break;
    }
    case "speech-bubble": {
      if (!style.transparentBg) {
        drawRoundedRectPath(ctx, layout.qrBoxX - strokeW, layout.qrBoxY - strokeW, layout.qrBoxSize + strokeW * 2, layout.qrBoxSize + strokeW * 2, innerR + strokeW);
        ctx.fillStyle = style.bgColor;
        ctx.fill();
      }
      drawRoundedRectPath(ctx, layout.qrBoxX - strokeW, layout.qrBoxY - strokeW, layout.qrBoxSize + strokeW * 2, layout.qrBoxSize + strokeW * 2, innerR + strokeW);
      ctx.lineWidth = strokeW;
      ctx.strokeStyle = style.frameColor;
      ctx.stroke();

      if (layout.bandH > 0) {
        const bx = layout.bandX;
        const by = layout.bandY;
        const bw = layout.bandW;
        const bh = layout.bandH;
        const pillR = Math.round(bh * 0.28);
        drawRoundedRectPath(ctx, bx, by, bw, bh, pillR);
        ctx.fillStyle = style.frameColor;
        ctx.fill();

        const triSize = Math.round(exportSize * 0.032);
        const midX = layout.canvasW / 2;
        ctx.beginPath();
        if (layout.textPos === "top") {
          ctx.moveTo(midX - triSize, by + bh - 1);
          ctx.lineTo(midX + triSize, by + bh - 1);
          ctx.lineTo(midX, by + bh + triSize);
        } else {
          ctx.moveTo(midX - triSize, by + 1);
          ctx.lineTo(midX + triSize, by + 1);
          ctx.lineTo(midX, by - triSize);
        }
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "ribbon-banner": {
      if (!style.transparentBg) {
        drawRoundedRectPath(ctx, layout.qrBoxX, layout.qrBoxY, layout.qrBoxSize, layout.qrBoxSize, innerR);
        ctx.fillStyle = style.bgColor;
        ctx.fill();
      }
      drawRoundedRectPath(ctx, layout.qrBoxX, layout.qrBoxY, layout.qrBoxSize, layout.qrBoxSize, innerR);
      ctx.lineWidth = Math.max(2, Math.round(strokeW * 0.7));
      ctx.strokeStyle = style.frameColor;
      ctx.stroke();

      if (layout.bandH > 0) {
        const bx = Math.round(exportSize * 0.025);
        const bw = layout.canvasW - bx * 2;
        const by = layout.bandY;
        const bh = layout.bandH;
        const notch = Math.round(bh * 0.24);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + bw, by);
        ctx.lineTo(bx + bw - notch, by + bh / 2);
        ctx.lineTo(bx + bw, by + bh);
        ctx.lineTo(bx, by + bh);
        ctx.lineTo(bx + notch, by + bh / 2);
        ctx.closePath();
        ctx.fillStyle = style.frameColor;
        ctx.fill();
      }
      break;
    }
    case "corner-brackets": {
      if (!style.transparentBg) {
        drawRoundedRectPath(ctx, 0, 0, layout.canvasW, layout.canvasH, outerR);
        ctx.fillStyle = style.bgColor;
        ctx.fill();
      }
      const arm = Math.round(layout.qrBoxSize * 0.14);
      const bW = Math.max(4, Math.round(exportSize * 0.016));
      const x1 = layout.qrBoxX - bW / 2;
      const y1 = layout.qrBoxY - bW / 2;
      const x2 = layout.qrBoxX + layout.qrBoxSize + bW / 2;
      const y2 = layout.qrBoxY + layout.qrBoxSize + bW / 2;
      ctx.strokeStyle = style.frameColor;
      ctx.lineWidth = bW;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const corners: Array<[number, number, number, number, number, number]> = [
        [x1, y1 + arm, x1, y1, x1 + arm, y1],
        [x2 - arm, y1, x2, y1, x2, y1 + arm],
        [x2, y2 - arm, x2, y2, x2 - arm, y2],
        [x1 + arm, y2, x1, y2, x1, y2 - arm],
      ];
      for (const [ax, ay, cx, cy, bx, by] of corners) {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(cx, cy);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      break;
    }
    case "polaroid": {
      drawRoundedRectPath(ctx, 2, 2, layout.canvasW - 4, layout.canvasH - 4, Math.round(exportSize * 0.025));
      ctx.fillStyle = style.transparentBg ? "#ffffff" : style.bgColor;
      ctx.fill();
      ctx.lineWidth = Math.max(2, Math.round(exportSize * 0.006));
      ctx.strokeStyle = "rgba(148,163,184,0.45)";
      ctx.stroke();

      drawRoundedRectPath(ctx, layout.qrBoxX, layout.qrBoxY, layout.qrBoxSize, layout.qrBoxSize, Math.round(exportSize * 0.012));
      ctx.lineWidth = Math.max(1.5, Math.round(exportSize * 0.004));
      ctx.strokeStyle = "rgba(148,163,184,0.35)";
      ctx.stroke();
      break;
    }
    case "pill-callout": {
      drawRoundedRectPath(ctx, strokeW / 2, strokeW / 2, layout.canvasW - strokeW, layout.canvasH - strokeW, outerR);
      ctx.fillStyle = surfaceBg;
      ctx.fill();
      ctx.lineWidth = Math.max(2, Math.round(strokeW * 0.8));
      ctx.strokeStyle = style.frameColor;
      ctx.stroke();

      if (layout.bandH > 0) {
        const pillH = Math.round(layout.bandH * 0.82);
        const pillY = layout.bandY + (layout.bandH - pillH) / 2;
        const pillX = layout.bandX + Math.round(layout.bandW * 0.06);
        const pillW = layout.bandW - Math.round(layout.bandW * 0.12);
        drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
        ctx.fillStyle = style.frameColor;
        ctx.fill();
      }
      break;
    }
    case "phone-mockup": {
      const phoneR = Math.round(exportSize * 0.09);
      const bezel = Math.round(exportSize * 0.028);
      drawRoundedRectPath(ctx, 0, 0, layout.canvasW, layout.canvasH, phoneR);
      ctx.fillStyle = style.frameColor;
      ctx.fill();

      drawRoundedRectPath(
        ctx,
        bezel,
        bezel,
        layout.canvasW - bezel * 2,
        layout.canvasH - bezel * 2,
        phoneR - bezel * 0.5
      );
      ctx.fillStyle = style.transparentBg ? "#ffffff" : style.bgColor;
      ctx.fill();

      const notchW = Math.round(exportSize * 0.28);
      const notchH = Math.round(exportSize * 0.042);
      drawRoundedRectPath(
        ctx,
        (layout.canvasW - notchW) / 2,
        bezel + Math.round(exportSize * 0.02),
        notchW,
        notchH,
        notchH / 2
      );
      ctx.fillStyle = style.frameColor;
      ctx.fill();

      const homeW = Math.round(exportSize * 0.32);
      const homeH = Math.max(4, Math.round(exportSize * 0.012));
      drawRoundedRectPath(
        ctx,
        (layout.canvasW - homeW) / 2,
        layout.canvasH - bezel - homeH - Math.round(exportSize * 0.015),
        homeW,
        homeH,
        homeH / 2
      );
      ctx.fillStyle = style.frameColor;
      ctx.globalAlpha = 0.45;
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
  }

  // 2. QR Modules
  const qz = style.quietZone;
  const totalModules = matrix.size + qz * 2;
  const cell = layout.qrBoxSize / totalModules;
  const originX = layout.qrBoxX + qz * cell;
  const originY = layout.qrBoxY + qz * cell;
  const qrPixelSize = matrix.size * cell;
  const fgFill = createCanvasFill(ctx, style, originX, originY, qrPixelSize);

  ctx.fillStyle = fgFill;

  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.get(r, c)) continue;
      if (isFinderModule(r, c, matrix.size)) continue;
      if (isInCenterExclusion(r, c, matrix.size, style)) continue;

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
          ctx.moveTo(x + s / 2, y + s * 0.01);
          ctx.lineTo(x + s * 0.99, y + s / 2);
          ctx.lineTo(x + s / 2, y + s * 0.99);
          ctx.lineTo(x + s * 0.01, y + s / 2);
          ctx.closePath();
          ctx.fill();
          break;
        case "rounded":
          drawRoundedRectPath(ctx, x + s * 0.05, y + s * 0.05, s * 0.9, s * 0.9, s * 0.32);
          ctx.fill();
          break;
        case "classy":
          drawRoundedRectPath(ctx, x + s * 0.03, y + s * 0.03, s * 0.94, s * 0.94, [s * 0.45, 0, s * 0.45, 0]);
          ctx.fill();
          break;
        case "classy-rounded":
          drawRoundedRectPath(ctx, x + s * 0.04, y + s * 0.04, s * 0.92, s * 0.92, [s * 0.45, s * 0.14, s * 0.45, s * 0.14]);
          ctx.fill();
          break;
      }
    }
  }

  // 3. Finder Patterns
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

    ctx.strokeStyle = cornerSqFill;
    ctx.lineWidth = cell;
    if (style.cornerSquareStyle === "dot") {
      ctx.beginPath();
      ctx.arc(fx + outerSize / 2, fy + outerSize / 2, outerSize / 2 - cell / 2, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const r = style.cornerSquareStyle === "extra-rounded" ? cell * 1.9 : 0;
      drawRoundedRectPath(ctx, fx + cell / 2, fy + cell / 2, outerSize - cell, outerSize - cell, r);
      ctx.stroke();
    }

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

  // 4. Center Logo (when text is not placed in center)
  if (style.logoDataUrl && !(layout.textPos === "center" && style.frameText.trim())) {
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
        drawRoundedRectPath(ctx, bgX + pad, bgY + pad, logoBox, logoBox, logoBox * 0.18);
        ctx.clip();
      }
      const ratio = Math.min(logoBox / img.width, logoBox / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      ctx.drawImage(
        img,
        originX + (qrPixelSize - drawW) / 2,
        originY + (qrPixelSize - drawH) / 2,
        drawW,
        drawH
      );
      ctx.restore();
    } catch {
      // ignore broken logo
    }
  }

  // 5. Custom Text (Top / Bottom / Center Badge + Font + Size + Align + Fine X/Y Offset + Subtext)
  const mainText = style.frameText.trim();
  const subText = style.frameSubtext.trim();
  if (mainText || subText) {
    const fontFamily = FONT_STACKS[style.frameFontFamily] || FONT_STACKS.sans;
    const weight = style.frameTextBold ? "800" : "500";
    const offX = (style.frameTextOffsetX / 100) * exportSize * 0.5;
    const offY = (style.frameTextOffsetY / 100) * exportSize * 0.25;

    if (layout.textPos === "center") {
      const badgeW = qrPixelSize * 0.64;
      const badgeH = qrPixelSize * (subText ? 0.27 : 0.2);
      const bx = originX + (qrPixelSize - badgeW) / 2 + offX;
      const by = originY + (qrPixelSize - badgeH) / 2 + offY;

      drawRoundedRectPath(ctx, bx, by, badgeW, badgeH, badgeH * 0.35);
      ctx.fillStyle = style.frameColor;
      ctx.fill();
      ctx.lineWidth = Math.max(3, Math.round(exportSize * 0.01));
      ctx.strokeStyle = style.transparentBg ? "#ffffff" : style.bgColor;
      ctx.stroke();

      const mainSize = Math.round(
        Math.min(badgeH * (subText ? 0.38 : 0.52), (badgeW * 0.85) / Math.max(5, mainText.length * 0.58)) *
          style.frameTextSize
      );
      ctx.font = `${weight} ${mainSize}px ${fontFamily}`;
      ctx.textAlign = style.frameTextAlign;
      ctx.textBaseline = "middle";
      ctx.fillStyle = style.frameTextColor;
      const anchorX = computeTextAnchorX(style.frameTextAlign, bx, badgeW, 0);
      ctx.fillText(mainText, anchorX, by + badgeH * (subText ? 0.38 : 0.52));

      if (subText) {
        const subSize = Math.max(10, Math.round(mainSize * 0.62));
        ctx.font = `600 ${subSize}px ${fontFamily}`;
        ctx.globalAlpha = 0.88;
        ctx.fillText(subText, anchorX, by + badgeH * 0.74);
        ctx.globalAlpha = 1;
      }
    } else if (layout.bandH > 0) {
      const baseFont = Math.min(
        exportSize * (subText ? 0.056 : 0.068),
        (layout.bandW * 0.86) / Math.max(6, mainText.length * 0.6)
      );
      const mainSize = Math.round(baseFont * style.frameTextSize);
      const anchorX = computeTextAnchorX(style.frameTextAlign, layout.bandX, layout.bandW, offX);
      const centerY = layout.bandY + layout.bandH / 2 + offY;

      ctx.textAlign = style.frameTextAlign;
      ctx.textBaseline = "middle";
      ctx.fillStyle = style.frameTextColor;
      ctx.font = `${weight} ${mainSize}px ${fontFamily}`;

      if (mainText && subText) {
        ctx.fillText(mainText, anchorX, centerY - mainSize * 0.38);
        const subSize = Math.max(10, Math.round(mainSize * 0.58));
        ctx.font = `600 ${subSize}px ${fontFamily}`;
        ctx.globalAlpha = 0.85;
        ctx.fillText(subText, anchorX, centerY + mainSize * 0.55);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillText(mainText || subText, anchorX, centerY);
      }
    }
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
 * Exports a crisp vector SVG string matching all 10 frames, text placement, logos & styling.
 */
export function renderQrToSvg(data: string, style: QrStyleConfig, exportSize = 512): string {
  const needsHighEcc =
    Boolean(style.logoDataUrl) ||
    (style.frameTextPosition === "center" && Boolean(style.frameText.trim()));
  const matrix = getQrMatrix(data, needsHighEcc ? "H" : style.ecc);
  const layout = computeLayout(exportSize, style);
  const qz = style.quietZone;
  const totalModules = matrix.size + qz * 2;
  const cell = layout.qrBoxSize / totalModules;
  const originX = layout.qrBoxX + qz * cell;
  const originY = layout.qrBoxY + qz * cell;
  const qrPixelSize = matrix.size * cell;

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
  const outerR = Math.round(exportSize * 0.055);
  const innerR = Math.round(exportSize * 0.032);
  const strokeW = Math.max(3, Math.round(exportSize * 0.011));

  // 1. Frame SVG shapes
  switch (style.frameStyle) {
    case "none":
      if (!style.transparentBg) {
        shapes.push(`<rect x="0" y="0" width="${layout.canvasW}" height="${layout.canvasH}" fill="${style.bgColor}"/>`);
      }
      break;
    case "bottom-label":
    case "top-label":
      shapes.push(`<rect x="0" y="0" width="${layout.canvasW}" height="${layout.canvasH}" rx="${outerR}" fill="${style.frameColor}"/>`);
      if (!style.transparentBg) {
        shapes.push(`<rect x="${layout.qrBoxX}" y="${layout.qrBoxY}" width="${layout.qrBoxSize}" height="${layout.qrBoxSize}" rx="${innerR}" fill="${style.bgColor}"/>`);
      }
      break;
    case "card-bottom": {
      shapes.push(`<rect x="${strokeW / 2}" y="${strokeW / 2}" width="${layout.canvasW - strokeW}" height="${layout.canvasH - strokeW}" rx="${outerR}" fill="${style.transparentBg ? "#ffffff" : style.bgColor}" stroke="${style.frameColor}" stroke-width="${strokeW}"/>`);
      if (layout.bandH > 0) {
        const bH = layout.bandH + Math.round(exportSize * 0.03);
        const bY = layout.textPos === "top" ? 0 : layout.canvasH - bH;
        shapes.push(`<rect x="0" y="${bY}" width="${layout.canvasW}" height="${bH}" rx="${outerR}" fill="${style.frameColor}"/>`);
      }
      break;
    }
    case "speech-bubble": {
      shapes.push(`<rect x="${layout.qrBoxX - strokeW}" y="${layout.qrBoxY - strokeW}" width="${layout.qrBoxSize + strokeW * 2}" height="${layout.qrBoxSize + strokeW * 2}" rx="${innerR + strokeW}" fill="${style.transparentBg ? "none" : style.bgColor}" stroke="${style.frameColor}" stroke-width="${strokeW}"/>`);
      if (layout.bandH > 0) {
        const triSize = Math.round(exportSize * 0.032);
        const midX = layout.canvasW / 2;
        const pts =
          layout.textPos === "top"
            ? `${midX - triSize},${layout.bandY + layout.bandH - 1} ${midX + triSize},${layout.bandY + layout.bandH - 1} ${midX},${layout.bandY + layout.bandH + triSize}`
            : `${midX - triSize},${layout.bandY + 1} ${midX + triSize},${layout.bandY + 1} ${midX},${layout.bandY - triSize}`;
        shapes.push(`<rect x="${layout.bandX}" y="${layout.bandY}" width="${layout.bandW}" height="${layout.bandH}" rx="${Math.round(layout.bandH * 0.28)}" fill="${style.frameColor}"/>`);
        shapes.push(`<polygon points="${pts}" fill="${style.frameColor}"/>`);
      }
      break;
    }
    case "ribbon-banner": {
      shapes.push(`<rect x="${layout.qrBoxX}" y="${layout.qrBoxY}" width="${layout.qrBoxSize}" height="${layout.qrBoxSize}" rx="${innerR}" fill="${style.transparentBg ? "none" : style.bgColor}" stroke="${style.frameColor}" stroke-width="${Math.max(2, Math.round(strokeW * 0.7))}"/>`);
      if (layout.bandH > 0) {
        const bx = Math.round(exportSize * 0.025);
        const bw = layout.canvasW - bx * 2;
        const by = layout.bandY;
        const bh = layout.bandH;
        const notch = Math.round(bh * 0.24);
        const pts = `${bx},${by} ${bx + bw},${by} ${bx + bw - notch},${by + bh / 2} ${bx + bw},${by + bh} ${bx},${by + bh} ${bx + notch},${by + bh / 2}`;
        shapes.push(`<polygon points="${pts}" fill="${style.frameColor}"/>`);
      }
      break;
    }
    case "corner-brackets": {
      if (!style.transparentBg) {
        shapes.push(`<rect x="0" y="0" width="${layout.canvasW}" height="${layout.canvasH}" rx="${outerR}" fill="${style.bgColor}"/>`);
      }
      const arm = Math.round(layout.qrBoxSize * 0.14);
      const bW = Math.max(4, Math.round(exportSize * 0.016));
      const x1 = layout.qrBoxX - bW / 2;
      const y1 = layout.qrBoxY - bW / 2;
      const x2 = layout.qrBoxX + layout.qrBoxSize + bW / 2;
      const y2 = layout.qrBoxY + layout.qrBoxSize + bW / 2;
      const d = `M${x1} ${y1 + arm}V${y1}H${x1 + arm} M${x2 - arm} ${y1}H${x2}V${y1 + arm} M${x2} ${y2 - arm}V${y2}H${x2 - arm} M${x1 + arm} ${y2}H${x1}V${y2 - arm}`;
      shapes.push(`<path d="${d}" fill="none" stroke="${style.frameColor}" stroke-width="${bW}" stroke-linecap="round" stroke-linejoin="round"/>`);
      break;
    }
    case "polaroid":
      shapes.push(`<rect x="2" y="2" width="${layout.canvasW - 4}" height="${layout.canvasH - 4}" rx="${Math.round(exportSize * 0.025)}" fill="${style.transparentBg ? "#ffffff" : style.bgColor}" stroke="rgba(148,163,184,0.45)" stroke-width="${Math.max(2, Math.round(exportSize * 0.006))}"/>`);
      shapes.push(`<rect x="${layout.qrBoxX}" y="${layout.qrBoxY}" width="${layout.qrBoxSize}" height="${layout.qrBoxSize}" rx="${Math.round(exportSize * 0.012)}" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="2"/>`);
      break;
    case "pill-callout": {
      shapes.push(`<rect x="${strokeW / 2}" y="${strokeW / 2}" width="${layout.canvasW - strokeW}" height="${layout.canvasH - strokeW}" rx="${outerR}" fill="${style.transparentBg ? "none" : style.bgColor}" stroke="${style.frameColor}" stroke-width="${Math.max(2, Math.round(strokeW * 0.8))}"/>`);
      if (layout.bandH > 0) {
        const pillH = Math.round(layout.bandH * 0.82);
        const pillY = layout.bandY + (layout.bandH - pillH) / 2;
        const pillX = layout.bandX + Math.round(layout.bandW * 0.06);
        const pillW = layout.bandW - Math.round(layout.bandW * 0.12);
        shapes.push(`<rect x="${pillX}" y="${pillY}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="${style.frameColor}"/>`);
      }
      break;
    }
    case "phone-mockup": {
      const phoneR = Math.round(exportSize * 0.09);
      const bezel = Math.round(exportSize * 0.028);
      const notchW = Math.round(exportSize * 0.28);
      const notchH = Math.round(exportSize * 0.042);
      const homeW = Math.round(exportSize * 0.32);
      const homeH = Math.max(4, Math.round(exportSize * 0.012));
      shapes.push(`<rect x="0" y="0" width="${layout.canvasW}" height="${layout.canvasH}" rx="${phoneR}" fill="${style.frameColor}"/>`);
      shapes.push(`<rect x="${bezel}" y="${bezel}" width="${layout.canvasW - bezel * 2}" height="${layout.canvasH - bezel * 2}" rx="${phoneR - bezel * 0.5}" fill="${style.transparentBg ? "#ffffff" : style.bgColor}"/>`);
      shapes.push(`<rect x="${(layout.canvasW - notchW) / 2}" y="${bezel + Math.round(exportSize * 0.02)}" width="${notchW}" height="${notchH}" rx="${notchH / 2}" fill="${style.frameColor}"/>`);
      shapes.push(`<rect x="${(layout.canvasW - homeW) / 2}" y="${layout.canvasH - bezel - homeH - Math.round(exportSize * 0.015)}" width="${homeW}" height="${homeH}" rx="${homeH / 2}" fill="${style.frameColor}" opacity="0.45"/>`);
      break;
    }
  }

  // 2. Modules
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.get(r, c)) continue;
      if (isFinderModule(r, c, matrix.size)) continue;
      if (isInCenterExclusion(r, c, matrix.size, style)) continue;

      const x = originX + c * cell;
      const y = originY + r * cell;
      const s = cell;

      if (style.dotStyle === "dots") {
        shapes.push(`<circle cx="${(x + s / 2).toFixed(2)}" cy="${(y + s / 2).toFixed(2)}" r="${(s * 0.44).toFixed(2)}" fill="${fgRef}"/>`);
      } else if (style.dotStyle === "diamond") {
        const pts = `${(x + s / 2).toFixed(2)},${(y + s * 0.05).toFixed(2)} ${(x + s * 0.95).toFixed(2)},${(y + s / 2).toFixed(2)} ${(x + s / 2).toFixed(2)},${(y + s * 0.95).toFixed(2)} ${(x + s * 0.05).toFixed(2)},${(y + s / 2).toFixed(2)}`;
        shapes.push(`<polygon points="${pts}" fill="${fgRef}"/>`);
      } else {
        const rx = style.dotStyle === "square" ? 0 : style.dotStyle === "rounded" ? s * 0.32 : s * 0.28;
        const inset = style.dotStyle === "square" ? 0 : s * 0.04;
        const sizeAdj = style.dotStyle === "square" ? s + 0.25 : s - inset * 2;
        shapes.push(`<rect x="${(x + inset).toFixed(2)}" y="${(y + inset).toFixed(2)}" width="${sizeAdj.toFixed(2)}" height="${sizeAdj.toFixed(2)}" rx="${rx.toFixed(2)}" fill="${fgRef}"/>`);
      }
    }
  }

  // 3. Finders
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
      shapes.push(`<circle cx="${(fx + outerSize / 2).toFixed(2)}" cy="${(fy + outerSize / 2).toFixed(2)}" r="${(outerSize / 2 - cell / 2).toFixed(2)}" fill="none" stroke="${cornerSqFill}" stroke-width="${cell.toFixed(2)}"/>`);
    } else {
      const r = style.cornerSquareStyle === "extra-rounded" ? cell * 1.9 : 0;
      shapes.push(`<rect x="${(fx + cell / 2).toFixed(2)}" y="${(fy + cell / 2).toFixed(2)}" width="${(outerSize - cell).toFixed(2)}" height="${(outerSize - cell).toFixed(2)}" rx="${r.toFixed(2)}" fill="none" stroke="${cornerSqFill}" stroke-width="${cell.toFixed(2)}"/>`);
    }

    const ix = fx + 2 * cell;
    const iy = fy + 2 * cell;
    const iSize = 3 * cell;
    if (style.cornerDotStyle === "dot") {
      shapes.push(`<circle cx="${(ix + iSize / 2).toFixed(2)}" cy="${(iy + iSize / 2).toFixed(2)}" r="${(iSize / 2).toFixed(2)}" fill="${cornerDotFill}"/>`);
    } else {
      const r = style.cornerDotStyle === "rounded" ? cell * 0.85 : 0;
      shapes.push(`<rect x="${ix.toFixed(2)}" y="${iy.toFixed(2)}" width="${iSize.toFixed(2)}" height="${iSize.toFixed(2)}" rx="${r.toFixed(2)}" fill="${cornerDotFill}"/>`);
    }
  }

  // 4. Logo
  if (style.logoDataUrl && !(layout.textPos === "center" && style.frameText.trim())) {
    const logoBox = qrPixelSize * style.logoSizeRatio;
    const pad = logoBox * 0.14;
    const bgSize = logoBox + pad * 2;
    const bgX = originX + (qrPixelSize - bgSize) / 2;
    const bgY = originY + (qrPixelSize - bgSize) / 2;
    const bgColor = style.transparentBg ? "#ffffff" : style.bgColor;
    if (style.logoShape === "circle") {
      defs.push(`<clipPath id="qr-logo-clip"><circle cx="${(bgX + bgSize / 2).toFixed(2)}" cy="${(bgY + bgSize / 2).toFixed(2)}" r="${(logoBox / 2).toFixed(2)}"/></clipPath>`);
      shapes.push(`<circle cx="${(bgX + bgSize / 2).toFixed(2)}" cy="${(bgY + bgSize / 2).toFixed(2)}" r="${(bgSize / 2).toFixed(2)}" fill="${bgColor}"/>`);
    } else {
      defs.push(`<clipPath id="qr-logo-clip"><rect x="${(bgX + pad).toFixed(2)}" y="${(bgY + pad).toFixed(2)}" width="${logoBox.toFixed(2)}" height="${logoBox.toFixed(2)}" rx="${(logoBox * 0.18).toFixed(2)}"/></clipPath>`);
      shapes.push(`<rect x="${bgX.toFixed(2)}" y="${bgY.toFixed(2)}" width="${bgSize.toFixed(2)}" height="${bgSize.toFixed(2)}" rx="${(bgSize * 0.22).toFixed(2)}" fill="${bgColor}"/>`);
    }
    shapes.push(`<image href="${style.logoDataUrl}" x="${(bgX + pad).toFixed(2)}" y="${(bgY + pad).toFixed(2)}" width="${logoBox.toFixed(2)}" height="${logoBox.toFixed(2)}" preserveAspectRatio="xMidYMid meet" clip-path="url(#qr-logo-clip)"/>`);
  }

  // 5. Text
  const mainText = style.frameText.trim();
  const subText = style.frameSubtext.trim();
  if (mainText || subText) {
    const fontFamily = escapeXml(FONT_STACKS[style.frameFontFamily] || FONT_STACKS.sans);
    const weight = style.frameTextBold ? "800" : "500";
    const textAnchor = style.frameTextAlign === "left" ? "start" : style.frameTextAlign === "right" ? "end" : "middle";
    const offX = (style.frameTextOffsetX / 100) * exportSize * 0.5;
    const offY = (style.frameTextOffsetY / 100) * exportSize * 0.25;

    if (layout.textPos === "center") {
      const badgeW = qrPixelSize * 0.64;
      const badgeH = qrPixelSize * (subText ? 0.27 : 0.2);
      const bx = originX + (qrPixelSize - badgeW) / 2 + offX;
      const by = originY + (qrPixelSize - badgeH) / 2 + offY;
      shapes.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${badgeW.toFixed(1)}" height="${badgeH.toFixed(1)}" rx="${(badgeH * 0.35).toFixed(1)}" fill="${style.frameColor}" stroke="${style.transparentBg ? "#ffffff" : style.bgColor}" stroke-width="${Math.max(3, Math.round(exportSize * 0.01))}"/>`);
      const mainSize = Math.round(
        Math.min(badgeH * (subText ? 0.38 : 0.52), (badgeW * 0.85) / Math.max(5, mainText.length * 0.58)) *
          style.frameTextSize
      );
      const anchorX = computeTextAnchorX(style.frameTextAlign, bx, badgeW, 0);
      shapes.push(`<text x="${anchorX.toFixed(1)}" y="${(by + badgeH * (subText ? 0.38 : 0.52)).toFixed(1)}" text-anchor="${textAnchor}" dominant-baseline="central" font-family="${fontFamily}" font-weight="${weight}" font-size="${mainSize}" fill="${style.frameTextColor}">${escapeXml(mainText)}</text>`);
      if (subText) {
        const subSize = Math.max(10, Math.round(mainSize * 0.62));
        shapes.push(`<text x="${anchorX.toFixed(1)}" y="${(by + badgeH * 0.74).toFixed(1)}" text-anchor="${textAnchor}" dominant-baseline="central" font-family="${fontFamily}" font-weight="600" font-size="${subSize}" fill="${style.frameTextColor}" opacity="0.88">${escapeXml(subText)}</text>`);
      }
    } else if (layout.bandH > 0) {
      const baseFont = Math.min(
        exportSize * (subText ? 0.056 : 0.068),
        (layout.bandW * 0.86) / Math.max(6, mainText.length * 0.6)
      );
      const mainSize = Math.round(baseFont * style.frameTextSize);
      const anchorX = computeTextAnchorX(style.frameTextAlign, layout.bandX, layout.bandW, offX);
      const centerY = layout.bandY + layout.bandH / 2 + offY;
      if (mainText && subText) {
        const subSize = Math.max(10, Math.round(mainSize * 0.58));
        shapes.push(`<text x="${anchorX.toFixed(1)}" y="${(centerY - mainSize * 0.38).toFixed(1)}" text-anchor="${textAnchor}" dominant-baseline="central" font-family="${fontFamily}" font-weight="${weight}" font-size="${mainSize}" fill="${style.frameTextColor}">${escapeXml(mainText)}</text>`);
        shapes.push(`<text x="${anchorX.toFixed(1)}" y="${(centerY + mainSize * 0.55).toFixed(1)}" text-anchor="${textAnchor}" dominant-baseline="central" font-family="${fontFamily}" font-weight="600" font-size="${subSize}" fill="${style.frameTextColor}" opacity="0.85">${escapeXml(subText)}</text>`);
      } else {
        shapes.push(`<text x="${anchorX.toFixed(1)}" y="${centerY.toFixed(1)}" text-anchor="${textAnchor}" dominant-baseline="central" font-family="${fontFamily}" font-weight="${weight}" font-size="${mainSize}" fill="${style.frameTextColor}">${escapeXml(mainText || subText)}</text>`);
      }
    }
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
