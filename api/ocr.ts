import type { Request, Response } from "express";

interface ModelTierSpec {
  id: string;
  /** Case-insensitive match against Google's model name or displayName */
  matchPatterns: RegExp[];
  /** Static fallback ID if /v1beta/models discovery is unavailable */
  fallbackApiId: string;
  rpm: number;
  rpd: number;
}

/**
 * Prioritized Gemini model queue (best quality -> highest quota fallback).
 * Strictly excludes all 0/0 quota models (Gemini 4 Neon/Carbon/Argon, 3.1 Pro, 2.0 Flash, 2.0 Flash Lite).
 */
export const MODEL_TIERS: ModelTierSpec[] = [
  {
    id: "gemini-4-hydrogen",
    matchPatterns: [/gemini[-.\s]*4[-.\s]*hydrogen/i],
    fallbackApiId: "gemini-4-hydrogen",
    rpm: 5,
    rpd: 20,
  },
  {
    id: "gemini-3.8-flash",
    matchPatterns: [/gemini[-.\s]*3\.8[-.\s]*flash(?!.*lite)/i],
    fallbackApiId: "gemini-3.8-flash",
    rpm: 5,
    rpd: 20,
  },
  {
    id: "gemini-3.6-flash",
    matchPatterns: [/gemini[-.\s]*3\.6[-.\s]*flash(?!.*lite)/i],
    fallbackApiId: "gemini-3.6-flash",
    rpm: 5,
    rpd: 20,
  },
  {
    id: "gemini-3-flash",
    matchPatterns: [/gemini[-.\s]*3(?:\.0)?[-.\s]*flash(?!.*lite)/i],
    fallbackApiId: "gemini-3-flash-preview",
    rpm: 5,
    rpd: 20,
  },
  {
    id: "gemini-3.5-flash-lite",
    matchPatterns: [/gemini[-.\s]*3\.5[-.\s]*flash[-.\s]*lite/i],
    fallbackApiId: "gemini-3.5-flash-lite",
    rpm: 15,
    rpd: 500,
  },
  {
    id: "gemini-3.1-flash-lite",
    matchPatterns: [/gemini[-.\s]*3\.1[-.\s]*flash[-.\s]*lite/i],
    fallbackApiId: "gemini-3.1-flash-lite",
    rpm: 15,
    rpd: 500,
  },
  {
    id: "gemini-2.5-flash-lite",
    matchPatterns: [/gemini[-.\s]*2\.5[-.\s]*flash[-.\s]*lite/i],
    fallbackApiId: "gemini-2.5-flash-lite",
    rpm: 10,
    rpd: 20,
  },
];

// ─── In-memory Proactive Rate Limiter & Circuit Breaker ──────────────────────
interface ModelUsageState {
  minuteHits: number[]; // timestamps within last 60s
  dayKey: string; // YYYY-MM-DD (UTC)
  dayHits: number;
  cooldownUntil: number; // ms epoch
}

const modelUsage = new Map<string, ModelUsageState>();
const clientIpHits = new Map<string, number[]>();

const MAX_CLIENT_RPM = 10; // Protect API key from accidental spam / loops per client IP

function utcDayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function getModelState(key: string, now: number): ModelUsageState {
  const today = utcDayKey(now);
  let st = modelUsage.get(key);
  if (!st) {
    st = { minuteHits: [], dayKey: today, dayHits: 0, cooldownUntil: 0 };
    modelUsage.set(key, st);
  }
  if (st.dayKey !== today) {
    st.dayKey = today;
    st.dayHits = 0;
  }
  st.minuteHits = st.minuteHits.filter((ts) => now - ts < 60_000);
  return st;
}

/**
 * Checks whether a model tier has safe remaining RPM/RPD budget (keeps 1-req buffer below Google's hard cap).
 */
export function canUseModelTier(tier: ModelTierSpec, now = Date.now()): boolean {
  const st = getModelState(tier.id, now);
  if (now < st.cooldownUntil) return false;
  const safeRpm = Math.max(1, tier.rpm - 1);
  const safeRpd = Math.max(1, tier.rpd - 1);
  if (st.minuteHits.length >= safeRpm) return false;
  if (st.dayHits >= safeRpd) return false;
  return true;
}

function recordModelHit(tierId: string, now = Date.now()): void {
  const st = getModelState(tierId, now);
  st.minuteHits.push(now);
  st.dayHits += 1;
}

function markModelRateLimited(tierId: string, errMessage: string, now = Date.now()): void {
  const st = getModelState(tierId, now);
  const isDailyExhausted = /daily|day|rpd|quota.*exceeded/i.test(errMessage);
  st.cooldownUntil = now + (isDailyExhausted ? 30 * 60_000 : 65_000);
}

