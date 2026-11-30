import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { exportInkPng } from "../lib/inkStore";
import {
  HIGHLIGHTER_COLORS,
  PEN_COLORS,
  diagnoseStylusEvent,
  type StylusInputMode,
  type StylusTelemetry,
} from "../lib/stylus";
import { InkCanvasSurface } from "./InkCanvasSurface";
import { ExpandIcon, PenToolIcon } from "./Icons";
import { useStylus } from "./StylusContext";

const INPUT_MODES: Array<{
  id: StylusInputMode;
  label: string;
  tip: string;
}> = [
  {
    id: "smart-pen",
    label: "仅手写笔",
    tip: "笔可书写；手指滚动，双指移动或缩放。",
  },
  {
    id: "compat-touch",
    label: "电容笔兼容",
    tip: "单指触控可写；双指手势仍交给浏览器。",
  },
  {
    id: "all-input",
    label: "触控可写",
    tip: "笔、鼠标、单指可写；双指手势仍交给浏览器。",
  },
];

const DOCK_INTERACTIVE_SELECTOR =
  "button, a, input, textarea, select, label, [role='button'], [data-no-drag='true']";

interface DockPosition {
  left: number;
  top: number;
}

type DockEdge = "left" | "right" | "top" | "bottom";

interface DockDrag {
  pointerId: number;
  startX: number;
  startY: number;
  left: number;
  top: number;
  moved: boolean;
}

const STYLUS_IDLE_COLLAPSE_MS = 5000;

