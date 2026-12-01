/**
 * Beautify JSON with 2 spaces
 */
export function beautifyJson(jsonStr: string): string {
  const parsed = JSON.parse(jsonStr);
  return JSON.stringify(parsed, null, 2);
}

/**
 * Minify JSON
 */
export function minifyJson(jsonStr: string): string {
  const parsed = JSON.parse(jsonStr);
  return JSON.stringify(parsed);
}

/**
 * Format HTML with indentation while preserving <pre>, <script>, and <style> blocks
 */
export function beautifyHtml(html: string): string {
  const voidTags = new Set([
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
  ]);

  // Preserve raw blocks (<pre>, <script>, <style>, <!-- ... -->) so their internals aren't mangled
  const preserved: string[] = [];
  const placeholderPrefix = "__AIO_PRESERVE_BLOCK_";
  const masked = html.replace(
    /(<(pre|script|style)\b[^>]*>[\s\S]*?<\/\2>|<!--[\s\S]*?-->)/gi,
    (match) => {
      const idx = preserved.push(match) - 1;
      return `${placeholderPrefix}${idx}__`;
    }
  );

  let result = "";
  let indent = 0;
  const tab = "  ";
  const cleaned = masked
    .replace(/\s*<\s*/g, "<")
    .replace(/\s*>\s*/g, ">")
    .replace(/\s+/g, " ");

  const tokens = cleaned
    .split(/(<\/?[a-zA-Z0-9_\-]+[^>]*>|__AIO_PRESERVE_BLOCK_\d+__)/)
    .filter((x) => x.trim() !== "");

  for (const token of tokens) {
    const trimmed = token.trim();
    if (trimmed.startsWith(placeholderPrefix)) {
      const idx = Number(trimmed.slice(placeholderPrefix.length, -2));
      const raw = preserved[idx] ?? trimmed;
      result += tab.repeat(indent) + raw + "\n";
    } else if (trimmed.startsWith("</")) {
      indent = Math.max(0, indent - 1);
      result += tab.repeat(indent) + trimmed + "\n";
    } else if (trimmed.startsWith("<")) {
      const tagMatch = trimmed.match(/^<([a-zA-Z0-9_\-]+)/);
      const tagName = tagMatch ? tagMatch[1].toLowerCase() : "";
      const isSelfClosing =
        trimmed.endsWith("/>") || trimmed.startsWith("<!") || voidTags.has(tagName);
      result += tab.repeat(indent) + trimmed + "\n";
      if (!isSelfClosing) indent++;
    } else {
      result += tab.repeat(indent) + trimmed + "\n";
    }
  }
  return result.trim();
}

/**
 * Minify HTML
 */
export function minifyHtml(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .trim();
}

/**
 * Format CSS with indentation
 */
export function beautifyCss(css: string): string {
  let formatted = "";
  let indent = 0;
  const tab = "  ";
  const clean = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s*([{\};,])\s*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (char === "{") {
      indent++;
      formatted += " {\n" + tab.repeat(indent);
    } else if (char === "}") {
      indent = Math.max(0, indent - 1);
      formatted = formatted.trimEnd();
      formatted += "\n" + tab.repeat(indent) + "}\n" + tab.repeat(indent);
    } else if (char === ";") {
      formatted += ";\n" + tab.repeat(indent);
    } else if (char === ",") {
      formatted += ", ";
    } else {
      formatted += char;
    }
  }
  return formatted.replace(/\n\s*\n/g, "\n").replace(/}\s*}/g, "}\n}").trim();
}

/**
 * Minify CSS
 */
export function minifyCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{\};:,])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

/**
 * Format Javascript/Typescript
 */