function checkClientThrottle(req: Request, now = Date.now()): boolean {
  const rawIp =
    (typeof req.headers["x-forwarded-for"] === "string"
      ? req.headers["x-forwarded-for"].split(",")[0]
      : "") ||
    req.socket?.remoteAddress ||
    "default";
  const ip = rawIp.trim();
  const hits = (clientIpHits.get(ip) || []).filter((ts) => now - ts < 60_000);
  if (hits.length >= MAX_CLIENT_RPM) {
    clientIpHits.set(ip, hits);
    return false;
  }
  hits.push(now);
  clientIpHits.set(ip, hits);
  return true;
}

// ─── Dynamic Model ID Discovery (cached 30 min) ──────────────────────────────
interface DiscoveredQueueCache {
  expiresAt: number;
  resolved: Array<{ tier: ModelTierSpec; apiModelId: string }>;
}

let discoveredCache: DiscoveredQueueCache | null = null;

async function resolveModelQueue(
  apiKey: string
): Promise<Array<{ tier: ModelTierSpec; apiModelId: string }>> {
  const envOverride = (process.env.GEMINI_OCR_MODELS || "").trim();
  if (envOverride) {
    return envOverride
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((apiModelId) => ({
        tier: {
          id: apiModelId,
          matchPatterns: [],
          fallbackApiId: apiModelId,
          rpm: 5,
          rpd: 20,
        },
        apiModelId,
      }));
  }

  const now = Date.now();
  if (discoveredCache && now < discoveredCache.expiresAt) {
    return discoveredCache.resolved;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(
        apiKey
      )}`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (resp.ok) {
      const json: any = await resp.json();
      const rawModels: Array<{
        name?: string;
        displayName?: string;
        supportedGenerationMethods?: string[];
      }> = Array.isArray(json?.models) ? json.models : [];

      const generativeModels = rawModels.filter(
        (m) =>
          typeof m.name === "string" &&
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent")
      );

      const resolved: Array<{ tier: ModelTierSpec; apiModelId: string }> = [];
      for (const tier of MODEL_TIERS) {
        const matches = generativeModels
          .map((m) => ({
            id: m.name!.replace(/^models\//, ""),
            display: m.displayName || "",
          }))
          .filter(
            (m) =>
              !/embedding|tts|image-generation|veo|robotics|computer-use/i.test(m.id) &&
              tier.matchPatterns.some((re) => re.test(m.id) || re.test(m.display))
          )
          .sort((a, b) => a.id.length - b.id.length);

        if (matches.length > 0) {
          resolved.push({ tier, apiModelId: matches[0].id });
        } else {
          resolved.push({ tier, apiModelId: tier.fallbackApiId });
        }
      }

      discoveredCache = { expiresAt: now + 30 * 60_000, resolved };
      return resolved;
    }
  } catch {
    // Fall back to static tier IDs if model discovery fails
  }

  return MODEL_TIERS.map((tier) => ({ tier, apiModelId: tier.fallbackApiId }));
}

// ─── OCR Prompt & Gemini API Call ────────────────────────────────────────────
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
  const timeout = setTimeout(() => controller.abort(), 22000);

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
      const err: any = new Error(`Gemini HTTP ${response.status}: ${errBody.slice(0, 220)}`);
      err.status = response.status;
      throw err;
    }

    const json: any = await response.json();
    const parts: any[] = json?.candidates?.[0]?.content?.parts || [];
    const rawText = parts
      .map((p) => (typeof p?.text === "string" ? p.text : ""))
      .join("")
      .trim();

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

  // Client-level throttle to prevent accidental spam from exhausting API key
  if (!checkClientThrottle(req)) {
    res.status(429).json({
      error: "Too many OCR requests in a short time. Falling back to local OCR.",
      fallback: true,
    });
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

  const queue = await resolveModelQueue(apiKey);
  let lastError = "All Gemini models rate-limited or unavailable";

  for (const { tier, apiModelId } of queue) {
    if (!canUseModelTier(tier)) {
      continue;
    }

    try {
      recordModelHit(tier.id);
      const text = await callGeminiVision(apiKey, apiModelId, cleanBase64, safeMime, language);
      res.status(200).json({ text, model: apiModelId, engine: "gemini" });
      return;
    } catch (err: any) {
      const msg = err?.message || String(err);
      lastError = msg;
      if (err?.status === 429 || /RESOURCE_EXHAUSTED|rate limit|quota/i.test(msg)) {
        markModelRateLimited(tier.id, msg);
      } else if (err?.status === 404) {
        markModelRateLimited(tier.id, "daily quota 404");
      }
    }
  }

  res.status(429).json({ error: lastError, fallback: true });
}
