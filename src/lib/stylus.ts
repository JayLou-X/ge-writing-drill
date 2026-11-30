export type StylusTool = "cursor" | "pen" | "highlighter" | "eraser";

export type StylusInputMode = "smart-pen" | "compat-touch" | "all-input";

export interface InkPoint {
  x: number;
  y: number;
  pressure: number;
}

export interface InkStroke {
  id: string;
  tool: "pen" | "highlighter";
  color: string;
  size: number;
  opacity: number;
  points: InkPoint[];
}

export interface StylusPrefs {
  tool: StylusTool;
  lastDrawTool: "pen" | "highlighter";
  inputMode: StylusInputMode;
  autoPenWrite: boolean;
  penColor: string;
  penSize: number;
  highlighterColor: string;
  highlighterSize: number;
  visible: boolean;
  dockOpen: boolean;
}

export interface StylusTelemetry {
  pointerType: string;
  pressure: number;
  tiltX: number;
  tiltY: number;
  width: number;
  height: number;
  twist: number;
  tangentialPressure: number;
  isPrimary: boolean;
  isPenDetected: boolean;
  detectionLayer: "native-pen" | "cross-brand-heuristic" | "compat-touch" | "ignored";
  brandHint: string;
  reason: string;
  coalescedCount: number;
}

export const STYLUS_PREFS_KEY = "cet6-stylus-prefs-v1";

export const PEN_COLORS = [
  { id: "ink", label: "墨黑", value: "#1c1917" },
  { id: "blue", label: "深蓝", value: "#1d4ed8" },
  { id: "red", label: "批注红", value: "#b91c1c" },
  { id: "teal", label: "墨绿", value: "#0f766e" },
] as const;

export const HIGHLIGHTER_COLORS = [
  { id: "yellow", label: "柠檬黄", value: "#fde047" },
  { id: "mint", label: "薄荷绿", value: "#86efac" },
  { id: "pink", label: "樱花粉", value: "#fbcfe8" },
  { id: "sky", label: "晴空蓝", value: "#93c5fd" },
] as const;

export const DEFAULT_STYLUS_PREFS: StylusPrefs = {
  tool: "cursor",
  lastDrawTool: "pen",
  inputMode: "smart-pen",
  autoPenWrite: true,
  penColor: "#1d4ed8",
  penSize: 3,
  highlighterColor: "#fde047",
  highlighterSize: 18,
  visible: true,
  dockOpen: false,
};

export function loadStylusPrefs(): StylusPrefs {
  try {
    const raw = localStorage.getItem(STYLUS_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<StylusPrefs>;
      return {
        ...DEFAULT_STYLUS_PREFS,
        ...p,
        penSize:
          typeof p.penSize === "number" && p.penSize >= 1 && p.penSize <= 10
            ? p.penSize
            : DEFAULT_STYLUS_PREFS.penSize,
        highlighterSize:
          typeof p.highlighterSize === "number" &&
          p.highlighterSize >= 8 &&
          p.highlighterSize <= 34
            ? p.highlighterSize
            : DEFAULT_STYLUS_PREFS.highlighterSize,
      };
    }
  } catch {
    // ignore storage failures
  }
  return { ...DEFAULT_STYLUS_PREFS };
}

