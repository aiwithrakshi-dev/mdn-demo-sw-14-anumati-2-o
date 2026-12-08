import type { PDFDocumentLoadingTask } from "pdfjs-dist";

type PdfJsModule = typeof import("pdfjs-dist");

let pdfjsPromise: Promise<PdfJsModule> | null = null;

/** Load pdfjs-dist once and point its worker at the bundled worker module. */
export function loadPdfjs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((mod) => {
      try {
        mod.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      } catch {
        /* pdfjs falls back to a main-thread worker */
      }
      return mod;
    });
    pdfjsPromise.catch(() => {
      pdfjsPromise = null;
    });
  }
  return pdfjsPromise;
}

export function drawingFileUrl(projectId: string, drawingId: string): string {
  return `/api/v1/projects/${encodeURIComponent(projectId)}/drawings/${encodeURIComponent(drawingId)}/file`;
}

function base64ToBytes(base64: string): Uint8Array {
  const clean = base64.includes(",") ? base64.slice(base64.indexOf(",") + 1) : base64;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Fetch the drawing file. The API normally streams bytes or redirects to a signed
 * URL; a JSON payload with base64 data is also handled.
 */
export async function fetchDrawingBlob(projectId: string, drawingId: string): Promise<Blob> {
  const res = await fetch(drawingFileUrl(projectId, drawingId), {
    credentials: "include",
    headers: { "X-Requested-With": "XMLHttpRequest" },
  });
  if (!res.ok) throw new Error(`The drawing file could not be loaded (HTTP ${res.status}).`);
  const type = (res.headers.get("content-type") ?? "").toLowerCase();
  if (type.includes("application/json")) {
    const payload = (await res.json()) as { data?: string; base64?: string; content?: string; mimeType?: string; contentType?: string };
    const encoded = payload.data ?? payload.base64 ?? payload.content;
    if (!encoded) throw new Error("The server returned no file data.");
    const bytes = base64ToBytes(encoded);
    const mime = payload.mimeType ?? payload.contentType ?? "application/octet-stream";
    return new Blob([bytes as unknown as BlobPart], { type: mime });
  }
  return res.blob();
}

export async function fetchDrawingBytes(projectId: string, drawingId: string): Promise<Uint8Array> {
  const blob = await fetchDrawingBlob(projectId, drawingId);
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Open a PDF from a drawing file and return the loading task. The task owns the
 * worker and its document, so callers should keep it for cleanup (task.destroy()).
 */
export async function openPdfDocument(projectId: string, drawingId: string): Promise<PDFDocumentLoadingTask> {
  const [pdfjs, bytes] = await Promise.all([loadPdfjs(), fetchDrawingBytes(projectId, drawingId)]);
  return pdfjs.getDocument({ data: bytes });
}

export async function fileSizeOf(projectId: string, drawingId: string): Promise<number | null> {
  try {
    const res = await fetch(drawingFileUrl(projectId, drawingId), {
      method: "HEAD",
      credentials: "include",
      headers: { "X-Requested-With": "XMLHttpRequest" },
    });
    if (!res.ok) return null;
    const length = Number(res.headers.get("content-length"));
    return Number.isFinite(length) && length > 0 ? length : null;
  } catch {
    return null;
  }
}
