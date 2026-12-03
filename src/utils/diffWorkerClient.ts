import { diffLines, DiffOptions, LineDiff } from "./diff";

let workerInstance: Worker | null = null;
let requestId = 0;

function getDiffWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL("../workers/diff.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      return null;
    }
  }
  return workerInstance;
}

/**
 * Runs diffLines synchronously for small inputs (0ms overhead)
 * and offloads larger inputs to a dedicated Web Worker so UI stays 60fps.
 */
export function diffLinesAsync(
  origText: string,
  modText: string,
  options?: DiffOptions
): Promise<LineDiff[]> {
  if (origText.length + modText.length < 4000) {
    return Promise.resolve(diffLines(origText, modText, options));
  }

  const worker = getDiffWorker();
  if (!worker) {
    return Promise.resolve(diffLines(origText, modText, options));
  }

  return new Promise<LineDiff[]>((resolve) => {
    const id = ++requestId;
    const handleMessage = (e: MessageEvent<{ id: number; result?: LineDiff[]; error?: string }>) => {
      if (e.data.id !== id) return;
      worker.removeEventListener("message", handleMessage);
      worker.removeEventListener("error", handleError);
      if (e.data.result) resolve(e.data.result);
      else resolve(diffLines(origText, modText, options));
    };
    const handleError = () => {
      worker.removeEventListener("message", handleMessage);
      worker.removeEventListener("error", handleError);
      resolve(diffLines(origText, modText, options));
    };
    worker.addEventListener("message", handleMessage);
    worker.addEventListener("error", handleError);
    worker.postMessage({ id, origText, modText, options });
  });
}
