// Post-processing utilities for AI Background Removal:
// Automatically detects and restores enclosed interior holes mistakenly eaten by AI
// when a foreground detail shares a similar color with the background (e.g. white parts on white bg).

/**
 * Uses 4-connected BFS flood-fill starting from all 4 image borders to distinguish
 * true exterior background from enclosed interior transparent holes.
 * Enclosed holes smaller than `maxHoleAreaRatio` of total image area are restored
 * from the original image pixels (e.g. white dials, eyes, logos, robot parts on white bg).
 */
export function fillEnclosedInteriorHoles(
  origRgba: Uint8ClampedArray,
  cutoutRgba: Uint8ClampedArray,
  width: number,
  height: number,
  options?: {
    alphaThreshold?: number;
    maxHoleAreaRatio?: number;
  }
): { rgba: Uint8ClampedArray; filledPixels: number } {
  const alphaThreshold = options?.alphaThreshold ?? 120;
  const maxHoleAreaRatio = options?.maxHoleAreaRatio ?? 0.025; // up to 2.5% of image area

  const total = width * height;
  const out = new Uint8ClampedArray(cutoutRgba);

  // 0 = unvisited, 1 = exterior background (connected to border), 2 = visited interior hole
  const state = new Uint8Array(total);
  const queue = new Int32Array(total);

  // Step 1: BFS from all 4 borders through transparent pixels -> mark exterior background
  let qHead = 0;
  let qTail = 0;

  const trySeed = (idx: number) => {
    if (state[idx] === 0 && out[idx * 4 + 3] < alphaThreshold) {
      state[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x);
    trySeed((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(y * width);
    trySeed(y * width + (width - 1));
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) trySeed(idx - 1);
    if (x < width - 1) trySeed(idx + 1);
    if (y > 0) trySeed(idx - width);
    if (y < height - 1) trySeed(idx + width);
  }

  // Step 2: Find connected components of remaining transparent pixels (enclosed interior holes)
  const maxHolePixels = Math.max(16, Math.round(total * maxHoleAreaRatio));
  let filledPixels = 0;

  for (let i = 0; i < total; i++) {
    if (state[i] !== 0 || out[i * 4 + 3] >= alphaThreshold) continue;

    // BFS to collect this enclosed hole component
    let compHead = 0;
    let compTail = 0;
    state[i] = 2;
    queue[compTail++] = i;

    while (compHead < compTail) {
      const curr = queue[compHead++];
      const x = curr % width;
      const y = (curr - x) / width;

      const check = (nIdx: number) => {
        if (state[nIdx] === 0 && out[nIdx * 4 + 3] < alphaThreshold) {
          state[nIdx] = 2;
          queue[compTail++] = nIdx;
        }
      };

      if (x > 0) check(curr - 1);
      if (x < width - 1) check(curr + 1);
      if (y > 0) check(curr - width);
      if (y < height - 1) check(curr + width);
    }

    // Restore small/medium enclosed holes from original image pixels
    if (compTail <= maxHolePixels) {
      for (let k = 0; k < compTail; k++) {
        const p = queue[k] * 4;
        out[p] = origRgba[p];
        out[p + 1] = origRgba[p + 1];
        out[p + 2] = origRgba[p + 2];
        out[p + 3] = 255;
      }
      filledPixels += compTail;
    }
  }

  return { rgba: out, filledPixels };
}

/**
 * Refines an AI cutout Blob against the original image URL by automatically restoring
 * enclosed interior holes eaten due to color similarity with the background.
 */
export async function refineCutoutBlob(
  originalUrl: string,
  cutoutBlob: Blob
): Promise<{ blob: Blob; filledPixels: number }> {
  const cutoutUrl = URL.createObjectURL(cutoutBlob);
  try {
    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    const [origImg, cutImg] = await Promise.all([loadImg(originalUrl), loadImg(cutoutUrl)]);
    const w = cutImg.naturalWidth || cutImg.width;
    const h = cutImg.naturalHeight || cutImg.height;

    const origCanvas = document.createElement("canvas");
    origCanvas.width = w;
    origCanvas.height = h;
    const origCtx = origCanvas.getContext("2d", { willReadFrequently: true });

    const cutCanvas = document.createElement("canvas");
    cutCanvas.width = w;
    cutCanvas.height = h;
    const cutCtx = cutCanvas.getContext("2d", { willReadFrequently: true });

    if (!origCtx || !cutCtx) return { blob: cutoutBlob, filledPixels: 0 };

    origCtx.drawImage(origImg, 0, 0, w, h);
    cutCtx.drawImage(cutImg, 0, 0, w, h);

    const origData = origCtx.getImageData(0, 0, w, h);
    const cutData = cutCtx.getImageData(0, 0, w, h);

    const { rgba, filledPixels } = fillEnclosedInteriorHoles(
      origData.data,
      cutData.data,
      w,
      h
    );

    if (filledPixels === 0) {
      return { blob: cutoutBlob, filledPixels: 0 };
    }

    cutCtx.putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);
    const refinedBlob = await new Promise<Blob | null>((res) =>
      cutCanvas.toBlob(res, "image/png")
    );
    return { blob: refinedBlob || cutoutBlob, filledPixels };
  } finally {
    URL.revokeObjectURL(cutoutUrl);
  }
}
