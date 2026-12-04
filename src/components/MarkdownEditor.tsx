import React, { useState, useRef, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import { useI18n } from "../utils/i18n";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { htmlToMarkdown } from "../utils/htmlToMarkdown";
import { useDropzone } from "../utils/filePasteHelper";
import {
  Upload,
  Download,
  Copy,
  Check,
  Bold,
  Italic,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Code2,
  Link,
  Quote,
  Minus,
  Trash2,
  Eye,
  Edit3,
  FileDown,
  ChevronDown,
  BookOpen,
  Table,
  FileText,
  RotateCcw,
  Loader2,
  Columns,
} from "lucide-react";

const MD_STORAGE_KEY = "vibe_code_aio_markdown_state";

const DEFAULT_MARKDOWN = `# Chào mừng đến với Markdown Editor 📝

Đây là trình soạn thảo Markdown **trực quan** với khả năng chỉnh sửa song song. Bạn có thể viết Markdown ở bên trái hoặc chỉnh sửa trực tiếp như Word ở bên phải!

## Tính Năng Chính

- **Chỉnh sửa hai chiều** — Viết Markdown hoặc chỉnh sửa văn bản trực quan
- **Cuộn đồng bộ** — Cả hai bên cuộn cùng nhau
- **Tải file** — Import hoặc kéo thả file \`.md\` / \`.docx\` từ máy tính
- **Xuất file** — Tải về file \`.md\`, Word \`.doc\` hoặc \`.pdf\`
- **Thanh công cụ** — Định dạng nhanh cho cả hai khung: Bold, Italic, Heading, List, Table…

## Ví Dụ Định Dạng

**Chữ in đậm**, *chữ nghiêng*, ~~chữ gạch ngang~~

Kết hợp: ***in đậm và nghiêng***, **chữ đậm với \`code inline\`**

### Liên Kết & Hình Ảnh

[Trang chủ Google](https://google.com) — Ctrl + Click để mở liên kết

### Khối Mã (Code Block)

\`\`\`javascript
function greet(name) {
  return \`Xin chào, \${name}!\`;
}

console.log(greet("Việt Nam"));
\`\`\`

### Bảng Dữ Liệu

| Tính Năng | Trạng Thái | Ghi Chú |
| --- | --- | --- |
| In đậm / nghiêng | ✅ | Ctrl+B / Ctrl+I |
| Tiêu đề H1-H3 | ✅ | Toolbar hoặc # |
| Bảng (Table) | ✅ | GFM Syntax |
| Code Block | ✅ | Fenced \`\`\` |

### Trích Dẫn

> "Cách tốt nhất để dự đoán tương lai là tạo ra nó."
> — Abraham Lincoln

### Danh Sách

1. Mục đánh số thứ nhất
2. Mục đánh số thứ hai
3. Mục đánh số thứ ba

- Gạch đầu dòng A
- Gạch đầu dòng B
- Gạch đầu dòng C

---

Chúc bạn soạn thảo vui vẻ! 🎉
`;

// Sanitize HTML để chống XSS khi render Markdown / DOCX vào DOM
function sanitizeHtml(dirtyHtml: string): string {
  return DOMPurify.sanitize(dirtyHtml, {
    USE_PROFILES: { html: true },
    ADD_TAGS: ["input"],
    ADD_ATTR: ["type", "checked", "disabled", "target", "rel"],
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Hàm đếm ký tự / từ / dòng
function getCounts(text: string) {
  const chars = text.length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = text ? text.split(/\r?\n/).length : 0;
  return { chars, words, lines };
}

function loadSavedMarkdown(): { markdown: string; fileName: string } {
  try {
    const raw = localStorage.getItem(MD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.markdown === "string") {
        return {
          markdown: parsed.markdown,
          fileName: typeof parsed.fileName === "string" && parsed.fileName ? parsed.fileName : "document.md",
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return { markdown: DEFAULT_MARKDOWN, fileName: "document.md" };
}

export default function MarkdownEditor() {
  const { t, lang } = useI18n();
  const initialData = useRef(loadSavedMarkdown()).current;

  const [markdown, setMarkdown] = useState(initialData.markdown);
  const [previewText, setPreviewText] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [fileName, setFileName] = useState(initialData.fileName);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [mobileTab, setMobileTab] = useState<"markdown" | "word" | "split">("markdown");

  const mdEditorRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const skipPreviewUpdateRef = useRef(false);
  const activeDriverRef = useRef<"editor" | "preview" | null>(null);
  const hoveredPanelRef = useRef<"editor" | "preview" | null>(null);
  const scrollLockTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const saveTimerRef = useRef<number | null>(null);
  const mdFileInputRef = useRef<HTMLInputElement>(null);
  const docxFileInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  // ─── Auto-save nội dung vào localStorage (debounced 400ms, quota-safe) ───
  useEffect(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      try {
        localStorage.setItem(MD_STORAGE_KEY, JSON.stringify({ markdown, fileName }));
      } catch (e) {
        console.warn("Could not save markdown state:", e);
      }
    }, 400);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [markdown, fileName]);

  // ─── Cleanup rAF & timers on unmount ───
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      if (scrollLockTimerRef.current) window.clearTimeout(scrollLockTimerRef.current);
    };
  }, []);

  // ─── Markdown → HTML (sanitized): cập nhật preview khi markdown thay đổi ───
  useEffect(() => {
    if (skipPreviewUpdateRef.current) {
      skipPreviewUpdateRef.current = false;
      return;
    }
    if (previewRef.current) {
      const rawHtml = marked.parse(markdown) as string;
      previewRef.current.innerHTML = sanitizeHtml(rawHtml);
      setPreviewText(previewRef.current.innerText || "");
    }
  }, [markdown]);

  // ─── WYSIWYG → Markdown: đồng bộ ngược khi edit bên Word Editor ───
  const syncFromPreview = useCallback(() => {
    skipPreviewUpdateRef.current = true;
    const html = previewRef.current?.innerHTML || "";
    const md = htmlToMarkdown(html);
    setMarkdown(md);
    setPreviewText(previewRef.current?.innerText || "");
  }, []);

  // ─── Click outside đóng dropdown export ───
  useEffect(() => {
    if (!showExportMenu) return;
    const handler = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showExportMenu]);

  // ─── Cuộn đồng bộ (hỗ trợ cả chuột, touch & bàn phím, triệt tiêu feedback loop) ───
  const syncScrollFrom = useCallback((source: "editor" | "preview") => {
    if (hoveredPanelRef.current && hoveredPanelRef.current !== source) return;
    if (activeDriverRef.current && activeDriverRef.current !== source) return;

    activeDriverRef.current = source;
    if (scrollLockTimerRef.current) window.clearTimeout(scrollLockTimerRef.current);
    scrollLockTimerRef.current = window.setTimeout(() => {
      activeDriverRef.current = null;
    }, 120);

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const editor = mdEditorRef.current;
      const preview = previewContainerRef.current;
      if (!editor || !preview) return;
      if (source === "editor") {
        const max = editor.scrollHeight - editor.clientHeight;
        const pct = max > 0 ? editor.scrollTop / max : 0;
        preview.scrollTop = pct * Math.max(0, preview.scrollHeight - preview.clientHeight);
      } else {
        const max = preview.scrollHeight - preview.clientHeight;
        const pct = max > 0 ? preview.scrollTop / max : 0;
        editor.scrollTop = pct * Math.max(0, editor.scrollHeight - editor.clientHeight);
      }
    });
  }, []);

  const handleEditorScroll = useCallback(() => syncScrollFrom("editor"), [syncScrollFrom]);
  const handlePreviewScroll = useCallback(() => syncScrollFrom("preview"), [syncScrollFrom]);

  // ─── Đọc file Markdown (dùng chung cho Upload & Drag-Drop) ───
  const processMdFile = useCallback((file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = (ev.target?.result as string) || "";
      setMarkdown(text);
      toast.success(lang === "vi" ? `Đã tải "${file.name}" thành công!` : `Loaded "${file.name}" successfully!`);
    };
    reader.readAsText(file);
  }, [lang]);

  const handleUploadMd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processMdFile(file);
    e.target.value = "";
  };

  // ─── Đọc file .docx → mammoth → sanitize HTML → Markdown ───
  const processDocxFile = useCallback(async (file: File) => {
    if (file.name.toLowerCase().endsWith(".doc")) {
      toast.warning(
        lang === "vi"
          ? "Định dạng .doc cũ (Word 97-2003) không được hỗ trợ trực tiếp. Vui lòng lưu file sang .docx rồi tải lại."
          : "Legacy binary .doc format is not supported. Please save the file as .docx and try again."
      );
      return;
    }
    try {
      const arrayBuffer = await file.arrayBuffer();
      const mammothModule = await import("mammoth");
      const mammoth = mammothModule.default || mammothModule;
      const result = await (mammoth as any).convertToHtml({ arrayBuffer });
      const cleanHtml = sanitizeHtml(result.value || "");
      const md = htmlToMarkdown(cleanHtml);
      skipPreviewUpdateRef.current = true;
      if (previewRef.current) {
        previewRef.current.innerHTML = cleanHtml;
        setPreviewText(previewRef.current.innerText || "");
      }
      setMarkdown(md);
      setFileName(file.name.replace(/\.docx$/i, ".md"));
      toast.success(lang === "vi" ? `Đã import "${file.name}" thành công!` : `Imported "${file.name}" successfully!`);
    } catch (err: any) {
      toast.error(lang === "vi" ? `Lỗi đọc file: ${err.message}` : `Error reading file: ${err.message}`);
    }
  }, [lang]);

  const handleUploadDocx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await processDocxFile(file);
    e.target.value = "";
  };

  // ─── Drag & Drop cho từng khung ───
  const { isDragging: isDraggingMd, dropzoneProps: mdDropProps } = useDropzone({
    acceptedExtensions: [".md", ".markdown", ".mdx", ".txt"],
    onFilesDropped: (files) => {
      if (files[0]) processMdFile(files[0]);
    },
    lang,
  });

  const { isDragging: isDraggingDocx, dropzoneProps: docxDropProps } = useDropzone({
    acceptedExtensions: [".docx"],
    onFilesDropped: (files) => {
      if (files[0]) void processDocxFile(files[0]);
    },
    lang,
  });

  // ─── Download .md ───
  const handleDownloadMd = () => {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(lang === "vi" ? `Đã tải xuống "${fileName}"!` : `Downloaded "${fileName}"!`);
  };

  // ─── Download Word (.doc) từ rendered HTML (đã sanitize) ───
  const handleDownloadWord = () => {
    const html = sanitizeHtml(previewRef.current?.innerHTML || "");
    if (!html.trim()) {
      toast.warning(lang === "vi" ? "Không có nội dung để xuất!" : "No content to export!");
      return;
    }
    const docHtml = [
      '<html xmlns:o="urn:schemas-microsoft-com:office:office"',
      '      xmlns:w="urn:schemas-microsoft-com:office:word"',
      '      xmlns="http://www.w3.org/TR/REC-html40">',
      '<head><meta charset="utf-8">',
      '<style>',
      '  @page { size: A4; margin: 2.54cm; }',
      '  body { font-family: Calibri, "Segoe UI", Arial, sans-serif; font-size: 11pt; line-height: 1.7; color: #1a1a1a; }',
      '  h1 { font-size: 20pt; font-weight: bold; margin: 14pt 0 6pt; border-bottom: 1px solid #d0d0d0; padding-bottom: 4pt; }',
      '  h2 { font-size: 16pt; font-weight: bold; margin: 12pt 0 4pt; border-bottom: 1px solid #e8e8e8; padding-bottom: 3pt; }',
      '  h3 { font-size: 13pt; font-weight: bold; margin: 10pt 0 4pt; }',
      '  h4 { font-size: 11pt; font-weight: bold; margin: 8pt 0 3pt; }',
      '  p { margin: 0 0 6pt; }',
      '  strong, b { font-weight: bold; }',
      '  em, i { font-style: italic; }',
      '  del, s { text-decoration: line-through; }',
      '  a { color: #4f46e5; text-decoration: underline; }',
      '  code { font-family: Consolas, "Courier New", monospace; background: #f4f4f4; padding: 1px 4px; border-radius: 3px; font-size: 10pt; }',
      '  pre { font-family: Consolas, "Courier New", monospace; background: #f8f8f8; border: 1px solid #e0e0e0; padding: 8pt 10pt; border-radius: 4px; font-size: 9.5pt; white-space: pre-wrap; word-wrap: break-word; }',
      '  pre code { background: transparent; padding: 0; font-size: inherit; }',
      '  blockquote { border-left: 3pt solid #6366f1; padding: 4pt 0 4pt 10pt; margin: 6pt 0; color: #555; background: #f9f9ff; }',
      '  blockquote p:last-child { margin-bottom: 0; }',
      '  table { border-collapse: collapse; width: 100%; margin: 8pt 0; }',
      '  th, td { border: 1px solid #bbb; padding: 5pt 8pt; text-align: left; font-size: 10pt; }',
      '  th { background: #f0f0f0; font-weight: bold; }',
      '  ul, ol { margin: 4pt 0 8pt; padding-left: 22pt; }',
      '  li { margin: 2pt 0; line-height: 1.6; }',
      '  hr { border: none; border-top: 1px solid #ccc; margin: 12pt 0; }',
      '  img { max-width: 100%; }',
      '</style>',
      '</head>',
      `<body>${html}</body>`,
      '</html>',
    ].join('\n');
    const docName = fileName.replace(/\.(md|markdown|mdx|txt)$/i, "") + ".doc";
    const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = docName;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(lang === "vi" ? `Đã xuất Word "${docName}"!` : `Exported "${docName}"!`);
  };

  // ─── Download PDF (.pdf) từ rendered HTML (dynamic import jsPDF) ───
  const handleDownloadPdf = async () => {
    const html = sanitizeHtml(previewRef.current?.innerHTML || "");
    if (!html.trim()) {
      toast.warning(lang === "vi" ? "Không có nội dung để xuất!" : "No content to export!");
      return;
    }
    setIsExportingPdf(true);
    const container = document.createElement("div");
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });

      container.style.position = "fixed";
      container.style.top = "0";
      container.style.left = "0";
      container.style.width = "545px";
      container.style.backgroundColor = "#ffffff";
      container.style.color = "#0f172a";
      container.style.zIndex = "-99999";
      container.style.opacity = "0.01";
      container.style.pointerEvents = "none";
      container.innerHTML = `
        <style>
          * { box-sizing: border-box; }
          .md-pdf-body { font-family: Arial, "Segoe UI", Roboto, sans-serif; font-size: 12.5px; line-height: 1.65; color: #0f172a; word-break: break-word; }
          .md-pdf-body h1 { font-size: 21px; font-weight: 700; margin: 14px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #e2e8f0; }
          .md-pdf-body h2 { font-size: 17px; font-weight: 700; margin: 12px 0 6px; padding-bottom: 3px; border-bottom: 1px solid #f1f5f9; }
          .md-pdf-body h3 { font-size: 14px; font-weight: 700; margin: 10px 0 5px; }
          .md-pdf-body p { margin: 0 0 8px; }
          .md-pdf-body code { font-family: Consolas, monospace; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; font-size: 11px; }
          .md-pdf-body pre { background: #f8fafc; border: 1px solid #e2e8f0; padding: 8px 10px; border-radius: 4px; white-space: pre-wrap; margin: 8px 0; }
          .md-pdf-body pre code { background: transparent; padding: 0; }
          .md-pdf-body blockquote { border-left: 3px solid #6366f1; padding: 4px 0 4px 10px; margin: 8px 0; color: #475569; background: #f8fafc; }
          .md-pdf-body table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 11.5px; }
          .md-pdf-body th, .md-pdf-body td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; }
          .md-pdf-body th { background: #f1f5f9; font-weight: 700; }
          .md-pdf-body ul, .md-pdf-body ol { margin: 4px 0 8px; padding-left: 20px; }
          .md-pdf-body li { margin: 2px 0; }
          .md-pdf-body hr { border: none; border-top: 1px solid #cbd5e1; margin: 12px 0; }
          .md-pdf-body a { color: #4f46e5; text-decoration: underline; }
          .md-pdf-body img { max-width: 100%; height: auto; }
        </style>
        <div class="md-pdf-body">${html}</div>
      `;
      document.body.appendChild(container);

      const imgs = container.querySelectorAll("img");
      if (imgs.length > 0) {
        await Promise.all(
          Array.from(imgs).map(
            (img) =>
              new Promise<void>((res) => {
                if (img.complete) res();
                else {
                  img.onload = () => res();
                  img.onerror = () => res();
                }
              })
          )
        );
      }

      await new Promise<void>((resolve, reject) => {
        doc
          .html(container, {
            html2canvas: { scale: 1.5, useCORS: true, logging: false },
            margin: [25, 25, 25, 25],
            autoPaging: "text",
            x: 0,
            y: 0,
            width: 545,
            windowWidth: 545,
            callback: () => resolve(),
          })
          .catch((err) => reject(err));
      });

      const pdfName = fileName.replace(/\.(md|markdown|mdx|txt)$/i, "") + ".pdf";
      doc.save(pdfName);
      toast.success(lang === "vi" ? `Đã xuất PDF "${pdfName}"!` : `Exported "${pdfName}"!`);
    } catch (err: any) {
      toast.error(lang === "vi" ? `Lỗi xuất PDF: ${err.message}` : `PDF export error: ${err.message}`);
    } finally {
      if (container.parentNode) container.parentNode.removeChild(container);
      setIsExportingPdf(false);
    }
  };

  // ─── Copy Markdown source ───
  const handleCopyMd = async () => {
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied("md");
      toast.success(lang === "vi" ? "Đã sao chép Markdown!" : "Markdown copied!");
      setTimeout(() => setCopied(null), 2000);
    } catch (err) { console.error("Copy failed", err); }
  };

  // ─── Copy Word content (HTML rich-text → clipboard) ───
  const handleCopyWord = async () => {
    const html = sanitizeHtml(previewRef.current?.innerHTML || "");
    const text = previewRef.current?.innerText || "";
    if (!text) return;
    try {
      const item = new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      });
      await navigator.clipboard.write([item]);
    } catch {
      await navigator.clipboard.writeText(text);
    }
    setCopied("word");
    toast.success(lang === "vi" ? "Đã sao chép nội dung!" : "Content copied!");
    setTimeout(() => setCopied(null), 2000);
  };

  // ─── Ctrl+Click mở link trong Word Editor ───
  const handlePreviewClick = (e: React.MouseEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    const target = e.target as HTMLElement;
    const anchor = target.closest("a");
    const href = anchor?.getAttribute("href");
    if (href && /^https?:\/\/|^mailto:/i.test(href)) {
      e.preventDefault();
      window.open(href, "_blank", "noopener,noreferrer");
    }
  };

  // ─── Helper chèn text vào textarea mà giữ nguyên Undo stack (Ctrl+Z) ───
  const applyTextareaEdit = useCallback(
    (
      ta: HTMLTextAreaElement,
      replaceStart: number,
      replaceEnd: number,
      replacement: string,
      selectStart: number,
      selectEnd: number
    ) => {
      ta.focus();
      ta.setSelectionRange(replaceStart, replaceEnd);
      const beforeVal = ta.value;
      const inserted = document.execCommand("insertText", false, replacement);
      if (!inserted || ta.value === beforeVal) {
        const nextVal = beforeVal.slice(0, replaceStart) + replacement + beforeVal.slice(replaceEnd);
        setMarkdown(nextVal);
      } else {
        setMarkdown(ta.value);
      }
      requestAnimationFrame(() => {
        ta.focus();
        ta.setSelectionRange(selectStart, selectEnd);
      });
    },
    []
  );

  // ─── Markdown toolbar: chèn cú pháp inline vào textarea tại vị trí con trỏ ───
  const mdInsert = useCallback(
    (before: string, after: string, placeholder?: string) => {
      const ta = mdEditorRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const selected = ta.value.slice(start, end);
      const inner = selected || placeholder || "";
      const replacement = before + inner + after;
      applyTextareaEdit(
        ta,
        start,
        end,
        replacement,
        start + before.length,
        start + before.length + inner.length
      );
    },
    [applyTextareaEdit]
  );

  // ─── Markdown toolbar: chèn cú pháp đầu dòng (bảo toàn chữ trước con trỏ & hỗ trợ nhiều dòng) ───
  const mdInsertLine = useCallback(
    (prefix: string, placeholder?: string) => {
      const ta = mdEditorRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const text = ta.value;

      const lineStart = text.lastIndexOf("\n", start - 1) + 1;
      const nextNl = text.indexOf("\n", end);
      const lineEnd = nextNl === -1 ? text.length : nextNl;
      const block = text.slice(lineStart, lineEnd);

      if (!block.trim()) {
        const inner = placeholder || "";
        const replacement = prefix + inner;
        applyTextareaEdit(
          ta,
          lineStart,
          lineEnd,
          replacement,
          lineStart + prefix.length,
          lineStart + prefix.length + inner.length
        );
        return;
      }

      const lines = block.split("\n");
      const isOrdered = prefix === "1. ";
      const transformed = lines
        .map((line, idx) => `${isOrdered ? `${idx + 1}. ` : prefix}${line}`)
        .join("\n");

      const firstPrefixLen = isOrdered ? 3 : prefix.length;
      const selStart = start + firstPrefixLen;
      const selEnd = end + (transformed.length - block.length);
      applyTextareaEdit(ta, lineStart, lineEnd, transformed, selStart, selEnd);
    },
    [applyTextareaEdit]
  );

  const mdInsertLink = useCallback(() => {
    const url = prompt(lang === "vi" ? "Nhập URL:" : "Enter URL:");
    if (!url) return;
    const ta = mdEditorRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const label = ta.value.slice(start, end) || (lang === "vi" ? "liên kết" : "link");
    const replacement = `[${label}](${url})`;
    applyTextareaEdit(ta, start, end, replacement, start + 1, start + 1 + label.length);
  }, [lang, applyTextareaEdit]);

  const mdInsertTable = useCallback(() => {
    const table = "\n| Col 1 | Col 2 | Col 3 |\n| --- | --- | --- |\n| A | B | C |\n";
    mdInsert(table, "");
  }, [mdInsert]);

  const mdInsertHr = useCallback(() => {
    mdInsert("\n---\n", "");
  }, [mdInsert]);

  // ─── WYSIWYG formatting (document.execCommand) ───
  const execFormat = (command: string, value?: string) => {
    previewRef.current?.focus();
    document.execCommand(command, false, value);
    syncFromPreview();
  };

  const insertLink = () => {
    const url = prompt(lang === "vi" ? "Nhập URL:" : "Enter URL:");
    if (url) execFormat("createLink", url);
  };

  // Fix crash InvalidStateError khi bôi đen cắt ngang nhiều thẻ HTML
  const insertCode = () => {
    previewRef.current?.focus();
    const selection = window.getSelection();
    const selectedText = selection?.toString() || "";
    const safeText = escapeHtml(selectedText || "code");
    document.execCommand("insertHTML", false, `<code>${safeText}</code>`);
    syncFromPreview();
  };

  // ─── Bộ đếm ký tự cho mỗi panel ───
  const mdCounts = getCounts(markdown);
  const wordCounts = getCounts(previewText);

  // ─── Style constants ───
  const tbBtn = "p-2 md:p-1.5 flex-shrink-0 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 active:bg-slate-200 dark:active:bg-slate-700 text-slate-600 dark:text-slate-400 cursor-pointer transition-colors";
  const tbSep = "h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1 flex-shrink-0";
  const subBtn = "px-2.5 py-1.5 md:px-2 md:py-1 rounded-lg border border-slate-200/80 dark:border-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] md:text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-all flex-shrink-0";

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-[#0B0F1A]">
      {/* ─── Header (gọn trên mobile, đồng bộ design trên desktop) ─── */}
      <div className="flex-shrink-0 bg-white dark:bg-[#111827] px-3.5 py-2.5 md:px-6 md:py-4 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex items-center justify-between gap-2 md:gap-4">
          <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
            <div className="flex-shrink-0 h-8 w-8 md:h-10 md:w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/20">
              <BookOpen className="h-4 w-4 md:h-5 md:w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                {t("markdownEditor.title")}
              </h2>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                {t("markdownEditor.subtitle")}
              </p>
            </div>
          </div>

          {/* Phải: Reset Sample + Export dropdown + Clear */}
          <div className="flex items-center gap-1.5 md:gap-2 flex-shrink-0">
            <button
              onClick={() => {
                setMarkdown(DEFAULT_MARKDOWN);
                setFileName("document.md");
                toast.info(lang === "vi" ? "Đã tải lại văn bản mẫu!" : "Sample document loaded!");
              }}
              className="p-2 md:px-3 md:py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all shadow-xs"
              title={t("markdownEditor.resetSample")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{t("markdownEditor.resetSample")}</span>
            </button>

            <div className="relative" ref={exportMenuRef}>
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                disabled={isExportingPdf}
                className="px-2.5 py-2 md:px-3.5 md:py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-md shadow-indigo-600/20"
              >
                {isExportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                <span>{t("markdownEditor.export")}</span>
                <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${showExportMenu ? "rotate-180" : ""}`} />
              </button>
              {showExportMenu && (
                <div className="absolute right-0 top-full mt-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-30 min-w-[190px] overflow-hidden animate-fade-in">
                  <button
                    onClick={() => { handleDownloadMd(); setShowExportMenu(false); }}
                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-emerald-500" />
                    {t("markdownEditor.exportMd")}
                  </button>
                  <button
                    onClick={() => { handleDownloadWord(); setShowExportMenu(false); }}
                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors border-t border-slate-100 dark:border-slate-800/60"
                  >
                    <FileDown className="h-3.5 w-3.5 text-sky-500" />
                    {t("markdownEditor.exportWord")}
                  </button>
                  <button
                    onClick={() => { setShowExportMenu(false); void handleDownloadPdf(); }}
                    className="w-full px-4 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors border-t border-slate-100 dark:border-slate-800/60"
                  >
                    <FileText className="h-3.5 w-3.5 text-rose-500" />
                    {t("markdownEditor.exportPdf")}
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => { setMarkdown(""); toast.success(lang === "vi" ? "Đã xóa nội dung!" : "Content cleared!"); }}
              className="p-2 md:px-3 md:py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-900/50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all shadow-xs"
              title={t("common.clear")}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("common.clear")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ─── Mobile View Switcher (MD / Word / Split) — chỉ hiển thị trên < md ─── */}
      <div className="flex md:hidden items-center gap-1 px-3 py-2 bg-slate-100/90 dark:bg-[#0d1117] border-b border-slate-200 dark:border-slate-800/80 flex-shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab("markdown")}
          className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            mobileTab === "markdown"
              ? "bg-white dark:bg-[#111827] text-indigo-600 dark:text-indigo-400 shadow-xs border border-slate-200/80 dark:border-slate-700"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>{t("markdownEditor.markdownSource")}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("word")}
          className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            mobileTab === "word"
              ? "bg-white dark:bg-[#111827] text-emerald-600 dark:text-emerald-400 shadow-xs border border-slate-200/80 dark:border-slate-700"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{t("markdownEditor.wordEditor")}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("split")}
          className={`py-1.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
            mobileTab === "split"
              ? "bg-white dark:bg-[#111827] text-sky-600 dark:text-sky-400 shadow-xs border border-slate-200/80 dark:border-slate-700"
              : "text-slate-500 dark:text-slate-400"
          }`}
          title={lang === "vi" ? "Chia đôi màn hình" : "Split view"}
        >
          <Columns className="h-3.5 w-3.5" />
          <span className="hidden xs:inline">{lang === "vi" ? "Chia đôi" : "Split"}</span>
        </button>
      </div>

      {/* ─── Editor Body — Responsive Tab/Split View ─── */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">

        {/* ═══ Trái: Markdown Source Editor ═══ */}
        <div
          {...mdDropProps}
          className={`${mobileTab === "word" ? "hidden md:flex" : "flex"} flex-1 flex-col md:border-r ${
            mobileTab === "split" ? "border-b md:border-b-0" : ""
          } border-slate-200 dark:border-slate-800/80 min-w-0 min-h-0 relative transition-colors ${
            isDraggingMd ? "ring-2 ring-inset ring-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20" : ""
          }`}
          onPointerEnter={() => { hoveredPanelRef.current = "editor"; }}
          onPointerLeave={() => { if (hoveredPanelRef.current === "editor") hoveredPanelRef.current = null; }}
          onTouchStart={() => { hoveredPanelRef.current = "editor"; }}
        >
          {/* Sub-header: label + Upload .md + Copy */}
          <div className="flex-shrink-0 px-3 md:px-4 py-1.5 md:py-2 bg-white dark:bg-[#111827] border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Edit3 className="h-3.5 w-3.5 text-indigo-500 flex-shrink-0" />
              <span className="text-[11px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">
                {t("markdownEditor.markdownSource")}
              </span>
              <span className="text-[10px] font-mono text-slate-400 truncate hidden sm:inline">
                ({fileName})
              </span>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <input ref={mdFileInputRef} type="file" accept=".md,.markdown,.mdx,.txt" onChange={handleUploadMd} className="hidden" />
              <button onClick={() => mdFileInputRef.current?.click()} className={subBtn}>
                <Upload className="h-3 w-3" />
                <span>{t("markdownEditor.upload")}</span>
              </button>
              <button onClick={handleCopyMd} className={subBtn}>
                {copied === "md" ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                <span>{copied === "md" ? (lang === "vi" ? "Đã chép" : "Copied") : (lang === "vi" ? "Sao chép" : "Copy")}</span>
              </button>
            </div>
          </div>

          {/* Markdown toolbar — 1 hàng cuộn ngang mượt trên mobile, wrap trên desktop */}
          <div className="flex-shrink-0 px-2.5 md:px-3 py-1 md:py-1.5 bg-white dark:bg-[#111827] border-b border-slate-100 dark:border-slate-800/60 flex items-center gap-0.5 flex-nowrap overflow-x-auto no-scrollbar md:flex-wrap">
            <button onClick={() => mdInsert("**", "**", lang === "vi" ? "chữ đậm" : "bold")} className={tbBtn} title="Bold **text**"><Bold className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => mdInsert("*", "*", lang === "vi" ? "chữ nghiêng" : "italic")} className={tbBtn} title="Italic *text*"><Italic className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => mdInsert("~~", "~~", lang === "vi" ? "gạch ngang" : "strikethrough")} className={tbBtn} title="Strikethrough ~~text~~"><Strikethrough className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <div className={tbSep} />
            <button onClick={() => mdInsertLine("# ", "Heading 1")} className={tbBtn} title="# Heading 1"><Heading1 className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => mdInsertLine("## ", "Heading 2")} className={tbBtn} title="## Heading 2"><Heading2 className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => mdInsertLine("### ", "Heading 3")} className={tbBtn} title="### Heading 3"><Heading3 className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <div className={tbSep} />
            <button onClick={() => mdInsertLine("- ", lang === "vi" ? "mục" : "item")} className={tbBtn} title="- Bullet list"><List className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => mdInsertLine("1. ", lang === "vi" ? "mục" : "item")} className={tbBtn} title="1. Numbered list"><ListOrdered className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <div className={tbSep} />
            <button onClick={() => mdInsert("`", "`", "code")} className={tbBtn} title="`inline code`"><Code2 className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={mdInsertLink} className={tbBtn} title="[text](url)"><Link className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => mdInsertLine("> ", lang === "vi" ? "trích dẫn" : "quote")} className={tbBtn} title="> Blockquote"><Quote className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={mdInsertTable} className={tbBtn} title="Insert table"><Table className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={mdInsertHr} className={tbBtn} title="--- Horizontal rule"><Minus className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
          </div>

          <textarea
            ref={mdEditorRef}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            onScroll={handleEditorScroll}
            className="flex-1 w-full p-3.5 md:p-4 bg-white dark:bg-[#0d1117] text-slate-800 dark:text-slate-200 font-mono text-base md:text-sm leading-relaxed resize-none focus:outline-none"
            placeholder={lang === "vi" ? "Nhập, dán hoặc kéo thả file .md tại đây..." : "Type, paste or drop a .md file here..."}
            spellCheck={false}
          />

          {/* Footer: bộ đếm Markdown */}
          <div className="flex-shrink-0 px-3.5 md:px-4 py-1.5 bg-slate-50/80 dark:bg-[#0B0F1A]/60 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 font-mono">
            <span>{mdCounts.chars.toLocaleString()} {lang === "vi" ? "ký tự" : "chars"} · {mdCounts.words.toLocaleString()} {lang === "vi" ? "từ" : "words"}</span>
            <span>{mdCounts.lines.toLocaleString()} {lang === "vi" ? "dòng" : "lines"}</span>
          </div>
        </div>

        {/* ═══ Phải: WYSIWYG / Word Editor ═══ */}
        <div
          {...docxDropProps}
          className={`${mobileTab === "markdown" ? "hidden md:flex" : "flex"} flex-1 flex-col min-w-0 min-h-0 relative transition-colors ${
            isDraggingDocx ? "ring-2 ring-inset ring-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20" : ""
          }`}
          onPointerEnter={() => { hoveredPanelRef.current = "preview"; }}
          onPointerLeave={() => { if (hoveredPanelRef.current === "preview") hoveredPanelRef.current = null; }}
          onTouchStart={() => { hoveredPanelRef.current = "preview"; }}
        >
          {/* Sub-header: label + Upload .docx + Copy */}
          <div className="flex-shrink-0 px-3 md:px-4 py-1.5 md:py-2 bg-white dark:bg-[#111827] border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Eye className="h-3.5 w-3.5 text-emerald-500" />
              <span className="text-[11px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">
                {t("markdownEditor.wordEditor")}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input ref={docxFileInputRef} type="file" accept=".docx" onChange={handleUploadDocx} className="hidden" />
              <button onClick={() => docxFileInputRef.current?.click()} className={subBtn}>
                <Upload className="h-3 w-3" />
                <span>{t("markdownEditor.uploadDocx")}</span>
              </button>
              <button onClick={handleCopyWord} className={subBtn}>
                {copied === "word" ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                <span>{copied === "word" ? (lang === "vi" ? "Đã chép" : "Copied") : (lang === "vi" ? "Sao chép" : "Copy")}</span>
              </button>
            </div>
          </div>

          {/* Toolbar — 1 hàng cuộn ngang mượt trên mobile, wrap trên desktop */}
          <div className="flex-shrink-0 px-2.5 md:px-3 py-1 md:py-1.5 bg-white dark:bg-[#111827] border-b border-slate-100 dark:border-slate-800/60 flex items-center gap-0.5 flex-nowrap overflow-x-auto no-scrollbar md:flex-wrap">
            <button onClick={() => execFormat("bold")} className={tbBtn} title="Bold (Ctrl+B)"><Bold className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => execFormat("italic")} className={tbBtn} title="Italic (Ctrl+I)"><Italic className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => execFormat("strikeThrough")} className={tbBtn} title="Strikethrough"><Strikethrough className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <div className={tbSep} />
            <button onClick={() => execFormat("formatBlock", "h1")} className={tbBtn} title="Heading 1"><Heading1 className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => execFormat("formatBlock", "h2")} className={tbBtn} title="Heading 2"><Heading2 className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => execFormat("formatBlock", "h3")} className={tbBtn} title="Heading 3"><Heading3 className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <div className={tbSep} />
            <button onClick={() => execFormat("insertUnorderedList")} className={tbBtn} title="Bullet List"><List className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => execFormat("insertOrderedList")} className={tbBtn} title="Numbered List"><ListOrdered className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <div className={tbSep} />
            <button onClick={insertCode} className={tbBtn} title="Inline Code"><Code2 className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={insertLink} className={tbBtn} title="Insert Link"><Link className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => execFormat("formatBlock", "blockquote")} className={tbBtn} title="Blockquote"><Quote className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
            <button onClick={() => execFormat("insertHorizontalRule")} className={tbBtn} title="Horizontal Rule"><Minus className="h-4 w-4 md:h-3.5 md:w-3.5" /></button>
          </div>

          {/* WYSIWYG Content Area */}
          <div
            ref={previewContainerRef}
            className="flex-1 overflow-auto bg-white dark:bg-[#0d1117]"
            onScroll={handlePreviewScroll}
          >
            <div
              ref={previewRef}
              contentEditable
              onInput={syncFromPreview}
              onClick={handlePreviewClick}
              className="markdown-preview outline-none min-h-full p-4 md:p-6 text-slate-800 dark:text-slate-200 text-[15px] leading-relaxed"
              suppressContentEditableWarning
            />
          </div>

          {/* Footer: bộ đếm Word + hint Ctrl+Click */}
          <div className="flex-shrink-0 px-3.5 md:px-4 py-1.5 bg-slate-50/80 dark:bg-[#0B0F1A]/60 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 font-mono">
            <span>{wordCounts.chars.toLocaleString()} {lang === "vi" ? "ký tự" : "chars"} · {wordCounts.words.toLocaleString()} {lang === "vi" ? "từ" : "words"}</span>
            <span className="text-[9px] text-slate-400/70 dark:text-slate-500/70 hidden md:inline">
              {t("markdownEditor.ctrlClickHint")}
            </span>
            <span>{wordCounts.lines.toLocaleString()} {lang === "vi" ? "dòng" : "lines"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
