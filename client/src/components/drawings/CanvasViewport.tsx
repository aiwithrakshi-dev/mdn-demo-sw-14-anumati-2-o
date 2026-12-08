import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import type { Point } from "@shared/constants";
import { cn } from "@/lib/utils";

export type CanvasViewportHandle = {
  fit: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  reset100: () => void;
};

type View = { scale: number; x: number; y: number };

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

type Props = {
  /** Natural size of the drawing in content units (CSS px at 100%). */
  content: { width: number; height: number } | null;
  /** Base drawing layer, sized by the viewport to the content box. */
  children?: ReactNode;
  /** SVG overlay drawn in content coordinates (same coordinate system as `children`). */
  overlay?: ReactNode;
  panEnabled: boolean;
  cursor?: string;
  onContentPointer?: (point: Point) => void;
  onZoomChange?: (zoom: number) => void;
  emptyState?: ReactNode;
  className?: string;
  label?: string;
};

const CanvasViewport = forwardRef<CanvasViewportHandle, Props>(function CanvasViewport(
  { content, children, overlay, panEnabled, cursor, onContentPointer, onZoomChange, emptyState, className, label },
  ref,
) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; viewX: number; viewY: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const fittedKey = useRef<string | null>(null);
  const zoomCb = useRef(onZoomChange);
  zoomCb.current = onZoomChange;

  useEffect(() => {
    viewRef.current = view;
    zoomCb.current?.(view.scale);
  }, [view]);

  const zoomAt = useCallback((anchorX: number, anchorY: number, nextScale: number) => {
    setView((v) => {
      const scale = clamp(nextScale, MIN_ZOOM, MAX_ZOOM);
      if (Math.abs(scale - v.scale) < 0.00001) return v;
      const k = scale / v.scale;
      return { scale, x: anchorX - (anchorX - v.x) * k, y: anchorY - (anchorY - v.y) * k };
    });
  }, []);

  const fit = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || !content || content.width <= 0 || content.height <= 0) return;
    const w = vp.clientWidth;
    const h = vp.clientHeight;
    if (!w || !h) return;
    const scale = clamp(Math.min(w / content.width, h / content.height) * 0.94, MIN_ZOOM, MAX_ZOOM);
    const x = (w - content.width * scale) / 2;
    const y = (h - content.height * scale) / 2;
    fittedKey.current = `${content.width}x${content.height}`;
    setView((v) => (Math.abs(v.scale - scale) < 1e-6 && Math.abs(v.x - x) < 0.5 && Math.abs(v.y - y) < 0.5 ? v : { scale, x, y }));
  }, [content]);

  const zoomByCenter = useCallback(
    (factor: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, viewRef.current.scale * factor);
    },
    [zoomAt],
  );

  const reset100 = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || !content) return;
    setView({ scale: 1, x: (vp.clientWidth - content.width) / 2, y: (vp.clientHeight - content.height) / 2 });
  }, [content]);

  useImperativeHandle(ref, () => ({ fit, zoomIn: () => zoomByCenter(1.25), zoomOut: () => zoomByCenter(0.8), reset100 }), [fit, zoomByCenter, reset100]);

  const fitRef = useRef(fit);
  fitRef.current = fit;

  // Fit whenever a new drawing or page is measured. Depend only on the measured
  // size so a new content object on each render cannot re-trigger the effect.
  useEffect(() => {
    if (!content) return;
    fittedKey.current = null;
    fitRef.current();
  }, [content?.width, content?.height]);

  // If the first fit ran before the viewport had a size (hidden tab, lazy layout),
  // fit again once it is measured.
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const observer = new ResizeObserver(() => {
      if (content && fittedKey.current !== `${content.width}x${content.height}`) fitRef.current();
    });
    observer.observe(vp);
    return () => observer.disconnect();
  }, [content?.width, content?.height]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const handler = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = Math.exp(-event.deltaY * 0.0018);
      zoomAt(event.clientX - rect.left, event.clientY - rect.top, viewRef.current.scale * factor);
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, [zoomAt]);

  const toContent = (event: { clientX: number; clientY: number }): Point => {
    const rect = contentRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: (event.clientX - rect.left) / viewRef.current.scale, y: (event.clientY - rect.top) / viewRef.current.scale };
  };

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!content) return;
    if (panEnabled || event.button === 1) {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        viewX: viewRef.current.x,
        viewY: viewRef.current.y,
      };
      setDragging(true);
      return;
    }
    if (event.button === 0) onContentPointer?.(toContent(event));
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    setView((v) => ({ ...v, x: drag.viewX + dx, y: drag.viewY + dy }));
  };

  const endDrag = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* pointer already released */
    }
    dragRef.current = null;
    setDragging(false);
  };

  const effectiveCursor = dragging ? "grabbing" : cursor ?? (panEnabled ? "grab" : "crosshair");

  return (
    <div
      ref={viewportRef}
      className={cn("relative isolate h-full w-full overflow-hidden bg-surface", className)}
      role="group"
      aria-label={label ?? "Drawing canvas"}
    >
      <div className="pointer-events-none absolute inset-0 grid-paper" aria-hidden="true" />
      {content ? (
        <div
          ref={contentRef}
          className="absolute left-0 top-0 origin-top-left shadow-1"
          style={{
            width: content.width,
            height: content.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          {children}
          <svg
            width={content.width}
            height={content.height}
            viewBox={`0 0 ${content.width} ${content.height}`}
            className="absolute inset-0 touch-none"
            style={{ cursor: effectiveCursor }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={(event) => {
              if (dragRef.current) endDrag(event);
            }}
          >
            {overlay}
          </svg>
        </div>
      ) : (
        <div className="flex h-full w-full items-center justify-center p-6">{emptyState}</div>
      )}
    </div>
  );
});

export default CanvasViewport;
