import React, { useState, useRef, useCallback, useEffect } from "react";
import { toast } from "react-toastify";
import { useI18n } from "../utils/i18n";
import { useDropzone, useFilePaste } from "../utils/filePasteHelper";
import {
  SUPPORTED_IMAGE_ACCEPT,
  SUPPORTED_IMAGE_EXTENSIONS,
  fetchImageFileFromUrl,
} from "../utils/imageSourceHelper";
import { refineCutoutBlob } from "../utils/bgRefine";
import {
  Eraser,
  Upload,
  Link2,
  Download,
  Copy,
  Check,
  Trash2,
  Loader2,
  Sparkles,
  Image as ImageIcon,
  Palette,
  SlidersHorizontal,
  RefreshCw,
  Paintbrush,
  Undo2,
  ChevronDown,
  SplitSquareHorizontal,
} from "lucide-react";

type BackdropMode = "transparent" | "solid" | "gradient" | "image";
type CanvasTool = "compare" | "restore" | "erase";

const SOLID_COLORS = [
  "#ffffff",
  "#0f172a",
  "#2563eb",
  "#dc2626",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#7c3aed",
];

const GRADIENT_PRESETS = [
  { id: "indigo", label: "Indigo", stops: ["#4f46e5", "#0ea5e9"] as [string, string] },
  { id: "sunset", label: "Sunset", stops: ["#f43f5e", "#f97316"] as [string, string] },
  { id: "emerald", label: "Mint", stops: ["#059669", "#34d399"] as [string, string] },
  { id: "studio", label: "Studio", stops: ["#e2e8f0", "#f8fafc"] as [string, string] },
  { id: "midnight", label: "Dark", stops: ["#0f172a", "#312e81"] as [string, string] },
  { id: "pastel", label: "Pastel", stops: ["#fbcfe8", "#bfdbfe"] as [string, string] },
];

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

