import React, { useState, useRef, useCallback, useEffect } from "react";
import { toast } from "react-toastify";
import { useI18n } from "../utils/i18n";
import { useDropzone, useFilePaste } from "../utils/filePasteHelper";
import {
  SUPPORTED_IMAGE_ACCEPT,
  SUPPORTED_IMAGE_EXTENSIONS,
  fetchImageFileFromUrl,
} from "../utils/imageSourceHelper";
import {
  CropRect,
  extractOcrLinesFromBlocks,
  filterOcrLines,
  normalizeOcrCodeConfusions,
  prepareImageForGemini,
  prepareImageForOcr,
} from "../utils/ocrProcessor";
import {
  ScanText,
  Upload,
  Link2,
  Copy,
  Check,
  Download,
  Trash2,
  Loader2,
  Sparkles,
  Image as ImageIcon,
  RotateCcw,
  Languages,
  Crop,
  X,
} from "lucide-react";

const OCR_LANGUAGES = [
  { code: "vie+eng", labelVi: "Tiếng Việt + Tiếng Anh (Khuyên dùng)", labelEn: "Vietnamese + English (Recommended)" },
  { code: "vie", labelVi: "Tiếng Việt", labelEn: "Vietnamese" },
  { code: "eng", labelVi: "Tiếng Anh", labelEn: "English" },
  { code: "jpn", labelVi: "Tiếng Nhật (日本語)", labelEn: "Japanese (日本語)" },
  { code: "kor", labelVi: "Tiếng Hàn (한국어)", labelEn: "Korean (한국어)" },
  { code: "chi_sim", labelVi: "Tiếng Trung Giản Thể (简体中文)", labelEn: "Chinese Simplified (简体中文)" },
];

