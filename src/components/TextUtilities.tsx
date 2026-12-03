import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { TextUtilsState } from "../types";
import { useI18n } from "../utils/i18n";
import { navigateTo } from "../utils/navigation";
import { 
  Copy, 
  Check, 
  Trash2, 
  Search, 
  ArrowUpDown,
  Filter,
  CheckCircle,
  Type,
  Scissors,
  HelpCircle,
  Info,
  Sliders,
  Sparkles
} from "lucide-react";

interface TextUtilitiesProps {
  state: TextUtilsState;
  onChange: (newState: Partial<TextUtilsState>) => void;
  subSlug?: string;
  hideInnerHeader?: boolean;
}

export default function TextUtilities({ state, onChange, subSlug, hideInnerHeader = false }: TextUtilitiesProps) {
  const { t, lang } = useI18n();
  // Sub-tab navigation
  const [activeSubTab, setActiveSubTab] = useState<"case-converter" | "text-utilities" | "string-cutter">("case-converter");

  useEffect(() => {
    if (subSlug === "chuyen-doi-kieu-chu" || subSlug === "case-converter") {
      setActiveSubTab("case-converter");
    } else if (subSlug === "dem-tu-va-loc-trung" || subSlug === "word-counter-duplicate-filter" || subSlug === "van-ban-va-loc-trung") {
      setActiveSubTab("text-utilities");
    } else if (subSlug === "cat-va-thay-the-chuoi" || subSlug === "string-cutter") {
      setActiveSubTab("string-cutter");
    }
  }, [subSlug]);

  // State for Case Converter
  const [caseInputText, setCaseInputText] = useState("Vibe Code AIO - Universal Developer Toolset\nHello Google AI Studio!\nJavascript & Typescript React App");
  const [caseOutputText, setCaseOutputText] = useState("");
  const [activeCaseFormat, setActiveCaseFormat] = useState<string>("");
  const [caseCopied, setCaseCopied] = useState(false);

  // State for Line Slicer / Cutter
  const [slicerInputText, setSlicerInputText] = useState("john.doe@company.com\nsarah.smith@organization.org\nalex.developer@techhub.io\nmarketing.team@globalcorp.net");
  const [slicerOutputText, setSlicerOutputText] = useState("");
  const [sliceLength, setSliceLength] = useState<number>(19);
  const [slicePosition, setSlicePosition] = useState<"start" | "end">("start");
  const [sliceCutMode, setSliceCutMode] = useState<"keep" | "remove">("remove");
  const [slicerFindQuery, setSlicerFindQuery] = useState("@");
  const [slicerReplaceQuery, setSlicerReplaceQuery] = useState(" [at] ");
  const [slicerIsRegex, setSlicerIsRegex] = useState(false);
  const [slicerMatchCase, setSlicerMatchCase] = useState(false);
  const [slicerCopied, setSlicerCopied] = useState(false);
  const [enableSlicerSearchReplace, setEnableSlicerSearchReplace] = useState(false);

  // Existing Text Utilities output & state
  const [outputText, setOutputText] = useState("");
  const [copied, setCopied] = useState(false);
  const [originalTextBackup, setOriginalTextBackup] = useState("");
  const [lastUnsortedText, setLastUnsortedText] = useState("");
  const [activeFilter, setActiveFilter] = useState<"none" | "remove" | "frequency" | "uniques" | "duplicates">("none");
  const [freqFilterMode, setFreqFilterMode] = useState<"all" | "unique" | "duplicates">("all");
  const [activeSort, setActiveSort] = useState<"none" | "original" | "ascending" | "descending" | "shuffle">("original");

  // Pipeline options for Duplicate Filter
  const [primaryFilterMode, setPrimaryFilterMode] = useState<"remove" | "uniques" | "duplicates" | "frequency">("remove");
  const [enableSort, setEnableSort] = useState<boolean>(false);
  const [sortType, setSortType] = useState<"ascending" | "descending" | "shuffle">("ascending");
  const [enableSearchReplace, setEnableSearchReplace] = useState<boolean>(false);
  const [enableRemoveEmpty, setEnableRemoveEmpty] = useState<boolean>(false);

  // Keep a backup of original order lines
  useEffect(() => {
    if (!originalTextBackup && state.inputText) {
      setOriginalTextBackup(state.inputText);
    }
  }, [state.inputText, originalTextBackup]);

  const handleSubTabChange = (tab: "case-converter" | "text-utilities" | "string-cutter") => {
    setActiveSubTab(tab);
    if (tab === "case-converter") {
      navigateTo("/text-suite/case-converter");
    } else if (tab === "text-utilities") {
      navigateTo("/text-suite/word-counter-duplicate-filter");
    } else if (tab === "string-cutter") {
      navigateTo("/text-suite/string-cutter");
    }
  };

  const showToast = (msg: string, type: "success" | "error" | "info" | "warning" = "info") => {
    toast[type](msg);
  };

  // Helper to copy text to clipboard
  const copyToClipboard = async (text: string, setCopiedState: (val: boolean) => void) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState(true);
      showToast("Copied to clipboard!");
      setTimeout(() => setCopiedState(false), 2000);
    } catch (err) {
      console.error("Failed to copy", err);
    }
  };

  // 1. Text Counts Calculations (Helper for count panels)
  const getCounts = (text: string, countSpaces: boolean, countEmpty: boolean) => {
    let charCount = 0;
    if (countSpaces) {
      charCount = text.length;
    } else {
      charCount = text.replace(/\s/g, "").length;
    }

    const lines = text.split(/\r?\n/);
    let lineCount = 0;
    if (countEmpty) {
      lineCount = text === "" ? 0 : lines.length;
    } else {
      lineCount = lines.filter(line => line.trim() !== "").length;
    }

    const words = text.trim().split(/\s+/).filter(word => word !== "");
    const wordCount = words.length;

    return { charCount, lineCount, wordCount };
  };

  // 2. Case Conversion Handlers
  const handleCaseConvert = (format: string) => {
    const text = caseInputText || "";
    if (!text) {
      showToast("Please enter text first!");
      return;
    }

    const lines = text.split(/\r?\n/);
    let resultLines = [...lines];

    switch (format) {
      case "UPPERCASE":
        resultLines = lines.map(line => line.toUpperCase());
        break;
      case "lowercase":
        resultLines = lines.map(line => line.toLowerCase());
        break;
      case "Capitalize":
        resultLines = lines.map(line => 
          line.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
        );
        break;
      case "camelCase":
        resultLines = lines.map(line => {
          const cleaned = line.replace(/[^a-zA-Z0-9\s-_]/g, '').trim();
          if (!cleaned) return "";
          return cleaned
            .replace(/[-_\s]+(.)?/g, (_, c) => c ? c.toUpperCase() : '')
            .replace(/^(.)/, c => c.toLowerCase());
        });
        break;
      case "snake_case":
        resultLines = lines.map(line => {
          return line
            .replace(/([a-z])([A-Z])/g, '$1_$2')
            .replace(/[^a-zA-Z0-9\s-_]/g, '')
            .trim()
            .replace(/[-\s]+/g, '_')
            .toLowerCase();
        });
        break;
      case "PascalCase":
        resultLines = lines.map(line => {
          const cleaned = line.replace(/[^a-zA-Z0-9\s-_]/g, '').trim();
          if (!cleaned) return "";
          return cleaned
            .replace(/[-_\s]+(.)?/g, (_, c) => c ? c.toUpperCase() : '')
            .replace(/^(.)/, c => c.toUpperCase());
        });
        break;
      case "kebab-case":
        resultLines = lines.map(line => {
          return line
            .replace(/([a-z])([A-Z])/g, '$1-$2')
            .replace(/[^a-zA-Z0-9\s-_]/g, '')
            .trim()
            .replace(/[_\s]+/g, '-')
            .toLowerCase();
        });
        break;
      default:
        break;
    }

    setCaseOutputText(resultLines.join("\n"));
    setActiveCaseFormat(format);
    showToast(`Converted to ${format}!`);
  };

  // Unified Pipeline Executor for Duplicate Filter with Options (Sort, Search & Replace, Remove Empty)
  const handleExecuteFilterPipeline = (overrideFilter?: "remove" | "uniques" | "duplicates" | "frequency") => {
    const text = state.inputText || "";
    if (!text.trim()) {
      showToast(lang === "vi" ? "Vui lòng nhập văn bản cần xử lý!" : "Please enter text to process!", "warning");
      return;
    }

    const currentFilter = overrideFilter || primaryFilterMode;
    let workingText = text;

    // Step 1: Search & Replace if enabled as an option
    if (enableSearchReplace && state.findQuery) {
      const find = state.findQuery;
      const replace = state.replaceQuery || "";
      try {
        if (state.isRegex) {
          const flags = "g" + (state.matchCase ? "" : "i");
          const regex = new RegExp(find, flags);
          workingText = workingText.replace(regex, replace);
        } else {
          if (state.matchCase) {
            workingText = workingText.split(find).join(replace);
          } else {
            const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, "gi");
            workingText = workingText.replace(regex, replace);
          }
        }
      } catch (err: any) {
        showToast(`Regex Error: ${err.message}`, "error");
        return;
      }
    }

    // Step 2: Split into lines & handle empty lines option
    let lines = workingText.split(/\r?\n/);
    if (enableRemoveEmpty) {
      lines = lines.filter((l) => l.trim() !== "");
    }

    // Step 3: Apply Primary Filter Mode
    let processedLines: string[] = [];
    const freqMap: Record<string, number> = {};
    for (const line of lines) {
      freqMap[line] = (freqMap[line] || 0) + 1;
    }

    if (currentFilter === "remove") {
      const seen = new Set<string>();
      for (const line of lines) {
        if (!seen.has(line)) {
          seen.add(line);
          processedLines.push(line);
        }
      }
    } else if (currentFilter === "uniques") {
      processedLines = lines.filter((line) => freqMap[line] === 1);
    } else if (currentFilter === "duplicates") {
      const seen = new Set<string>();
      for (const line of lines) {
        if (freqMap[line] > 1 && !seen.has(line)) {
          seen.add(line);
          processedLines.push(line);
        }
      }
    } else if (currentFilter === "frequency") {
      const order: string[] = [];
      const seen = new Set<string>();
      for (const line of lines) {
        if (!seen.has(line)) {
          seen.add(line);
          if (freqFilterMode === "unique" && freqMap[line] === 1) order.push(line);
          else if (freqFilterMode === "duplicates" && freqMap[line] > 1) order.push(line);
          else if (freqFilterMode === "all") order.push(line);
        }
      }
      processedLines = order.map((line) => `[x${freqMap[line]}] ${line}`);
    } else {
      processedLines = lines;
    }

    // Step 4: Apply Sorting if enabled as an option
    if (enableSort) {
      if (sortType === "ascending") {
        processedLines = [...processedLines].sort((a, b) => a.localeCompare(b));
      } else if (sortType === "descending") {
        processedLines = [...processedLines].sort((a, b) => b.localeCompare(a));
      } else if (sortType === "shuffle") {
        for (let i = processedLines.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [processedLines[i], processedLines[j]] = [processedLines[j], processedLines[i]];
        }
      }
    }

    const finalResult = processedLines.join("\n");
    setOutputText(finalResult);
    setLastUnsortedText(finalResult);
    setActiveFilter(currentFilter);
    setPrimaryFilterMode(currentFilter);

    showToast(
      lang === "vi" 
        ? `Đã xử lý xong: ${processedLines.length} dòng kết quả!` 
        : `Processed successfully: ${processedLines.length} lines!`,
      "success"
    );
  };

  // Unified Pipeline Executor for String Cutter with Search & Replace Option
  const handleExecuteSlicePipeline = () => {
    const text = slicerInputText || "";
    if (!text.trim()) {
      showToast(lang === "vi" ? "Vui lòng nhập văn bản cần cắt!" : "Please enter text to cut!", "warning");
      return;
    }

    const lines = text.split(/\r?\n/);
    const len = Number(sliceLength) || 0;

    // Step 1: Slice characters
    const slicedLines = lines.map((line) => {
      if (sliceCutMode === "keep") {
        // Cắt lấy: giữ lại N ký tự
        if (slicePosition === "start") {
          return line.slice(0, len);
        } else {
          if (line.length <= len) return line;
          return line.slice(-len);
        }
      } else {
        // Cắt bỏ: loại bỏ N ký tự
        if (slicePosition === "start") {
          return line.slice(len);
        } else {
          if (line.length <= len) return "";
          return line.slice(0, -len);
        }
      }
    });

    let resultText = slicedLines.join("\n");

    // Step 2: Apply Search & Replace if enabled
    if (enableSlicerSearchReplace && slicerFindQuery) {
      try {
        if (slicerIsRegex) {
          const flags = "g" + (slicerMatchCase ? "" : "i");
          const regex = new RegExp(slicerFindQuery, flags);
          resultText = resultText.replace(regex, slicerReplaceQuery || "");
        } else {
          if (slicerMatchCase) {
            resultText = resultText.split(slicerFindQuery).join(slicerReplaceQuery || "");
          } else {
            const escaped = slicerFindQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, "gi");
            resultText = resultText.replace(regex, slicerReplaceQuery || "");
          }
        }
      } catch (err: any) {
        showToast(`Regex Error: ${err.message}`, "error");
        return;
      }
    }

    setSlicerOutputText(resultText);
    const modeLabel = sliceCutMode === "keep"
      ? (lang === "vi" ? "lấy" : "kept")
      : (lang === "vi" ? "bỏ" : "removed");
    showToast(
      lang === "vi"
        ? `Đã cắt ${modeLabel} ${len} ký tự (${slicePosition === "start" ? "đầu" : "cuối"}) ${enableSlicerSearchReplace ? "kèm thay thế chuỗi!" : "thành công!"}`
        : `${sliceCutMode === "keep" ? "Kept" : "Removed"} ${len} chars from ${slicePosition} ${enableSlicerSearchReplace ? "with replacement!" : "successfully!"}`,
      "success"
    );
  };

  const handleSlicerSearchReplace = () => {
    const baseText = slicerOutputText || slicerInputText || "";
    if (!baseText) {
      showToast("Please enter text first!", "warning");
      return;
    }
    const find = slicerFindQuery || "";
    const replace = slicerReplaceQuery || "";

    if (!find) {
      showToast("Please enter a search keyword!", "warning");
      return;
    }

    let newText = baseText;
    let matchCount = 0;

    try {
      if (slicerIsRegex) {
        const flags = "g" + (slicerMatchCase ? "" : "i");
        const regex = new RegExp(find, flags);
        const matches = baseText.match(regex);
        matchCount = matches ? matches.length : 0;
        if (matchCount > 0) {
          newText = baseText.replace(regex, replace);
        }
      } else {
        if (slicerMatchCase) {
          const parts = baseText.split(find);
          matchCount = parts.length - 1;
          if (matchCount > 0) {
            newText = parts.join(replace);
          }
        } else {
          const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const regex = new RegExp(escaped, "gi");
          const matches = baseText.match(regex);
          matchCount = matches ? matches.length : 0;
          if (matchCount > 0) {
            newText = baseText.replace(regex, replace);
          }
        }
      }

      if (matchCount === 0) {
        showToast(`No matches found for "${find}"!`, "warning");
      } else {
        setSlicerOutputText(newText);
        showToast(`Successfully replaced ${matchCount} occurrence(s) of "${find}"!`, "success");
      }
    } catch (err: any) {
      showToast(`Regex Syntax Error: ${err.message}`, "error");
    }
  };

  // 4. Existing Text Utilities Handlers
  const handleRemoveDuplicates = () => {
    const text = state.inputText || "";
    if (!text) {
      showToast("Please enter text first!");
      return;
    }
    const lines = text.split(/\r?\n/);
    const seen = new Set<string>();
    const uniqueLines: string[] = [];

    for (const line of lines) {
      if (!seen.has(line)) {
        seen.add(line);
        uniqueLines.push(line);
      }
    }
    const result = uniqueLines.join("\n");
    setOutputText(result);
    setLastUnsortedText(result);
    setActiveFilter("remove");
    setActiveSort("original");
    showToast("Duplicate lines removed!");
  };

  const handleRemoveEmptyLines = () => {
    const text = state.inputText || "";
    if (!text) {
      showToast("Please enter text first!");
      return;
    }
    const lines = text.split(/\r?\n/);
    const cleanedLines = lines.filter(line => line.trim() !== "");
    const result = cleanedLines.join("\n");
    setOutputText(result);
    setLastUnsortedText(result);
    showToast("Empty lines removed!");
  };

  const handleCountFrequency = (targetMode?: "all" | "unique" | "duplicates") => {
    const mode = targetMode !== undefined ? targetMode : freqFilterMode;
    const text = state.inputText || "";
    if (!text) {
      showToast("Please enter text first!", "warning");
      return;
    }
    const lines = text.split(/\r?\n/);
    const frequencyMap: { [key: string]: number } = {};
    const order: string[] = [];

    for (const line of lines) {
      if (frequencyMap[line] === undefined) {
        frequencyMap[line] = 0;
        order.push(line);
      }
      frequencyMap[line]++;
    }

    let filteredOrder = order;
    if (mode === "unique") {
      filteredOrder = order.filter((line) => frequencyMap[line] === 1);
    } else if (mode === "duplicates") {
      filteredOrder = order.filter((line) => frequencyMap[line] > 1);
    }

    const reportLines = filteredOrder.map((line) => `[x${frequencyMap[line]}] ${line}`);
    const result = reportLines.join("\n");
    setOutputText(result);
    setLastUnsortedText(result);
    setActiveFilter("frequency");
    setFreqFilterMode(mode);
    setActiveSort("original");

    const toastMsg =
      mode === "unique"
        ? (lang === "vi" ? "Đã lọc tần suất: Chỉ bản ghi lặp 1 lần!" : "Filtered frequency: Unique records (Count = 1)!")
        : mode === "duplicates"
        ? (lang === "vi" ? "Đã lọc tần suất: Bản ghi lặp > 1 lần!" : "Filtered frequency: Duplicate records (Count > 1)!")
        : (lang === "vi" ? "Đã tính tần suất xuất hiện tất cả dòng!" : "Line frequencies calculated!");
    showToast(toastMsg, "success");
  };

  const handleFilterUniques = () => {
    const text = state.inputText || "";
    if (!text) {
      showToast("Please enter text first!", "warning");
      return;
    }
    const lines = text.split(/\r?\n/);
    const frequencyMap: { [key: string]: number } = {};

    for (const line of lines) {
      frequencyMap[line] = (frequencyMap[line] || 0) + 1;
    }

    const strictlyUniques = lines.filter((line) => frequencyMap[line] === 1);
    const result = strictlyUniques.join("\n");
    setOutputText(result);
    setLastUnsortedText(result);
    setActiveFilter("uniques");
    setActiveSort("original");
    showToast(
      lang === "vi"
        ? `Đã lọc ${strictlyUniques.length} bản ghi chỉ xuất hiện 1 lần!`
        : `Filtered ${strictlyUniques.length} strictly unique lines!`,
      "success"
    );
  };

  const handleFilterDuplicates = () => {
    const text = state.inputText || "";
    if (!text) {
      showToast("Please enter text first!", "warning");
      return;
    }
    const lines = text.split(/\r?\n/);
    const frequencyMap: { [key: string]: number } = {};

    for (const line of lines) {
      frequencyMap[line] = (frequencyMap[line] || 0) + 1;
    }

    const duplicateLines = lines.filter((line) => frequencyMap[line] > 1);
    const result = duplicateLines.join("\n");
    setOutputText(result);
    setLastUnsortedText(result);
    setActiveFilter("duplicates");
    setActiveSort("original");
    showToast(
      lang === "vi"
        ? `Đã trích xuất ${duplicateLines.length} dòng trùng lặp (> 1 lần)!`
        : `Filtered ${duplicateLines.length} duplicate lines (> 1 time)!`,
      "success"
    );
  };

  const handleSort = (type: "original" | "ascending" | "descending" | "shuffle") => {
    const baseText = outputText || state.inputText || "";
    if (!baseText) {
      showToast("Please enter text first!");
      return;
    }

    if (type === "original") {
      setActiveSort("original");
      const restored = lastUnsortedText || state.inputText || "";
      setOutputText(restored);
      showToast("Restored to original order!");
      return;
    }

    if (activeSort === "original" || activeSort === "none") {
      setLastUnsortedText(baseText);
    }

    const lines = baseText.split(/\r?\n/);
    let sortedLines: string[] = [];

    if (type === "ascending") {
      sortedLines = [...lines].sort((a, b) => a.localeCompare(b));
      setActiveSort("ascending");
      showToast("Sorted ascending (A → Z)!");
    } else if (type === "descending") {
      sortedLines = [...lines].sort((a, b) => b.localeCompare(a));
      setActiveSort("descending");
      showToast("Sorted descending (Z → A)!");
    } else if (type === "shuffle") {
      sortedLines = [...lines];
      for (let i = sortedLines.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [sortedLines[i], sortedLines[j]] = [sortedLines[j], sortedLines[i]];
      }
      setActiveSort("shuffle");
      showToast("Shuffled lines randomly!");
    }

    setOutputText(sortedLines.join("\n"));
  };

  const handleSearchReplace = () => {
    const baseText = outputText || state.inputText || "";
    if (!baseText) {
      showToast("Please enter text first!", "warning");
      return;
    }
    const find = state.findQuery || "";
    const replace = state.replaceQuery || "";

    if (!find) {
      showToast("Please enter a search keyword!", "warning");
      return;
    }

    let newText = baseText;
    let matchCount = 0;

    try {
      if (state.isRegex) {
        const flags = "g" + (state.matchCase ? "" : "i");
        const regex = new RegExp(find, flags);
        const matches = baseText.match(regex);
        matchCount = matches ? matches.length : 0;
        if (matchCount > 0) {
          newText = baseText.replace(regex, replace);
        }
      } else {
        if (state.matchCase) {
          const parts = baseText.split(find);
          matchCount = parts.length - 1;
          if (matchCount > 0) {
            newText = parts.join(replace);
          }
        } else {
          const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const regex = new RegExp(escaped, "gi");
          const matches = baseText.match(regex);
          matchCount = matches ? matches.length : 0;
          if (matchCount > 0) {
            newText = baseText.replace(regex, replace);
          }
        }
      }

      if (matchCount === 0) {
        showToast(`No matches found for "${find}"!`, "warning");
      } else {
        setOutputText(newText);
        setLastUnsortedText(newText);
        setActiveSort("original");
        showToast(`Successfully replaced ${matchCount} occurrence(s) of "${find}"!`, "success");
      }
    } catch (err: any) {
      showToast(`Regex Syntax Error: ${err.message}`, "error");
    }
  };

  // Pre-calculate count states
  const textCounts = getCounts(state.inputText || "", state.countSpaces, state.countEmptyLines);
  const caseCounts = getCounts(caseInputText, true, false);
  const slicerCounts = getCounts(slicerInputText, true, false);

  return (
    <div className="flex-1 overflow-auto bg-slate-50 dark:bg-[#0B0F1A] p-3.5 sm:p-5 md:p-6 space-y-4 md:space-y-6">
      {/* Header Info */}
      {!hideInnerHeader && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/80 pb-5">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/20">
                <Type className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span>{t("textUtils.title")}</span>
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t("textUtils.subtitle")}
            </p>
          </div>

          {/* Sub-tabs Navigation */}
          <div className="flex bg-slate-100 dark:bg-[#111827] p-1 rounded-xl border border-slate-200/50 dark:border-slate-800/50 self-start md:self-center">
            <button
              onClick={() => handleSubTabChange("case-converter")}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeSubTab === "case-converter"
                  ? "bg-white dark:bg-[#0B0F1A] text-slate-800 dark:text-slate-200 shadow-xs"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Type className="h-3.5 w-3.5" /> {t("textUtils.caseConverterTab")}
            </button>
            <button
              onClick={() => handleSubTabChange("text-utilities")}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeSubTab === "text-utilities"
                  ? "bg-white dark:bg-[#0B0F1A] text-slate-800 dark:text-slate-200 shadow-xs"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Filter className="h-3.5 w-3.5" /> {t("textUtils.textUtilitiesTab")}
            </button>
            <button
              onClick={() => handleSubTabChange("string-cutter")}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeSubTab === "string-cutter"
                  ? "bg-white dark:bg-[#0B0F1A] text-slate-800 dark:text-slate-200 shadow-xs"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Scissors className="h-3.5 w-3.5" /> {t("textUtils.stringCutterTab")}
            </button>
          </div>
        </div>
      )}

      {/* CASE CONVERTER TAB */}
      {activeSubTab === "case-converter" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in animate-duration-150">
          {/* Input Pane - Left */}
          <div className="lg:col-span-4 flex flex-col space-y-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col flex-1 min-h-[460px]">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                <span className="text-xs font-mono font-bold uppercase text-indigo-600 dark:text-indigo-400">
                  {t("textUtils.originalText")}
                </span>
                <button
                  onClick={() => {
                    setCaseInputText("");
                    setCaseOutputText("");
                    setActiveCaseFormat("");
                    showToast("Cleared case input!");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-900/50 transition-all inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                  title="Clear input"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{lang === "vi" ? "Xóa" : "Clear"}</span>
                </button>
              </div>

              <textarea
                className="w-full flex-1 p-4 bg-transparent text-slate-800 dark:text-slate-200 font-mono text-sm leading-relaxed resize-none focus:outline-none"
                placeholder={t("textUtils.placeholderInput")}
                value={caseInputText}
                onChange={(e) => {
                  setCaseInputText(e.target.value);
                  setActiveCaseFormat(""); // Reset highlight on edit
                }}
              />

              <div className="p-4 border-t border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-[#0B0F1A]/50 rounded-b-2xl">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 p-2 rounded-xl shadow-2xs">
                    <div className="text-[10px] font-medium text-slate-400 mb-0.5">Characters</div>
                    <div className="text-sm font-bold text-indigo-600 dark:text-indigo-400 font-mono">{caseCounts.charCount}</div>
                  </div>
                  <div className="bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 p-2 rounded-xl shadow-2xs">
                    <div className="text-[10px] font-medium text-slate-400 mb-0.5">Words</div>
                    <div className="text-sm font-bold text-sky-600 dark:text-sky-400 font-mono">{caseCounts.wordCount}</div>
                  </div>
                  <div className="bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 p-2 rounded-xl shadow-2xs">
                    <div className="text-[10px] font-medium text-slate-400 mb-0.5">Lines</div>
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">{caseCounts.lineCount}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Pane - Middle */}
          <div className="lg:col-span-4 flex flex-col space-y-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 md:p-5 shadow-xs space-y-3.5">
              <h3 className="text-xs font-mono font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800/60 pb-2">
                <Type className="h-3.5 w-3.5 text-indigo-500" /> {t("textUtils.caseModifiers")}
              </h3>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleCaseConvert("UPPERCASE")}
                  className={`w-full text-xs font-semibold py-2.5 px-3 rounded-xl transition-all text-center cursor-pointer ${
                    activeCaseFormat === "UPPERCASE"
                      ? "bg-indigo-600 text-white shadow-xs font-bold border-indigo-600"
                      : "border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  UPPERCASE
                </button>

                <button
                  onClick={() => handleCaseConvert("lowercase")}
                  className={`w-full text-xs font-semibold py-2.5 px-3 rounded-xl transition-all text-center cursor-pointer ${
                    activeCaseFormat === "lowercase"
                      ? "bg-indigo-600 text-white shadow-xs font-bold border-indigo-600"
                      : "border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  lowercase
                </button>

                <button
                  onClick={() => handleCaseConvert("Capitalize")}
                  className={`w-full text-xs font-semibold py-2.5 px-3 rounded-xl transition-all text-center cursor-pointer ${
                    activeCaseFormat === "Capitalize"
                      ? "bg-indigo-600 text-white shadow-xs font-bold border-indigo-600"
                      : "border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  Capitalize Words
                </button>

                <button
                  onClick={() => handleCaseConvert("camelCase")}
                  className={`w-full text-xs font-semibold py-2.5 px-3 rounded-xl transition-all text-center cursor-pointer ${
                    activeCaseFormat === "camelCase"
                      ? "bg-indigo-600 text-white shadow-xs font-bold border-indigo-600"
                      : "border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  camelCase
                </button>

                <button
                  onClick={() => handleCaseConvert("PascalCase")}
                  className={`w-full text-xs font-semibold py-2.5 px-3 rounded-xl transition-all text-center cursor-pointer ${
                    activeCaseFormat === "PascalCase"
                      ? "bg-indigo-600 text-white shadow-xs font-bold border-indigo-600"
                      : "border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  PascalCase
                </button>

                <button
                  onClick={() => handleCaseConvert("snake_case")}
                  className={`w-full text-xs font-semibold py-2.5 px-3 rounded-xl transition-all text-center cursor-pointer ${
                    activeCaseFormat === "snake_case"
                      ? "bg-indigo-600 text-white shadow-xs font-bold border-indigo-600"
                      : "border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  snake_case
                </button>

                <button
                  onClick={() => handleCaseConvert("kebab-case")}
                  className={`col-span-2 w-full text-xs font-semibold py-2.5 px-3 rounded-xl transition-all text-center cursor-pointer ${
                    activeCaseFormat === "kebab-case"
                      ? "bg-indigo-600 text-white shadow-xs font-bold border-indigo-600"
                      : "border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  kebab-case
                </button>
              </div>
            </div>
          </div>

          {/* Output Pane - Right */}
          <div className="lg:col-span-4 flex flex-col space-y-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col flex-1 min-h-[460px]">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                <span className="text-xs font-mono font-bold uppercase text-emerald-600 dark:text-emerald-400">
                  {t("textUtils.transformedOutput")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copyToClipboard(caseOutputText, setCaseCopied)}
                    disabled={!caseOutputText}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all inline-flex items-center gap-1.5 text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    title="Copy output"
                  >
                    {caseCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="text-emerald-500 font-semibold">{lang === "vi" ? "Đã chép" : "Copied"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                        <span>{lang === "vi" ? "Sao chép" : "Copy"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <textarea
                readOnly
                className="w-full flex-1 p-4 bg-slate-50/40 dark:bg-[#0B0F1A]/30 text-slate-800 dark:text-slate-300 font-mono text-sm leading-relaxed resize-none focus:outline-none"
                placeholder="Converted words will appear here in the chosen format..."
                value={caseOutputText}
              />

              <div className="p-3 bg-slate-50 dark:bg-[#0B0F1A]/50 rounded-b-2xl border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
                <span>Output updates automatically on selection.</span>
                <span>Current lines: {caseOutputText ? caseOutputText.split(/\r?\n/).length : 0}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TEXT & DUPLICATES TAB (ORIGINAL UTILITIES + IMPROVEMENT) */}
      {activeSubTab === "text-utilities" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in animate-duration-150">
          {/* Input Pane - Left */}
          <div className="lg:col-span-4 flex flex-col space-y-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col flex-1 min-h-[460px]">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                <span className="text-xs font-mono font-bold uppercase text-indigo-600 dark:text-indigo-400">
                  {t("textUtils.originalText")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleRemoveEmptyLines}
                    className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200/50 dark:border-slate-800/50 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    title="Remove empty lines from input"
                  >
                    {t("textUtils.removeEmptyLines")}
                  </button>
                  <button 
                    onClick={() => {
                      onChange({ inputText: "" });
                      setOriginalTextBackup("");
                      showToast("Cleared input text!");
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-900/50 transition-all inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                    title="Clear input"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{lang === "vi" ? "Xóa" : "Clear"}</span>
                  </button>
                </div>
              </div>
              
              <textarea
                className="w-full flex-1 p-4 bg-transparent text-slate-800 dark:text-slate-200 font-mono text-sm leading-relaxed resize-none focus:outline-none"
                placeholder={t("textUtils.placeholderInput")}
                value={state.inputText ?? ""}
                onChange={(e) => {
                  onChange({ inputText: e.target.value });
                  if (!originalTextBackup) {
                    setOriginalTextBackup(e.target.value);
                  }
                }}
              />

              {/* Counts panel integrated */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-[#0B0F1A]/50 rounded-b-2xl">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 p-2.5 rounded-xl shadow-2xs">
                    <div className="text-xs font-medium text-slate-400 dark:text-slate-500 mb-0.5">{t("textUtils.characters")}</div>
                    <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400 font-mono">{textCounts.charCount}</div>
                  </div>
                  <div className="bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 p-2.5 rounded-xl shadow-2xs">
                    <div className="text-xs font-medium text-slate-400 dark:text-slate-500 mb-0.5">{t("textUtils.words")}</div>
                    <div className="text-lg font-bold text-sky-600 dark:text-sky-400 font-mono">{textCounts.wordCount}</div>
                  </div>
                  <div className="bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 p-2.5 rounded-xl shadow-2xs">
                    <div className="text-xs font-medium text-slate-400 dark:text-slate-500 mb-0.5">{t("textUtils.lines")}</div>
                    <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 font-mono">{textCounts.lineCount}</div>
                  </div>
                </div>

                {/* Toggles for line and char counting */}
                <div className="mt-4 pt-4 border-t border-slate-200/50 dark:border-slate-800/50 flex flex-wrap gap-x-6 gap-y-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={state.countSpaces}
                      onChange={(e) => onChange({ countSpaces: e.target.checked })}
                      className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>{t("textUtils.countSpaces")}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={state.countEmptyLines}
                      onChange={(e) => onChange({ countEmptyLines: e.target.checked })}
                      className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>{t("textUtils.countEmpty")}</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Action Pane - Middle (1. Primary Filter + 2. Pipeline Options + Execute) */}
          <div className="lg:col-span-4 flex flex-col space-y-4">
            {/* Primary Filter Mode Card */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/60 pb-2.5">
                <span className="text-xs font-mono font-bold uppercase text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                  <Filter className="h-3.5 w-3.5" /> {lang === "vi" ? "1. Chế Độ Lọc Chính" : "1. Primary Filter Mode"}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/50">
                  {primaryFilterMode === "remove"
                    ? (lang === "vi" ? "Lọc bỏ trùng" : "Deduplicate")
                    : primaryFilterMode === "uniques"
                    ? (lang === "vi" ? "Duy nhất" : "Unique")
                    : primaryFilterMode === "duplicates"
                    ? (lang === "vi" ? "Trùng lặp" : "Duplicates")
                    : (lang === "vi" ? "Đếm tần suất" : "Frequency")}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPrimaryFilterMode("remove");
                    handleExecuteFilterPipeline("remove");
                  }}
                  className={`text-xs font-semibold p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    primaryFilterMode === "remove"
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-xs font-bold"
                      : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <CheckCircle className="h-3.5 w-3.5" />
                    <span>{t("textUtils.removeDuplicates")}</span>
                  </div>
                  <div className="text-[10px] opacity-75 font-normal mt-0.5">
                    {lang === "vi" ? "Bỏ dòng lặp, giữ bản đầu" : "Keep first, drop dups"}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPrimaryFilterMode("uniques");
                    handleExecuteFilterPipeline("uniques");
                  }}
                  className={`text-xs font-semibold p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    primaryFilterMode === "uniques"
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-xs font-bold"
                      : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Type className="h-3.5 w-3.5" />
                    <span>{t("textUtils.filterUniques")}</span>
                  </div>
                  <div className="text-[10px] opacity-75 font-normal mt-0.5">
                    {lang === "vi" ? "Chỉ lấy dòng xuất hiện 1 lần" : "Count strictly = 1"}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPrimaryFilterMode("duplicates");
                    handleExecuteFilterPipeline("duplicates");
                  }}
                  className={`text-xs font-semibold p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    primaryFilterMode === "duplicates"
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-xs font-bold"
                      : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Filter className="h-3.5 w-3.5" />
                    <span>{t("textUtils.filterDuplicates")}</span>
                  </div>
                  <div className="text-[10px] opacity-75 font-normal mt-0.5">
                    {lang === "vi" ? "Chỉ lấy dòng bị lặp > 1" : "Count strictly > 1"}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPrimaryFilterMode("frequency");
                    handleExecuteFilterPipeline("frequency");
                  }}
                  className={`text-xs font-semibold p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    primaryFilterMode === "frequency"
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-xs font-bold"
                      : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    <span>{t("textUtils.countFrequency")}</span>
                  </div>
                  <div className="text-[10px] opacity-75 font-normal mt-0.5">
                    {lang === "vi" ? "Đếm số lần xuất hiện [xN]" : "Prepend frequency [xN]"}
                  </div>
                </button>
              </div>

              {primaryFilterMode === "frequency" && (
                <div className="flex rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200/60 dark:border-slate-800 text-[10px] gap-1 transition-all mt-2">
                  <button
                    onClick={() => {
                      setFreqFilterMode("all");
                      handleExecuteFilterPipeline("frequency");
                    }}
                    className={`flex-1 py-1 px-1 rounded-md text-center font-semibold transition-all cursor-pointer ${
                      freqFilterMode === "all"
                        ? "bg-white dark:bg-[#111827] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {t("textUtils.freqAll")}
                  </button>
                  <button
                    onClick={() => {
                      setFreqFilterMode("unique");
                      handleExecuteFilterPipeline("frequency");
                    }}
                    className={`flex-1 py-1 px-1 rounded-md text-center font-semibold transition-all cursor-pointer ${
                      freqFilterMode === "unique"
                        ? "bg-white dark:bg-[#111827] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {t("textUtils.freqUnique")}
                  </button>
                  <button
                    onClick={() => {
                      setFreqFilterMode("duplicates");
                      handleExecuteFilterPipeline("frequency");
                    }}
                    className={`flex-1 py-1 px-1 rounded-md text-center font-semibold transition-all cursor-pointer ${
                      freqFilterMode === "duplicates"
                        ? "bg-white dark:bg-[#111827] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {t("textUtils.freqDuplicates")}
                  </button>
                </div>
              )}
            </div>

            {/* Pipeline Options Card */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3.5">
              <span className="text-xs font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800/60 pb-2">
                <Sliders className="h-3.5 w-3.5 text-amber-500" /> {lang === "vi" ? "2. Tùy Chọn Bổ Trợ (Pipeline Options)" : "2. Pipeline Options"}
              </span>

              {/* Option 1: Sắp xếp (Sort Option) */}
              <div className="space-y-2 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 bg-slate-50/50 dark:bg-[#0B0F1A]/40">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={enableSort}
                      onChange={(e) => setEnableSort(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                    />
                    <ArrowUpDown className="h-3.5 w-3.5 text-indigo-500" />
                    <span>{lang === "vi" ? "Tùy chọn: Sắp xếp kết quả" : "Option: Sort Results"}</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {enableSort ? "Bật" : "Tắt"}
                  </span>
                </label>

                {enableSort && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60 animate-fade-in">
                    <button
                      type="button"
                      onClick={() => setSortType("ascending")}
                      className={`text-[11px] font-semibold py-1.5 px-2 rounded-lg border transition-all cursor-pointer ${
                        sortType === "ascending"
                          ? "bg-indigo-600 border-indigo-600 text-white shadow-2xs font-bold"
                          : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      A → Z
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortType("descending")}
                      className={`text-[11px] font-semibold py-1.5 px-2 rounded-lg border transition-all cursor-pointer ${
                        sortType === "descending"
                          ? "bg-indigo-600 border-indigo-600 text-white shadow-2xs font-bold"
                          : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      Z → A
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortType("shuffle")}
                      className={`text-[11px] font-semibold py-1.5 px-2 rounded-lg border transition-all cursor-pointer ${
                        sortType === "shuffle"
                          ? "bg-indigo-600 border-indigo-600 text-white shadow-2xs font-bold"
                          : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {lang === "vi" ? "Ngẫu nhiên" : "Shuffle"}
                    </button>
                  </div>
                )}
              </div>

              {/* Option 2: Tìm kiếm & Thay thế (Search & Replace Option) */}
              <div className="space-y-2 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 bg-slate-50/50 dark:bg-[#0B0F1A]/40">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={enableSearchReplace}
                      onChange={(e) => setEnableSearchReplace(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                    />
                    <Search className="h-3.5 w-3.5 text-indigo-500" />
                    <span>{lang === "vi" ? "Tùy chọn: Tìm kiếm & thay thế" : "Option: Find & Replace"}</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {enableSearchReplace ? "Bật" : "Tắt"}
                  </span>
                </label>

                {enableSearchReplace && (
                  <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 animate-fade-in">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                          {t("textUtils.findWhat")}
                        </label>
                        <input
                          type="text"
                          placeholder="Find text..."
                          value={state.findQuery ?? ""}
                          onChange={(e) => onChange({ findQuery: e.target.value })}
                          className="w-full p-1.5 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                          {t("textUtils.replaceWith")}
                        </label>
                        <input
                          type="text"
                          placeholder="Replace with..."
                          value={state.replaceQuery ?? ""}
                          onChange={(e) => onChange({ replaceQuery: e.target.value })}
                          className="w-full p-1.5 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={state.matchCase ?? false}
                          onChange={(e) => onChange({ matchCase: e.target.checked })}
                          className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>{t("textUtils.matchCase")}</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={state.isRegex}
                          onChange={(e) => onChange({ isRegex: e.target.checked })}
                          className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>{t("textUtils.useRegex")}</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Option 3: Loại bỏ dòng trống */}
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300 px-1">
                <input
                  type="checkbox"
                  checked={enableRemoveEmpty}
                  onChange={(e) => setEnableRemoveEmpty(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                />
                <span>{lang === "vi" ? "Tự động loại bỏ các dòng trống" : "Automatically remove blank lines"}</span>
              </label>
            </div>

            {/* Execute Button */}
            <button
              type="button"
              onClick={() => handleExecuteFilterPipeline()}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>{lang === "vi" ? "⚡ Thực Hiện Lọc & Xử Lý" : "⚡ Execute Filter & Process"}</span>
            </button>
          </div>

          {/* Output Pane - Right */}
          <div className="lg:col-span-4 flex flex-col space-y-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col flex-1 min-h-[460px]">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                <span className="text-xs font-mono font-bold uppercase text-emerald-600 dark:text-emerald-400">
                  {t("textUtils.transformedOutput")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copyToClipboard(outputText, setCopied)}
                    disabled={!outputText && !state.inputText}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all inline-flex items-center gap-1.5 text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    title="Copy output"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="text-emerald-500 font-semibold">{lang === "vi" ? "Đã chép" : "Copied"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                        <span>{lang === "vi" ? "Sao chép" : "Copy"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <textarea
                readOnly
                className="w-full flex-1 p-4 bg-slate-50/40 dark:bg-[#0B0F1A]/30 text-slate-800 dark:text-slate-300 font-mono text-sm leading-relaxed resize-none focus:outline-none"
                placeholder="Processed output will appear here after filtering, sorting, or replacing..."
                value={outputText}
              />

              <div className="p-3 bg-slate-50 dark:bg-[#0B0F1A]/50 rounded-b-2xl border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
                <span>Output format maintains processed sequence.</span>
                <span>Current lines: {outputText ? outputText.split(/\r?\n/).length : 0}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LINE SLICER / CUTTER TAB */}
      {activeSubTab === "string-cutter" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in animate-duration-150">
          {/* Input Pane - Left */}
          <div className="lg:col-span-4 flex flex-col space-y-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col flex-1 min-h-[460px]">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                <span className="text-xs font-mono font-bold uppercase text-indigo-600 dark:text-indigo-400">
                  {t("textUtils.originalText")}
                </span>
                <button 
                  onClick={() => {
                    setSlicerInputText("");
                    setSlicerOutputText("");
                    showToast("Cleared slicer input!");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-900/50 transition-all inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                  title="Clear input"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{lang === "vi" ? "Xóa" : "Clear"}</span>
                </button>
              </div>
              
              <textarea
                className="w-full flex-1 p-4 bg-transparent text-slate-800 dark:text-slate-200 font-mono text-sm leading-relaxed resize-none focus:outline-none"
                placeholder={t("textUtils.placeholderSlicer")}
                value={slicerInputText}
                onChange={(e) => setSlicerInputText(e.target.value)}
              />

              <div className="p-4 border-t border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-[#0B0F1A]/50 rounded-b-2xl">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 p-2 rounded-xl shadow-2xs">
                    <div className="text-[10px] font-medium text-slate-400 mb-0.5">{t("textUtils.characters")}</div>
                    <div className="text-sm font-bold text-indigo-600 dark:text-indigo-400 font-mono">{slicerCounts.charCount}</div>
                  </div>
                  <div className="bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 p-2 rounded-xl shadow-2xs">
                    <div className="text-[10px] font-medium text-slate-400 mb-0.5">{t("textUtils.words")}</div>
                    <div className="text-sm font-bold text-sky-600 dark:text-sky-400 font-mono">{slicerCounts.wordCount}</div>
                  </div>
                  <div className="bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 p-2 rounded-xl shadow-2xs">
                    <div className="text-[10px] font-medium text-slate-400 mb-0.5">{t("textUtils.lines")}</div>
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">{slicerCounts.lineCount}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Pane - Middle (1. Slice Config + 2. Search & Replace Option + Execute) */}
          <div className="lg:col-span-4 flex flex-col space-y-4">
            {/* Slice Options Card */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 md:p-5 shadow-xs space-y-3.5">
              <span className="text-xs font-mono font-bold uppercase text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800/60 pb-2">
                <Scissors className="h-3.5 w-3.5" /> {lang === "vi" ? "1. Cấu Hình Cắt Chuỗi" : "1. Slice Configuration"}
              </span>

              <div className="space-y-1">
                <label className="text-[10px] font-sans font-bold uppercase text-slate-400 block">{t("textUtils.sliceLength")}</label>
                <input
                  type="number"
                  min="1"
                  placeholder="Characters count..."
                  value={sliceLength}
                  onChange={(e) => setSliceLength(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 bg-transparent rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-sans font-bold uppercase text-slate-400 block">{t("textUtils.cutModeLabel")}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSliceCutMode("keep")}
                    className={`text-xs py-2 px-2.5 rounded-lg border transition-all cursor-pointer ${
                      sliceCutMode === "keep"
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-xs font-bold"
                        : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {t("textUtils.cutModeKeep")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSliceCutMode("remove")}
                    className={`text-xs py-2 px-2.5 rounded-lg border transition-all cursor-pointer ${
                      sliceCutMode === "remove"
                        ? "bg-rose-600 border-rose-600 text-white shadow-xs font-bold"
                        : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {t("textUtils.cutModeRemove")}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-sans font-bold uppercase text-slate-400 block">{t("textUtils.position")}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSlicePosition("start")}
                    className={`text-xs py-2 px-2.5 rounded-lg border transition-all cursor-pointer ${
                      slicePosition === "start"
                        ? "bg-indigo-600 border-indigo-600 text-white shadow-xs font-bold"
                        : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {t("textUtils.start")} ({lang === "vi" ? "Đầu dòng" : "Prefix"})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlicePosition("end")}
                    className={`text-xs py-2 px-2.5 rounded-lg border transition-all cursor-pointer ${
                      slicePosition === "end"
                        ? "bg-indigo-600 border-indigo-600 text-white shadow-xs font-bold"
                        : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {t("textUtils.end")} ({lang === "vi" ? "Cuối dòng" : "Suffix"})
                  </button>
                </div>
              </div>

              {/* Hint giải thích kết quả cắt */}
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0F1A]/60 border border-slate-200/60 dark:border-slate-800/60">
                <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  <span className="font-bold text-slate-600 dark:text-slate-300">
                    {sliceCutMode === "keep" ? (lang === "vi" ? "Cắt lấy" : "Keep") : (lang === "vi" ? "Cắt bỏ" : "Remove")}
                  </span>
                  {" "}
                  <code className="px-1 py-0.5 bg-slate-200/60 dark:bg-slate-800 rounded font-bold font-mono text-indigo-600 dark:text-indigo-400">{sliceLength}</code>
                  {" "}
                  {lang === "vi" ? "ký tự" : "chars"}
                  {" "}
                  {slicePosition === "start" ? (lang === "vi" ? "từ đầu dòng" : "from start") : (lang === "vi" ? "từ cuối dòng" : "from end")}
                  {" → "}
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">
                    {(() => {
                      const ex = "123ABC";
                      const len = sliceLength;
                      if (sliceCutMode === "keep") {
                        return slicePosition === "start" ? ex.slice(0, len) : ex.slice(-Math.min(len, ex.length));
                      } else {
                        if (slicePosition === "start") return ex.slice(len);
                        return len >= ex.length ? "" : ex.slice(0, -len);
                      }
                    })()}
                  </span>
                  <span className="text-slate-400 ml-1">("123ABC")</span>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3">
              <label className="flex items-center justify-between cursor-pointer border-b border-slate-100 dark:border-slate-800/60 pb-2">
                <span className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={enableSlicerSearchReplace}
                    onChange={(e) => setEnableSlicerSearchReplace(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                  />
                  <Search className="h-3.5 w-3.5 text-amber-500" />
                  <span>{lang === "vi" ? "2. Tùy chọn: Tìm kiếm & thay thế" : "2. Option: Find & Replace"}</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {enableSlicerSearchReplace ? "Bật" : "Tắt"}
                </span>
              </label>

              {enableSlicerSearchReplace && (
                <div className="space-y-3 pt-1 animate-fade-in">
                  <div className="space-y-1">
                    <label className="text-[10px] font-sans font-bold uppercase text-slate-400 block">{t("textUtils.findWhat")}</label>
                    <input
                      type="text"
                      placeholder="Find pattern..."
                      value={slicerFindQuery}
                      onChange={(e) => setSlicerFindQuery(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 bg-transparent rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-sans font-bold uppercase text-slate-400 block">{t("textUtils.replaceWith")}</label>
                    <input
                      type="text"
                      placeholder="Replacement text..."
                      value={slicerReplaceQuery}
                      onChange={(e) => setSlicerReplaceQuery(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 dark:border-slate-800 bg-transparent rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                      <input
                        type="checkbox"
                        checked={slicerMatchCase}
                        onChange={(e) => setSlicerMatchCase(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>{t("textUtils.matchCase")}</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                      <input
                        type="checkbox"
                        checked={slicerIsRegex}
                        onChange={(e) => setSlicerIsRegex(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>{t("textUtils.useRegex")}</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Execute Button */}
            <button
              type="button"
              onClick={handleExecuteSlicePipeline}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Scissors className="h-4 w-4" />
              <span>{lang === "vi" ? "✂️ Thực Hiện Cắt Chuỗi & Xử Lý" : "✂️ Slice & Process Text"}</span>
            </button>
          </div>

          {/* Output Pane - Right */}
          <div className="lg:col-span-4 flex flex-col space-y-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col flex-1 min-h-[460px]">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                <span className="text-xs font-mono font-bold uppercase text-emerald-600 dark:text-emerald-400">
                  {t("textUtils.transformedOutput")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copyToClipboard(slicerOutputText, setSlicerCopied)}
                    disabled={!slicerOutputText}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all inline-flex items-center gap-1.5 text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    title="Copy output"
                  >
                    {slicerCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="text-emerald-500 font-semibold">{lang === "vi" ? "Đã chép" : "Copied"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                        <span>{lang === "vi" ? "Sao chép" : "Copy"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <textarea
                readOnly
                className="w-full flex-1 p-4 bg-slate-50/40 dark:bg-[#0B0F1A]/30 text-slate-800 dark:text-slate-300 font-mono text-sm leading-relaxed resize-none focus:outline-none"
                placeholder="Sliced output lines will appear here..."
                value={slicerOutputText}
              />

              <div className="p-3 bg-slate-50 dark:bg-[#0B0F1A]/50 rounded-b-2xl border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
                <span>Output updates automatically on clicking slice lines button.</span>
                <span>Current lines: {slicerOutputText ? slicerOutputText.split(/\r?\n/).length : 0}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