export default function BackgroundRemover() {
  const { lang } = useI18n();
  const isVi = lang === "vi";

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);

  // Full precision "isnet" by default for best edge & same-color detail accuracy
  const [modelQuality, setModelQuality] = useState<"isnet_quint8" | "isnet">("isnet");
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");

  // Before / After slider (0..100%)
  const [splitPos, setSplitPos] = useState(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const compareBoxRef = useRef<HTMLDivElement>(null);

  // Manual Brush Refine (Restore / Erase)
  const [canvasTool, setCanvasTool] = useState<CanvasTool>("compare");
  const [brushSize, setBrushSize] = useState(28);
  const [undoCount, setUndoCount] = useState(0);
  const editCanvasRef = useRef<HTMLCanvasElement>(null);
  const origImgRef = useRef<HTMLImageElement | null>(null);
  const historyStackRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const lastBrushPtRef = useRef<{ x: number; y: number } | null>(null);

  // Backdrop customization
  const [backdropMode, setBackdropMode] = useState<BackdropMode>("transparent");
  const [solidColor, setSolidColor] = useState("#ffffff");
  const [gradientId, setGradientId] = useState("indigo");
  const [bgPhotoUrl, setBgPhotoUrl] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);

  // Download dropdown
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgPhotoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (originalUrl) URL.revokeObjectURL(originalUrl);
      if (cutoutUrl) URL.revokeObjectURL(cutoutUrl);
      if (bgPhotoUrl) URL.revokeObjectURL(bgPhotoUrl);
    };
  }, [originalUrl, cutoutUrl, bgPhotoUrl]);

  useEffect(() => {
    if (!isDownloadMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
        setIsDownloadMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [isDownloadMenuOpen]);

  useEffect(() => {
    if (canvasTool === "compare" || !cutoutUrl || !originalUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const [origImg, cutImg] = await Promise.all([
          loadHtmlImage(originalUrl),
          loadHtmlImage(cutoutUrl),
        ]);
        if (cancelled) return;
        origImgRef.current = origImg;
        const c = editCanvasRef.current;
        if (!c) return;
        c.width = cutImg.naturalWidth || cutImg.width;
        c.height = cutImg.naturalHeight || cutImg.height;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(cutImg, 0, 0, c.width, c.height);
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canvasTool, cutoutUrl, originalUrl]);

  const handleSelectFile = useCallback((file: File) => {
    setOriginalUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setCutoutUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setSourceFile(file);
    setBackdropMode("transparent");
    setCanvasTool("compare");
    historyStackRef.current = [];
    setUndoCount(0);
    setProgress(0);
    setStatusText("");
  }, []);

  const handleResetAll = () => {
    if (originalUrl) URL.revokeObjectURL(originalUrl);
    if (cutoutUrl) URL.revokeObjectURL(cutoutUrl);
    setOriginalUrl(null);
    setCutoutUrl(null);
    setSourceFile(null);
    setImageUrlInput("");
    setCanvasTool("compare");
    historyStackRef.current = [];
    setUndoCount(0);
    setProgress(0);
    setStatusText("");
  };

  const handleLoadFromUrl = async () => {
    if (!imageUrlInput.trim()) {
      toast.warning(isVi ? "Vui lòng nhập đường dẫn ảnh!" : "Please enter an image URL!");
      return;
    }
    setIsLoadingUrl(true);
    try {
      const file = await fetchImageFileFromUrl(imageUrlInput);
      handleSelectFile(file);
      toast.success(isVi ? "Đã tải ảnh từ đường dẫn!" : "Image loaded from URL!");
    } catch (err: any) {
      toast.error(
        isVi
          ? `Không thể tải ảnh từ URL (${err?.message || "CORS/Network"}).`
          : `Failed to load image (${err?.message || "CORS/Network"}).`
      );
    } finally {
      setIsLoadingUrl(false);
    }
  };

  useFilePaste({
    acceptedExtensions: SUPPORTED_IMAGE_EXTENSIONS,
    onFilesPasted: (files) => {
      if (files[0]) handleSelectFile(files[0]);
    },
    lang,
  });

  const { isDragging, dropzoneProps } = useDropzone({
    acceptedExtensions: SUPPORTED_IMAGE_EXTENSIONS,
    onFilesDropped: (files) => {
      if (files[0]) handleSelectFile(files[0]);
    },
    lang,
  });

  const handleRemoveBg = async () => {
    if (!sourceFile || !originalUrl) return;
    setIsProcessing(true);
    setProgress(5);
    setStatusText(
      isVi
        ? "Đang tải mô hình AI tách nền (lần đầu mất vài giây)..."
        : "Loading AI segmentation model..."
    );

    try {
      const { removeBackground } = await import("@imgly/background-removal");
      const rawBlob = await removeBackground(sourceFile, {
        model: modelQuality,
        output: { format: "image/png", quality: 1 },
        progress: (key: string, current: number, total: number) => {
          if (total > 0) {
            const pct = Math.min(92, Math.max(5, Math.round((current / total) * 92)));
            setProgress(pct);
          }
          if (key.includes("fetch")) {
            setStatusText(
              isVi
                ? "Đang tải mô hình AI tách nền (sẽ được cache cho các lần sau)..."
                : "Downloading AI model (cached for future runs)..."
            );
          } else if (key.includes("compute")) {
            setStatusText(
              isVi
                ? "Đang phân tách chủ thể và xóa nền..."
                : "Segmenting subject & removing background..."
            );
          }
        },
      });

      setProgress(95);
      setStatusText(
        isVi ? "Đang khôi phục các chi tiết trùng màu nền..." : "Refining same-color interior details..."
      );

      const { blob: refinedBlob } = await refineCutoutBlob(originalUrl, rawBlob);

      const nextUrl = URL.createObjectURL(refinedBlob);
      setCutoutUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setSplitPos(50);
      setCanvasTool("compare");
      historyStackRef.current = [];
      setUndoCount(0);
      setProgress(100);
      toast.success(isVi ? "Đã xóa nền ảnh thành công!" : "Background removed successfully!");
    } catch (err: any) {
      console.error("Background removal error:", err);
      toast.error(
        err?.message ||
          (isVi ? "Lỗi trong quá trình tách nền ảnh AI!" : "AI background removal failed!")
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // ─── Interactive Restore / Erase Brush Handlers ────────────────────────────
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = editCanvasRef.current;
    if (!c) return null;
    const rect = c.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const scaleX = c.width / rect.width;
    const scaleY = c.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      radius: (brushSize / 2) * ((scaleX + scaleY) / 2),
    };
  };

  const applyBrushDot = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    mode: "restore" | "erase"
  ) => {
    ctx.save();
    if (mode === "erase") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,1)";
      ctx.fill();
    } else if (origImgRef.current) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(origImgRef.current, 0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    ctx.restore();
  };

  const handleBrushDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (canvasTool === "compare") return;
    const c = editCanvasRef.current;
    const ctx = c?.getContext("2d", { willReadFrequently: true });
    const pt = getCanvasPoint(e);
    if (!c || !ctx || !pt) return;

    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    historyStackRef.current.push(ctx.getImageData(0, 0, c.width, c.height));
    if (historyStackRef.current.length > 15) historyStackRef.current.shift();
    setUndoCount(historyStackRef.current.length);

    isDrawingRef.current = true;
    lastBrushPtRef.current = { x: pt.x, y: pt.y };
    applyBrushDot(ctx, pt.x, pt.y, pt.radius, canvasTool);
  };

  const handleBrushMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || canvasTool === "compare") return;
    const c = editCanvasRef.current;
    const ctx = c?.getContext("2d", { willReadFrequently: true });
    const pt = getCanvasPoint(e);
    if (!c || !ctx || !pt) return;

    const prev = lastBrushPtRef.current || { x: pt.x, y: pt.y };
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    const step = Math.max(2, pt.radius * 0.25);
    const steps = Math.max(1, Math.ceil(dist / step));

    for (let i = 1; i <= steps; i++) {
      const ix = prev.x + ((pt.x - prev.x) * i) / steps;
      const iy = prev.y + ((pt.y - prev.y) * i) / steps;
      applyBrushDot(ctx, ix, iy, pt.radius, canvasTool);
    }
    lastBrushPtRef.current = { x: pt.x, y: pt.y };
  };

  const commitBrushCanvasToCutout = async () => {
    const c = editCanvasRef.current;
    if (!c) return;
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
    if (!blob) return;
    const nextUrl = URL.createObjectURL(blob);
    setCutoutUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
  };

  const handleBrushUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastBrushPtRef.current = null;
    void commitBrushCanvasToCutout();
  };

  const handleUndoBrush = () => {
    const c = editCanvasRef.current;
    const ctx = c?.getContext("2d", { willReadFrequently: true });
    const snap = historyStackRef.current.pop();
    setUndoCount(historyStackRef.current.length);
    if (c && ctx && snap) {
      ctx.putImageData(snap, 0, 0);
      void commitBrushCanvasToCutout();
    }
  };

  // ─── Composite & Export ────────────────────────────────────────────────────
  const buildCompositeCanvas = async (format: "png" | "webp" | "jpg"): Promise<HTMLCanvasElement> => {
    if (!cutoutUrl) throw new Error("No cutout image");
    const fgImg = await loadHtmlImage(cutoutUrl);
    const w = fgImg.naturalWidth || fgImg.width;
    const h = fgImg.naturalHeight || fgImg.height;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context error");

    if (backdropMode === "solid") {
      ctx.fillStyle = solidColor;
      ctx.fillRect(0, 0, w, h);
    } else if (backdropMode === "gradient") {
      const preset = GRADIENT_PRESETS.find((g) => g.id === gradientId) || GRADIENT_PRESETS[0];
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, preset.stops[0]);
      grad.addColorStop(1, preset.stops[1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (backdropMode === "image" && bgPhotoUrl) {
      const bgImg = await loadHtmlImage(bgPhotoUrl);
      const scale = Math.max(w / bgImg.width, h / bgImg.height);
      const dw = bgImg.width * scale;
      const dh = bgImg.height * scale;
      ctx.drawImage(bgImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else if (format === "jpg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }

    ctx.drawImage(fgImg, 0, 0, w, h);
    return canvas;
  };

  const handleDownload = async (format: "png" | "webp" | "jpg") => {
    setIsDownloadMenuOpen(false);
    try {
      const canvas = await buildCompositeCanvas(format);
      const mime =
        format === "webp" ? "image/webp" : format === "jpg" ? "image/jpeg" : "image/png";
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, mime, 0.96));
      if (!blob) throw new Error("Export failed");
      const url = URL.createObjectURL(blob);
      const baseName = (sourceFile?.name || "image").replace(/\.[^.]+$/, "");
      const a = document.createElement("a");
      a.href = url;
      a.download = `${baseName}_nobg.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(isVi ? `Đã tải ảnh ${format.toUpperCase()}!` : `Downloaded ${format.toUpperCase()}!`);
    } catch (err: any) {
      toast.error(err?.message || "Export failed");
    }
  };

  const handleCopyImage = async () => {
    try {
      const canvas = await buildCompositeCanvas("png");
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
      if (!blob) throw new Error("Copy failed");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopiedImg(true);
      toast.success(isVi ? "Đã sao chép ảnh vào clipboard!" : "Cutout image copied!");
      setTimeout(() => setCopiedImg(false), 1800);
    } catch {
      toast.error(isVi ? "Trình duyệt chặn sao chép ảnh trực tiếp. Hãy dùng nút Tải xuống." : "Clipboard image copy blocked.");
    }
  };

  const updateSplitFromClientX = (clientX: number) => {
    const rect = compareBoxRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setSplitPos(pct);
  };

  const activeGradient = GRADIENT_PRESETS.find((g) => g.id === gradientId) || GRADIENT_PRESETS[0];

  const backdropStyle: React.CSSProperties =
    backdropMode === "solid"
      ? { backgroundColor: solidColor }
      : backdropMode === "gradient"
      ? { background: `linear-gradient(135deg, ${activeGradient.stops[0]}, ${activeGradient.stops[1]})` }
      : backdropMode === "image" && bgPhotoUrl
      ? { backgroundImage: `url(${bgPhotoUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
      : {
          backgroundImage: "repeating-conic-gradient(#cbd5e1 0% 25%, #f8fafc 0% 50%)",
          backgroundSize: "18px 18px",
        };

  const stage: "upload" | "ready" | "done" = !originalUrl
    ? "upload"
    : !cutoutUrl
    ? "ready"
    : "done";

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-[#0B0F1A]">
      {/* Header */}
      <div className="bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800/80 px-4 py-3 md:px-6 md:py-4 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
        <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
          <div className="flex-shrink-0 h-8 w-8 md:h-10 md:w-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-600/20">
            <Eraser className="h-4 w-4 md:h-5 md:w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {isVi ? "Xóa Nền Ảnh AI (Remove Background)" : "AI Background Remover"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
              {isVi
                ? "Tách nền thông minh ngay trên trình duyệt như remove.bg — tự vá chi tiết trùng màu nền, cọ tinh chỉnh & xuất PNG trong suốt."
                : "Client-side AI background removal like remove.bg — auto interior hole restore, touch-up brush & transparent PNG export."}
            </p>
          </div>
        </div>

        {stage !== "upload" && (
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleResetAll}
              disabled={isProcessing}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{isVi ? "Tách ảnh mới" : "New Image"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={SUPPORTED_IMAGE_ACCEPT}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleSelectFile(f);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6">
        {/* ═══ STAGE 1: CHƯA CÓ ẢNH — TRÀN FULL WIDTH MAIN CONTENT ═══ */}
        {stage === "upload" && (
          <div className="w-full space-y-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
              <div
                {...dropzoneProps}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-10 sm:p-16 min-h-[340px] flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                  isDragging
                    ? "border-teal-500 bg-teal-50/70 dark:bg-teal-950/30"
                    : "border-slate-300 dark:border-slate-700 hover:border-teal-400 bg-slate-50/60 dark:bg-[#0B0F1A]/60"
                }`}
              >
                <div className="h-14 w-14 rounded-2xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-4">
                  <Upload className="h-7 w-7" />
                </div>
                <p className="text-base font-bold text-slate-800 dark:text-slate-100">
                  {isVi ? "Chọn ảnh, kéo thả hoặc bấm Ctrl+V để dán" : "Select image, drag & drop or press Ctrl+V"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  PNG, JPG, JPEG, WebP, BMP, AVIF — {isVi ? "Xử lý AI 100% riêng tư trên máy bạn" : "100% private local AI"}
                </p>
              </div>

              <div className="relative flex items-center">
                <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                <span className="px-3 text-[11px] font-semibold text-slate-400 uppercase">
                  {isVi ? "Hoặc nạp từ Link Ảnh (URL)" : "Or load from Image URL"}
                </span>
                <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void handleLoadFromUrl();
                    }}
                    placeholder="https://example.com/portrait.jpg"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F1A] text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleLoadFromUrl()}
                  disabled={isLoadingUrl}
                  className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors flex-shrink-0"
                >
                  {isLoadingUrl ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  <span>{isVi ? "Tải ảnh" : "Load"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ═══ STAGE 2: ĐÃ NẠP ẢNH — CHỈ HIỂN THỊ ẢNH GỐC + BƯỚC CHỌN MODEL & XÓA NỀN ═══ */}
        {stage === "ready" && originalUrl && (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-teal-500" />
                  <span>{sourceFile?.name || (isVi ? "Ảnh đã chọn" : "Selected Image")}</span>
                </span>
                <button
                  type="button"
                  onClick={handleResetAll}
                  disabled={isProcessing}
                  className="text-xs font-semibold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{isVi ? "Chọn ảnh khác" : "Change"}</span>
                </button>
              </div>

              <div className="w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center p-3">
                <img
                  src={originalUrl}
                  alt="Original Preview"
                  className="max-h-[520px] w-auto object-contain rounded-lg"
                />
              </div>

              {isProcessing && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-teal-600 dark:text-teal-400 font-semibold flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {statusText}
                    </span>
                    <span className="font-mono font-bold text-slate-500">{progress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-teal-600 transition-all duration-200"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
              <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-teal-500" />
                <span>{isVi ? "Chọn chế độ tách nền AI" : "Select AI Segmentation Mode"}</span>
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setModelQuality("isnet_quint8")}
                  disabled={isProcessing}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    modelQuality === "isnet_quint8"
                      ? "bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-700 dark:text-teal-300 ring-2 ring-teal-500/20"
                      : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-bold">{isVi ? "Nhanh & Nhẹ" : "Fast & Light"}</div>
                  <div className="text-[11px] opacity-75 mt-1">
                    {isVi ? "Tải mô hình nhanh, phù hợp ảnh nền tương phản rõ" : "Faster model for high-contrast scenes"}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setModelQuality("isnet")}
                  disabled={isProcessing}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    modelQuality === "isnet"
                      ? "bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-700 dark:text-teal-300 ring-2 ring-teal-500/20"
                      : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-bold">{isVi ? "Sắc nét (Khuyên dùng)" : "Full Precision (Recommended)"}</div>
                  <div className="text-[11px] opacity-75 mt-1">
                    {isVi ? "Giữ chi tiết trùng màu nền & viền mượt nhất" : "Best edge accuracy & same-color retention"}
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleRemoveBg()}
                disabled={isProcessing}
                className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-md shadow-teal-600/20"
              >
                {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                <span>{isProcessing ? (isVi ? "Đang tách nền AI..." : "Removing background...") : isVi ? "Xóa Nền Ngay" : "Remove Background"}</span>
              </button>
            </div>
          </div>
        )}

        {/* ═══ STAGE 3: ĐÃ XỬ LÝ XONG — SO SÁNH / CỌ TINH CHỈNH + NỀN + DROPDOWN TẢI XUỐNG ═══ */}
        {stage === "done" && originalUrl && cutoutUrl && (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Compare Slider OR Restore/Erase Touch-up Canvas */}
            <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3">
              {/* Compact Tool Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setCanvasTool("compare")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      canvasTool === "compare"
                        ? "bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    <SplitSquareHorizontal className="h-3.5 w-3.5" />
                    <span>{isVi ? "So sánh" : "Compare"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCanvasTool("restore")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      canvasTool === "restore"
                        ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    <Paintbrush className="h-3.5 w-3.5" />
                    <span>{isVi ? "Khôi phục" : "Restore"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCanvasTool("erase")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      canvasTool === "erase"
                        ? "bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    <span>{isVi ? "Xóa thêm" : "Erase"}</span>
                  </button>
                </div>

                {canvasTool !== "compare" && (
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-semibold">
                      {isVi ? `Cỡ cọ: ${brushSize}px` : `Size: ${brushSize}px`}
                    </span>
                    <input
                      type="range"
                      min={8}
                      max={80}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="w-24 accent-teal-600"
                    />
                    <button
                      type="button"
                      onClick={handleUndoBrush}
                      disabled={undoCount === 0}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      <span>{isVi ? "Hoàn tác" : "Undo"}</span>
                    </button>
                  </div>
                )}
              </div>

              {canvasTool === "compare" ? (
                <div
                  ref={compareBoxRef}
                  onPointerDown={(e) => {
                    setIsDraggingSplit(true);
                    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                    updateSplitFromClientX(e.clientX);
                  }}
                  onPointerMove={(e) => {
                    if (isDraggingSplit) updateSplitFromClientX(e.clientX);
                  }}
                  onPointerUp={() => setIsDraggingSplit(false)}
                  onPointerCancel={() => setIsDraggingSplit(false)}
                  className="relative w-full rounded-xl overflow-hidden select-none touch-none cursor-ew-resize border border-slate-200 dark:border-slate-800 flex items-center justify-center bg-slate-100 dark:bg-slate-900"
                >
                  <div className="relative w-full flex items-center justify-center" style={backdropStyle}>
                    <img
                      src={cutoutUrl}
                      alt="Background Removed"
                      className="max-h-[520px] w-full object-contain block pointer-events-none"
                    />
                  </div>

                  <div
                    className="absolute inset-0 flex items-center justify-center pointer-events-none"
                    style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                  >
                    <img
                      src={originalUrl}
                      alt="Original"
                      className="max-h-[520px] w-full object-contain block"
                    />
                  </div>

                  <div
                    className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.6)] pointer-events-none"
                    style={{ left: `${splitPos}%` }}
                  >
                    <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-9 w-9 rounded-full bg-white text-slate-800 shadow-lg border border-slate-200 flex items-center justify-center text-xs font-black">
                      ⇄
                    </div>
                  </div>

                  <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-bold uppercase pointer-events-none">
                    {isVi ? "Ảnh gốc" : "Before"}
                  </span>
                  <span className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-teal-600/90 text-white text-[10px] font-bold uppercase pointer-events-none">
                    {isVi ? "Đã xóa nền" : "After"}
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div
                    className="relative w-full rounded-xl overflow-hidden border-2 border-teal-500/70 flex items-center justify-center"
                    style={backdropStyle}
                  >
                    <canvas
                      ref={editCanvasRef}
                      onPointerDown={handleBrushDown}
                      onPointerMove={handleBrushMove}
                      onPointerUp={handleBrushUp}
                      onPointerCancel={handleBrushUp}
                      className="max-h-[520px] max-w-full w-auto h-auto block touch-none select-none cursor-crosshair"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 text-center">
                    {canvasTool === "restore"
                      ? isVi
                        ? "Tô lên vùng bị AI xóa lẹm để khôi phục lại chi tiết từ ảnh gốc."
                        : "Paint over areas eaten by AI to restore pixels from the original image."
                      : isVi
                      ? "Tô lên vùng nền còn sót lại để xóa trong suốt."
                      : "Paint over remaining background areas to erase them."}
                  </p>
                </div>
              )}
            </div>

            {/* Right: Backdrop Replacer + Compact Download Dropdown */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-teal-500" />
                  <span>{isVi ? "Tùy chọn nền ảnh" : "Background Backdrop"}</span>
                </span>

                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ["transparent", "Trong suốt", "Transparent"],
                      ["solid", "Màu đơn", "Solid"],
                      ["gradient", "Gradient", "Gradient"],
                      ["image", "Ảnh nền", "Photo"],
                    ] as Array<[BackdropMode, string, string]>
                  ).map(([m, vi, en]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setBackdropMode(m)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border cursor-pointer transition-all ${
                        backdropMode === m
                          ? "bg-teal-600 text-white border-teal-600"
                          : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {isVi ? vi : en}
                    </button>
                  ))}
                </div>

                {backdropMode === "solid" && (
                  <div className="flex flex-wrap items-center gap-2">
                    {SOLID_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setSolidColor(hex)}
                        className={`h-8 w-8 rounded-lg border-2 cursor-pointer transition-transform ${
                          solidColor === hex ? "border-teal-500 scale-110" : "border-slate-300 dark:border-slate-700"
                        }`}
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                    <input
                      type="color"
                      value={solidColor}
                      onChange={(e) => setSolidColor(e.target.value)}
                      className="h-8 w-10 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer bg-transparent"
                      title={isVi ? "Chọn màu tùy ý" : "Pick custom color"}
                    />
                  </div>
                )}

                {backdropMode === "gradient" && (
                  <div className="grid grid-cols-3 gap-2">
                    {GRADIENT_PRESETS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGradientId(g.id)}
                        className={`h-10 rounded-xl border-2 text-[11px] font-bold text-white shadow-xs cursor-pointer transition-transform ${
                          gradientId === g.id ? "border-teal-500 scale-[1.03]" : "border-transparent"
                        }`}
                        style={{ background: `linear-gradient(135deg, ${g.stops[0]}, ${g.stops[1]})` }}
                      >
                        <span className="drop-shadow-xs">{g.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {backdropMode === "image" && (
                  <div>
                    <input
                      ref={bgPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setBgPhotoUrl((prev) => {
                            if (prev) URL.revokeObjectURL(prev);
                            return URL.createObjectURL(f);
                          });
                        }
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => bgPhotoInputRef.current?.click()}
                      className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{bgPhotoUrl ? (isVi ? "Đổi ảnh nền khác" : "Change Backdrop Photo") : isVi ? "Tải ảnh nền muốn ghép" : "Upload Backdrop Photo"}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Compact Download Dropdown + Copy */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
                <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400">
                  {isVi ? "Tải xuống & Sao chép" : "Download & Copy"}
                </span>

                <div className="flex items-center gap-2">
                  {/* Unified Download Dropdown */}
                  <div ref={downloadMenuRef} className="relative flex-1">
                    <button
                      type="button"
                      onClick={() => setIsDownloadMenuOpen((v) => !v)}
                      className="w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
                    >
                      <Download className="h-4 w-4" />
                      <span>{isVi ? "Tải xuống ảnh" : "Download Image"}</span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${isDownloadMenuOpen ? "rotate-180" : ""}`}
                      />
                    </button>

                    {isDownloadMenuOpen && (
                      <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-30">
                        <button
                          type="button"
                          onClick={() => void handleDownload("png")}
                          className="w-full px-3.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-bold text-slate-800 dark:text-slate-100">PNG</span>
                          <span className="text-[11px] text-slate-400">
                            {isVi ? "Nền trong suốt, chất lượng gốc" : "Transparent, lossless"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownload("webp")}
                          className="w-full px-3.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-bold text-slate-800 dark:text-slate-100">WebP</span>
                          <span className="text-[11px] text-slate-400">
                            {isVi ? "Nền trong suốt, dung lượng nhẹ" : "Transparent, compact"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownload("jpg")}
                          className="w-full px-3.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-bold text-slate-800 dark:text-slate-100">JPG</span>
                          <span className="text-[11px] text-slate-400">
                            {isVi ? "Nền đặc, tương thích mọi nơi" : "Solid backdrop, universal"}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyImage()}
                    className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer flex-shrink-0"
                  >
                    {copiedImg ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedImg ? (isVi ? "Đã chép" : "Copied") : isVi ? "Chép" : "Copy"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