export function saveStylusPrefs(prefs: StylusPrefs): void {
  try {
    localStorage.setItem(STYLUS_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage failures
  }
}

export interface MinimalPointerSample {
  pointerType: string;
  pressure: number;
  tiltX?: number;
  tiltY?: number;
  width?: number;
  height?: number;
  twist?: number;
  tangentialPressure?: number;
  isPrimary?: boolean;
  button?: number;
  buttons?: number;
}

/**
 * Heuristic touch diagnostics for stylus-like signals. Never use this result to
 * enable automatic writing because fingers can report the same contact signals.
 */
export function detectCrossBrandPen(e: MinimalPointerSample): {
  isPen: boolean;
  layer: "native-pen" | "cross-brand-heuristic" | "palm-rejected" | "non-pen";
  reason: string;
  brandHint: string;
} {
  if (e.pointerType === "pen") {
    return {
      isPen: true,
      layer: "native-pen",
      reason: "标准 PointerEvent.pointerType === 'pen'",
      brandHint: "Apple Pencil / 华为 M-Pencil / 小米焦点触控笔 / USI 原生笔协议",
    };
  }

  if (e.pointerType !== "touch") {
    return {
      isPen: false,
      layer: "non-pen",
      reason: `当前输入类型为 ${e.pointerType || "mouse"}`,
      brandHint: "鼠标或触控板",
    };
  }

  const w = Number(e.width ?? 0);
  const h = Number(e.height ?? 0);
  const tiltX = Math.abs(Number(e.tiltX ?? 0));
  const tiltY = Math.abs(Number(e.tiltY ?? 0));
  const pressure = Number(e.pressure ?? 0);
  const tangential = Math.abs(Number(e.tangentialPressure ?? 0));

  // Strict palm rejection: large contact patch (> 12px) is always rejected in smart-pen mode
  if (w > 12 || h > 12) {
    return {
      isPen: false,
      layer: "palm-rejected",
      reason: `触控接触面过大 (${Math.round(w)}×${Math.round(h)}px)，已触发防手掌误触`,
      brandHint: "手掌 / 指腹触控（自动忽略）",
    };
  }

  if (tiltX > 0 || tiltY > 0 || tangential > 0) {
    return {
      isPen: true,
      layer: "cross-brand-heuristic",
      reason: `检测到笔杆倾角 (tilt ${tiltX}°/${tiltY}°)，修正部分安卓/鸿蒙浏览器将笔误报为 touch 的行为`,
      brandHint: "华为 M-Pencil / 小米触控笔 / 安卓主动笔（倾斜信号识别）",
    };
  }

  if (w > 0 && h > 0 && w <= 6 && h <= 6) {
    return {
      isPen: true,
      layer: "cross-brand-heuristic",
      reason: `细笔尖接触面积 (${w.toFixed(1)}×${h.toFixed(1)}px <= 6px)`,
      brandHint: "华为 / 小米 / 荣耀 / 被动细头电容笔",
    };
  }

  if (pressure > 0 && pressure !== 0.5 && pressure !== 1 && (w === 0 || w <= 10)) {
    return {
      isPen: true,
      layer: "cross-brand-heuristic",
      reason: `检测到连续压感 (${pressure.toFixed(3)})，识别为主动压感手写笔`,
      brandHint: "华为 M-Pencil / 小米灵感笔 / 安卓压感手写笔",
    };
  }

  return {
    isPen: false,
    layer: "non-pen",
    reason: `普通 touch 触控（w=${Math.round(w)}, p=${pressure.toFixed(2)}）；若您使用的是纯触控模拟式电容笔，可切换「兼容电容笔」模式`,
    brandHint: "普通手指或无信号被动电容笔",
  };
}

export function isEraserBarrelPressed(e: MinimalPointerSample): boolean {
  return e.pointerType === "pen" && (e.button === 5 || ((e.buttons ?? 0) & 32) !== 0);
}

export function resolvePointerAction(
  e: MinimalPointerSample,
  prefs: StylusPrefs
): {
  shouldDraw: boolean;
  effectiveTool: "pen" | "highlighter" | "eraser" | null;
  detection: ReturnType<typeof detectCrossBrandPen>;
} {
  const detection = detectCrossBrandPen(e);
  const isNativePen = e.pointerType === "pen";
  const isPrimaryTouch = e.pointerType === "touch" && e.isPrimary !== false;

  if (prefs.tool === "cursor") {
    if (prefs.autoPenWrite && isNativePen) {
      return {
        shouldDraw: true,
        effectiveTool: isEraserBarrelPressed(e) ? "eraser" : prefs.lastDrawTool,
        detection,
      };
    }
    return { shouldDraw: false, effectiveTool: null, detection };
  }

  const tool: "pen" | "highlighter" | "eraser" = isEraserBarrelPressed(e)
    ? "eraser"
    : prefs.tool;

  if (prefs.inputMode === "all-input") {
    const canDraw = isNativePen || e.pointerType === "mouse" || isPrimaryTouch;
    return {
      shouldDraw: canDraw,
      effectiveTool: canDraw ? tool : null,
      detection,
    };
  }

  if (prefs.inputMode === "compat-touch") {
    if (isNativePen || isPrimaryTouch) {
      return { shouldDraw: true, effectiveTool: tool, detection };
    }
    return { shouldDraw: false, effectiveTool: null, detection };
  }

  // Smart-pen mode never infers a pen from touch size or pressure because fingers share those signals.
  if (isNativePen || e.pointerType === "mouse") {
    return { shouldDraw: true, effectiveTool: tool, detection };
  }

  return { shouldDraw: false, effectiveTool: null, detection };
}

export function diagnoseStylusEvent(
  e: MinimalPointerSample,
  coalescedCount = 1
): StylusTelemetry {
  const d = detectCrossBrandPen(e);
  const isNativePen = e.pointerType === "pen";
  return {
    pointerType: e.pointerType || "unknown",
    pressure: Number(e.pressure ?? 0),
    tiltX: Number(e.tiltX ?? 0),
    tiltY: Number(e.tiltY ?? 0),
    width: Number(e.width ?? 0),
    height: Number(e.height ?? 0),
    twist: Number(e.twist ?? 0),
    tangentialPressure: Number(e.tangentialPressure ?? 0),
    isPrimary: e.isPrimary !== false,
    isPenDetected: isNativePen,
    detectionLayer: isNativePen
      ? "native-pen"
      : e.pointerType === "touch"
      ? d.isPen
        ? "cross-brand-heuristic"
        : "compat-touch"
      : "ignored",
    brandHint: isNativePen
      ? d.brandHint
      : e.pointerType === "touch" && d.isPen
      ? "触控信号与被动笔相似，已切换兼容模式后才能书写"
      : d.brandHint,
    reason: isNativePen
      ? d.reason
      : e.pointerType === "touch" && d.isPen
      ? `${d.reason}；当前按手指触控处理`
      : d.reason,
    coalescedCount,
  };
}

export function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return "";
  const d: string[] = ["M", stroke[0][0].toFixed(2), stroke[0][1].toFixed(2)];
  if (stroke.length === 1) {
    return `${d.join(" ")} Z`;
  }
  d.push("Q");
  for (let i = 0; i < stroke.length; i++) {
    const p0 = stroke[i];
    const p1 = stroke[(i + 1) % stroke.length];
    const mx = (p0[0] + p1[0]) / 2;
    const my = (p0[1] + p1[1]) / 2;
    d.push(p0[0].toFixed(2), p0[1].toFixed(2), mx.toFixed(2), my.toFixed(2));
  }
  d.push("Z");
  return d.join(" ");
}

export function pointDistanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  if (dx === 0 && dy === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function hitTestStroke(stroke: InkStroke, x: number, y: number, radius = 14): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) return Math.hypot(x - pts[0].x, y - pts[0].y) <= radius + stroke.size;
  const tol = radius + stroke.size * 0.6;
  for (let i = 0; i < pts.length - 1; i++) {
    if (pointDistanceToSegment(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= tol) {
      return true;
    }
  }
  return false;
}
