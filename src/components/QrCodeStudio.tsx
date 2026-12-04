import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { toast } from "react-toastify";
import { useI18n } from "../utils/i18n";
import { useDropzone, useFilePaste } from "../utils/filePasteHelper";
import { decodeQrFromImageElement, decodeRgbaMultiPass } from "../utils/qrDecoder";
import {
  QrContentType,
  QrPayloadInput,
  VIET_BANKS,
  buildQrPayload,
  parseScannedQr,
  ParsedScanResult,
} from "../utils/qrPayload";
import {
  DEFAULT_QR_STYLE,
  QR_LOGO_PRESETS,
  QR_PRESETS,
  QrCornerDotStyle,
  QrCornerSquareStyle,
  QrDotStyle,
  QrEccLevel,
  QrFontFamily,
  QrFrameStyle,
  QrStyleConfig,
  QrTextAlign,
  QrTextPosition,
  renderQrToCanvas,
  renderQrToSvg,
} from "../utils/qrRenderer";
import {
  QrCode,
  ScanLine,
  Link2,
  Type,
  Wifi,
  Landmark,
  Contact,
  Mail,
  Phone,
  MessageSquare,
  Download,
  Copy,
  Check,
  Upload,
  Trash2,
  Camera,
  CameraOff,
  SwitchCamera,
  Sparkles,
  Palette,
  Shapes,
  Image as ImageIcon,
  Frame,
  SlidersHorizontal,
  ExternalLink,
  RotateCcw,
  History,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from "lucide-react";

const INITIAL_INPUT: QrPayloadInput = {
  type: "url",
  url: "https://example.com",
  text: "",
  wifi: { ssid: "", password: "", encryption: "WPA", hidden: false },
  vietqr: { bankBin: "970436", accountNo: "", amount: "", memo: "" },
  vcard: {
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    org: "",
    title: "",
    website: "",
    address: "",
  },
  email: { to: "", subject: "", body: "" },
  phone: "",
  sms: { phone: "", message: "" },
};

const CONTENT_TYPES: Array<{
  id: QrContentType;
  labelVi: string;
  labelEn: string;
  icon: any;
}> = [
  { id: "url", labelVi: "Website / URL", labelEn: "URL", icon: Link2 },
  { id: "vietqr", labelVi: "VietQR Ngân hàng", labelEn: "VietQR Bank", icon: Landmark },
  { id: "wifi", labelVi: "Wi-Fi", labelEn: "Wi-Fi", icon: Wifi },
  { id: "text", labelVi: "Văn bản", labelEn: "Text", icon: Type },
  { id: "vcard", labelVi: "Danh thiếp", labelEn: "vCard", icon: Contact },
  { id: "email", labelVi: "Email", labelEn: "Email", icon: Mail },
  { id: "phone", labelVi: "Điện thoại", labelEn: "Phone", icon: Phone },
  { id: "sms", labelVi: "Tin nhắn SMS", labelEn: "SMS", icon: MessageSquare },
];

type DesignTab = "presets" | "shapes" | "colors" | "logo" | "frame" | "advanced";

export default function QrCodeStudio() {
  const { lang } = useI18n();
  const isVi = lang === "vi";

  const [mode, setMode] = useState<"generate" | "scan">("generate");
  const [input, setInput] = useState<QrPayloadInput>(INITIAL_INPUT);
  const [style, setStyle] = useState<QrStyleConfig>(DEFAULT_QR_STYLE);
  const [designTab, setDesignTab] = useState<DesignTab>("presets");
  const [exportSize, setExportSize] = useState<512 | 1024 | 2048>(1024);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [scanResult, setScanResult] = useState<ParsedScanResult | null>(null);
  const [scanHistory, setScanHistory] = useState<Array<{ id: string; time: string; parsed: ParsedScanResult }>>([]);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanRafRef = useRef<number>(0);
  const scanFileInputRef = useRef<HTMLInputElement>(null);

  const payload = useMemo(() => buildQrPayload(input), [input]);
  const effectivePayload = payload || "https://example.com";

  // Live render QR preview
  useEffect(() => {
    if (mode !== "generate") return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    void renderQrToCanvas(canvas, effectivePayload, style, 640).catch((err) => {
      if (!cancelled) console.error("QR render error:", err);
    });
    return () => {
      cancelled = true;
    };
  }, [effectivePayload, style, mode]);

  const updateStyle = (patch: Partial<QrStyleConfig>) => {
    setStyle((prev) => ({ ...prev, ...patch }));
  };

  // Logo upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl) {
        updateStyle({ logoDataUrl: dataUrl, ecc: "H" });
        toast.success(isVi ? "Đã chèn logo vào giữa mã QR (tự bật ECC mức H)!" : "Logo added (ECC set to H for reliability)!");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Export PNG / WebP
  const handleExportRaster = async (format: "png" | "webp") => {
    try {
      const offscreen = document.createElement("canvas");
      await renderQrToCanvas(offscreen, effectivePayload, style, exportSize);
      const mime = format === "webp" ? "image/webp" : "image/png";
      const blob = await new Promise<Blob | null>((res) => offscreen.toBlob(res, mime, 0.96));
      if (!blob) throw new Error("Blob export failed");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `qrcode_${input.type}_${exportSize}px.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(isVi ? `Đã tải mã QR (${format.toUpperCase()} ${exportSize}px)!` : `Downloaded QR (${format.toUpperCase()} ${exportSize}px)!`);
    } catch (err: any) {
      toast.error(err?.message || "Export failed");
    }
  };

  // Export SVG
  const handleExportSvg = () => {
    try {
      const svg = renderQrToSvg(effectivePayload, style, exportSize);
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `qrcode_${input.type}.svg`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(isVi ? "Đã tải mã QR định dạng vector SVG!" : "Downloaded vector SVG QR code!");
    } catch (err: any) {
      toast.error(err?.message || "SVG export failed");
    }
  };

  // Copy QR image to clipboard
  const handleCopyImage = async () => {
    try {
      const offscreen = document.createElement("canvas");
      await renderQrToCanvas(offscreen, effectivePayload, style, exportSize);
      const blob = await new Promise<Blob | null>((res) => offscreen.toBlob(res, "image/png"));
      if (!blob) throw new Error("Failed to create PNG blob");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopiedImg(true);
      toast.success(isVi ? "Đã sao chép ảnh QR vào clipboard!" : "QR image copied to clipboard!");
      setTimeout(() => setCopiedImg(false), 2000);
    } catch {
      toast.error(isVi ? "Trình duyệt không hỗ trợ sao chép ảnh trực tiếp. Hãy dùng nút tải PNG." : "Browser blocked image copy. Please download PNG.");
    }
  };

  // ─── Scanner Logic ───
  const stopCamera = useCallback(() => {
    cancelAnimationFrame(scanRafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  useEffect(() => {
    if (mode !== "scan") stopCamera();
  }, [mode, stopCamera]);

  const recordScan = useCallback(
    (rawText: string) => {
      const parsed = parseScannedQr(rawText);
      setScanResult(parsed);
      setScanHistory((prev) => {
        if (prev[0]?.parsed.raw === parsed.raw) return prev;
        const entry = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          time: new Date().toLocaleTimeString(),
          parsed,
        };
        return [entry, ...prev].slice(0, 15);
      });
      toast.success(isVi ? "Đã quét mã QR thành công!" : "QR code scanned successfully!");
    },
    [isVi]
  );

  const startCamera = useCallback(
    async (facing: "environment" | "user" = facingMode) => {
      stopCamera();
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          isVi
            ? "Trình duyệt không hỗ trợ Camera (cần HTTPS hoặc localhost)."
            : "Camera API is unavailable (requires HTTPS or localhost)."
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);

        requestAnimationFrame(() => {
          const video = videoRef.current;
          if (!video) return;
          video.srcObject = stream;
          void video.play();

          const BarcodeDetectorCtor = (window as any).BarcodeDetector;
          const detector = BarcodeDetectorCtor
            ? new BarcodeDetectorCtor({ formats: ["qr_code"] })
            : null;

          const tick = async () => {
            if (!streamRef.current || !videoRef.current) return;
            const v = videoRef.current;
            if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
              try {
                if (detector) {
                  const codes = await detector.detect(v);
                  if (codes.length > 0 && codes[0].rawValue) {
                    recordScan(codes[0].rawValue);
                    stopCamera();
                    return;
                  }
                } else {
                  const sc = scanCanvasRef.current;
                  if (sc) {
                    sc.width = v.videoWidth;
                    sc.height = v.videoHeight;
                    const sctx = sc.getContext("2d", { willReadFrequently: true });
                    if (sctx) {
                      sctx.drawImage(v, 0, 0, sc.width, sc.height);
                      const imgData = sctx.getImageData(0, 0, sc.width, sc.height);
                      const foundData = decodeRgbaMultiPass(imgData.data, imgData.width, imgData.height);
                      if (foundData) {
                        recordScan(foundData);
                        stopCamera();
                        return;
                      }
                    }
                  }
                }
              } catch {
                // continue scanning next frame
              }
            }
            scanRafRef.current = requestAnimationFrame(() => {
              void tick();
            });
          };
          scanRafRef.current = requestAnimationFrame(() => {
            void tick();
          });
        });
      } catch (err: any) {
        setCameraError(
          err?.message ||
            (isVi ? "Không thể truy cập camera. Hãy cấp quyền camera cho trình duyệt." : "Unable to access camera.")
        );
      }
    },
    [facingMode, isVi, recordScan, stopCamera]
  );

  // Decode QR from an uploaded/dropped/pasted image file (multi-pass: BarcodeDetector + jsQR + dark neon/diamond support)
  const decodeQrFromFile = useCallback(
    async (file: File) => {
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = () => reject(new Error("Image load error"));
          i.src = url;
        });

        const decoded = await decodeQrFromImageElement(img);
        if (decoded) {
          recordScan(decoded);
        } else {
          toast.warning(
            isVi
              ? "Không tìm thấy mã QR hợp lệ trong ảnh này!"
              : "No valid QR code found in this image!"
          );
        }
      } catch (err: any) {
        toast.error(err?.message || (isVi ? "Lỗi đọc ảnh!" : "Failed to read image!"));
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    [isVi, recordScan]
  );

  useFilePaste({
    acceptedExtensions: [".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif"],
    enabled: mode === "scan",
    onFilesPasted: (files) => {
      if (files[0]) void decodeQrFromFile(files[0]);
    },
    lang,
  });

  const { isDragging: isDraggingScan, dropzoneProps: scanDropProps } = useDropzone({
    acceptedExtensions: [".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif"],
    onFilesDropped: (files) => {
      if (files[0]) void decodeQrFromFile(files[0]);
    },
    lang,
  });

  const inputCls =
    "w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B0F1A] text-slate-800 dark:text-slate-100 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 transition-all";
  const labelCls = "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1";

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-[#0B0F1A]">
      {/* Header */}
      <div className="bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800/80 px-4 py-3 md:px-6 md:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-shrink-0">
        <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
          <div className="flex-shrink-0 h-8 w-8 md:h-10 md:w-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-600/20">
            <QrCode className="h-4 w-4 md:h-5 md:w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {isVi ? "QR Code Studio (Tạo & Quét)" : "QR Code Studio (Generator & Scanner)"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
              {isVi
                ? "Tạo mã QR tùy biến sâu (chấm, góc, gradient, logo, khung, VietQR) & quét QR từ Camera/Ảnh."
                : "Deeply customizable QR generator (dots, corners, gradients, logo, frames, VietQR) & Camera/Image scanner."}
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex bg-slate-100 dark:bg-[#0B0F1A] p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start sm:self-center flex-shrink-0">
          <button
            type="button"
            onClick={() => setMode("generate")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              mode === "generate"
                ? "bg-white dark:bg-[#111827] text-sky-600 dark:text-sky-400 shadow-xs"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>{isVi ? "Tạo Mã QR" : "Generate"}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("scan")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              mode === "scan"
                ? "bg-white dark:bg-[#111827] text-emerald-600 dark:text-emerald-400 shadow-xs"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span>{isVi ? "Quét Mã QR" : "Scanner"}</span>
          </button>
        </div>
      </div>

      {/* Main Content — Full Width */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6">
        {mode === "generate" ? (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT: Content + Customization Controls */}
            <div className="lg:col-span-7 space-y-5 min-w-0">
              {/* 1. Content Type Pills + Form */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400">
                    1. {isVi ? "Nội dung mã QR" : "QR Content"}
                  </span>
                  {payload && (
                    <span className="text-[10px] font-mono text-slate-400">
                      {payload.length} {isVi ? "ký tự" : "chars"}
                    </span>
                  )}
                </div>

                {/* Type selector (single-row swipeable on mobile, wrap on desktop) */}
                <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 pb-0.5">
                  {CONTENT_TYPES.map((ct) => {
                    const Icon = ct.icon;
                    const active = input.type === ct.id;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={() => setInput((prev) => ({ ...prev, type: ct.id }))}
                        className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                          active
                            ? "bg-sky-600 text-white border-sky-600 shadow-xs"
                            : "bg-slate-50 dark:bg-[#0B0F1A] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-sky-400"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{isVi ? ct.labelVi : ct.labelEn}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Dynamic Content Form */}
                <div className="pt-1">
                  {input.type === "url" && (
                    <div>
                      <label className={labelCls}>{isVi ? "Đường dẫn Website (URL)" : "Website URL"}</label>
                      <input
                        type="url"
                        value={input.url}
                        onChange={(e) => setInput((p) => ({ ...p, url: e.target.value }))}
                        placeholder="https://your-website.com"
                        className={inputCls}
                      />
                    </div>
                  )}

                  {input.type === "text" && (
                    <div>
                      <label className={labelCls}>{isVi ? "Nội dung văn bản tự do" : "Plain Text"}</label>
                      <textarea
                        rows={3}
                        value={input.text}
                        onChange={(e) => setInput((p) => ({ ...p, text: e.target.value }))}
                        placeholder={isVi ? "Nhập văn bản bất kỳ..." : "Type any text..."}
                        className={`${inputCls} resize-y`}
                      />
                    </div>
                  )}

                  {input.type === "wifi" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>{isVi ? "Tên mạng Wi-Fi (SSID)" : "Network Name (SSID)"}</label>
                        <input
                          type="text"
                          value={input.wifi.ssid}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, wifi: { ...p.wifi, ssid: e.target.value } }))
                          }
                          placeholder="MyHomeWiFi"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Mật khẩu" : "Password"}</label>
                        <input
                          type="text"
                          value={input.wifi.password}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, wifi: { ...p.wifi, password: e.target.value } }))
                          }
                          placeholder="••••••••"
                          disabled={input.wifi.encryption === "nopass"}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Bảo mật" : "Security"}</label>
                        <select
                          value={input.wifi.encryption}
                          onChange={(e) =>
                            setInput((p) => ({
                              ...p,
                              wifi: { ...p.wifi, encryption: e.target.value as "WPA" | "WEP" | "nopass" },
                            }))
                          }
                          className={inputCls}
                        >
                          <option value="WPA">WPA / WPA2 / WPA3</option>
                          <option value="WEP">WEP</option>
                          <option value="nopass">{isVi ? "Không mật khẩu" : "No password"}</option>
                        </select>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 self-end pb-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={input.wifi.hidden}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, wifi: { ...p.wifi, hidden: e.target.checked } }))
                          }
                          className="rounded border-slate-300 text-sky-600"
                        />
                        <span>{isVi ? "Mạng ẩn (Hidden SSID)" : "Hidden Network"}</span>
                      </label>
                    </div>
                  )}

                  {input.type === "vietqr" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>{isVi ? "Ngân hàng (NAPAS 247)" : "Bank (NAPAS 247)"}</label>
                        <select
                          value={input.vietqr.bankBin}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vietqr: { ...p.vietqr, bankBin: e.target.value } }))
                          }
                          className={inputCls}
                        >
                          {VIET_BANKS.map((b) => (
                            <option key={b.bin} value={b.bin}>
                              {b.shortName} — {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Số tài khoản" : "Account Number"}</label>
                        <input
                          type="text"
                          value={input.vietqr.accountNo}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vietqr: { ...p.vietqr, accountNo: e.target.value } }))
                          }
                          placeholder="0123456789"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Số tiền VND (tùy chọn)" : "Amount VND (optional)"}</label>
                        <input
                          type="number"
                          value={input.vietqr.amount}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vietqr: { ...p.vietqr, amount: e.target.value } }))
                          }
                          placeholder="500000"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Nội dung chuyển khoản (tùy chọn)" : "Transfer Memo (optional)"}</label>
                        <input
                          type="text"
                          value={input.vietqr.memo}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vietqr: { ...p.vietqr, memo: e.target.value } }))
                          }
                          placeholder={isVi ? "Thanh toan don hang" : "Payment memo"}
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}

                  {input.type === "vcard" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>{isVi ? "Tên" : "First Name"}</label>
                        <input
                          type="text"
                          value={input.vcard.firstName}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vcard: { ...p.vcard, firstName: e.target.value } }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Họ" : "Last Name"}</label>
                        <input
                          type="text"
                          value={input.vcard.lastName}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vcard: { ...p.vcard, lastName: e.target.value } }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Số điện thoại" : "Phone"}</label>
                        <input
                          type="tel"
                          value={input.vcard.phone}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vcard: { ...p.vcard, phone: e.target.value } }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Email</label>
                        <input
                          type="email"
                          value={input.vcard.email}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vcard: { ...p.vcard, email: e.target.value } }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Công ty / Tổ chức" : "Organization"}</label>
                        <input
                          type="text"
                          value={input.vcard.org}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vcard: { ...p.vcard, org: e.target.value } }))
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Chức vụ" : "Job Title"}</label>
                        <input
                          type="text"
                          value={input.vcard.title}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, vcard: { ...p.vcard, title: e.target.value } }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}

                  {input.type === "email" && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>{isVi ? "Email người nhận" : "Recipient Email"}</label>
                          <input
                            type="email"
                            value={input.email.to}
                            onChange={(e) =>
                              setInput((p) => ({ ...p, email: { ...p.email, to: e.target.value } }))
                            }
                            placeholder="hello@example.com"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>{isVi ? "Tiêu đề" : "Subject"}</label>
                          <input
                            type="text"
                            value={input.email.subject}
                            onChange={(e) =>
                              setInput((p) => ({ ...p, email: { ...p.email, subject: e.target.value } }))
                            }
                            className={inputCls}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Nội dung" : "Body"}</label>
                        <textarea
                          rows={2}
                          value={input.email.body}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, email: { ...p.email, body: e.target.value } }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}

                  {input.type === "phone" && (
                    <div>
                      <label className={labelCls}>{isVi ? "Số điện thoại" : "Phone Number"}</label>
                      <input
                        type="tel"
                        value={input.phone}
                        onChange={(e) => setInput((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="+84 912 345 678"
                        className={inputCls}
                      />
                    </div>
                  )}

                  {input.type === "sms" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>{isVi ? "Số điện thoại" : "Phone Number"}</label>
                        <input
                          type="tel"
                          value={input.sms.phone}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, sms: { ...p.sms, phone: e.target.value } }))
                          }
                          placeholder="+84 912 345 678"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isVi ? "Nội dung tin nhắn" : "Message"}</label>
                        <input
                          type="text"
                          value={input.sms.message}
                          onChange={(e) =>
                            setInput((p) => ({ ...p, sms: { ...p.sms, message: e.target.value } }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 2. Deep Styling Customization (qr.me-grade) */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400">
                    2. {isVi ? "Tùy biến thiết kế (Style)" : "Design Customization"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStyle(DEFAULT_QR_STYLE)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-sky-600 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{isVi ? "Mặc định" : "Reset"}</span>
                  </button>
                </div>

                {/* Design Sub-tabs */}
                <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-3">
                  {(
                    [
                      { id: "presets", vi: "Mẫu nhanh", en: "Presets", icon: Sparkles },
                      { id: "shapes", vi: "Chấm & Góc", en: "Shapes", icon: Shapes },
                      { id: "colors", vi: "Màu & Gradient", en: "Colors", icon: Palette },
                      { id: "logo", vi: "Logo", en: "Logo", icon: ImageIcon },
                      { id: "frame", vi: "Khung & Nhãn", en: "Frame", icon: Frame },
                      { id: "advanced", vi: "Kỹ thuật", en: "Advanced", icon: SlidersHorizontal },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDesignTab(tab.id)}
                        className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          designTab === tab.id
                            ? "bg-indigo-600 text-white shadow-xs"
                            : "bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{isVi ? tab.vi : tab.en}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Presets */}
                {designTab === "presets" && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {QR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateStyle(preset.config)}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500 bg-slate-50/60 dark:bg-[#0B0F1A]/60 flex items-center gap-2.5 text-left transition-all cursor-pointer group"
                      >
                        <div
                          className="h-8 w-8 rounded-lg flex-shrink-0 shadow-xs group-hover:scale-105 transition-transform"
                          style={{ background: preset.previewGradient }}
                        />
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-tight">
                          {isVi ? preset.nameVi : preset.nameEn}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Shapes */}
                {designTab === "shapes" && (
                  <div className="space-y-4">
                    <div>
                      <label className={labelCls}>{isVi ? "Kiểu điểm ảnh (Dot Pattern)" : "Dot Pattern"}</label>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {(
                          [
                            ["square", "Vuông", "Square"],
                            ["rounded", "Bo góc", "Rounded"],
                            ["dots", "Chấm tròn", "Dots"],
                            ["classy", "Classy", "Classy"],
                            ["classy-rounded", "Mềm mại", "Smooth"],
                            ["diamond", "Kim cương", "Diamond"],
                          ] as Array<[QrDotStyle, string, string]>
                        ).map(([id, vi, en]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateStyle({ dotStyle: id })}
                            className={`px-2 py-2 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                              style.dotStyle === id
                                ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 text-indigo-700 dark:text-indigo-300"
                                : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                            }`}
                          >
                            {isVi ? vi : en}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={labelCls}>{isVi ? "Viền góc định vị (Corner Frame)" : "Corner Square"}</label>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              ["square", "Vuông", "Square"],
                              ["extra-rounded", "Bo tròn", "Rounded"],
                              ["dot", "Hình tròn", "Circle"],
                            ] as Array<[QrCornerSquareStyle, string, string]>
                          ).map(([id, vi, en]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => updateStyle({ cornerSquareStyle: id })}
                              className={`px-2 py-2 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                                style.cornerSquareStyle === id
                                  ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 text-indigo-700 dark:text-indigo-300"
                                  : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                              }`}
                            >
                              {isVi ? vi : en}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className={labelCls}>{isVi ? "Tâm góc định vị (Corner Dot)" : "Corner Center Dot"}</label>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              ["square", "Vuông", "Square"],
                              ["rounded", "Bo góc", "Rounded"],
                              ["dot", "Tròn", "Dot"],
                            ] as Array<[QrCornerDotStyle, string, string]>
                          ).map(([id, vi, en]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => updateStyle({ cornerDotStyle: id })}
                              className={`px-2 py-2 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                                style.cornerDotStyle === id
                                  ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 text-indigo-700 dark:text-indigo-300"
                                  : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                              }`}
                            >
                              {isVi ? vi : en}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Colors & Gradient */}
                {designTab === "colors" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={style.useGradient}
                          onChange={(e) => updateStyle({ useGradient: e.target.checked })}
                          className="rounded text-indigo-600"
                        />
                        <span>{isVi ? "Dùng màu chuyển sắc (Gradient)" : "Use Gradient"}</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={style.transparentBg}
                          onChange={(e) => updateStyle({ transparentBg: e.target.checked })}
                          className="rounded text-indigo-600"
                        />
                        <span>{isVi ? "Nền trong suốt (Transparent)" : "Transparent Background"}</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={style.customCornerColors}
                          onChange={(e) => updateStyle({ customCornerColors: e.target.checked })}
                          className="rounded text-indigo-600"
                        />
                        <span>{isVi ? "Màu góc riêng" : "Custom Corner Colors"}</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>
                          {style.useGradient ? (isVi ? "Màu bắt đầu" : "Gradient Start") : isVi ? "Màu mã QR" : "QR Color"}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={style.fgColor}
                            onChange={(e) => updateStyle({ fgColor: e.target.value })}
                            className="h-9 w-11 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                          />
                          <input
                            type="text"
                            value={style.fgColor}
                            onChange={(e) => updateStyle({ fgColor: e.target.value })}
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      </div>

                      {style.useGradient && (
                        <div>
                          <label className={labelCls}>{isVi ? "Màu kết thúc" : "Gradient End"}</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={style.fgColorEnd}
                              onChange={(e) => updateStyle({ fgColorEnd: e.target.value })}
                              className="h-9 w-11 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                            />
                            <input
                              type="text"
                              value={style.fgColorEnd}
                              onChange={(e) => updateStyle({ fgColorEnd: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </div>
                        </div>
                      )}

                      {!style.transparentBg && (
                        <div>
                          <label className={labelCls}>{isVi ? "Màu nền" : "Background"}</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={style.bgColor}
                              onChange={(e) => updateStyle({ bgColor: e.target.value })}
                              className="h-9 w-11 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                            />
                            <input
                              type="text"
                              value={style.bgColor}
                              onChange={(e) => updateStyle({ bgColor: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {style.useGradient && (
                      <div>
                        <label className={labelCls}>
                          {isVi ? `Góc chuyển sắc: ${style.gradientAngle}°` : `Gradient Angle: ${style.gradientAngle}°`}
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={style.gradientAngle}
                          onChange={(e) => updateStyle({ gradientAngle: Number(e.target.value) })}
                          className="w-full accent-indigo-600"
                        />
                      </div>
                    )}

                    {style.customCornerColors && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className={labelCls}>{isVi ? "Màu viền góc" : "Corner Frame Color"}</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={style.cornerSquareColor}
                              onChange={(e) => updateStyle({ cornerSquareColor: e.target.value })}
                              className="h-9 w-11 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                            />
                            <input
                              type="text"
                              value={style.cornerSquareColor}
                              onChange={(e) => updateStyle({ cornerSquareColor: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </div>
                        </div>
                        <div>
                          <label className={labelCls}>{isVi ? "Màu tâm góc" : "Corner Dot Color"}</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={style.cornerDotColor}
                              onChange={(e) => updateStyle({ cornerDotColor: e.target.value })}
                              className="h-9 w-11 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                            />
                            <input
                              type="text"
                              value={style.cornerDotColor}
                              onChange={(e) => updateStyle({ cornerDotColor: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Logo */}
                {designTab === "logo" && (
                  <div className="space-y-4">
                    {/* Social Media Vector Logos */}
                    <div>
                      <label className={labelCls}>
                        {isVi ? "Logo Mạng xã hội phổ biến" : "Popular Social Media Logos"}
                      </label>
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                        {QR_LOGO_PRESETS.filter((p) => p.category === "social").map((preset) => {
                          const active = style.logoDataUrl === preset.dataUrl;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => updateStyle({ logoDataUrl: preset.dataUrl, ecc: "H" })}
                              title={isVi ? preset.labelVi : preset.labelEn}
                              className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                                active
                                  ? "border-sky-500 bg-sky-50 dark:bg-sky-950/50 ring-2 ring-sky-500/30"
                                  : "border-slate-200 dark:border-slate-800 hover:border-sky-400"
                              }`}
                            >
                              <img src={preset.dataUrl} alt={preset.labelEn} className="h-7 w-7 rounded-md" />
                              <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-full">
                                {isVi ? preset.labelVi : preset.labelEn}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Utility Vector Logos */}
                    <div>
                      <label className={labelCls}>
                        {isVi ? "Icon Tiện ích khác" : "Utility Icons"}
                      </label>
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                        {QR_LOGO_PRESETS.filter((p) => p.category === "utility").map((preset) => {
                          const active = style.logoDataUrl === preset.dataUrl;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => updateStyle({ logoDataUrl: preset.dataUrl, ecc: "H" })}
                              title={isVi ? preset.labelVi : preset.labelEn}
                              className={`p-1.5 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                                active
                                  ? "border-sky-500 bg-sky-50 dark:bg-sky-950/50 ring-2 ring-sky-500/30"
                                  : "border-slate-200 dark:border-slate-800 hover:border-sky-400"
                              }`}
                            >
                              <img src={preset.dataUrl} alt={preset.labelEn} className="h-7 w-7 rounded-md" />
                              <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-full">
                                {isVi ? preset.labelVi : preset.labelEn}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{isVi ? "Tải ảnh Logo riêng" : "Upload Custom Logo"}</span>
                      </button>
                      {style.logoDataUrl && (
                        <button
                          type="button"
                          onClick={() => updateStyle({ logoDataUrl: null })}
                          className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{isVi ? "Gỡ logo" : "Remove Logo"}</span>
                        </button>
                      )}
                    </div>

                    {style.logoDataUrl && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        <div>
                          <label className={labelCls}>
                            {isVi
                              ? `Kích thước logo: ${Math.round(style.logoSizeRatio * 100)}%`
                              : `Logo Size: ${Math.round(style.logoSizeRatio * 100)}%`}
                          </label>
                          <input
                            type="range"
                            min={16}
                            max={30}
                            value={Math.round(style.logoSizeRatio * 100)}
                            onChange={(e) => updateStyle({ logoSizeRatio: Number(e.target.value) / 100 })}
                            className="w-full accent-sky-600"
                          />
                        </div>
                        <div>
                          <label className={labelCls}>{isVi ? "Khung bo logo" : "Logo Shape"}</label>
                          <div className="grid grid-cols-2 gap-2">
                            {(["rounded", "circle"] as const).map((shape) => (
                              <button
                                key={shape}
                                type="button"
                                onClick={() => updateStyle({ logoShape: shape })}
                                className={`py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                                  style.logoShape === shape
                                    ? "bg-sky-50 dark:bg-sky-950/50 border-sky-500 text-sky-700 dark:text-sky-300"
                                    : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                                }`}
                              >
                                {shape === "rounded" ? (isVi ? "Bo vuông" : "Rounded") : isVi ? "Hình tròn" : "Circle"}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Frame & Text Position (me-qr.com style) */}
                {designTab === "frame" && (
                  <div className="space-y-4">
                    {/* 10 Visual Frame Cards */}
                    <div>
                      <label className={labelCls}>
                        {isVi ? "Chọn kiểu Khung (10 mẫu)" : "Select Frame Style (10 designs)"}
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {(
                          [
                            ["none", "Không khung", "None", "M8 8h24v24H8z"],
                            ["speech-bubble", "Bong bóng", "Bubble", "M8 5h24v22H8z M8 31h24v7H8z M18 31l2-3 2 3z"],
                            ["bottom-label", "Khung dưới", "Bottom", "M6 4h28v34H6z M10 8h20v20H10z"],
                            ["top-label", "Khung trên", "Top", "M6 4h28v34H6z M10 14h20v20H10z"],
                            ["card-bottom", "Thẻ viền", "Card", "M6 4h28v34H6z M6 29h28v9H6z"],
                            ["ribbon-banner", "Ruy-băng", "Ribbon", "M10 5h20v20H10z M4 29h32l-3 4 3 4H4l3-4z"],
                            ["corner-brackets", "Góc ngắm", "Brackets", "M8 13V7h6 M26 7h6v6 M32 23v6h-6 M14 29H8v-6"],
                            ["polaroid", "Polaroid", "Polaroid", "M7 4h26v34H7z M11 8h18v18H11z"],
                            ["pill-callout", "Nút Pill", "Pill", "M6 4h28v34H6z M11 30h18a3 3 0 0 1 0 6H11a3 3 0 0 1 0-6z"],
                            ["phone-mockup", "Điện thoại", "Phone", "M9 3h22a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z M16 6h8"],
                          ] as Array<[QrFrameStyle, string, string, string]>
                        ).map(([id, vi, en, iconPath]) => {
                          const active = style.frameStyle === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                const patch: Partial<QrStyleConfig> = { frameStyle: id };
                                if (id === "top-label") patch.frameTextPosition = "top";
                                else if (id === "bottom-label") patch.frameTextPosition = "bottom";
                                else if (id === "polaroid" || id === "corner-brackets") {
                                  if (style.frameTextColor === "#ffffff" && !style.transparentBg && style.bgColor === "#ffffff") {
                                    patch.frameTextColor = "#0f172a";
                                  }
                                }
                                updateStyle(patch);
                              }}
                              className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                                active
                                  ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20"
                                  : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                              }`}
                            >
                              <svg viewBox="0 0 40 42" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d={iconPath} strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                              <span className="text-[10px] font-bold leading-tight text-center">
                                {isVi ? vi : en}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Text Content & Position Controls */}
                    <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#0B0F1A]/70 border border-slate-200/80 dark:border-slate-800 space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>{isVi ? "Chữ chính (Call-to-Action)" : "Main Text"}</label>
                          <input
                            type="text"
                            value={style.frameText}
                            onChange={(e) => updateStyle({ frameText: e.target.value })}
                            placeholder="SCAN ME"
                            maxLength={32}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>{isVi ? "Chữ phụ (tùy chọn)" : "Subtitle (optional)"}</label>
                          <input
                            type="text"
                            value={style.frameSubtext}
                            onChange={(e) => updateStyle({ frameSubtext: e.target.value })}
                            placeholder={isVi ? "VD: Mở camera để quét..." : "e.g. Open camera to scan..."}
                            maxLength={36}
                            className={inputCls}
                          />
                        </div>
                      </div>

                      {/* Text Position + Alignment */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>{isVi ? "Vị trí chữ trên ảnh QR" : "Text Position"}</label>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                ["top", "Phía trên", "Top"],
                                ["bottom", "Phía dưới", "Bottom"],
                                ["center", "Giữa mã QR", "Center"],
                              ] as Array<[QrTextPosition, string, string]>
                            ).map(([pos, vi, en]) => (
                              <button
                                key={pos}
                                type="button"
                                onClick={() =>
                                  updateStyle({
                                    frameTextPosition: pos,
                                    ...(pos === "center" ? { ecc: "H" } : {}),
                                    ...(style.frameStyle === "top-label" && pos === "bottom"
                                      ? { frameStyle: "bottom-label" }
                                      : {}),
                                  })
                                }
                                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                  style.frameTextPosition === pos
                                    ? "bg-indigo-600 text-white border-indigo-600"
                                    : "bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                }`}
                              >
                                {isVi ? vi : en}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className={labelCls}>{isVi ? "Căn lề & Kiểu chữ" : "Alignment & Weight"}</label>
                          <div className="flex items-center gap-1.5">
                            {(
                              [
                                ["left", AlignLeft],
                                ["center", AlignCenter],
                                ["right", AlignRight],
                              ] as Array<[QrTextAlign, any]>
                            ).map(([al, Icon]) => (
                              <button
                                key={al}
                                type="button"
                                onClick={() => updateStyle({ frameTextAlign: al })}
                                className={`flex-1 py-1.5 rounded-lg border flex items-center justify-center cursor-pointer ${
                                  style.frameTextAlign === al
                                    ? "bg-indigo-600 text-white border-indigo-600"
                                    : "bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => updateStyle({ frameTextBold: !style.frameTextBold })}
                              className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer ${
                                style.frameTextBold
                                  ? "bg-indigo-600 text-white border-indigo-600"
                                  : "bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                              }`}
                              title={isVi ? "In đậm" : "Bold"}
                            >
                              B
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Font Family + Font Size */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>{isVi ? "Phông chữ" : "Font Family"}</label>
                          <select
                            value={style.frameFontFamily}
                            onChange={(e) => updateStyle({ frameFontFamily: e.target.value as QrFontFamily })}
                            className={inputCls}
                          >
                            <option value="sans">Modern Sans (Inter)</option>
                            <option value="rounded">Rounded Friendly</option>
                            <option value="serif">Classic Serif (Georgia)</option>
                            <option value="mono">Monospace (Code)</option>
                            <option value="display">Bold Display (Impact)</option>
                          </select>
                        </div>

                        <div>
                          <label className={labelCls}>
                            {isVi
                              ? `Cỡ chữ: ${Math.round(style.frameTextSize * 100)}%`
                              : `Font Scale: ${Math.round(style.frameTextSize * 100)}%`}
                          </label>
                          <input
                            type="range"
                            min={75}
                            max={135}
                            value={Math.round(style.frameTextSize * 100)}
                            onChange={(e) => updateStyle({ frameTextSize: Number(e.target.value) / 100 })}
                            className="w-full accent-indigo-600 mt-1.5"
                          />
                        </div>
                      </div>

                      {/* Fine Position X/Y Offsets */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between">
                            <label className={labelCls}>
                              {isVi ? `Dịch ngang (X): ${style.frameTextOffsetX}` : `Offset X: ${style.frameTextOffsetX}`}
                            </label>
                            {style.frameTextOffsetX !== 0 && (
                              <button
                                type="button"
                                onClick={() => updateStyle({ frameTextOffsetX: 0 })}
                                className="text-[10px] text-sky-600 hover:underline cursor-pointer"
                              >
                                0
                              </button>
                            )}
                          </div>
                          <input
                            type="range"
                            min={-25}
                            max={25}
                            value={style.frameTextOffsetX}
                            onChange={(e) => updateStyle({ frameTextOffsetX: Number(e.target.value) })}
                            className="w-full accent-sky-600"
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between">
                            <label className={labelCls}>
                              {isVi ? `Dịch dọc (Y): ${style.frameTextOffsetY}` : `Offset Y: ${style.frameTextOffsetY}`}
                            </label>
                            {style.frameTextOffsetY !== 0 && (
                              <button
                                type="button"
                                onClick={() => updateStyle({ frameTextOffsetY: 0 })}
                                className="text-[10px] text-sky-600 hover:underline cursor-pointer"
                              >
                                0
                              </button>
                            )}
                          </div>
                          <input
                            type="range"
                            min={-25}
                            max={25}
                            value={style.frameTextOffsetY}
                            onChange={(e) => updateStyle({ frameTextOffsetY: Number(e.target.value) })}
                            className="w-full accent-sky-600"
                          />
                        </div>
                      </div>

                      {/* Frame & Text Colors */}
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className={labelCls}>{isVi ? "Màu khung / nhãn" : "Frame / Badge Color"}</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={style.frameColor}
                              onChange={(e) => updateStyle({ frameColor: e.target.value })}
                              className="h-9 w-11 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                            />
                            <input
                              type="text"
                              value={style.frameColor}
                              onChange={(e) => updateStyle({ frameColor: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </div>
                        </div>
                        <div>
                          <label className={labelCls}>{isVi ? "Màu chữ" : "Text Color"}</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={style.frameTextColor}
                              onChange={(e) => updateStyle({ frameTextColor: e.target.value })}
                              className="h-9 w-11 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                            />
                            <input
                              type="text"
                              value={style.frameTextColor}
                              onChange={(e) => updateStyle({ frameTextColor: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Advanced */}
                {designTab === "advanced" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>
                        {isVi ? "Mức sửa lỗi (Error Correction)" : "Error Correction Level"}
                      </label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(["L", "M", "Q", "H"] as QrEccLevel[]).map((lv) => (
                          <button
                            key={lv}
                            type="button"
                            onClick={() => updateStyle({ ecc: lv })}
                            className={`py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                              style.ecc === lv
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                            }`}
                          >
                            {lv}
                          </button>
                        ))}
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {isVi
                          ? "L (7%), M (15%), Q (25%), H (30% — khuyên dùng khi gắn Logo)."
                          : "L (7%), M (15%), Q (25%), H (30% — recommended with Logo)."}
                      </p>
                    </div>

                    <div>
                      <label className={labelCls}>
                        {isVi ? `Viền an toàn (Quiet Zone): ${style.quietZone}` : `Quiet Zone Margin: ${style.quietZone}`}
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={6}
                        value={style.quietZone}
                        onChange={(e) => updateStyle({ quietZone: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: Sticky Live Preview & Export */}
            <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-4">
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col items-center gap-4">
                {/* Preview Canvas */}
                <div
                  className="w-full max-w-[340px] xl:max-w-[380px] flex items-center justify-center rounded-2xl p-3 border border-slate-200/80 dark:border-slate-800"
                  style={{
                    backgroundImage: style.transparentBg
                      ? "repeating-conic-gradient(#cbd5e1 0% 25%, #f8fafc 0% 50%)"
                      : undefined,
                    backgroundSize: style.transparentBg ? "16px 16px" : undefined,
                  }}
                >
                  <canvas
                    ref={previewCanvasRef}
                    className="w-full h-auto rounded-xl shadow-sm"
                  />
                </div>

                {/* Export Resolution */}
                <div className="w-full flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">
                    {isVi ? "Độ phân giải xuất:" : "Export Size:"}
                  </span>
                  <div className="flex bg-slate-100 dark:bg-[#0B0F1A] p-0.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    {([512, 1024, 2048] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setExportSize(sz)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold cursor-pointer transition-all ${
                          exportSize === sz
                            ? "bg-white dark:bg-[#111827] text-indigo-600 dark:text-indigo-400 shadow-xs"
                            : "text-slate-500"
                        }`}
                      >
                        {sz}px
                      </button>
                    ))}
                  </div>
                </div>

                {/* Export Buttons */}
                <div className="w-full grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleExportRaster("png")}
                    className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportSvg}
                    className="py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>SVG (Vector)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportRaster("webp")}
                    className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>WebP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyImage()}
                    className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiedImg ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedImg ? (isVi ? "Đã chép" : "Copied") : isVi ? "Chép ảnh" : "Copy Image"}</span>
                  </button>
                </div>

                {/* Raw Payload Preview */}
                {payload && (
                  <div className="w-full pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-slate-400 truncate">{payload}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(payload);
                        setCopiedPayload(true);
                        toast.success(isVi ? "Đã sao chép chuỗi mã hóa!" : "Payload copied!");
                        setTimeout(() => setCopiedPayload(false), 1500);
                      }}
                      className="flex-shrink-0 text-[10px] font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      {copiedPayload ? (isVi ? "Đã chép" : "Copied") : isVi ? "Chép chuỗi" : "Copy text"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ═══ TAB 2: QR SCANNER — Full Width ═══ */
          <div className="w-full space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Camera Scanner */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Camera className="h-4 w-4 text-emerald-500" />
                    {isVi ? "Quét bằng Camera" : "Camera Scanner"}
                  </span>
                  {cameraActive && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = facingMode === "environment" ? "user" : "environment";
                        setFacingMode(next);
                        void startCamera(next);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1 cursor-pointer"
                    >
                      <SwitchCamera className="h-3.5 w-3.5" />
                      <span>{isVi ? "Đổi cam" : "Flip"}</span>
                    </button>
                  )}
                </div>

                <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${cameraActive ? "block" : "hidden"}`}
                  />
                  <canvas ref={scanCanvasRef} className="hidden" />
                  {cameraActive && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="w-48 h-48 border-2 border-emerald-400 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                    </div>
                  )}
                  {!cameraActive && (
                    <div className="text-center p-4 space-y-2">
                      <Camera className="h-10 w-10 text-slate-600 mx-auto" />
                      <p className="text-xs text-slate-400">
                        {isVi ? "Bấm nút bên dưới để mở camera quét QR" : "Click below to start live camera scanning"}
                      </p>
                    </div>
                  )}
                </div>

                {cameraError && (
                  <p className="text-xs text-rose-500 font-medium">{cameraError}</p>
                )}

                <button
                  type="button"
                  onClick={() => (cameraActive ? stopCamera() : void startCamera())}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    cameraActive
                      ? "bg-rose-600 hover:bg-rose-700 text-white"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white"
                  }`}
                >
                  {cameraActive ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                  <span>
                    {cameraActive
                      ? isVi
                        ? "Tắt Camera"
                        : "Stop Camera"
                      : isVi
                      ? "Bật Camera Quét QR"
                      : "Start Camera Scan"}
                  </span>
                </button>
              </div>

              {/* Image Upload / Drop / Ctrl+V Scanner */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between gap-4">
                <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ImageIcon className="h-4 w-4 text-sky-500" />
                  {isVi ? "Quét từ Ảnh / Dán (Ctrl+V)" : "Scan from Image / Paste (Ctrl+V)"}
                </span>

                <div
                  {...scanDropProps}
                  onClick={() => scanFileInputRef.current?.click()}
                  className={`flex-1 min-h-[200px] border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                    isDraggingScan
                      ? "border-sky-500 bg-sky-50 dark:bg-sky-950/30"
                      : "border-slate-300 dark:border-slate-700 hover:border-sky-400 bg-slate-50/50 dark:bg-[#0B0F1A]/50"
                  }`}
                >
                  <input
                    ref={scanFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void decodeQrFromFile(f);
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                  <Upload className="h-9 w-9 text-sky-500 mb-2.5" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {isVi ? "Chọn ảnh, kéo thả hoặc bấm Ctrl+V" : "Select image, drag & drop or press Ctrl+V"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">PNG, JPG, WebP, Screenshot…</p>
                </div>
              </div>
            </div>

            {/* Decoded Result Card */}
            {scanResult && (
              <div className="bg-white dark:bg-[#111827] border-2 border-emerald-500/40 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold uppercase">
                      {scanResult.kind}
                    </span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isVi ? "Kết quả giải mã" : "Decoded Result"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {scanResult.kind === "url" && (
                      <a
                        href={scanResult.raw}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{isVi ? "Mở liên kết" : "Open Link"}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(scanResult.raw);
                        toast.success(isVi ? "Đã sao chép kết quả!" : "Copied!");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{isVi ? "Sao chép" : "Copy"}</span>
                    </button>
                  </div>
                </div>

                {scanResult.kind === "wifi" && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-50 dark:bg-[#0B0F1A] p-3 rounded-xl">
                    <div>
                      <span className="text-slate-400 block">SSID</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{scanResult.fields.ssid}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isVi ? "Mật khẩu" : "Password"}</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {scanResult.fields.password || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isVi ? "Bảo mật" : "Security"}</span>
                      <span className="font-semibold">{scanResult.fields.encryption}</span>
                    </div>
                  </div>
                )}

                {scanResult.kind === "vietqr" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-[#0B0F1A] p-3 rounded-xl">
                    <div>
                      <span className="text-slate-400 block">{isVi ? "Ngân hàng" : "Bank"}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{scanResult.fields.bank}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isVi ? "Số tài khoản" : "Account No"}</span>
                      <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{scanResult.fields.accountNo}</span>
                    </div>
                  </div>
                )}

                <pre className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0F1A] border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-all">
                  {scanResult.raw}
                </pre>
              </div>
            )}

            {/* Scan History */}
            {scanHistory.length > 0 && (
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase text-slate-500 flex items-center gap-1.5">
                    <History className="h-3.5 w-3.5" />
                    {isVi ? `Lịch sử quét (${scanHistory.length})` : `Scan History (${scanHistory.length})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setScanHistory([])}
                    className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
                  >
                    {isVi ? "Xóa lịch sử" : "Clear"}
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {scanHistory.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setScanResult(item.parsed)}
                      className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg cursor-pointer"
                    >
                      <span className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate">
                        {item.parsed.raw}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">{item.time}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
