import { describe, it, expect } from "vitest";
import {
  beautifyJson,
  minifyJson,
  beautifyHtml,
  minifyJs,
  csvToJson,
  jsonToCsv,
} from "../formatters";
import { diffLines, diffCharacters } from "../diff";
import { parseRoute } from "../navigation";
import { buildQrPayload, buildVietQrPayload, crc16Ccitt, parseScannedQr } from "../qrPayload";
import { decodeRgbaMultiPass } from "../qrDecoder";
import { filterOcrLines, normalizeOcrCodeConfusions } from "../ocrProcessor";
import { fillEnclosedInteriorHoles } from "../bgRefine";
import QRCode from "qrcode";

describe("formatters.ts", () => {
  it("beautifies and minifies JSON accurately", () => {
    expect(minifyJson('{ "a": 1, "b": [2, 3] }')).toBe('{"a":1,"b":[2,3]}');
    expect(beautifyJson('{"a":1}')).toBe('{\n  "a": 1\n}');
  });

  it("parses RFC 4180 CSV with apostrophes, escaped quotes, BOM, and multiline cells", () => {
    const csv = `\uFEFFname,note,bio\nO'Brien,"He said ""hi""","line1\nline2"\nAnna,don't worry,simple`;
    const rows = csvToJson(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ name: "O'Brien", note: 'He said "hi"', bio: "line1\nline2" });
    expect(rows[1]).toEqual({ name: "Anna", note: "don't worry", bio: "simple" });
  });

  it("jsonToCsv computes union of keys across all objects", () => {
    const out = jsonToCsv([{ a: 1 }, { a: 2, b: "hello" }]);
    expect(out).toBe('"a","b"\n"1",""\n"2","hello"');
  });

  it("minifyJs preserves URLs in strings while stripping real comments", () => {
    const src = 'const u = "https://example.com/a//b"; // line comment\n/* block */ return u;';
    const out = minifyJs(src);
    expect(out).toContain('"https://example.com/a//b"');
    expect(out).not.toContain("line comment");
    expect(out).not.toContain("block");
    expect(out).toContain("return u;");
  });

  it("beautifyHtml preserves <pre> whitespace and handles void tags", () => {
    const out = beautifyHtml('<div><img src="x.png"><pre>  a   b\n</pre><p>hi</p></div>');
    expect(out).toContain("<pre>  a   b\n</pre>");
    expect(out).toContain("  <p>");
  });
});

describe("diff.ts", () => {
  it("detects added, removed, and modified lines", () => {
    const res = diffLines("line1\nold\nline3", "line1\nnew\nline3\nline4");
    expect(res.map((r) => r.type)).toEqual(["equal", "modified", "equal", "added"]);
  });

  it("supports case-insensitive character diff", () => {
    const tokens = diffCharacters("Hello", "hello", { ignoreCase: true });
    expect(tokens).toEqual([{ type: "equal", value: "hello" }]);
  });
});

describe("navigation.ts", () => {
  it("resolves clean routes including text-suite/markdown-editor and utilities/*", () => {
    const qr = parseRoute("/utilities/qr-studio");
    expect(qr.mainSlug).toBe("utilities");
    expect(qr.subSlug).toBe("qr-studio");
    expect(qr.shouldRedirect).toBe(false);

    const ocr = parseRoute("/utilities/image-to-text");
    expect(ocr.mainSlug).toBe("utilities");
    expect(ocr.subSlug).toBe("image-to-text");
    expect(ocr.shouldRedirect).toBe(false);

    const bg = parseRoute("/utilities/remove-background");
    expect(bg.mainSlug).toBe("utilities");
    expect(bg.subSlug).toBe("remove-background");
    expect(bg.shouldRedirect).toBe(false);

    const md = parseRoute("/text-suite/markdown-editor");
    expect(md.mainSlug).toBe("text-suite");
    expect(md.subSlug).toBe("markdown-editor");
    expect(md.shouldRedirect).toBe(false);

    const legacyMd = parseRoute("/web-data-html/markdown-editor");
    expect(legacyMd.targetPath).toBe("/text-suite/markdown-editor");
    expect(legacyMd.shouldRedirect).toBe(true);

    const legacyQr = parseRoute("/web-data-html/qr-studio");
    expect(legacyQr.targetPath).toBe("/utilities/qr-studio");
    expect(legacyQr.shouldRedirect).toBe(true);
  });
});