export function StylusToolbar({ currentRouteKey }: { currentRouteKey: string }) {
  const {
    prefs,
    setPrefs,
    setTool,
    surface,
    telemetry,
    scratchOpen,
    setScratchOpen,
    calibrationOpen,
    setCalibrationOpen,
  } = useStylus();

  const [testTelemetry, setTestTelemetry] = useState<StylusTelemetry | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const dockDragRef = useRef<DockDrag | null>(null);
  const [dockPosition, setDockPosition] = useState<DockPosition | null>(null);
  const [isDockDragging, setIsDockDragging] = useState(false);
  const dockPositionRef = useRef<DockPosition | null>(dockPosition);
  const positionBeforeExpandRef = useRef<DockPosition | null>(null);
  const previousDockOpenRef = useRef(prefs.dockOpen);
  const autoCollapseRef = useRef(false);
  const edgeSnapRef = useRef<DockEdge | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  dockPositionRef.current = dockPosition;

  const clampDockPosition = useCallback((position: DockPosition): DockPosition => {
    const dock = dockRef.current;
    if (!dock) return position;
    const rect = dock.getBoundingClientRect();
    const margin = 8;
    return {
      left: Math.min(Math.max(margin, position.left), Math.max(margin, window.innerWidth - rect.width - margin)),
      top: Math.min(Math.max(margin, position.top), Math.max(margin, window.innerHeight - rect.height - margin)),
    };
  }, []);

  const snapDockPositionToEdge = useCallback((position: DockPosition, edge?: DockEdge | null): DockPosition => {
    const dock = dockRef.current;
    if (!dock) return position;
    const rect = dock.getBoundingClientRect();
    const margin = 8;
    const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
    const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
    const nearestHorizontal = position.left + rect.width / 2 < window.innerWidth / 2 ? "left" : "right";
    return {
      left: edge === "left" ? margin : edge === "right" ? maxLeft : edge ? Math.min(Math.max(margin, position.left), maxLeft) : nearestHorizontal === "left" ? margin : maxLeft,
      top: edge === "top" ? margin : edge === "bottom" ? maxTop : Math.min(Math.max(margin, position.top), maxTop),
    };
  }, []);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const resetIdleTimer = useCallback(() => {
    clearIdleTimer();
    if (!prefs.dockOpen) return;
    idleTimerRef.current = window.setTimeout(() => {
      idleTimerRef.current = null;
      autoCollapseRef.current = true;
      setPrefs((p) => (p.dockOpen ? { ...p, dockOpen: false } : p));
    }, STYLUS_IDLE_COLLAPSE_MS);
  }, [clearIdleTimer, prefs.dockOpen, setPrefs]);

  const handleDockPointerDown = useCallback((ev: ReactPointerEvent<HTMLDivElement>) => {
    resetIdleTimer();
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    const target = ev.target as HTMLElement | null;
    if (target?.closest(DOCK_INTERACTIVE_SELECTOR)) return;

    const rect = ev.currentTarget.getBoundingClientRect();
    edgeSnapRef.current = null;
    dockDragRef.current = {
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      left: rect.left,
      top: rect.top,
      moved: false,
    };
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore synthetic or unavailable pointer capture.
    }
    ev.preventDefault();
  }, [resetIdleTimer]);

  const handleDockPointerMove = useCallback((ev: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dockDragRef.current;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    const deltaX = ev.clientX - drag.startX;
    const deltaY = ev.clientY - drag.startY;
    if (!drag.moved && Math.hypot(deltaX, deltaY) < 4) return;

    drag.moved = true;
    resetIdleTimer();
    const raw = { left: drag.left + deltaX, top: drag.top + deltaY };
    const rect = dockRef.current?.getBoundingClientRect();
    if (rect) {
      const margin = 8;
      const threshold = 14;
      const maxLeft = window.innerWidth - rect.width - margin;
      const maxTop = window.innerHeight - rect.height - margin;
      const distances: Array<{ edge: DockEdge; distance: number }> = [
        { edge: "left", distance: raw.left <= margin + threshold ? Math.max(0, raw.left - margin) : Infinity },
        { edge: "right", distance: raw.left >= maxLeft - threshold ? Math.max(0, maxLeft - raw.left) : Infinity },
        { edge: "top", distance: raw.top <= margin + threshold ? Math.max(0, raw.top - margin) : Infinity },
        { edge: "bottom", distance: raw.top >= maxTop - threshold ? Math.max(0, maxTop - raw.top) : Infinity },
      ];
      const contact = distances.sort((a, b) => a.distance - b.distance)[0];
      edgeSnapRef.current = contact.distance <= threshold ? contact.edge : null;
    }
    const next = clampDockPosition(raw);
    dockPositionRef.current = next;
    if (prefs.dockOpen) positionBeforeExpandRef.current = next;
    setDockPosition(next);
    setIsDockDragging(true);
    ev.preventDefault();
  }, [clampDockPosition, prefs.dockOpen, resetIdleTimer]);

  const finishDockDrag = useCallback((ev: ReactPointerEvent<HTMLDivElement>) => {
    if (dockDragRef.current?.pointerId !== ev.pointerId) return;
    dockDragRef.current = null;
    setIsDockDragging(false);
    const edge = ev.type === "pointerup" ? edgeSnapRef.current : null;
    edgeSnapRef.current = null;
    if (edge && dockPositionRef.current) {
      const snapped = snapDockPositionToEdge(dockPositionRef.current, edge);
      dockPositionRef.current = snapped;
      setDockPosition(snapped);
      if (prefs.dockOpen) {
        positionBeforeExpandRef.current = snapped;
        autoCollapseRef.current = true;
        edgeSnapRef.current = edge;
        setPrefs((p) => (p.dockOpen ? { ...p, dockOpen: false } : p));
      }
    }
    try {
      ev.currentTarget.releasePointerCapture(ev.pointerId);
    } catch {
      // Pointer capture may already have been released by cancellation.
    }
  }, [prefs.dockOpen, setPrefs, snapDockPositionToEdge]);

  useEffect(() => {
    const keepDockVisible = () => {
      const current = dockPositionRef.current;
      if (!current) return;
      requestAnimationFrame(() => {
        const next = clampDockPosition(current);
        if (next.left === current.left && next.top === current.top) return;
        dockPositionRef.current = next;
        if (prefs.dockOpen) positionBeforeExpandRef.current = next;
        setDockPosition(next);
      });
    };
    window.addEventListener("resize", keepDockVisible);
    return () => window.removeEventListener("resize", keepDockVisible);
  }, [clampDockPosition, prefs.dockOpen]);

  useEffect(() => {
    if (!prefs.dockOpen) {
      clearIdleTimer();
      return;
    }
    resetIdleTimer();
    return clearIdleTimer;
  }, [clearIdleTimer, prefs.dockOpen, resetIdleTimer]);

  useEffect(() => {
    const wasOpen = previousDockOpenRef.current;
    if (wasOpen === prefs.dockOpen) return;
    previousDockOpenRef.current = prefs.dockOpen;

    if (prefs.dockOpen) {
      autoCollapseRef.current = false;
      positionBeforeExpandRef.current = dockPositionRef.current;
      const target = dockPositionRef.current;
      if (!target) return;
      const frame = requestAnimationFrame(() => {
        const next = clampDockPosition(target);
        dockPositionRef.current = next;
        setDockPosition(next);
      });
      return () => cancelAnimationFrame(frame);
    }
    const target = positionBeforeExpandRef.current;
    const snapToEdge = autoCollapseRef.current;
    const requestedEdge = snapToEdge ? edgeSnapRef.current : null;
    autoCollapseRef.current = false;
    if (!target) {
      positionBeforeExpandRef.current = null;
      edgeSnapRef.current = null;
      return;
    }

    const frame = requestAnimationFrame(() => {
      const clamped = clampDockPosition(target);
      const next = snapToEdge ? snapDockPositionToEdge(clamped, requestedEdge) : clamped;
      positionBeforeExpandRef.current = null;
      edgeSnapRef.current = null;
      dockPositionRef.current = next;
      setDockPosition(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [clampDockPosition, prefs.dockOpen, snapDockPositionToEdge]);

  useEffect(() => {
    setTestTelemetry(null);
  }, [calibrationOpen]);

  const handleExportPng = () => {
    if (!surface) return;
    const snap = surface.getSnapshot();
    if (!snap.strokes.length) return;
    exportInkPng(
      snap.strokes,
      snap.width,
      snap.height,
      `cet6-notes-${surface.scopeKey.replace(/[^a-z0-9_-]+/gi, "_")}.png`
    );
  };

  const activeToolLabel =
    prefs.tool === "pen"
      ? "细笔"
      : prefs.tool === "highlighter"
      ? "荧光"
      : prefs.tool === "eraser"
      ? "橡皮"
      : prefs.autoPenWrite
      ? "点选+提笔即写"
      : "点选";
  const activeInputMode = INPUT_MODES.find((mode) => mode.id === prefs.inputMode) ?? INPUT_MODES[0];
  const dockDescription = `${activeInputMode.label}。${activeInputMode.tip} 当前：${activeToolLabel}。`;
  const dockStyle: CSSProperties | undefined = dockPosition
    ? { left: dockPosition.left, top: dockPosition.top, right: "auto", bottom: "auto" }
    : undefined;

  return (
    <>
      <div
        ref={dockRef}
        className={`stylus-dock${prefs.dockOpen ? " is-open" : ""}${isDockDragging ? " is-dragging" : ""}`}
        style={dockStyle}
        role="group"
        aria-label="手写工具栏，可拖动空白处移动"
        title={`${dockDescription}拖动空白处可移动工具栏；展开后闲置5秒会自动收起。`}
        data-stylus-ui="true"
        onPointerDownCapture={handleDockPointerDown}
        onPointerMoveCapture={handleDockPointerMove}
        onPointerUpCapture={finishDockDrag}
        onPointerCancelCapture={finishDockDrag}
        onLostPointerCapture={finishDockDrag}
        onFocusCapture={resetIdleTimer}
        onKeyDownCapture={resetIdleTimer}
      >
        {!prefs.dockOpen ? (
          <div className="stylus-pill-row">
            <button
              type="button"
              className={`btn small stylus-icon-button${prefs.tool !== "cursor" ? " primary" : ""}`}
              onClick={() => setTool(prefs.tool === "cursor" ? prefs.lastDrawTool : "cursor")}
              title={prefs.tool === "cursor" ? `开始${activeToolLabel}书写` : "切回点选做题"}
              aria-label={prefs.tool === "cursor" ? `开始${activeToolLabel}书写` : "切回点选做题"}
              aria-pressed={prefs.tool !== "cursor"}
            >
              <PenToolIcon />
            </button>
            <button
              type="button"
              className="btn small stylus-icon-button"
              onClick={() => setPrefs((p) => ({ ...p, dockOpen: true }))}
              title="展开手写工具设置"
              aria-label={`展开手写工具设置，${dockDescription}`}
              aria-expanded={prefs.dockOpen}
            >
              <ExpandIcon />
            </button>
          </div>
        ) : (
          <div className="stylus-panel">
            <div className="stylus-panel-head">
              <div className="stylus-panel-title">
                <PenToolIcon />
                <span>手写工具</span>
                <span className="stylus-drag-hint">空白处可拖动</span>
                {telemetry?.isPenDetected ? (
                  <span className="badge done" title={telemetry.brandHint}>
                    已识别手写笔
                  </span>
                ) : (
                  <span className="practice-meta">
                    {prefs.inputMode === "compat-touch"
                      ? "兼容电容笔模式"
                      : "系统识笔"}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="btn small"
                onClick={() => setPrefs((p) => ({ ...p, dockOpen: false }))}
                aria-label="收起手写工具"
                aria-expanded={prefs.dockOpen}
              >
                收起
              </button>
            </div>

            <div className="stylus-input-section">
              <div className="stylus-input-heading">
                <span className="stylus-cap">输入方式</span>
                <span className="stylus-mode-help">{activeInputMode.tip}</span>
              </div>
              <div className="stylus-mode-row" role="group" aria-label="选择书写输入方式">
                {INPUT_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    title={m.tip}
                    aria-pressed={prefs.inputMode === m.id}
                    className={`fpill${prefs.inputMode === m.id ? " active" : ""}`}
                    onClick={() => setPrefs((p) => ({ ...p, inputMode: m.id }))}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="stylus-tool-row">
              {(
                [
                  { id: "cursor", label: "点选做题" },
                  { id: "pen", label: "细笔" },
                  { id: "highlighter", label: "荧光笔" },
                  { id: "eraser", label: "橡皮擦" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`fpill${prefs.tool === t.id ? " active" : ""}`}
                  aria-pressed={prefs.tool === t.id}
                  onClick={() => setTool(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {(prefs.tool === "pen" ||
              (prefs.tool === "cursor" && prefs.lastDrawTool === "pen")) && (
              <div className="stylus-palette-row stylus-color-row">
                <span className="stylus-cap">笔色</span>
                {PEN_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    aria-pressed={prefs.penColor === c.value}
                    className={`color-dot${prefs.penColor === c.value ? " active" : ""}`}
                    style={{ background: c.value }}
                    onClick={() =>
                      setPrefs((p) => ({ ...p, penColor: c.value, tool: "pen", lastDrawTool: "pen" }))
                    }
                  />
                ))}
              </div>
            )}

            {(prefs.tool === "pen" ||
              (prefs.tool === "cursor" && prefs.lastDrawTool === "pen")) && (
              <div className="stylus-palette-row stylus-size-row" role="group" aria-label="笔宽">
                <span className="stylus-cap">笔宽</span>
                {[2, 3, 5].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    className={`fpill${prefs.penSize === sz ? " active" : ""}`}
                    aria-pressed={prefs.penSize === sz}
                    onClick={() => setPrefs((p) => ({ ...p, penSize: sz }))}
                  >
                    {sz === 2 ? "细" : sz === 3 ? "中" : "粗"}
                  </button>
                ))}
              </div>
            )}

            {(prefs.tool === "highlighter" ||
              (prefs.tool === "cursor" && prefs.lastDrawTool === "highlighter")) && (
              <div className="stylus-palette-row stylus-color-row">
                <span className="stylus-cap">荧光</span>
                {HIGHLIGHTER_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    aria-pressed={prefs.highlighterColor === c.value}
                    className={`color-dot${
                      prefs.highlighterColor === c.value ? " active" : ""
                    }`}
                    style={{ background: c.value }}
                    onClick={() =>
                      setPrefs((p) => ({
                        ...p,
                        highlighterColor: c.value,
                        tool: "highlighter",
                        lastDrawTool: "highlighter",
                      }))
                    }
                  />
                ))}
              </div>
            )}

            <div className="stylus-mode-row stylus-preferences-row">
              <button
                type="button"
                className={`fpill${prefs.autoPenWrite ? " active" : ""}`}
                aria-pressed={prefs.autoPenWrite}
                title="开启后即使在「点选做题」状态下，用 Apple/华为/小米笔划过文章空白处也能直接批注"
                onClick={() =>
                  setPrefs((p) => ({ ...p, autoPenWrite: !p.autoPenWrite }))
                }
              >
                提笔即写 {prefs.autoPenWrite ? "开" : "关"}
              </button>
            </div>

            <div className="stylus-action-row">
              <button
                type="button"
                className="btn small"
                disabled={!surface?.canUndo}
                onClick={() => surface?.undo()}
              >
                撤销
              </button>
              <button
                type="button"
                className="btn small"
                disabled={!surface?.canRedo}
                onClick={() => surface?.redo()}
              >
                重做
              </button>
              <button
                type="button"
                className={`btn small${prefs.visible ? " active-toggle" : ""}`}
                onClick={() => setPrefs((p) => ({ ...p, visible: !p.visible }))}
              >
                {prefs.visible ? "隐藏笔迹" : "显示笔迹"}
              </button>
              <button
                type="button"
                className="btn small"
                disabled={!surface?.strokeCount}
                onClick={() => {
                  if (window.confirm("确定清空当前页全部手写笔迹？")) surface?.clear();
                }}
              >
                清空({surface?.strokeCount || 0})
              </button>
              <button
                type="button"
                className="btn small"
                disabled={!surface?.strokeCount}
                onClick={handleExportPng}
              >
                导出PNG
              </button>
              <button
                type="button"
                className="btn small"
                onClick={() => setScratchOpen((v) => !v)}
              >
                {scratchOpen ? "关草稿纸" : "草稿纸"}
              </button>
              <button
                type="button"
                className="btn small"
                onClick={() => setCalibrationOpen(true)}
              >
                识笔校准
              </button>
            </div>
          </div>
        )}
      </div>

      {scratchOpen && (
        <div className="scratchpad-drawer" data-stylus-ui="true">
          <div className="scratchpad-head">
            <div>
              <strong>随手手写草稿纸</strong>
              <span className="practice-meta" style={{ marginLeft: 8 }}>
                听力速记 / 作文提纲 / 译文草稿（自动保存）
              </span>
            </div>
            <button
              type="button"
              className="btn small"
              onClick={() => setScratchOpen(false)}
            >
              关闭
            </button>
          </div>
          <InkCanvasSurface
            scopeKey={`scratch:${currentRouteKey || "home"}`}
            registerMainSurface={false}
            className="scratchpad-sheet"
          >
            <div className="scratchpad-ruled-lines">
              <span className="scratchpad-watermark">
                支持 Apple Pencil · 华为 M-Pencil · 小米触控笔直接书写
              </span>
            </div>
          </InkCanvasSurface>
        </div>
      )}

      {calibrationOpen && (
        <div
          className="modal-backdrop"
          data-stylus-ui="true"
          onClick={() => setCalibrationOpen(false)}
        >
          <div
            className="quiz-card stylus-modal"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="quiz-head">
              <h2>多品牌手写笔检测与适配台</h2>
              <button
                type="button"
                className="btn small"
                onClick={() => setCalibrationOpen(false)}
              >
                关闭
              </button>
            </div>
            <p className="hero-desc" style={{ marginBottom: 12 }}>
              请在下方测试区用你的手写笔划几笔（支持 <b>Apple Pencil</b>、<b>华为 M-Pencil</b>、<b>小米焦点/灵感笔</b>、<b>荣耀/OPPO/vivo 笔</b>、Surface Pen 及第三方电容笔），系统会实时诊断浏览器上报事件并给出最佳模式。
            </p>

            <div
              className="stylus-test-pad"
              onPointerDown={(ev) =>
                setTestTelemetry(diagnoseStylusEvent(ev.nativeEvent, 1))
              }
              onPointerMove={(ev) => {
                if (ev.buttons > 0 || ev.pointerType === "pen") {
                  const cnt =
                    typeof ev.nativeEvent.getCoalescedEvents === "function"
                      ? ev.nativeEvent.getCoalescedEvents().length || 1
                      : 1;
                  setTestTelemetry(diagnoseStylusEvent(ev.nativeEvent, cnt));
                }
              }}
            >
              {!testTelemetry ? (
                <span>用手写笔或电容笔在此区域点击或画线</span>
              ) : (
                <div className="stylus-diag-grid">
                  <div>
                    事件类型：<b>{testTelemetry.pointerType}</b>
                  </div>
                  <div>
                    压感：<b>{testTelemetry.pressure.toFixed(3)}</b>
                  </div>
                  <div>
                    笔杆倾角：
                    <b>
                      {testTelemetry.tiltX}° / {testTelemetry.tiltY}°
                    </b>
                  </div>
                  <div>
                    接触尺寸：
                    <b>
                      {testTelemetry.width.toFixed(1)} ×{" "}
                      {testTelemetry.height.toFixed(1)} px
                    </b>
                  </div>
                  <div>
                    识别层级：
                    <b>{testTelemetry.detectionLayer}</b>（采样×{testTelemetry.coalescedCount}）
                  </div>
                  <div>
                    硬件特征：<b>{testTelemetry.brandHint}</b>
                  </div>
                </div>
              )}
            </div>

            {testTelemetry && (
              <div className="note-panel" style={{ marginTop: 12 }}>
                <div>
                  <strong>诊断建议：</strong>
                  {testTelemetry.reason}
                </div>
                {!testTelemetry.isPenDetected &&
                  testTelemetry.pointerType === "touch" && (
                    <div style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        className="btn primary small"
                        onClick={() => {
                          setPrefs((p) => ({
                            ...p,
                            inputMode: "compat-touch",
                            tool: "pen",
                          }));
                          setCalibrationOpen(false);
                        }}
                      >
                        一键开启「兼容电容笔 + 细笔模式」
                      </button>
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
