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
} from "lucide-react";

const OCR_LANGUAGES = [
  { code: "vie+eng", labelVi: "Tiếng Việt + Tiếng Anh (Khuyên dùng)", labelEn: "Vietnamese + English (Recommended)" },
  { code: "vie", labelVi: "Tiếng Việt", labelEn: "Vietnamese" },
  { code: "eng", labelVi: "Tiếng Anh", labelEn: "English" },
  { code: "jpn", labelVi: "Tiếng Nhật (日本語)", labelEn: "Japanese (日本語)" },
  { code: "kor", labelVi: "Tiếng Hàn (한국어)", labelEn: "Korean (한국어)" },
  { code: "chi_sim", labelVi: "Tiếng Trung Giản Thể (简体中文)", labelEn: "Chinese Simplified (简体中文)" },
];

/**
 * Normalizes any browser-decodable image (PNG, JPG, WebP, AVIF, BMP, GIF, SVG)
 * into a clean PNG Blob for Tesseract, with optional contrast enhancement & upscaling.
 */
async function prepareImageForOcr(file: File, enhanceContrast: boolean): Promise<Blob> {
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
    // Upscale tiny screenshots for much better OCR accuracy; cap huge photos at 2400px
    let scale = 1;
    if (Math.max(natW, natH) < 900) scale = Math.min(2, 1200 / Math.max(natW, natH));
    else if (Math.max(natW, natH) > 2400) scale = 2400 / Math.max(natW, natH);

    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return file;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    if (enhanceContrast) {
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const contrast = 1.35;
      const intercept = 128 * (1 - contrast);
      for (let i = 0; i < d.length; i += 4) {
        const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const v = Math.max(0, Math.min(255, gray * contrast + intercept));
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    return blob || file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ImageToText() {
  const { lang } = useI18n();
  const isVi = lang === "vi";

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);

  const [ocrLang, setOcrLang] = useState("vie+eng");
  const [enhanceContrast, setEnhanceContrast] = useState(false);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");
  const [extractedText, setExtractedText] = useState("");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = useCallback(
    (file: File) => {
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
      setImageFile(file);
      setConfidence(null);
      toast.info(
        isVi ? `Đã nạp ảnh: ${file.name} — bấm "Nhận Diện Chữ" để quét.` : `Loaded: ${file.name} — click Recognize Text.`
      );
    },
    [isVi]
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

  const handleRunOcr = async () => {
    if (!imageFile) {
      toast.warning(isVi ? "Vui lòng chọn, dán hoặc nhập link ảnh trước!" : "Please load an image first!");
      return;
    }
    setIsRecognizing(true);
    setProgress(5);
    setStatusText(isVi ? "Đang chuẩn bị ảnh..." : "Preparing image...");

    try {
      const preparedBlob = await prepareImageForOcr(imageFile, enhanceContrast);
      setStatusText(isVi ? "Đang khởi tạo bộ nhận diện OCR..." : "Initializing OCR engine...");

      const Tesseract = await import("tesseract.js");
      const result = await Tesseract.recognize(preparedBlob, ocrLang, {
        logger: (m: { status?: string; progress?: number }) => {
          if (typeof m.progress === "number") {
            setProgress(Math.max(5, Math.round(m.progress * 100)));
          }
          if (m.status) {
            const labelMap: Record<string, [string, string]> = {
              "loading tesseract core": ["Đang tải nhân OCR...", "Loading OCR core..."],
              "initializing tesseract": ["Đang khởi tạo...", "Initializing..."],
              "loading language traineddata": ["Đang tải dữ liệu ngôn ngữ...", "Loading language data..."],
              "initializing api": ["Đang chuẩn bị bộ phân tích...", "Preparing recognizer..."],
              "recognizing text": ["Đang nhận diện chữ trong ảnh...", "Recognizing text..."],
            };
            const mapped = labelMap[m.status];
            setStatusText(mapped ? (isVi ? mapped[0] : mapped[1]) : m.status);
          }
        },
      });

      const text = (result.data.text || "").trim();
      setExtractedText(text);
      setConfidence(typeof result.data.confidence === "number" ? Math.round(result.data.confidence) : null);
      setProgress(100);
      if (text) {
        toast.success(isVi ? "Đã nhận diện văn bản thành công!" : "Text extracted successfully!");
      } else {
        toast.info(
          isVi
            ? "Không phát hiện thấy chữ trong ảnh. Hãy thử bật 'Tăng độ nét' hoặc đổi ngôn ngữ."
            : "No text detected. Try enabling Contrast Enhancement or changing language."
        );
      }
    } catch (err: any) {
      toast.error(err?.message || (isVi ? "Lỗi trong quá trình nhận diện chữ!" : "OCR recognition failed!"));
    } finally {
      setIsRecognizing(false);
    }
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
                ? "Trích xuất chữ từ ảnh upload, ảnh sao chép (Ctrl+V) hoặc link ảnh bên ngoài (PNG, JPG, WebP, BMP, GIF, AVIF, SVG)."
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
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3">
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

            {/* Dropzone / Preview */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-teal-500" />
                  <span>{isVi ? "Ảnh nguồn (Upload / Kéo thả / Ctrl+V)" : "Source Image (Upload / Drop / Ctrl+V)"}</span>
                </span>
                {imageFile && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="text-xs font-semibold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isVi ? "Xóa ảnh" : "Clear"}</span>
                  </button>
                )}
              </div>

              <div
                {...dropzoneProps}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-xl transition-all cursor-pointer overflow-hidden flex flex-col items-center justify-center ${
                  previewUrl ? "p-3 min-h-[260px]" : "p-8 min-h-[260px]"
                } ${
                  isDragging
                    ? "border-teal-500 bg-teal-50/70 dark:bg-teal-950/30"
                    : "border-slate-300 dark:border-slate-700 hover:border-teal-400 bg-slate-50/60 dark:bg-[#0B0F1A]/60"
                }`}
              >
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
                {previewUrl ? (
                  <div className="w-full flex flex-col items-center gap-2">
                    <img
                      src={previewUrl}
                      alt="OCR Source"
                      className="max-h-[380px] w-auto object-contain rounded-lg shadow-xs"
                    />
                    <span className="text-[11px] font-mono text-slate-400">
                      {imageFile?.name} ({((imageFile?.size || 0) / 1024).toFixed(1)} KB) — {isVi ? "Bấm để đổi ảnh khác" : "Click to replace"}
                    </span>
                  </div>
                ) : (
                  <div className="text-center space-y-2">
                    <Upload className="h-10 w-10 text-teal-500 mx-auto" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      {isVi ? "Chọn ảnh, kéo thả hoặc bấm Ctrl+V để dán" : "Select image, drag & drop or press Ctrl+V"}
                    </p>
                    <p className="text-xs text-slate-400">
                      PNG, JPG, JPEG, WebP, BMP, GIF, AVIF, SVG
                    </p>
                  </div>
                )}
              </div>

              {/* OCR Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                    <Languages className="h-3.5 w-3.5 text-teal-500" />
                    <span>{isVi ? "Ngôn ngữ nhận diện" : "Recognition Language"}</span>
                  </label>
                  <select
                    value={ocrLang}
                    onChange={(e) => setOcrLang(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F1A] text-slate-800 dark:text-slate-100 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                  >
                    {OCR_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {isVi ? l.labelVi : l.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 self-end pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enhanceContrast}
                    onChange={(e) => setEnhanceContrast(e.target.checked)}
                    className="rounded text-teal-600"
                  />
                  <span>{isVi ? "Tăng độ nét & tương phản (ảnh mờ/chụp giấy)" : "Enhance contrast (blurry/document photos)"}</span>
                </label>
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
                <span>{isRecognizing ? (isVi ? "Đang nhận diện..." : "Recognizing...") : isVi ? "Nhận Diện Chữ Ngay" : "Extract Text Now"}</span>
              </button>
            </div>
          </div>

          {/* RIGHT: Extracted Text Result */}
          <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col min-h-[460px] lg:min-h-[600px]">
            <div className="p-3.5 sm:p-4 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50 dark:bg-[#0B0F1A]/50 rounded-t-2xl">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold uppercase text-teal-600 dark:text-teal-400">
                  {isVi ? "Văn bản nhận diện được" : "Extracted Text"}
                </span>
                {confidence !== null && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold">
                    {isVi ? `Độ tin cậy: ${confidence}%` : `Confidence: ${confidence}%`}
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