describe("qrPayload.ts", () => {
  it("computes standard EMVCo CRC-16/CCITT-FALSE", () => {
    // Standard test vector: "123456789" -> 0x29B1
    expect(crc16Ccitt("123456789")).toBe("29B1");
  });

  it("builds valid VietQR EMVCo payload and parses it back", () => {
    const payload = buildVietQrPayload("970436", "0123456789", "50000", "Thanh toán đơn hàng");
    expect(payload.startsWith("000201010212")).toBe(true);
    expect(payload).toContain("A000000727");
    expect(payload).toContain("5303704");
    expect(payload).toContain("540550000");
    expect(payload).toContain("Thanh toan don hang");

    const parsed = parseScannedQr(payload);
    expect(parsed.kind).toBe("vietqr");
    expect(parsed.fields.accountNo).toBe("0123456789");
    expect(parsed.fields.bank).toContain("Vietcombank");
  });

  it("builds and parses Wi-Fi QR payloads with special characters", () => {
    const wifiStr = buildQrPayload({
      type: "wifi",
      url: "",
      text: "",
      wifi: { ssid: "Cafe;Home", password: "p:ss", encryption: "WPA", hidden: false },
      vietqr: { bankBin: "", accountNo: "", amount: "", memo: "" },
      vcard: { firstName: "", lastName: "", phone: "", email: "", org: "", title: "", website: "", address: "" },
      email: { to: "", subject: "", body: "" },
      phone: "",
      sms: { phone: "", message: "" },
    });
    const parsed = parseScannedQr(wifiStr);
    expect(parsed.kind).toBe("wifi");
    expect(parsed.fields.ssid).toBe("Cafe;Home");
    expect(parsed.fields.password).toBe("p:ss");
  });
});

describe("qrDecoder.ts (Dark Neon + Diamond QR)", () => {
  it("decodes an inverted dark-background cyan-to-purple gradient diamond QR", () => {
    const samplePayload = buildVietQrPayload("970436", "0123456789", "100000", "TEST");
    const qr = QRCode.create(samplePayload, { errorCorrectionLevel: "H" });
    const size = qr.modules.size;
    const qz = 3;
    const cell = 10;
    const dim = (size + qz * 2) * cell;
    const rgba = new Uint8ClampedArray(dim * dim * 4);

    // Fill dark navy background (#0f172a)
    for (let i = 0; i < dim * dim; i++) {
      rgba[i * 4] = 15;
      rgba[i * 4 + 1] = 23;
      rgba[i * 4 + 2] = 42;
      rgba[i * 4 + 3] = 255;
    }

    // Draw diamond dots & finder squares in cyan (#38bdf8) -> purple (#a855f7) gradient
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!qr.modules.get(r, c)) continue;
        const isFinder =
          (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
        const t = (r + c) / (2 * size);
        const cr = Math.round(56 + (168 - 56) * t);
        const cg = Math.round(189 + (85 - 189) * t);
        const cb = Math.round(248 + (247 - 248) * t);

        const ox = (c + qz) * cell;
        const oy = (r + qz) * cell;
        const half = cell / 2;

        for (let dy = 0; dy < cell; dy++) {
          for (let dx = 0; dx < cell; dx++) {
            const inside = isFinder
              ? true
              : Math.abs(dx + 0.5 - half) + Math.abs(dy + 0.5 - half) <= half * 0.98;
            if (!inside) continue;
            const p = ((oy + dy) * dim + (ox + dx)) * 4;
            rgba[p] = cr;
            rgba[p + 1] = cg;
            rgba[p + 2] = cb;
          }
        }
      }
    }

    const decoded = decodeRgbaMultiPass(rgba, dim, dim);
    expect(decoded).toBe(samplePayload);
  });
});

