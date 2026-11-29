import getStroke from "perfect-freehand";
import type { InkStroke } from "./stylus";

const DB_NAME = "cet6-ink-db";
const DB_VERSION = 1;
const STORE_NAME = "pages";
const FALLBACK_PREFIX = "cet6-ink-fallback:";

// In-memory optimistic cache eliminates frame flicker when lifting the stylus
const memoryCache = new Map<string, InkStroke[]>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openInkDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function loadInk(scopeKey: string): Promise<InkStroke[]> {
  const cached = memoryCache.get(scopeKey);
  if (cached) return cached;

  const db = await openInkDb();
  if (db) {
    try {
      const result = await new Promise<InkStroke[] | undefined>((resolve) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(scopeKey);
        req.onsuccess = () => {
          resolve(Array.isArray(req.result) ? (req.result as InkStroke[]) : []);
        };
        req.onerror = () => resolve(undefined);
      });
      if (result) {
        memoryCache.set(scopeKey, result);
        return result;
      }
    } catch {
      // fall back to localStorage
    }
  }

  try {
    const raw = localStorage.getItem(FALLBACK_PREFIX + scopeKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryCache.set(scopeKey, parsed as InkStroke[]);
        return parsed as InkStroke[];
      }
    }
  } catch {
    // ignore storage errors
  }

  return [];
}

export async function saveInk(scopeKey: string, strokes: InkStroke[]): Promise<void> {
  memoryCache.set(scopeKey, strokes);
  const db = await openInkDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        if (strokes.length === 0) store.delete(scopeKey);
        else store.put(strokes, scopeKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    } catch {
      // fall through to localStorage
    }
  }

  try {
    if (strokes.length === 0) localStorage.removeItem(FALLBACK_PREFIX + scopeKey);
    else localStorage.setItem(FALLBACK_PREFIX + scopeKey, JSON.stringify(strokes));
  } catch {
    // ignore quota errors
  }
}

export async function clearInk(scopeKey: string): Promise<void> {
  await saveInk(scopeKey, []);
}

export function renderInkStrokePolygon(stroke: InkStroke): number[][] {
  const pts = stroke.points.map((p) => [p.x, p.y, p.pressure]);
  const hasRealPressure = stroke.points.some(
    (p) => p.pressure > 0 && p.pressure !== 0.5 && p.pressure !== 1
  );
  return getStroke(pts, {
    size: stroke.size,
    thinning: stroke.tool === "highlighter" ? 0.05 : 0.45,
    smoothing: 0.55,
    streamline: 0.45,
    simulatePressure: !hasRealPressure,
    start: { taper: 0, cap: true },
    end: { taper: stroke.tool === "highlighter" ? 0 : 8, cap: true },
  });
}

export function exportInkPng(
  strokes: InkStroke[],
  width: number,
  height: number,
  filename: string
): void {
  const canvas = document.createElement("canvas");
  const scale = 2;
  const w = Math.max(600, Math.min(2400, Math.round(width)));
  const h = Math.max(400, Math.min(3600, Math.round(height)));
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(scale, scale);
  ctx.fillStyle = "#faf8f4";
  ctx.fillRect(0, 0, w, h);

  // Subtle ruled paper lines
  ctx.strokeStyle = "rgba(180, 168, 152, 0.28)";
  ctx.lineWidth = 1;
  for (let y = 36; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  for (const s of strokes) {
    const poly = renderInkStrokePolygon(s);
    if (!poly.length) continue;
    ctx.save();
    ctx.globalAlpha = s.opacity;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) {
      ctx.lineTo(poly[i][0], poly[i][1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}
