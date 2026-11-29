import { useEffect, useState } from "react";
import { exportInkPng } from "../lib/inkStore";
import {
  HIGHLIGHTER_COLORS,
  PEN_COLORS,
  diagnoseStylusEvent,
  type StylusInputMode,
  type StylusTelemetry,
} from "../lib/stylus";
import { InkCanvasSurface } from "./InkCanvasSurface";
import { useStylus } from "./StylusContext";

const INPUT_MODES: Array<{ id: StylusInputMode; label: string; tip: string }> = [
  {
    id: "smart-pen",
    label: "智能识笔",
    tip: "自动识别苹果 Apple Pencil / 华为 M-Pencil / 小米焦点笔等；手指始终自由滑动选答案，防误触",
  },
  {
    id: "compat-touch",
    label: "兼容电容笔",
    tip: "鸿蒙/澎湃/第三方被动电容笔仅报普通 touch 时开启：单笔即写，双指上下滚动",
  },
  {
    id: "all-input",
    label: "鼠触全开",
    tip: "鼠标、触控板与手写笔都可直接在试卷上画线/批注",
  },
];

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

  return (
    <>
      <div className="stylus-dock" data-stylus-ui="true">
        {!prefs.dockOpen ? (
          <div className="stylus-pill-row">
            {telemetry?.isPenDetected && (
              <span className="stylus-live-dot" title={telemetry.brandHint}>
                已连手写笔
              </span>
            )}
            <button
              type="button"
              className="btn small"
              onClick={() => setScratchOpen((v) => !v)}
              title="打开独立手写演算/提纲草稿纸"
            >
              草稿纸
            </button>
            <button
              type="button"
              className={`btn small${prefs.tool !== "cursor" ? " primary" : ""}`}
              onClick={() => setPrefs((p) => ({ ...p, dockOpen: true }))}
              title="展开苹果/华为/小米手写笔工具栏"
            >
              ✏️ 手写笔 · {activeToolLabel}
            </button>
          </div>
        ) : (
          <div className="stylus-panel">
            <div className="stylus-panel-head">
              <div className="stylus-panel-title">
                <span>✏️ 手写笔工具栏</span>
                {telemetry?.isPenDetected ? (
                  <span className="badge done" title={telemetry.brandHint}>
                    已识别手写笔
                  </span>
                ) : (
                  <span className="practice-meta">
                    {prefs.inputMode === "compat-touch"
                      ? "兼容电容笔模式"
                      : "Apple / 华为 / 小米等"}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="btn small"
                onClick={() => setPrefs((p) => ({ ...p, dockOpen: false }))}
              >
                收起
              </button>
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
                  onClick={() => setTool(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {(prefs.tool === "pen" ||
              (prefs.tool === "cursor" && prefs.lastDrawTool === "pen")) && (
              <div className="stylus-palette-row">
                <span className="stylus-cap">笔色</span>
                {PEN_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    className={`color-dot${prefs.penColor === c.value ? " active" : ""}`}
                    style={{ background: c.value }}
                    onClick={() =>
                      setPrefs((p) => ({ ...p, penColor: c.value, tool: "pen", lastDrawTool: "pen" }))
                    }
                  />
                ))}
                <span className="stylus-cap" style={{ marginLeft: 8 }}>
                  粗细
                </span>
                {[2, 3, 5].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    className={`fpill${prefs.penSize === sz ? " active" : ""}`}
                    onClick={() => setPrefs((p) => ({ ...p, penSize: sz }))}
                  >
                    {sz === 2 ? "细" : sz === 3 ? "中" : "粗"}
                  </button>
                ))}
              </div>
            )}

            {(prefs.tool === "highlighter" ||
              (prefs.tool === "cursor" && prefs.lastDrawTool === "highlighter")) && (
              <div className="stylus-palette-row">
                <span className="stylus-cap">荧光</span>
                {HIGHLIGHTER_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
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

            <div className="stylus-mode-row">
              {INPUT_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  title={m.tip}
                  className={`fpill${prefs.inputMode === m.id ? " active" : ""}`}
                  onClick={() => setPrefs((p) => ({ ...p, inputMode: m.id }))}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                className={`fpill${prefs.autoPenWrite ? " active" : ""}`}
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
                <span>👉 用手写笔或电容笔在此区域点击或画线</span>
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
