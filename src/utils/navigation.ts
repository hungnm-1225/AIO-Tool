import { 
  FileText, 
  Terminal, 
  FileSpreadsheet,
  ScanLine,
  FolderSync,
  RefreshCw,
  Type,
  GitCompare,
  Columns,
  PlusCircle,
  Code,
  Table,
  Play,
  Split,
  Layers,
  FolderOpen,
  Crop,
  BookOpen,
  Edit3,
  FileClock,
  Scissors,
  FileCheck2,
  FileStack,
  QrCode,
  Sparkles,
  ScanText,
  Eraser,
  FolderSync as FolderSyncIcon
} from "lucide-react";
import { ActiveModule } from "../types";

export interface SubMenuItem {
  subSlug: string;
  labelVi: string;
  labelEn: string;
  descriptionVi: string;
  descriptionEn: string;
  icon: any;
  componentKey: string;
}

export interface MainMenuItem {
  mainSlug: string;
  module: ActiveModule;
  labelVi: string;
  labelEn: string;
  descriptionVi: string;
  descriptionEn: string;
  icon: any;
  submenus: SubMenuItem[];
}

export const MAIN_MENU_ITEMS: MainMenuItem[] = [
  {
    mainSlug: "text-suite",
    module: ActiveModule.TEXT_SUITE,
    labelVi: "Bộ Công Cụ Văn Bản",
    labelEn: "Text Utilities Suite",
    descriptionVi: "Chuyển chữ, đếm từ, cắt chuỗi, so sánh diff, ghép cột & tự tăng số",
    descriptionEn: "Case converter, word counter, string cutter, diff checker, column joiner & auto inc",
    icon: FileText,
    submenus: [
      {
        subSlug: "case-converter",
        labelVi: "Chuyển Đổi Kiểu Chữ",
        labelEn: "Case Converter",
        descriptionVi: "Chuyển đổi kiểu chữ: IN HOA, in thường, Title Case, camelCase, kebab-case",
        descriptionEn: "Convert text letter casing: UPPERCASE, lowercase, Title Case, camelCase",
        icon: Type,
        componentKey: "case-converter",
      },
      {
        subSlug: "word-counter-duplicate-filter",
        labelVi: "Lọc Dòng Trùng Lặp",
        labelEn: "Duplicate Filter",
        descriptionVi: "Lọc và loại bỏ các dòng/bản ghi trùng lặp trong văn bản",
        descriptionEn: "Filter duplicate lines and remove duplicate records in text",
        icon: FileCheck2,
        componentKey: "word-counter-duplicate-filter",
      },
      {
        subSlug: "string-cutter",
        labelVi: "Cắt & Thay Thế Chuỗi",
        labelEn: "String Cutter",
        descriptionVi: "Cắt chuỗi, cắt bớt ký tự đầu/cuối dòng & tìm kiếm thay thế Regex",
        descriptionEn: "Slice lines, trim prefix/suffix & Regex find-replace",
        icon: Scissors,
        componentKey: "string-cutter",
      },
      {
        subSlug: "diff-checker",
        labelVi: "So Sánh Văn Bản (Diff)",
        labelEn: "Diff Checker",
        descriptionVi: "So sánh khác biệt văn bản & mã nguồn theo từng dòng",
        descriptionEn: "Line-by-line text and code diff comparison",
        icon: GitCompare,
        componentKey: "diff-checker",
      },
      {
        subSlug: "column-joiner",
        labelVi: "Ghép Cột Văn Bản",
        labelEn: "Column Joiner",
        descriptionVi: "Ghép hai danh sách cột văn bản nối tiếp nhau theo ký tự phân cách",
        descriptionEn: "Join two lists of text side by side with delimiter",
        icon: Columns,
        componentKey: "column-joiner",
      },
      {
        subSlug: "auto-increasement-generator",
        labelVi: "Tạo Dãy Số Tự Tăng",
        labelEn: "Auto Increasement Generator",
        descriptionVi: "Tạo dãy văn bản có chèn số tự động tăng dần theo mẫu quy định",
        descriptionEn: "Generate text sequence with auto-incrementing numbers",
        icon: PlusCircle,
        componentKey: "auto-increasement-generator",
      },
      {
        subSlug: "markdown-editor",
        labelVi: "Soạn Thảo Markdown",
        labelEn: "Markdown Editor",
        descriptionVi: "Soạn thảo Markdown song song với xem trước trực quan kiểu Word, cuộn đồng bộ",
        descriptionEn: "Split-view Markdown editor with live WYSIWYG Word-style preview",
        icon: BookOpen,
        componentKey: "markdown-editor",
      },
    ],
  },
  {
    mainSlug: "web-data-html",
    module: ActiveModule.DATA_CONVERTER,
    labelVi: "Dữ Liệu & Chạy Live HTML",
    labelEn: "Data & Live HTML Runner",
    descriptionVi: "Định dạng JSON/CSV, xem dạng lưới & chạy live HTML",
    descriptionEn: "Format JSON/CSV, view JSON grid & live HTML preview",
    icon: Terminal,
    submenus: [
      {
        subSlug: "format-json-csv",
        labelVi: "Định Dạng JSON & CSV",
        labelEn: "Format JSON & CSV",
        descriptionVi: "Làm đẹp (Beautify) & nén (Minify) mã JSON, CSV",
        descriptionEn: "Beautify and minify JSON, CSV code",
        icon: Code,
        componentKey: "format",
      },
      {
        subSlug: "json-grid-viewer",
        labelVi: "Xem Lưới JSON",
        labelEn: "JSON Grid Viewer",
        descriptionVi: "Hiển thị dữ liệu JSON cấu trúc dưới dạng bảng tương tác",
        descriptionEn: "Display structured JSON data as an interactive grid",
        icon: Table,
        componentKey: "convert",
      },
      {
        subSlug: "live-html-runner",
        labelVi: "Trình Chạy Live HTML",
        labelEn: "Live HTML Runner",
        descriptionVi: "Xem trước trực tiếp giao diện HTML/CSS/JS",
        descriptionEn: "Real-time preview for HTML/CSS/JS code",
        icon: Play,
        componentKey: "preview",
      },
    ],
  },
  {
    mainSlug: "excel-suite",
    module: ActiveModule.EXCEL_SUITE,
    labelVi: "Bộ Công Cụ Excel",
    labelEn: "Excel & Data Suite",
    descriptionVi: "Gộp bảng dữ liệu XLSX/CSV & Tách file theo cột",
    descriptionEn: "Merge XLSX/CSV data tables & Split file by column",
    icon: FileSpreadsheet,
    submenus: [
      {
        subSlug: "merge-table",
        labelVi: "Gộp Bảng Dữ Liệu",
        labelEn: "Merge Table",
        descriptionVi: "Gộp bảng dọc theo thư mục hoặc ghép cột ngang theo khóa chung",
        descriptionEn: "Stack tables vertically or join columns by a common key",
        icon: FolderOpen,
        componentKey: "merge-table",
      },
      {
        subSlug: "split-by-column",
        labelVi: "Tách File Theo Cột",
        labelEn: "Split by Column",
        descriptionVi: "Tự động phân nhóm và chia nhỏ dữ liệu Excel/CSV thành nhiều file theo giá trị của 1 cột được chọn.",
        descriptionEn: "Group and split Excel/CSV into multiple files based on unique values in a selected column.",
        icon: Columns,
        componentKey: "excel-split-by-column",
      },
    ],
  },
  {
    mainSlug: "pdf-suite",
    module: ActiveModule.DOCUMENT_SCANNER,
    labelVi: "Bộ Công Cụ PDF",
    labelEn: "PDF Utilities Suite",
    descriptionVi: "Chuyển ảnh sang PDF, ghép file, chia nhỏ & chỉnh sửa PDF",
    descriptionEn: "Image to PDF, merge, split & edit PDF documents",
    icon: ScanLine,
    submenus: [
      {
        subSlug: "create-pdf-from-images",
        labelVi: "Chuyển Ảnh Sang PDF",
        labelEn: "Create PDF from Images",
        descriptionVi: "Quét tài liệu, nắn góc 4 điểm, bộ lọc CamScanner & xuất PDF",
        descriptionEn: "Scan document, 4-point crop, CamScanner filters & export PDF",
        icon: Crop,
        componentKey: "scanner",
      },
      {
        subSlug: "merge-pdf",
        labelVi: "Ghép File PDF",
        labelEn: "Merge PDF",
        descriptionVi: "Hợp nhất nhiều tệp PDF, xem preview, đổi thứ tự, xoá xoay trang",
        descriptionEn: "Merge multiple PDFs, preview, reorder, delete & rotate pages",
        icon: FileStack,
        componentKey: "pdf-merge",
      },
      {
        subSlug: "split-pdf",
        labelVi: "Chia Nhỏ PDF",
        labelEn: "Split PDF",
        descriptionVi: "Chia nhỏ tệp PDF theo dải trang tùy chỉnh, xem preview trang cắt",
        descriptionEn: "Split PDF into smaller files by range with range preview",
        icon: Split,
        componentKey: "pdf-split",
      },
      {
        subSlug: "edit-pdf",
        labelVi: "Chỉnh Sửa PDF",
        labelEn: "Edit PDF",
        descriptionVi: "Thêm trang từ ảnh/PDF khác, nắn góc 4 điểm, chỉnh sửa bộ lọc",
        descriptionEn: "Insert pages from images/PDFs, crop 4 points, edit with filters",
        icon: Edit3,
        componentKey: "pdf-edit",
      },
    ],
  },
  {
    mainSlug: "file-manager",
    module: ActiveModule.FILE_MANAGER,
    labelVi: "Quản Lý Tệp & Metadata",
    labelEn: "File & Metadata Manager",
    descriptionVi: "Đổi tên hàng loạt, sửa ngày tạo/sửa tệp, tải ZIP & chuyển đổi định dạng tệp",
    descriptionEn: "Batch rename, edit file timestamps, ZIP download & universal converter",
    icon: FolderSync,
    submenus: [
      {
        subSlug: "batch-file-renamer",
        labelVi: "Đổi Tên Hàng Loạt",
        labelEn: "Batch File Renamer",
        descriptionVi: "Thêm tiền tố, hậu tố, số thứ tự cho hàng loạt tệp",
        descriptionEn: "Add prefix, suffix and numbering pattern to batch files",
        icon: Edit3,
        componentKey: "renamer",
      },
      {
        subSlug: "metadata-timestamp-editor",
        labelVi: "Sửa Lịch Sử File",
        labelEn: "Metadata & Timestamp Editor",
        descriptionVi: "Sửa ngày khởi tạo và ngày chỉnh sửa tệp rồi tải ZIP",
        descriptionEn: "Modify file created/modified dates and export as ZIP",
        icon: FileClock,
        componentKey: "metadata",
      },
      {
        subSlug: "universal-file-converter",
        labelVi: "Chuyển Định Dạng Đa Năng",
        labelEn: "Universal File Converter",
        descriptionVi: "Chuyển đổi đa định dạng: PDF, DOCX, PNG, JPG, WEBP, MP3, WAV, XLSX, CSV, JSON",
        descriptionEn: "Convert between PDF, DOCX, PNG, JPG, WEBP, MP3, WAV, XLSX, CSV, JSON",
        icon: RefreshCw,
        componentKey: "converter",
      },
    ],
  },
  {
    mainSlug: "utilities",
    module: ActiveModule.UTILITIES,
    labelVi: "Tiện Ích",
    labelEn: "Utilities",
    descriptionVi: "Tạo & quét mã QR, nhận diện chữ từ ảnh (OCR) & xóa nền ảnh AI",
    descriptionEn: "QR Code Studio, Image to Text OCR & AI Background Remover",
    icon: Sparkles,
    submenus: [
      {
        subSlug: "qr-studio",
        labelVi: "Tạo & Quét Mã QR",
        labelEn: "QR Code Studio",
        descriptionVi: "Tạo mã QR tùy biến sâu (chấm, góc, gradient, logo, khung, VietQR) & quét QR bằng Camera/Ảnh",
        descriptionEn: "Custom QR generator (dots, corners, gradients, logo, frames, VietQR) & Camera/Image scanner",
        icon: QrCode,
        componentKey: "qr-studio",
      },
      {
        subSlug: "image-to-text",
        labelVi: "Nhận Diện Chữ Từ Ảnh (OCR)",
        labelEn: "Image to Text (OCR)",
        descriptionVi: "Trích xuất văn bản từ ảnh tải lên, ảnh dán (Ctrl+V) hoặc link ảnh bên ngoài (hỗ trợ Tiếng Việt)",
        descriptionEn: "Extract text from uploaded, pasted (Ctrl+V), or external URL images with multi-language OCR",
        icon: ScanText,
        componentKey: "image-to-text",
      },
      {
        subSlug: "remove-background",
        labelVi: "Xóa Nền Ảnh AI",
        labelEn: "AI Background Remover",
        descriptionVi: "Tách nền ảnh tự động bằng AI như remove.bg, tùy chỉnh nền màu/gradient/ảnh & xuất PNG trong suốt",
        descriptionEn: "AI background removal like remove.bg with transparent PNG, solid/gradient/photo backdrop & before/after slider",
        icon: Eraser,
        componentKey: "remove-background",
      },
    ],
  },
];

