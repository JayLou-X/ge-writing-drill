import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  loadStylusPrefs,
  saveStylusPrefs,
  type StylusPrefs,
  type StylusTelemetry,
  type StylusTool,
} from "../lib/stylus";
import type { InkStroke } from "../lib/stylus";

export interface ActiveSurfaceActions {
  scopeKey: string;
  strokeCount: number;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  clear: () => void;
  getSnapshot: () => { strokes: InkStroke[]; width: number; height: number };
}

interface StylusContextValue {
  prefs: StylusPrefs;
  setPrefs: (updater: StylusPrefs | ((prev: StylusPrefs) => StylusPrefs)) => void;
  setTool: (tool: StylusTool) => void;
  surface: ActiveSurfaceActions | null;
  registerSurface: (actions: ActiveSurfaceActions | null) => void;
  telemetry: StylusTelemetry | null;
  reportTelemetry: (info: StylusTelemetry) => void;
  scratchOpen: boolean;
  setScratchOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  calibrationOpen: boolean;
  setCalibrationOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  isActivelyDrawing: boolean;
  setIsActivelyDrawing: (v: boolean) => void;
}

const StylusContext = createContext<StylusContextValue | null>(null);

export function StylusProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefsState] = useState<StylusPrefs>(() => loadStylusPrefs());
  const [surface, setSurface] = useState<ActiveSurfaceActions | null>(null);
  const [telemetry, setTelemetry] = useState<StylusTelemetry | null>(null);
  const [scratchOpen, setScratchOpen] = useState(false);
  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [isActivelyDrawing, setIsActivelyDrawing] = useState(false);
  const lastTelAtRef = useRef(0);

  const setPrefs = useCallback(
    (updater: StylusPrefs | ((prev: StylusPrefs) => StylusPrefs)) => {
      setPrefsState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        saveStylusPrefs(next);
        return next;
      });
    },
    []
  );

  const setTool = useCallback(
    (tool: StylusTool) => {
      setPrefs((prev) => ({
        ...prev,
        tool,
        lastDrawTool:
          tool === "pen" || tool === "highlighter" ? tool : prev.lastDrawTool,
      }));
    },
    [setPrefs]
  );

  const registerSurface = useCallback((actions: ActiveSurfaceActions | null) => {
    setSurface(actions);
  }, []);

  const reportTelemetry = useCallback((info: StylusTelemetry) => {
    const now = Date.now();
    if (now - lastTelAtRef.current > 80 || info.isPenDetected) {
      lastTelAtRef.current = now;
      setTelemetry(info);
    }
  }, []);

  useEffect(() => {
    document.body.classList.toggle("ink-drawing-active", isActivelyDrawing);
    return () => {
      document.body.classList.remove("ink-drawing-active");
    };
  }, [isActivelyDrawing]);

  const value = useMemo<StylusContextValue>(
    () => ({
      prefs,
      setPrefs,
      setTool,
      surface,
      registerSurface,
      telemetry,
      reportTelemetry,
      scratchOpen,
      setScratchOpen,
      calibrationOpen,
      setCalibrationOpen,
      isActivelyDrawing,
      setIsActivelyDrawing,
    }),
    [
      calibrationOpen,
      isActivelyDrawing,
      prefs,
      registerSurface,
      reportTelemetry,
      scratchOpen,
      setPrefs,
      setTool,
      surface,
      telemetry,
    ]
  );

  return <StylusContext.Provider value={value}>{children}</StylusContext.Provider>;
}

export function useStylus(): StylusContextValue {
  const ctx = useContext(StylusContext);
  if (!ctx) {
    throw new Error("useStylus must be used within StylusProvider");
  }
  return ctx;
}