export default function ImageToText() {
  const { lang } = useI18n();
  const isVi = lang === "vi";

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);

  const [ocrLang, setOcrLang] = useState("vie+eng");

  // Optional crop region selection (normalized 0..1)
  const [cropMode, setCropMode] = useState(false);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  // OCR execution & result
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");
  const [extractedText, setExtractedText] = useState("");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [usedEngine, setUsedEngine] = useState<"gemini" | "tesseract" | null>(null);
  const [usedModel, setUsedModel] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const runIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const executeOcr = useCallback(
    async (targetFile: File, targetLang: string, targetCrop: CropRect | null) => {
      const currentRun = ++runIdRef.current;
      const validCrop =
        targetCrop && targetCrop.w >= 0.03 && targetCrop.h >= 0.03 ? targetCrop : null;

      setIsRecognizing(true);
      setProgress(15);
      setUsedEngine(null);
      setUsedModel(null);
      setStatusText(isVi ? "Đang nhận diện bằng Gemini Vision AI..." : "Recognizing with Gemini Vision AI...");

      // 1. Primary Engine: Gemini Vision via /api/ocr (fast, ~99% accuracy, 0 KB client model)
      try {
        const { imageBase64, mimeType } = await prepareImageForGemini(targetFile, validCrop);
        if (runIdRef.current !== currentRun) return;
        setProgress(45);

        const resp = await fetch("/api/ocr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64, mimeType, language: targetLang }),
        });

        if (resp.ok) {
          const data: { text?: string; model?: string; engine?: string } = await resp.json();
          if (runIdRef.current !== currentRun) return;
          const aiText = (data.text || "").trim();
          setExtractedText(aiText);
          setConfidence(null);
          setUsedEngine("gemini");
          setUsedModel(data.model || null);
          setProgress(100);
          setIsRecognizing(false);
          if (aiText) {
            toast.success(isVi ? "Đã nhận diện văn bản thành công!" : "Text extracted successfully!");
          } else {
            toast.info(isVi ? "Không phát hiện thấy chữ trong ảnh này." : "No text detected in this image.");
          }
          return;
        }
      } catch {
        // Network offline or API unavailable -> fall through seamlessly to local Tesseract
      }

      if (runIdRef.current !== currentRun) return;

      // 2. Automatic Offline Fallback: Local Tesseract.js
      setProgress(10);
      setStatusText(
        isVi
          ? "Chuyển sang chế độ OCR offline (Tesseract)..."
          : "Falling back to offline OCR (Tesseract)..."
      );

      let worker: any = null;
      try {
        const prepared = await prepareImageForOcr(targetFile, {
          crop: validCrop,
          enhanceContrast: false,
          autoInvertDark: true,
        });
        if (runIdRef.current !== currentRun) return;

        setStatusText(isVi ? "Đang khởi tạo bộ nhận diện OCR offline..." : "Initializing offline OCR...");

        const Tesseract = await import("tesseract.js");
        worker = await Tesseract.createWorker(targetLang, Tesseract.OEM.LSTM_ONLY, {
          logger: (m: { status?: string; progress?: number }) => {
            if (runIdRef.current !== currentRun) return;
            if (typeof m.progress === "number") {
              setProgress(Math.max(10, Math.round(m.progress * 100)));
            }
            if (m.status) {
              const labelMap: Record<string, [string, string]> = {
                "loading tesseract core": ["Đang tải nhân OCR offline...", "Loading offline OCR core..."],
                "initializing tesseract": ["Đang khởi tạo...", "Initializing..."],
                "loading language traineddata": ["Đang tải dữ liệu ngôn ngữ...", "Loading language data..."],
                "initializing api": ["Đang chuẩn bị bộ phân tích...", "Preparing recognizer..."],
                "recognizing text": ["Đang nhận diện chữ (offline)...", "Recognizing text (offline)..."],
              };
              const mapped = labelMap[m.status];
              setStatusText(mapped ? (isVi ? mapped[0] : mapped[1]) : m.status);
            }
          },
        });

        await worker.setParameters({
          tessedit_pageseg_mode: prepared.isDarkBg ? Tesseract.PSM.SPARSE_TEXT : Tesseract.PSM.AUTO,
          preserve_interword_spaces: "1",
          user_defined_dpi: "300",
        });

        const result = await worker.recognize(prepared.blob, {}, { blocks: true });
        if (runIdRef.current !== currentRun) return;

        const lines = extractOcrLinesFromBlocks(result.data.blocks);
        let finalText = (result.data.text || "").trim();
        let finalConf: number | null =
          typeof result.data.confidence === "number" ? Math.round(result.data.confidence) : null;

        if (lines.length > 0) {
          const filtered = filterOcrLines(lines, 38);
          if (filtered.text) {
            finalText = filtered.text;
            finalConf = filtered.avgConfidence > 0 ? filtered.avgConfidence : finalConf;
          }
        }

        finalText = normalizeOcrCodeConfusions(finalText, prepared.detectedQrText);

        setExtractedText(finalText);
        setConfidence(finalConf);
        setUsedEngine("tesseract");
        setProgress(100);

        if (finalText) {
          toast.success(isVi ? "Đã nhận diện văn bản (chế độ Offline)!" : "Text extracted (Offline mode)!");
        } else {
          toast.info(
            isVi
              ? "Không phát hiện thấy chữ rõ ràng trong ảnh này."
              : "No clear text detected in this image."
          );
        }
      } catch (err: any) {
        if (runIdRef.current === currentRun) {
          toast.error(err?.message || (isVi ? "Lỗi trong quá trình nhận diện chữ!" : "OCR recognition failed!"));
        }
      } finally {
        if (worker) {
          try {
            await worker.terminate();
          } catch {
            // ignore
          }
        }
        if (runIdRef.current === currentRun) {
          setIsRecognizing(false);
        }
      }
    },
    [isVi]
  );

  const handleSelectFile = useCallback(
    (file: File) => {
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
      setImageFile(file);
      setCropRect(null);
      setCropMode(false);
      setConfidence(null);
      // Instant OCR immediately on upload / paste / drop / URL load
      void executeOcr(file, ocrLang, null);
    },
    [executeOcr, ocrLang]
  );

  const handleLoadFromUrl = async () => {
    if (!imageUrlInput.trim()) {
      toast.warning(isVi ? "Vui lòng nhập đường dẫn ảnh!" : "Please enter an image URL!");
      return;
    }
    setIsLoadingUrl(true);
    try {
      const file = await fetchImageFileFromUrl(imageUrlInput);
      handleSelectFile(file);
    } catch (err: any) {
      toast.error(
        isVi
          ? `Không thể tải ảnh từ đường dẫn này (${err?.message || "CORS/Network"}).`
          : `Failed to load external image (${err?.message || "CORS/Network"}).`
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

  const getNormalizedPoint = (clientX: number, clientY: number) => {
    const el = imgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handleCropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode) return;
    e.stopPropagation();
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setDragStart(pt);
    setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handleCropPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode || !dragStart) return;
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;
    setCropRect({
      x: Math.min(dragStart.x, pt.x),
      y: Math.min(dragStart.y, pt.y),
      w: Math.abs(pt.x - dragStart.x),
      h: Math.abs(pt.y - dragStart.y),
    });
  };

  const handleCropPointerUp = () => {
    if (!dragStart) return;
    setDragStart(null);
    if (cropRect && (cropRect.w < 0.03 || cropRect.h < 0.03)) {
      setCropRect(null);
    } else if (cropRect && imageFile) {
      setCropMode(false);
      void executeOcr(imageFile, ocrLang, cropRect);
    }
  };

  const handleRunOcr = async () => {
    if (!imageFile) {
      toast.warning(isVi ? "Vui lòng chọn, dán hoặc nhập link ảnh trước!" : "Please load an image first!");
      return;
    }
    await executeOcr(imageFile, ocrLang, cropRect);
  };

  const handleCopy = async () => {
    if (!extractedText) return;
    await navigator.clipboard.writeText(extractedText);
    setCopied(true);
    toast.success(isVi ? "Đã sao chép văn bản!" : "Text copied!");
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadTxt = () => {
    if (!extractedText) return;
    const blob = new Blob([extractedText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ocr_text_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setImageFile(null);
    setCropRect(null);
    setCropMode(false);
    setExtractedText("");
    setConfidence(null);
    setProgress(0);
    setStatusText("");
  };

  const charCount = extractedText.length;
  const wordCount = extractedText.trim() ? extractedText.trim().split(/\s+/).length : 0;
  const lineCount = extractedText ? extractedText.split("\n").length : 0;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-[#0B0F1A]">
      {/* Header */}
      <div className="bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800/80 px-4 py-3 md:px-6 md:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-shrink-0">
        <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
          <div className="flex-shrink-0 h-8 w-8 md:h-10 md:w-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-600/20">
            <ScanText className="h-4 w-4 md:h-5 md:w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {isVi ? "Nhận Diện Chữ Từ Ảnh (OCR)" : "Image to Text (OCR)"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
              {isVi
                ? "Trích xuất chữ từ ảnh tải lên, ảnh sao chép (Ctrl+V) hoặc link ảnh bên ngoài (PNG, JPG, WebP, BMP, GIF, AVIF, SVG)."
                : "Extract text from uploaded, clipboard-pasted (Ctrl+V), or external URL images (PNG, JPG, WebP, BMP, GIF, AVIF, SVG)."}
            </p>
          </div>
        </div>
      </div>

      {/* Body — Full Width */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Image Input & Controls */}
          <div className="lg:col-span-6 space-y-4">
            {/* External Image URL Bar */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-2.5">
              <label className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 text-teal-500" />
                <span>{isVi ? "Tải từ Link Ảnh bên ngoài (URL)" : "Load from External Image URL"}</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleLoadFromUrl();
                  }}
                  placeholder="https://example.com/document-photo.jpg"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F1A] text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                />
                <button
                  type="button"
                  onClick={() => void handleLoadFromUrl()}
                  disabled={isLoadingUrl}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors flex-shrink-0"
                >
                  {isLoadingUrl ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  <span>{isVi ? "Tải ảnh" : "Load"}</span>
                </button>
              </div>
            </div>

            {/* Source Image Card */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-teal-500" />
                  <span>{isVi ? "Ảnh nguồn" : "Source Image"}</span>
                </span>
                {imageFile && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCropMode((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 border cursor-pointer transition-all ${
                        cropMode
                          ? "bg-teal-600 text-white border-teal-600"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-500"
                      }`}
                    >
                      <Crop className="h-3.5 w-3.5" />
                      <span>{cropMode ? (isVi ? "Đang khoanh vùng" : "Cropping") : isVi ? "Khoanh vùng chữ" : "Crop Region"}</span>
                    </button>
                    {cropRect && (
                      <button
                        type="button"
                        onClick={() => setCropRect(null)}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        <span>{isVi ? "Bỏ vùng chọn" : "Clear crop"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleClear}
                      className="text-xs font-semibold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isVi ? "Xóa" : "Clear"}</span>
                    </button>
                  </div>
                )}
              </div>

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

              {!previewUrl ? (
                <div
                  {...dropzoneProps}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 min-h-[280px] flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                    isDragging
                      ? "border-teal-500 bg-teal-50/70 dark:bg-teal-950/30"
                      : "border-slate-300 dark:border-slate-700 hover:border-teal-400 bg-slate-50/60 dark:bg-[#0B0F1A]/60"
                  }`}
                >
                  <Upload className="h-10 w-10 text-teal-500 mb-2.5" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {isVi ? "Chọn ảnh, kéo thả hoặc bấm Ctrl+V để dán" : "Select image, drag & drop or press Ctrl+V"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    PNG, JPG, JPEG, WebP, BMP, GIF, AVIF, SVG
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div
                    {...(cropMode ? {} : dropzoneProps)}
                    className={`relative border-2 border-dashed rounded-xl p-3 flex items-center justify-center bg-slate-100/70 dark:bg-[#0B0F1A]/70 overflow-hidden ${
                      cropMode
                        ? "border-teal-500 cursor-crosshair select-none touch-none"
                        : "border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    <div
                      className="relative inline-block max-w-full"
                      onPointerDown={handleCropPointerDown}
                      onPointerMove={handleCropPointerMove}
                      onPointerUp={handleCropPointerUp}
                      onPointerCancel={handleCropPointerUp}
                    >
                      <img
                        ref={imgRef}
                        src={previewUrl}
                        alt="OCR Source"
                        draggable={false}
                        className="max-h-[400px] w-auto object-contain rounded-lg block select-none"
                      />
                      {cropRect && cropRect.w > 0.01 && cropRect.h > 0.01 && (
                        <div
                          className="absolute border-2 border-teal-400 bg-teal-500/15 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)] pointer-events-none"
                          style={{
                            left: `${cropRect.x * 100}%`,
                            top: `${cropRect.y * 100}%`,
                            width: `${cropRect.w * 100}%`,
                            height: `${cropRect.h * 100}%`,
                          }}
                        />
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 text-center">
                    {cropMode
                      ? isVi
                        ? "Kéo chuột / ngón tay trên ảnh để khoanh vùng chữ cần đọc."
                        : "Drag across the image to select the text region."
                      : `${imageFile?.name} (${((imageFile?.size || 0) / 1024).toFixed(1)} KB)`}
                  </p>
                </div>
              )}

              {/* Language selector */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                  <Languages className="h-3.5 w-3.5 text-teal-500" />
                  <span>{isVi ? "Ngôn ngữ nhận diện" : "Recognition Language"}</span>
                </label>
                <select
                  value={ocrLang}
                  onChange={(e) => {
                    const nextLang = e.target.value;
                    setOcrLang(nextLang);
                    if (imageFile) void executeOcr(imageFile, nextLang, cropRect);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F1A] text-slate-800 dark:text-slate-100 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                >
                  {OCR_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {isVi ? l.labelVi : l.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Progress Bar */}
              {isRecognizing && (
                <div className="space-y-1.5">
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

              {/* Run Button */}
              <button
                type="button"
                onClick={() => void handleRunOcr()}
                disabled={!imageFile || isRecognizing}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-md shadow-teal-600/20"
              >
                {isRecognizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                <span>
                  {isRecognizing
                    ? isVi
                      ? "Đang nhận diện..."
                      : "Recognizing..."
                    : cropRect
                    ? isVi
                      ? "Nhận Diện Vùng Đã Chọn"
                      : "Extract Selected Region"
                    : isVi
                    ? "Nhận Diện Chữ Ngay"
                    : "Extract Text Now"}
                </span>
              </button>
            </div>
          </div>

          {/* RIGHT: Extracted Text Result */}
          <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col min-h-[480px] lg:min-h-[620px]">
            <div className="p-3.5 sm:p-4 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50 dark:bg-[#0B0F1A]/50 rounded-t-2xl">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold uppercase text-teal-600 dark:text-teal-400">
                  {isVi ? "Văn bản nhận diện được" : "Extracted Text"}
                </span>
                {usedEngine === "gemini" && (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-mono font-bold">
                    {usedModel ? `AI · ${usedModel}` : "Gemini Vision AI"}
                  </span>
                )}
                {usedEngine === "tesseract" && confidence !== null && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold">
                    {isVi ? `Offline OCR: ${confidence}%` : `Offline OCR: ${confidence}%`}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  disabled={!extractedText}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? (isVi ? "Đã chép" : "Copied") : isVi ? "Sao chép" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  disabled={!extractedText}
                  className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.TXT</span>
                </button>
                {extractedText && (
                  <button
                    type="button"
                    onClick={() => setExtractedText("")}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title={isVi ? "Xóa kết quả" : "Clear result"}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <textarea
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              placeholder={
                isVi
                  ? "Kết quả nhận diện chữ sẽ hiển thị tại đây. Bạn có thể chỉnh sửa trực tiếp, sao chép hoặc tải xuống file .txt..."
                  : "Extracted text will appear here. You can edit directly, copy, or download as .txt..."
              }
              className="flex-1 w-full p-4 bg-transparent text-slate-800 dark:text-slate-100 text-sm leading-relaxed resize-none focus:outline-none font-sans"
            />

            <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800/60 bg-slate-50/70 dark:bg-[#0B0F1A]/60 rounded-b-2xl flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>
                {charCount.toLocaleString()} {isVi ? "ký tự" : "chars"} · {wordCount.toLocaleString()} {isVi ? "từ" : "words"}
              </span>
              <span>
                {lineCount.toLocaleString()} {isVi ? "dòng" : "lines"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