// Helper: Legacy Hash Mapping Table
const LEGACY_HASH_MAP: Record<string, { mainSlug: string; subSlug: string }> = {
  // Text suite
  "xu-ly-van-ban": { mainSlug: "text-suite", subSlug: "case-converter" },
  "chuyen-doi-kieu-chu": { mainSlug: "text-suite", subSlug: "case-converter" },
  "case-converter": { mainSlug: "text-suite", subSlug: "case-converter" },
  
  "dem-tu-va-loc-trung": { mainSlug: "text-suite", subSlug: "word-counter-duplicate-filter" },
  "van-ban-va-loc-trung": { mainSlug: "text-suite", subSlug: "word-counter-duplicate-filter" },
  "word-counter-duplicate-filter": { mainSlug: "text-suite", subSlug: "word-counter-duplicate-filter" },
  "text-utilities": { mainSlug: "text-suite", subSlug: "word-counter-duplicate-filter" },
  
  "cat-va-thay-the-chuoi": { mainSlug: "text-suite", subSlug: "string-cutter" },
  "string-cutter": { mainSlug: "text-suite", subSlug: "string-cutter" },
  
  "so-sanh-ma-diff": { mainSlug: "text-suite", subSlug: "diff-checker" },
  "diff-checker": { mainSlug: "text-suite", subSlug: "diff-checker" },
  "diff": { mainSlug: "text-suite", subSlug: "diff-checker" },
  
  "ghep-cot": { mainSlug: "text-suite", subSlug: "column-joiner" },
  "column-joiner": { mainSlug: "text-suite", subSlug: "column-joiner" },
  
  "tu-dong-tang-so": { mainSlug: "text-suite", subSlug: "auto-increasement-generator" },
  "auto-increasement-generator": { mainSlug: "text-suite", subSlug: "auto-increasement-generator" },

  // Data converter
  "du-lieu-va-html": { mainSlug: "web-data-html", subSlug: "format-json-csv" },
  "chuyen-doi-du-lieu-web": { mainSlug: "web-data-html", subSlug: "format-json-csv" },
  "dinh-dang-json-csv": { mainSlug: "web-data-html", subSlug: "format-json-csv" },
  "format-json-csv": { mainSlug: "web-data-html", subSlug: "format-json-csv" },
  "xem-luoi-json": { mainSlug: "web-data-html", subSlug: "json-grid-viewer" },
  "json-grid-viewer": { mainSlug: "web-data-html", subSlug: "json-grid-viewer" },
  "chay-html-truc-tiep": { mainSlug: "web-data-html", subSlug: "live-html-runner" },
  "live-html-runner": { mainSlug: "web-data-html", subSlug: "live-html-runner" },
  "soan-thao-markdown": { mainSlug: "text-suite", subSlug: "markdown-editor" },
  "markdown-editor": { mainSlug: "text-suite", subSlug: "markdown-editor" },
  "web-data-html/markdown-editor": { mainSlug: "text-suite", subSlug: "markdown-editor" },
  "qr-code": { mainSlug: "utilities", subSlug: "qr-studio" },
  "qr-studio": { mainSlug: "utilities", subSlug: "qr-studio" },
  "web-data-html/qr-studio": { mainSlug: "utilities", subSlug: "qr-studio" },
  "ocr": { mainSlug: "utilities", subSlug: "image-to-text" },
  "image-to-text": { mainSlug: "utilities", subSlug: "image-to-text" },
  "remove-bg": { mainSlug: "utilities", subSlug: "remove-background" },
  "remove-background": { mainSlug: "utilities", subSlug: "remove-background" },

  // Excel suite
  "bo-cong-cu-excel": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "xu-ly-excel": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "tach-va-kiem-tra-loi": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "split-and-validate": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "gop-va-trich-xuat-account": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "merge-and-extract-account": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "gop-thu-muc-xlsx-csv": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "directory-aggregator": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "excel-suite/directory-aggregator": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "excel-suite/merge-table": { mainSlug: "excel-suite", subSlug: "merge-table" },
  "tach-file-theo-cot": { mainSlug: "excel-suite", subSlug: "split-by-column" },
  "split-by-column": { mainSlug: "excel-suite", subSlug: "split-by-column" },
  "excel-suite/split-by-column": { mainSlug: "excel-suite", subSlug: "split-by-column" },

  // PDF suite
  "quet-tai-lieu": { mainSlug: "pdf-suite", subSlug: "create-pdf-from-images" },
  "xu-ly-tai-lieu-pdf": { mainSlug: "pdf-suite", subSlug: "create-pdf-from-images" },
  "tao-pdf-tu-anh": { mainSlug: "pdf-suite", subSlug: "create-pdf-from-images" },
  "create-pdf-from-images": { mainSlug: "pdf-suite", subSlug: "create-pdf-from-images" },
  "ghep-chia-pdf": { mainSlug: "pdf-suite", subSlug: "merge-pdf" },
  "gop-chia-nho-pdf": { mainSlug: "pdf-suite", subSlug: "merge-pdf" },
  "merge-and-split-pdf": { mainSlug: "pdf-suite", subSlug: "merge-pdf" },
  "xem-sach-song-song": { mainSlug: "pdf-suite", subSlug: "create-pdf-from-images" },

  // File manager & Converter
  "quan-ly-tep": { mainSlug: "file-manager", subSlug: "batch-file-renamer" },
  "doi-ten-hang-loat": { mainSlug: "file-manager", subSlug: "batch-file-renamer" },
  "batch-file-renamer": { mainSlug: "file-manager", subSlug: "batch-file-renamer" },
  "chinh-sua-metadata-timestamp": { mainSlug: "file-manager", subSlug: "metadata-timestamp-editor" },
  "metadata-timestamp-editor": { mainSlug: "file-manager", subSlug: "metadata-timestamp-editor" },
  "chuyen-doi-dinh-dang": { mainSlug: "file-manager", subSlug: "universal-file-converter" },
  "universal-file-converter": { mainSlug: "file-manager", subSlug: "universal-file-converter" },
};

