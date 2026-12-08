import { useEffect, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

export type PdfPageImage = {
  image: string | null;
  size: { width: number; height: number } | null;
  loading: boolean;
  error: string | null;
};

const INITIAL: PdfPageImage = { image: null, size: null, loading: false, error: null };

/**
 * Render one PDF page into an offscreen canvas and return it as an image data URL
 * plus the page's natural CSS-pixel size. Keeps the viewer coordinate system simple:
 * content units are CSS pixels at 100% zoom.
 */
export function usePdfPageImage(doc: PDFDocumentProxy | null, page: number): PdfPageImage {
  const [state, setState] = useState<PdfPageImage>(INITIAL);

  useEffect(() => {
    if (!doc) {
      setState(INITIAL);
      return;
    }
    let cancelled = false;
    setState({ image: null, size: null, loading: true, error: null });
    (async () => {
      const pageProxy = await doc.getPage(page);
      const dpr = Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
      const viewport = pageProxy.getViewport({ scale: dpr });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas 2D is not available in this browser.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await pageProxy.render({ canvas, viewport }).promise;
      if (cancelled) return;
      const image = canvas.toDataURL("image/png");
      setState({
        image,
        size: { width: viewport.width / dpr, height: viewport.height / dpr },
        loading: false,
        error: null,
      });
    })().catch((error: unknown) => {
      if (cancelled) return;
      const name = (error as { name?: string } | null)?.name;
      if (name === "RenderingCancelledException") return;
      setState({
        image: null,
        size: null,
        loading: false,
        error: error instanceof Error ? error.message : "The PDF page could not be rendered.",
      });
    });
    return () => {
      cancelled = true;
    };
  }, [doc, page]);

  return state;
}

export function PdfPageImage({ src, width, height }: { src: string; width: number; height: number }) {
  return (
    <img
      src={src}
      width={width}
      height={height}
      alt="Drawing sheet"
      draggable={false}
      className="absolute inset-0 block h-full w-full select-none bg-white"
    />
  );
}