export function beautifyJs(js: string): string {
  let formatted = "";
  let indent = 0;
  const tab = "  ";
  const clean = js.trim();
  let inString = false;
  let stringChar = "";

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];

    if ((char === '"' || char === "'" || char === "`") && clean[i - 1] !== "\\") {
      if (!inString) {
        inString = true;
        stringChar = char;
      } else if (stringChar === char) {
        inString = false;
      }
    }

    if (inString) {
      formatted += char;
      continue;
    }

    if (char === "{") {
      indent++;
      formatted += " {\n" + tab.repeat(indent);
    } else if (char === "}") {
      indent = Math.max(0, indent - 1);
      formatted = formatted.trimEnd();
      formatted += "\n" + tab.repeat(indent) + "}";
      const nextChar = clean[i + 1];
      if (nextChar !== ";" && nextChar !== "," && nextChar !== ")") {
        formatted += "\n" + tab.repeat(indent);
      }
    } else if (char === ";") {
      formatted += ";\n" + tab.repeat(indent);
    } else {
      formatted += char;
    }
  }
  return formatted.replace(/\n\s*\n/g, "\n").replace(/;\s*;/g, ";").trim();
}

/**
 * Minify Javascript (string- and template-literal-safe: preserves URLs like https:// inside strings)
 */
export function minifyJs(js: string): string {
  let out = "";
  let i = 0;
  const len = js.length;
  let inString: string | null = null;
  let pendingSpace = false;

  const isIdentChar = (c: string) => /[a-zA-Z0-9_$]/.test(c);

  while (i < len) {
    const ch = js[i];
    const next = js[i + 1];

    // Inside string or template literal: copy verbatim, handling backslash escapes
    if (inString) {
      out += ch;
      if (ch === "\\" && i + 1 < len) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === inString) {
        inString = null;
      }
      i++;
      continue;
    }

    // Start of string/template literal
    if (ch === '"' || ch === "'" || ch === "`") {
      if (pendingSpace && out.length > 0 && isIdentChar(out[out.length - 1])) {
        out += " ";
      }
      pendingSpace = false;
      inString = ch;
      out += ch;
      i++;
      continue;
    }

    // Single-line comment // ...
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < len && js[i] !== "\n") i++;
      pendingSpace = true;
      continue;
    }

    // Block comment /* ... */
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < len && !(js[i] === "*" && js[i + 1] === "/")) i++;
      i += 2;
      pendingSpace = true;
      continue;
    }

    // Whitespace
    if (/\s/.test(ch)) {
      pendingSpace = true;
      i++;
      continue;
    }

    // Emit a single space only when needed to separate adjacent identifier tokens or avoid merging + + / - -
    if (pendingSpace && out.length > 0) {
      const prev = out[out.length - 1];
      if (
        (isIdentChar(prev) && isIdentChar(ch)) ||
        (prev === "+" && ch === "+") ||
        (prev === "-" && ch === "-")
      ) {
        out += " ";
      }
    }
    pendingSpace = false;
    out += ch;
    i++;
  }

  return out.trim();
}

/**
 * Parse RFC 4180 CSV format to JS Array (handles double quotes, escaped "", apostrophes like O'Brien, and multiline cells)
 */
export function csvToJson(csv: string): any[] {
  const input = csv.replace(/^\uFEFF/, "");
  if (!input.trim()) return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"' && cell.trim() === "") {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && next === "\n") i++;
        row.push(cell.trim());
        if (row.some((v) => v !== "")) rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v !== "")) rows.push(row);

  if (rows.length === 0) return [];

  const headers = rows[0].map((h, idx) => (h ? h : `col_${idx}`));
  const data: any[] = [];
  for (let r = 1; r < rows.length; r++) {
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = rows[r][idx] !== undefined ? rows[r][idx] : "";
    });
    data.push(obj);
  }
  return data;
}

/**
 * Convert JSON array to CSV string (preserves union of keys across all objects)
 */
export function jsonToCsv(jsonArray: any[]): string {
  if (!Array.isArray(jsonArray) || jsonArray.length === 0) return "";
  const headerSet = new Set<string>();
  for (const obj of jsonArray) {
    if (obj && typeof obj === "object") {
      Object.keys(obj).forEach((k) => headerSet.add(k));
    }
  }
  const headers = Array.from(headerSet);
  const rows = [headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(",")];

  for (const obj of jsonArray) {
    const cells = headers.map((header) => {
      const raw = obj?.[header];
      const val =
        raw === undefined || raw === null
          ? ""
          : typeof raw === "object"
          ? JSON.stringify(raw)
          : String(raw);
      return `"${val.replace(/"/g, '""')}"`;
    });
    rows.push(cells.join(","));
  }
  return rows.join("\n");
}
