import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { clearInk, loadInk, renderInkStrokePolygon, saveInk } from "../lib/inkStore";
import {
  diagnoseStylusEvent,
  getSvgPathFromStroke,
  hitTestStroke,
  resolvePointerAction,
  type InkPoint,
  type InkStroke,
} from "../lib/stylus";
import { useStylus } from "./StylusContext";

interface InkCanvasSurfaceProps {
  scopeKey: string;
  children: ReactNode;
  className?: string;
  registerMainSurface?: boolean;
}

const INTERACTIVE_SELECTOR =
  "button, a, input, textarea, select, label, audio, [role='button'], [data-no-ink='true']";

export function InkCanvasSurface({
  scopeKey,
  children,
  className = "",
  registerMainSurface = true,
}: InkCanvasSurfaceProps) {
  const {
    prefs,
    registerSurface,
    reportTelemetry,
    setIsActivelyDrawing,
  } = useStylus();

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const [undoStack, setUndoStack] = useState<InkStroke[][]>([]);
  const [redoStack, setRedoStack] = useState<InkStroke[][]>([]);
  const [draftStroke, setDraftStroke] = useState<InkStroke | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [dims, setDims] = useState({ width: 800, height: 600 });

  const strokesRef = useRef<InkStroke[]>(strokes);
  strokesRef.current = strokes;

  const activePointerIdRef = useRef<number | null>(null);
  const activePointerTypeRef = useRef<string | null>(null);
  const activeTouchPointersRef = useRef(new Set<number>());
  const touchGestureLockedRef = useRef(false);
  const activeModeRef = useRef<"draw" | "eraser" | null>(null);
  const erasedAnyRef = useRef(false);
  const eraserBeforeRef = useRef<InkStroke[] | null>(null);
  const draftRef = useRef<InkStroke | null>(null);
  const blockClickRef = useRef(false);

  // Load persisted strokes for this scope
  useEffect(() => {
    let alive = true;
    setDraftStroke(null);
    draftRef.current = null;
    setUndoStack([]);
    setRedoStack([]);
    loadInk(scopeKey).then((loaded) => {
      if (!alive) return;
      setStrokes(loaded);
    });
    return () => {
      alive = false;
    };
  }, [scopeKey]);

  // Keep SVG viewBox matched cleanly to scrollable content box
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const syncSize = () => {
      setDims({
        width: Math.max(el.scrollWidth, el.clientWidth, 320),
        height: Math.max(el.scrollHeight, el.clientHeight, 240),
      });
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scopeKey]);

  const commitStrokes = useCallback(
    (next: InkStroke[], prevSnapshot: InkStroke[]) => {
      setUndoStack((u) => [...u.slice(-24), prevSnapshot]);
      setRedoStack([]);
      setStrokes(next);
      saveInk(scopeKey, next);
    },
    [scopeKey]
  );

  const undo = useCallback(() => {
    setUndoStack((u) => {
      if (!u.length) return u;
      const previous = u[u.length - 1];
      setRedoStack((r) => [...r, strokesRef.current]);
      setStrokes(previous);
      saveInk(scopeKey, previous);
      return u.slice(0, -1);
    });
  }, [scopeKey]);

  const redo = useCallback(() => {
    setRedoStack((r) => {
      if (!r.length) return r;
      const next = r[r.length - 1];
      setUndoStack((u) => [...u, strokesRef.current]);
      setStrokes(next);
      saveInk(scopeKey, next);
      return r.slice(0, -1);
    });
  }, [scopeKey]);

  const clear = useCallback(() => {
    if (!strokesRef.current.length) return;
    setUndoStack((u) => [...u.slice(-24), strokesRef.current]);
    setRedoStack([]);
    setStrokes([]);
    clearInk(scopeKey);
  }, [scopeKey]);

  // Register controls with global floating StylusToolbar
  useEffect(() => {
    if (!registerMainSurface) return;
    registerSurface({
      scopeKey,
      strokeCount: strokes.length,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      undo,
      redo,
      clear,
      getSnapshot: () => ({
        strokes: strokesRef.current,
        width: dims.width,
        height: dims.height,
      }),
    });
  }, [
    clear,
    dims.height,
    dims.width,
    redo,
    redoStack.length,
    registerMainSurface,
    registerSurface,
    scopeKey,
    strokes.length,
    undo,
    undoStack.length,
  ]);

  useEffect(() => {
    if (!registerMainSurface) return;
    return () => registerSurface(null);
  }, [registerMainSurface, registerSurface]);

  // Only prevent the browser gesture for an explicitly identified stylus touch.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onTouchStart = (ev: TouchEvent) => {
      const stylusTouch = ev.changedTouches[0] as (Touch & { touchType?: string }) | undefined;
      if (
        stylusTouch?.touchType !== "stylus" ||
        ev.touches.length !== 1 ||
        !ev.cancelable ||
        (prefs.tool === "cursor" && !prefs.autoPenWrite)
      ) return;

      const targetEl = ev.target as HTMLElement | null;
      if (prefs.tool === "cursor" && targetEl?.closest(INTERACTIVE_SELECTOR)) return;
      ev.preventDefault();
    };
    el.addEventListener("touchstart", onTouchStart, { passive: false, capture: true });
    return () => {
      el.removeEventListener("touchstart", onTouchStart, { capture: true });
    };
  }, [prefs.autoPenWrite, prefs.inputMode, prefs.tool]);

  const toLocalPoint = useCallback((clientX: number, clientY: number, pressure: number): InkPoint => {
    const el = wrapRef.current;
    if (!el) return { x: clientX, y: clientY, pressure };
    const rect = el.getBoundingClientRect();
    return {
      x: clientX - rect.left + el.scrollLeft,
      y: clientY - rect.top + el.scrollTop,
      pressure: pressure > 0 ? pressure : 0.5,
    };
  }, []);

  const endTouchPointer = useCallback((pointerId: number) => {
    activeTouchPointersRef.current.delete(pointerId);
    if (activeTouchPointersRef.current.size === 0) {
      touchGestureLockedRef.current = false;
    }
  }, []);

  const cancelActivePointer = useCallback(
    (pointerId: number) => {
      if (pointerId !== activePointerIdRef.current) return;

      if (activePointerTypeRef.current !== "touch") {
        try {
          wrapRef.current?.releasePointerCapture(pointerId);
        } catch {
          // Ignore already released or synthetic pointers.
        }
      }

      if (activeModeRef.current === "eraser" && eraserBeforeRef.current) {
        setStrokes(eraserBeforeRef.current);
      }
      activePointerIdRef.current = null;
      activePointerTypeRef.current = null;
      activeModeRef.current = null;
      erasedAnyRef.current = false;
      eraserBeforeRef.current = null;
      draftRef.current = null;
      setDraftStroke(null);
      setIsActivelyDrawing(false);
      window.setTimeout(() => {
        blockClickRef.current = false;
      }, 40);
    },
    [setIsActivelyDrawing]
  );

  const handlePointerDownCapture = useCallback(
    (ev: React.PointerEvent<HTMLDivElement>) => {
      const targetEl = ev.target as HTMLElement | null;
      if (targetEl?.closest("[data-stylus-ui='true']")) return;

      if (ev.pointerType === "touch") {
        const touchPointers = activeTouchPointersRef.current;
        touchPointers.add(ev.pointerId);

        if (touchPointers.size > 1) {
          touchGestureLockedRef.current = true;
          if (activePointerTypeRef.current === "touch" && activePointerIdRef.current !== null) {
            cancelActivePointer(activePointerIdRef.current);
          }
          return;
        }
        if (touchGestureLockedRef.current) return;
      }

      if (activePointerIdRef.current !== null) return;

      const decision = resolvePointerAction(ev.nativeEvent, prefs);
      reportTelemetry(diagnoseStylusEvent(ev.nativeEvent, 1));

      if (!decision.shouldDraw || !decision.effectiveTool) return;

      // When tool is cursor + autoPenWrite, keep clicks working on buttons/inputs/audio
      if (prefs.tool === "cursor" && targetEl?.closest(INTERACTIVE_SELECTOR)) {
        return;
      }

      if (ev.pointerType === "touch" && targetEl?.closest(INTERACTIVE_SELECTOR)) return;
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      if (
        ev.pointerType === "mouse" &&
        targetEl?.closest(INTERACTIVE_SELECTOR) &&
        !targetEl?.closest(".option-btn")
      ) {
        return;
      }

      ev.stopPropagation();
      if (ev.pointerType !== "touch") ev.preventDefault();
      blockClickRef.current = true;
      activePointerIdRef.current = ev.pointerId;
      activePointerTypeRef.current = ev.pointerType;
      setHoverPos(null);
      setIsActivelyDrawing(true);

      if (ev.pointerType !== "touch") {
        try {
          wrapRef.current?.setPointerCapture(ev.pointerId);
        } catch {
          // some synthetic events cannot be captured
        }
      }

      const pt = toLocalPoint(ev.clientX, ev.clientY, ev.pressure);
      if (decision.effectiveTool === "eraser") {
        activeModeRef.current = "eraser";
        erasedAnyRef.current = false;
        eraserBeforeRef.current = strokesRef.current;
        const remaining = strokesRef.current.filter((s) => !hitTestStroke(s, pt.x, pt.y));
        if (remaining.length !== strokesRef.current.length) {
          erasedAnyRef.current = true;
          setStrokes(remaining);
        }
        return;
      }

      activeModeRef.current = "draw";
      const isHi = decision.effectiveTool === "highlighter";
      const newStroke: InkStroke = {
        id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tool: decision.effectiveTool,
        color: isHi ? prefs.highlighterColor : prefs.penColor,
        size: isHi ? prefs.highlighterSize : prefs.penSize,
        opacity: isHi ? 0.36 : 0.94,
        points: [pt],
      };
      draftRef.current = newStroke;
      setDraftStroke(newStroke);
    },
    [cancelActivePointer, prefs, reportTelemetry, setIsActivelyDrawing, toLocalPoint]
  );

  const handlePointerMoveCapture = useCallback(
    (ev: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current === null) {
        // Track subtle stylus hover cursor on Apple Pencil hover / EMR hover
        if (ev.pointerType === "pen" && ev.buttons === 0) {
          const p = toLocalPoint(ev.clientX, ev.clientY, ev.pressure);
          setHoverPos({ x: p.x, y: p.y });
          reportTelemetry(diagnoseStylusEvent(ev.nativeEvent, 1));
        }
        return;
      }

      if (ev.pointerId !== activePointerIdRef.current) return;
      ev.stopPropagation();
      if (ev.pointerType !== "touch") ev.preventDefault();

      const nativeEv = ev.nativeEvent;
      const coalesced =
        typeof nativeEv.getCoalescedEvents === "function"
          ? nativeEv.getCoalescedEvents()
          : [nativeEv];
      const samples = coalesced.length > 0 ? coalesced : [nativeEv];
      reportTelemetry(diagnoseStylusEvent(samples[samples.length - 1], samples.length));

      if (activeModeRef.current === "eraser") {
        for (const smp of samples) {
          const pt = toLocalPoint(smp.clientX, smp.clientY, smp.pressure);
          const before = strokesRef.current;
          const remaining = before.filter((s) => !hitTestStroke(s, pt.x, pt.y));
          if (remaining.length !== before.length) {
            erasedAnyRef.current = true;
            setStrokes(remaining);
          }
        }
        return;
      }

      const cur = draftRef.current;
      if (!cur) return;
      const added: InkPoint[] = [];
      let lastPt = cur.points[cur.points.length - 1];
      for (const smp of samples) {
        const pt = toLocalPoint(smp.clientX, smp.clientY, smp.pressure);
        if (!lastPt || Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) >= 1.2) {
          added.push(pt);
          lastPt = pt;
        }
      }
      if (added.length === 0) return;

      const updated: InkStroke = {
        ...cur,
        points: [...cur.points, ...added],
      };
      draftRef.current = updated;
      setDraftStroke(updated);
    },
    [reportTelemetry, toLocalPoint]
  );

  const finishActivePointer = useCallback(
    (ev: React.PointerEvent<HTMLDivElement>) => {
      if (ev.pointerType === "touch") endTouchPointer(ev.pointerId);
      if (ev.pointerId !== activePointerIdRef.current) return;
      ev.stopPropagation();
      if (ev.pointerType !== "touch") {
        ev.preventDefault();
        try {
          wrapRef.current?.releasePointerCapture(ev.pointerId);
        } catch {
          // ignore release error
        }
      }
      activePointerIdRef.current = null;
      activePointerTypeRef.current = null;
      setIsActivelyDrawing(false);

      if (activeModeRef.current === "eraser") {
        activeModeRef.current = null;
        if (erasedAnyRef.current && eraserBeforeRef.current) {
          setUndoStack((u) => [...u.slice(-24), eraserBeforeRef.current!]);
          setRedoStack([]);
          saveInk(scopeKey, strokesRef.current);
        }
        eraserBeforeRef.current = null;
        erasedAnyRef.current = false;
        window.setTimeout(() => {
          blockClickRef.current = false;
        }, 40);
        return;
      }

      activeModeRef.current = null;
      const finished = draftRef.current;
      draftRef.current = null;
      setDraftStroke(null);
      if (finished && finished.points.length >= 1) {
        const prevSnapshot = strokesRef.current;
        const next = [...prevSnapshot, finished];
        commitStrokes(next, prevSnapshot);
      }
      window.setTimeout(() => {
        blockClickRef.current = false;
      }, 40);
    },
    [commitStrokes, endTouchPointer, scopeKey, setIsActivelyDrawing]
  );

  const cancelPointer = useCallback(
    (ev: React.PointerEvent<HTMLDivElement>) => {
      if (ev.pointerType === "touch") endTouchPointer(ev.pointerId);
      cancelActivePointer(ev.pointerId);
    },
    [cancelActivePointer, endTouchPointer]
  );

  const renderedStrokes = useMemo(() => {
    const all = draftStroke ? [...strokes, draftStroke] : strokes;
    return all.map((s) => ({
      id: s.id,
      tool: s.tool,
      color: s.color,
      opacity: s.opacity,
      d: getSvgPathFromStroke(renderInkStrokePolygon(s)),
    }));
  }, [draftStroke, strokes]);

  const overlayCapturesAll =
    prefs.tool !== "cursor" &&
    (prefs.inputMode === "compat-touch" || prefs.inputMode === "all-input");

  return (
    <div
      ref={wrapRef}
      className={`ink-surface${overlayCapturesAll ? " ink-compat-capture" : ""}${
        className ? ` ${className}` : ""
      }`}
      onPointerDownCapture={handlePointerDownCapture}
      onPointerMoveCapture={handlePointerMoveCapture}
      onPointerUpCapture={finishActivePointer}
      onPointerCancelCapture={cancelPointer}
      onLostPointerCapture={cancelPointer}
      onPointerLeave={() => setHoverPos(null)}
      onClickCapture={(ev) => {
        if (blockClickRef.current) {
          ev.preventDefault();
          ev.stopPropagation();
        }
      }}
    >
      {children}

      {(prefs.visible || hoverPos) && (
        <svg
          className={`ink-overlay${overlayCapturesAll ? " interactive" : ""}`}
          viewBox={`0 0 ${dims.width} ${dims.height}`}
          width={dims.width}
          height={dims.height}
          aria-hidden="true"
        >
          {prefs.visible &&
            renderedStrokes.map((s) =>
              s.d ? (
                <path
                  key={s.id}
                  d={s.d}
                  fill={s.color}
                  fillOpacity={s.opacity}
                  style={
                    s.tool === "highlighter"
                      ? { mixBlendMode: "multiply" }
                      : undefined
                  }
                />
              ) : null
            )}
          {hoverPos && (
            <circle
              cx={hoverPos.x}
              cy={hoverPos.y}
              r={Math.max(2.5, prefs.tool === "highlighter" ? prefs.highlighterSize / 3 : prefs.penSize)}
              fill="none"
              stroke={prefs.tool === "highlighter" ? prefs.highlighterColor : prefs.penColor}
              strokeWidth={1.5}
              opacity={0.75}
            />
          )}
        </svg>
      )}
    </div>
  );
}
