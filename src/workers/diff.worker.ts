import { diffLines, DiffOptions, LineDiff } from "../utils/diff";

interface DiffWorkerRequest {
  id: number;
  origText: string;
  modText: string;
  options?: DiffOptions;
}

interface DiffWorkerResponse {
  id: number;
  result?: LineDiff[];
  error?: string;
}

self.onmessage = (e: MessageEvent<DiffWorkerRequest>) => {
  const { id, origText, modText, options } = e.data;
  try {
    const result = diffLines(origText, modText, options);
    const msg: DiffWorkerResponse = { id, result };
    self.postMessage(msg);
  } catch (err: any) {
    const msg: DiffWorkerResponse = { id, error: err?.message || "Diff worker error" };
    self.postMessage(msg);
  }
};