/**
 * Parses the current location path into mainSlug and subSlug.
 * Supports clean routes like `/text-suite/case-converter` or `/web-data-html/live-html-runner`
 */
export function parseRoute(pathString: string): {
  mainSlug: string;
  subSlug: string;
  activeModule: ActiveModule;
  mainItem: MainMenuItem;
  subItem: SubMenuItem;
  shouldRedirect: boolean;
  targetPath: string;
} {
  let cleanPath = pathString;
  if (cleanPath.startsWith("#")) {
    cleanPath = cleanPath.replace(/^#\/?/, "");
  }
  cleanPath = cleanPath.replace(/^\//, "").trim();
  const parts = cleanPath.split("/").filter(Boolean);

  // Default fallback item
  const defaultMain = MAIN_MENU_ITEMS[0];
  const defaultSub = defaultMain.submenus[0];

  if (!cleanPath) {
    return {
      mainSlug: defaultMain.mainSlug,
      subSlug: defaultSub.subSlug,
      activeModule: defaultMain.module,
      mainItem: defaultMain,
      subItem: defaultSub,
      shouldRedirect: true,
      targetPath: `/${defaultMain.mainSlug}/${defaultSub.subSlug}`,
    };
  }

  // Check legacy map first
  if (LEGACY_HASH_MAP[cleanPath.toLowerCase()]) {
    const mapped = LEGACY_HASH_MAP[cleanPath.toLowerCase()];
    const mItem = MAIN_MENU_ITEMS.find((m) => m.mainSlug === mapped.mainSlug) || defaultMain;
    const sItem = mItem.submenus.find((s) => s.subSlug === mapped.subSlug) || mItem.submenus[0];
    return {
      mainSlug: mItem.mainSlug,
      subSlug: sItem.subSlug,
      activeModule: mItem.module,
      mainItem: mItem,
      subItem: sItem,
      shouldRedirect: true,
      targetPath: `/${mItem.mainSlug}/${sItem.subSlug}`,
    };
  }

  // Check 1 part path: `mainSlug` or `mainSlug/`
  if (parts.length === 1) {
    const rawMain = parts[0].toLowerCase();
    const matchedMain = MAIN_MENU_ITEMS.find((m) => m.mainSlug === rawMain);

    if (matchedMain) {
      const firstSub = matchedMain.submenus[0];
      return {
        mainSlug: matchedMain.mainSlug,
        subSlug: firstSub.subSlug,
        activeModule: matchedMain.module,
        mainItem: matchedMain,
        subItem: firstSub,
        shouldRedirect: true,
        targetPath: `/${matchedMain.mainSlug}/${firstSub.subSlug}`,
      };
    }
  }

  // Check 2 parts path: `mainSlug/subSlug`
  if (parts.length >= 2) {
    const rawMain = parts[0].toLowerCase();
    const rawSub = parts[1].toLowerCase();

    const matchedMain = MAIN_MENU_ITEMS.find((m) => m.mainSlug === rawMain);
    if (matchedMain) {
      const matchedSub = matchedMain.submenus.find((s) => s.subSlug === rawSub);
      if (matchedSub) {
        return {
          mainSlug: matchedMain.mainSlug,
          subSlug: matchedSub.subSlug,
          activeModule: matchedMain.module,
          mainItem: matchedMain,
          subItem: matchedSub,
          shouldRedirect: false,
          targetPath: `/${matchedMain.mainSlug}/${matchedSub.subSlug}`,
        };
      } else {
        // subSlug not matched, redirect to first sub of this main
        const firstSub = matchedMain.submenus[0];
        return {
          mainSlug: matchedMain.mainSlug,
          subSlug: firstSub.subSlug,
          activeModule: matchedMain.module,
          mainItem: matchedMain,
          subItem: firstSub,
          shouldRedirect: true,
          targetPath: `/${matchedMain.mainSlug}/${firstSub.subSlug}`,
        };
      }
    }
  }

  // Unknown route fallback
  return {
    mainSlug: defaultMain.mainSlug,
    subSlug: defaultSub.subSlug,
    activeModule: defaultMain.module,
    mainItem: defaultMain,
    subItem: defaultSub,
    shouldRedirect: true,
    targetPath: `/${defaultMain.mainSlug}/${defaultSub.subSlug}`,
  };
}

export function navigateTo(path: string) {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new Event("popstate"));
}