describe("ocrProcessor.ts (Anti-QR & Noise Filtering)", () => {
  it("strips low-confidence QR/graphic garbage lines while preserving real text", () => {
    const mockLines = [
      {
        text: "Mã chuyển khoản vào Túi Thần Tài",
        confidence: 91,
        words: [
          { text: "Mã", confidence: 92 },
          { text: "chuyển", confidence: 94 },
          { text: "khoản", confidence: 90 },
        ],
      },
      {
        text: 'rb Gh < | Là ns ee a"',
        confidence: 24,
        words: [
          { text: "rb", confidence: 20 },
          { text: "Gh", confidence: 31 },
          { text: "<", confidence: 18 },
          { text: "|", confidence: 40 },
        ],
      },
      {
        text: "Số tài khoản: ™ 01MMTTT005385136",
        confidence: 65,
        words: [
          { text: "Số", confidence: 92 },
          { text: "tài", confidence: 90 },
          { text: "khoản:", confidence: 89 },
          { text: "™", confidence: 35 },
          { text: "01MMTTT005385136", confidence: 34 },
        ],
      },
    ];

    const res = filterOcrLines(mockLines, 38);
    expect(res.keptLines).toBe(2);
    expect(res.droppedLines).toBe(1);
    expect(res.text).toBe("Mã chuyển khoản\nSố tài khoản: 01MMTTT005385136");
  });

  it("fixes 1/I and 0/O confusions in alphanumeric codes and reconciles against VietQR", () => {
    expect(normalizeOcrCodeConfusions("Số tài khoản: 0IMMTTT005385136")).toBe(
      "Số tài khoản: 01MMTTT005385136"
    );
    expect(normalizeOcrCodeConfusions("Mã: 98I2O45")).toBe("Mã: 9812045");

    const qr = buildVietQrPayload("970432", "01MMTTT0053851366");
    expect(normalizeOcrCodeConfusions("Số tài khoản: 0IMMTTT005385136\n6", qr)).toBe(
      "Số tài khoản: 01MMTTT0053851366"
    );
  });
});

describe("bgRefine.ts (Auto Interior Hole Restore)", () => {
  it("restores enclosed transparent holes inside subject while preserving exterior background", () => {
    const w = 20;
    const h = 20;
    const orig = new Uint8ClampedArray(w * h * 4);
    const cutout = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        // Original: white disk inside red box on white background
        orig[p] = 240;
        orig[p + 1] = 240;
        orig[p + 2] = 240;
        orig[p + 3] = 255;

        const insideSubject = x >= 4 && x <= 15 && y >= 4 && y <= 15;
        const eatenWhiteHole = x >= 8 && x <= 10 && y >= 8 && y <= 10;
        if (insideSubject && !eatenWhiteHole) {
          cutout[p] = 200;
          cutout[p + 1] = 30;
          cutout[p + 2] = 30;
          cutout[p + 3] = 255;
        } else {
          cutout[p + 3] = 0; // transparent
        }
      }
    }

    const { rgba, filledPixels } = fillEnclosedInteriorHoles(orig, cutout, w, h, {
      maxHoleAreaRatio: 0.05,
    });
    // 3x3 = 9 enclosed interior pixels should be restored
    expect(filledPixels).toBe(9);
    // Exterior corner remains transparent
    expect(rgba[3]).toBe(0);
    // Center of eaten white disk is restored opaque from original
    const centerIdx = (9 * w + 9) * 4;
    expect(rgba[centerIdx + 3]).toBe(255);
    expect(rgba[centerIdx]).toBe(240);
  });
});
