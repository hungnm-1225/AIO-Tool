// Helper for loading external image URLs with automatic CORS-safe fallback via /api/image-proxy

export const SUPPORTED_IMAGE_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".bmp",
  ".gif",
  ".avif",
  ".svg",
];

export const SUPPORTED_IMAGE_ACCEPT =
  "image/png,image/jpeg,image/webp,image/bmp,image/gif,image/avif,image/svg+xml,.png,.jpg,.jpeg,.webp,.bmp,.gif,.avif,.svg";

function inferFileName(url: string, mimeType: string): string {
  try {
    const u = new URL(url);
    const seg = u.pathname.split("/").filter(Boolean).pop();
    if (seg && /\.[a-z0-9]{2,5}$/i.test(seg)) return seg;
  } catch {
    // ignore
  }
  const ext = mimeType.split("/")[1]?.split("+")[0] || "png";
  return `external_image.${ext === "jpeg" ? "jpg" : ext}`;
}

/**
 * Fetches an image from an external URL as a File object.
 * Attempts direct browser fetch first (works on CORS-enabled CDNs & static builds),
 * then falls back to `/api/image-proxy?url=...` when CORS blocks direct access.
 */
export async function fetchImageFileFromUrl(rawUrl: string): Promise<File> {
  const trimmed = rawUrl.trim();
  if (!trimmed) throw new Error("Empty URL");

  const normalizedUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  // Validate URL syntax
  new URL(normalizedUrl);

  const tryFetch = async (target: string): Promise<Blob> => {
    const res = await fetch(target, { mode: "cors" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    if (!blob.size) throw new Error("Empty image response");
    if (blob.type && !blob.type.startsWith("image/") && blob.type !== "application/octet-stream") {
      throw new Error(`Not an image (${blob.type})`);
    }
    return blob;
  };

  let blob: Blob;
  try {
    blob = await tryFetch(normalizedUrl);
  } catch {
    // Fallback through local Express proxy to bypass CORS restrictions
    const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(normalizedUrl)}`;
    blob = await tryFetch(proxyUrl);
  }

  const mime = blob.type && blob.type.startsWith("image/") ? blob.type : "image/png";
  const name = inferFileName(normalizedUrl, mime);
  return new File([blob], name, { type: mime });
}
