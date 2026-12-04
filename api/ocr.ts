import type { Request, Response } from "express";

const DEFAULT_MODELS = [
  process.env.GEMINI_OCR_MODEL || "gemini-2.5-flash",
  "gemini-2.0-flash",
];

const OCR_SYSTEM_PROMPT = `You are a high-precision OCR (Optical Character Recognition) engine.
Extract ALL visible text from the image accurately, preserving natural line breaks and reading order.

Strict rules:
- Output ONLY the extracted text itself. No introduction, no commentary, no explanations, no markdown code fences.
- Preserve exact spelling, capitalization, Vietnamese diacritics, punctuation, numbers, and bank account / ID codes.
- Distinguish carefully between visually similar characters such as 0 vs O, 1 vs I vs l, 5 vs S, 8 vs B.
- Read stylized/3D/neon/banner/logo text accurately, and ignore decorative graphics or QR code dot patterns (do not decode QR dots into random characters).
- If no readable text exists in the image, return an empty string.`;

const LANG_HINTS: Record<string, string> = {
  "vie+eng": "Primary languages: Vietnamese and English.",
  vie: "Primary language: Vietnamese.",
  eng: "Primary language: English.",
  jpn: "Primary language: Japanese.",
  kor: "Primary language: Korean.",
  chi_sim: "Primary language: Simplified Chinese.",
};

async function callGeminiVision(
  apiKey: string,
  model: string,
  imageBase64: string,
  mimeType: string,
  language?: string
): Promise<string> {
  const langHint = language && LANG_HINTS[language] ? `\n${LANG_HINTS[language]}` : "";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: `${OCR_SYSTEM_PROMPT}${langHint}` },
              {
                inlineData: {
                  mimeType,
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 4096,
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      throw new Error(`Gemini HTTP ${response.status}: ${errBody.slice(0, 200)}`);
    }

    const json: any = await response.json();
    const parts: any[] = json?.candidates?.[0]?.content?.parts || [];
    const rawText = parts
      .map((p) => (typeof p?.text === "string" ? p.text : ""))
      .join("")
      .trim();

    // Strip accidental markdown fences if model wraps output
    return rawText.replace(/^```(?:\w+)?\n([\s\S]*?)\n```$/m, "$1").trim();
  } finally {
    clearTimeout(timeout);
  }
}

export default async function ocrHandler(req: Request, res: Response) {
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    res.status(503).json({ error: "GEMINI_API_KEY is not configured", fallback: true });
    return;
  }

  const { imageBase64, mimeType, language } = (req.body || {}) as {
    imageBase64?: string;
    mimeType?: string;
    language?: string;
  };

  if (!imageBase64 || typeof imageBase64 !== "string") {
    res.status(400).json({ error: "Missing imageBase64" });
    return;
  }

  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
  const safeMime =
    typeof mimeType === "string" && mimeType.startsWith("image/") ? mimeType : "image/jpeg";

  // Deduplicate model fallback list
  const models = Array.from(new Set(DEFAULT_MODELS.filter(Boolean)));
  let lastError = "Gemini OCR failed";

  for (const model of models) {
    try {
      const text = await callGeminiVision(apiKey, model, cleanBase64, safeMime, language);
      res.status(200).json({ text, model, engine: "gemini" });
      return;
    } catch (err: any) {
      lastError = err?.message || String(err);
    }
  }

  res.status(502).json({ error: lastError, fallback: true });
}
