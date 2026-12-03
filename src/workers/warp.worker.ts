// Web Worker for 4-point Homography Perspective Warp (zero-copy Transferable ArrayBuffers)

interface Point {
  x: number;
  y: number;
}

interface WarpRequest {
  id: number;
  srcBuffer: ArrayBuffer;
  srcW: number;
  srcH: number;
  outW: number;
  outH: number;
  points: [Point, Point, Point, Point];
}

function solveSquareToQuad(points: [Point, Point, Point, Point]) {
  const [p0, p1, p2, p3] = points;
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const sumX = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const sumY = p0.y - p1.y + p2.y - p3.y;

  if (Math.abs(sumX) < 1e-6 && Math.abs(sumY) < 1e-6) {
    return {
      m00: p1.x - p0.x,
      m01: p3.x - p0.x,
      m02: p0.x,
      m10: p1.y - p0.y,
      m11: p3.y - p0.y,
      m12: p0.y,
      m20: 0,
      m21: 0,
    };
  }

  const denom = dx1 * dy2 - dy1 * dx2;
  const m20 = (sumX * dy2 - sumY * dx2) / (denom || 1e-6);
  const m21 = (dx1 * sumY - dy1 * sumX) / (denom || 1e-6);
  return {
    m00: p1.x - p0.x + m20 * p1.x,
    m01: p3.x - p0.x + m21 * p3.x,
    m02: p0.x,
    m10: p1.y - p0.y + m20 * p1.y,
    m11: p3.y - p0.y + m21 * p3.y,
    m12: p0.y,
    m20,
    m21,
  };
}

self.onmessage = (e: MessageEvent<WarpRequest>) => {
  const { id, srcBuffer, srcW, srcH, outW, outH, points } = e.data;
  const srcData = new Uint8ClampedArray(srcBuffer);
  const outData = new Uint8ClampedArray(outW * outH * 4);
  const H = solveSquareToQuad(points);

  for (let y = 0; y < outH; y++) {
    const v = y / (outH - 1 || 1);
    for (let x = 0; x < outW; x++) {
      const u = x / (outW - 1 || 1);
      const denom = H.m20 * u + H.m21 * v + 1;
      const sx = (H.m00 * u + H.m01 * v + H.m02) / denom;
      const sy = (H.m10 * u + H.m11 * v + H.m12) / denom;

      const outIdx = (y * outW + x) * 4;
      if (sx >= 0 && sx < srcW - 1 && sy >= 0 && sy < srcH - 1) {
        const x0 = Math.floor(sx);
        const y0 = Math.floor(sy);
        const dx = sx - x0;
        const dy = sy - y0;
        const x1 = x0 + 1;
        const y1 = y0 + 1;

        const idx00 = (y0 * srcW + x0) * 4;
        const idx10 = (y0 * srcW + x1) * 4;
        const idx01 = (y1 * srcW + x0) * 4;
        const idx11 = (y1 * srcW + x1) * 4;

        const w00 = (1 - dx) * (1 - dy);
        const w10 = dx * (1 - dy);
        const w01 = (1 - dx) * dy;
        const w11 = dx * dy;

        outData[outIdx] = srcData[idx00] * w00 + srcData[idx10] * w10 + srcData[idx01] * w01 + srcData[idx11] * w11;
        outData[outIdx + 1] = srcData[idx00 + 1] * w00 + srcData[idx10 + 1] * w10 + srcData[idx01 + 1] * w01 + srcData[idx11 + 1] * w11;
        outData[outIdx + 2] = srcData[idx00 + 2] * w00 + srcData[idx10 + 2] * w10 + srcData[idx01 + 2] * w01 + srcData[idx11 + 2] * w11;
        outData[outIdx + 3] = 255;
      } else {
        outData[outIdx] = 255;
        outData[outIdx + 1] = 255;
        outData[outIdx + 2] = 255;
        outData[outIdx + 3] = 255;
      }
    }
  }

  (self as unknown as Worker).postMessage(
    { id, outBuffer: outData.buffer, outW, outH },
    [outData.buffer]
  );
};
