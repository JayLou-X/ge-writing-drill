import type {
  Cet6BankData,
  Cet6PaperMeta,
  ClozePassage,
  DailyStudyEntry,
  LastVisitedItem,
  StudyStore,
  TextHighlightRange,
  ThemeMode,
  TypographyPrefs,
  WritingDraft,
} from "../types/quiz";

export const STORE_KEY = "cet6-drill-v1";
export const THEME_KEY = "eng-writing-theme";
export const FONT_KEY = "eng-writing-font-size";
export const TYPOGRAPHY_KEY = "cet6-typography-v1";
export const HIGHLIGHT_KEY = "cet6-highlights-v1";

export const DEFAULT_TYPOGRAPHY: TypographyPrefs = {
  fontPreset: "editorial",
  leading: "balanced",
  textAlign: "left",
};

const EMPTY_STORE: StudyStore = {
  listening: {},
  cloze: {},
  matching: {},
  reading: {},
  wrong: [],
  bookmarks: [],
  drafts: {},
  vocabMastered: [],
  vocabSaved: [],
  goalScore: 500,
  examDate: "",
  mockHistory: [],
  lastVisited: undefined,
  dailyLog: {},
  dailyGoal: 30,
};

export function parseStudyStore(raw: unknown): StudyStore | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (
    !("reading" in obj) &&
    !("cloze" in obj) &&
    !("listening" in obj) &&
    !("matching" in obj) &&
    !("wrong" in obj)
  ) {
    return null;
  }
  const listening =
    obj.listening && typeof obj.listening === "object" && !Array.isArray(obj.listening)
      ? (obj.listening as StudyStore["listening"])
      : {};
  const cloze =
    obj.cloze && typeof obj.cloze === "object" && !Array.isArray(obj.cloze)
      ? (obj.cloze as StudyStore["cloze"])
      : {};
  const matching =
    obj.matching && typeof obj.matching === "object" && !Array.isArray(obj.matching)
      ? (obj.matching as StudyStore["matching"])
      : {};
  const reading =
    obj.reading && typeof obj.reading === "object" && !Array.isArray(obj.reading)
      ? (obj.reading as StudyStore["reading"])
      : {};
  const wrong = Array.isArray(obj.wrong) ? (obj.wrong as StudyStore["wrong"]) : [];
  const bookmarks = Array.isArray(obj.bookmarks) ? (obj.bookmarks as string[]) : [];
  const drafts =
    obj.drafts && typeof obj.drafts === "object" && !Array.isArray(obj.drafts)
      ? (obj.drafts as Record<string, WritingDraft>)
      : {};
  const vocabMastered = Array.isArray(obj.vocabMastered)
    ? (obj.vocabMastered as string[])
    : [];
  const vocabSaved = Array.isArray(obj.vocabSaved)
    ? (obj.vocabSaved as string[])
    : [];
  const goalScore =
    typeof obj.goalScore === "number" && Number.isFinite(obj.goalScore)
      ? obj.goalScore
      : 500;
  const examDate = typeof obj.examDate === "string" ? obj.examDate : "";
  const mockHistory = Array.isArray(obj.mockHistory)
    ? (obj.mockHistory as Array<Record<string, unknown>>).map((r) => ({
        id: String(r.id || `mock-${Date.now()}`),
        mode: "paper" as const,
        paperKey: typeof r.paperKey === "string" ? r.paperKey : undefined,
        title: String(r.title || "六级套卷模考"),
        score: Number(r.score || 0),
        total: Number(r.total || 0),
        scaledScore: Number(r.scaledScore || 0),
        durationSec: Number(r.durationSec || 0),
        completedAt: Number(r.completedAt || 0),
        details: String(r.details || ""),
      }))
    : [];

  let lastVisited: LastVisitedItem | undefined;
  if (obj.lastVisited && typeof obj.lastVisited === "object" && !Array.isArray(obj.lastVisited)) {
    const lv = obj.lastVisited as Record<string, unknown>;
    if (typeof lv.hash === "string" && typeof lv.label === "string" && lv.hash && lv.label) {
      lastVisited = {
        hash: lv.hash,
        label: lv.label,
        sublabel: typeof lv.sublabel === "string" ? lv.sublabel : undefined,
        updatedAt: typeof lv.updatedAt === "number" && Number.isFinite(lv.updatedAt) ? lv.updatedAt : Date.now(),
      };
    }
  }

  const dailyLog: Record<string, DailyStudyEntry> = {};
  if (obj.dailyLog && typeof obj.dailyLog === "object" && !Array.isArray(obj.dailyLog)) {
    for (const [dayKey, entry] of Object.entries(obj.dailyLog as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) continue;
      if (entry && typeof entry === "object" && !Array.isArray(entry)) {
        const rec = entry as Record<string, unknown>;
        const questions = typeof rec.questions === "number" && Number.isFinite(rec.questions) ? Math.max(0, Math.round(rec.questions)) : 0;
        const minutes = typeof rec.minutes === "number" && Number.isFinite(rec.minutes) ? Math.max(0, Math.round(rec.minutes)) : 0;
        if (questions > 0 || minutes > 0) {
          dailyLog[dayKey] = { questions, minutes };
        }
      }
    }
  }

  const dailyGoal =
    typeof obj.dailyGoal === "number" && Number.isFinite(obj.dailyGoal)
      ? clamp(Math.round(obj.dailyGoal), 5, 200)
      : 30;

  return {
    listening,
    cloze,
    matching,
    reading,
    wrong,
    bookmarks,
    drafts,
    vocabMastered,
    vocabSaved,
    goalScore,
    examDate,
    mockHistory,
    lastVisited,
    dailyLog,
    dailyGoal,
  };
}

export function loadStore(): StudyStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = parseStudyStore(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    // ignore corrupted local storage
  }
  return {
    ...EMPTY_STORE,
    listening: {},
    cloze: {},
    matching: {},
    reading: {},
    wrong: [],
    bookmarks: [],
    drafts: {},
    vocabMastered: [],
    vocabSaved: [],
    goalScore: 500,
    examDate: "",
    mockHistory: [],
    lastVisited: undefined,
    dailyLog: {},
    dailyGoal: 30,
  };
}

export function saveStore(store: StudyStore): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // storage unavailable
  }
}

export function encodeProgressCode(store: StudyStore): string {
  const json = JSON.stringify(store);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return `CET6:${btoa(bin)}`;
}

export function decodeProgressCode(code: string): StudyStore | null {
  try {
    const trimmed = code.trim();
    const rawB64 = trimmed.startsWith("CET6:")
      ? trimmed.slice(5)
      : trimmed.startsWith("GEW2:")
      ? trimmed.slice(5)
      : trimmed;
    const bin = atob(rawB64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return parseStudyStore(JSON.parse(json));
  } catch {
    return null;
  }
}

export function loadTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === "paper" || val === "sepia" || val === "night") return val;
  } catch {
    // ignore
  }
  return "paper";
}

export function saveTheme(theme: ThemeMode): void {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadFontSize(): number {
  try {
    const n = parseInt(localStorage.getItem(FONT_KEY) || "17", 10);
    if (!Number.isNaN(n)) return clamp(n, 15, 22);
  } catch {
    // ignore
  }
  return 17;
}

export function saveFontSize(size: number): void {
  const clamped = clamp(size, 15, 22);
  document.documentElement.style.setProperty("--reading-size", `${clamped}px`);
  try {
    localStorage.setItem(FONT_KEY, String(clamped));
  } catch {
    // ignore
  }
}

export function loadTypography(): TypographyPrefs {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(TYPOGRAPHY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const fontPreset =
          parsed.fontPreset === "editorial" ||
          parsed.fontPreset === "modern" ||
          parsed.fontPreset === "exam" ||
          parsed.fontPreset === "kai"
            ? parsed.fontPreset
            : DEFAULT_TYPOGRAPHY.fontPreset;
        const leading =
          parsed.leading === "compact" ||
          parsed.leading === "balanced" ||
          parsed.leading === "airy"
            ? parsed.leading
            : DEFAULT_TYPOGRAPHY.leading;
        const textAlign =
          parsed.textAlign === "left" || parsed.textAlign === "justify"
            ? parsed.textAlign
            : DEFAULT_TYPOGRAPHY.textAlign;
        return { fontPreset, leading, textAlign };
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_TYPOGRAPHY };
}

export function saveTypography(prefs: TypographyPrefs): void {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-font", prefs.fontPreset);
    document.documentElement.setAttribute("data-leading", prefs.leading);
    document.documentElement.setAttribute("data-align", prefs.textAlign);
  }
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(TYPOGRAPHY_KEY, JSON.stringify(prefs));
    }
  } catch {
    // ignore
  }
}

export function loadHighlights(): Record<number, TextHighlightRange[]> {
  try {
    const raw = localStorage.getItem(HIGHLIGHT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveHighlights(map: Record<number, TextHighlightRange[]>): void {
  try {
    localStorage.setItem(HIGHLIGHT_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function mergeRanges(ranges: TextHighlightRange[]): TextHighlightRange[] {
  const clean = ranges
    .filter(
      (r) => Number.isFinite(r.start) && Number.isFinite(r.end) && r.end > r.start
    )
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: TextHighlightRange[] = [];
  for (const r of clean) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ start: r.start, end: r.end });
    }
  }
  return merged;
}

export function pct(a: number, b: number): number {
  return b ? Math.round((a / b) * 100) : 0;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function countEnglishWords(text: string): number {
  const matches = text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  return matches ? matches.length : 0;
}

export function countSentences(text: string): number {
  const parts = text
    .trim()
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length;
}

export function estimateReadingMinutes(text: string): number {
  return Math.max(4, Math.round(countWords(text) / 70));
}

export function seededShuffle<T>(arr: readonly T[], seed: number): T[] {
  const copy = arr.slice();
  let s = seed * 9301 + 49297;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function randomShuffle<T>(arr: readonly T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function buildBlankContext(
  c: ClozePassage,
  idx: number
): { before: string; after: string } {
  const parts = c.text.split("___");
  const rawBefore = parts.slice(0, idx + 1).join(" ").replace(/\s+/g, " ");
  const rawAfter = parts.slice(idx + 1).join(" ").replace(/\s+/g, " ");
  const start = Math.max(0, rawBefore.length - 86);
  const before = (start > 0 ? "… " : "") + rawBefore.slice(start);
  const after = rawAfter.slice(0, 86) + (rawAfter.length > 86 ? " …" : "");
  return { before, after };
}

export function formatDuration(seconds: number): string {
  const abs = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export type Cet6ExportCategory =
  | "listenings"
  | "clozes"
  | "matchings"
  | "readings"
  | "writings"
  | "translations";

export function buildCategoryTxt(
  data: Cet6BankData,
  category: Cet6ExportCategory
): string {
  const numberBlanks = (text: string): string => {
    let idx = 25;
    return text.replace(/___/g, () => {
      idx += 1;
      return `(${idx})___`;
    });
  };
  const lines: string[] = [];

  if (category === "listenings") {
    lines.push(`大学英语六级听力真题与模拟卷（共 ${data.listenings.length} 套）`, "=".repeat(60), "");
    for (const l of data.listenings) {
      const kind = l.paperType === "mock" ? "【独立模拟卷】" : "【真题】";
      lines.push(`${kind}【${l.title}】(${l.paperKey}) · 音频文件：${l.audioUrl}`, "-".repeat(60));
      for (const q of l.questions) {
        lines.push(`${q.qNo}. ${q.stem || "(听力音频题干)"}`);
        for (const o of q.options) lines.push(`${o.k}. ${o.text}`);
        lines.push(`答案：${q.answer}`, "");
      }
      lines.push("【听力原文】");
      for (const g of l.groups) {
        lines.push(`[${g.label}]`);
        for (const ln of g.lines) {
          lines.push(ln.speaker ? `${ln.speaker}: ${ln.en}` : ln.en);
        }
        lines.push("");
      }
      lines.push("");
    }
  } else if (category === "clozes") {
    lines.push(`大学英语六级选词填空（共 ${data.clozes.length} 篇）`, "=".repeat(60), "");
    for (const c of data.clozes) {
      const kind = c.paperType === "mock" ? "【独立模拟卷】" : "【真题】";
      lines.push(`${kind}【${c.title}】`, "-".repeat(60));
      lines.push(
        `备选词：${c.bank.map((b) => `${b.key ? `${b.key}. ` : ""}${b.word}`).join(" / ")}`,
        ""
      );
      lines.push(numberBlanks(c.text), "");
      lines.push(
        `答案：${c.answers.map((ans, i) => `(${26 + i}) ${c.answerKeys?.[i] ? `${c.answerKeys[i]}. ` : ""}${ans}`).join("  ")}`,
        "",
        ""
      );
    }
  } else if (category === "matchings") {
    lines.push(`大学英语六级长篇阅读信息匹配（共 ${data.matchings.length} 篇）`, "=".repeat(60), "");
    for (const m of data.matchings) {
      const kind = m.paperType === "mock" ? "【独立模拟卷】" : "【真题】";
      lines.push(`${kind}【${m.paperTitle}】${m.title}`, "-".repeat(60));
      for (const p of m.paragraphs) {
        lines.push(`${p.label}. ${p.text}`, "");
      }
      for (const s of m.statements) {
        lines.push(`${s.qNo}. ${s.stem}`);
        lines.push(`答案：${s.answer}`, "");
      }
      lines.push("");
    }
  } else if (category === "readings") {
    lines.push(`大学英语六级仔细阅读（共 ${data.readings.length} 篇）`, "=".repeat(60), "");
    for (const r of data.readings) {
      const kind = r.paperType === "mock" ? "【独立模拟卷】" : "【真题】";
      lines.push(`${kind}【${r.title}】`, "-".repeat(60));
      lines.push(r.text, "");
      for (const q of r.questions) {
        lines.push(`${q.n}. ${q.stem}`);
        for (const o of q.options) lines.push(`${o.k}. ${o.text}`);
        lines.push(`答案：${q.answer}`, "");
      }
      lines.push("");
    }
  } else if (category === "writings") {
    lines.push(`大学英语六级作文真题与模拟范文（共 ${data.writings.length} 题）`, "=".repeat(60), "");
    for (const w of data.writings) {
      const kind = w.paperType === "mock" ? "【独立模拟卷】" : "【真题】";
      lines.push(`${kind}【${w.label}】`, "-".repeat(60), "题目：", w.prompt, "");
      lines.push("参考答案：", w.samples[0]?.content || "", "", "");
    }
  } else {
    lines.push(`大学英语六级段落翻译（共 ${data.translations.length} 题）`, "=".repeat(60), "");
    for (const t of data.translations) {
      const kind = t.paperType === "mock" ? "【独立模拟卷】" : "【真题】";
      lines.push(`${kind}【${t.title}】`, "-".repeat(60), "题目：", t.prompt, "");
      lines.push("参考答案：", t.referenceTranslation, "", "");
    }
  }

  return lines.join("\n").trimEnd() + "\n";
}

export function buildQuestionBankMarkdown(data: Cet6BankData): string {
  const numberBlanks = (text: string): string => {
    let idx = 25;
    return text.replace(/___/g, () => {
      idx += 1;
      return `__(${idx})__`;
    });
  };

  const realCount = data.papers.filter((p) => p.paperType !== "mock").length;
  const mockCount = data.papers.filter((p) => p.paperType === "mock").length;
  const lines: string[] = [];
  lines.push("# 大学英语六级 CET-6 全库（近三年 18 套真题 + 6 套独立模拟卷）\n");
  lines.push(`- 完整套卷：${data.papers.length} 套（近三年真题 ${realCount} 套 · 独立模拟卷 ${mockCount} 套）`);
  lines.push(`- 听力真题：${data.listenings.length} 套（共 ${data.listenings.reduce((a, l) => a + l.questions.length, 0)} 题，附双语录音原文）`);
  lines.push(`- 选词填空：${data.clozes.length} 篇（共 ${data.clozes.reduce((a, c) => a + c.answers.length, 0)} 空）`);
  lines.push(`- 长篇阅读：${data.matchings.length} 篇（共 ${data.matchings.reduce((a, m) => a + m.statements.length, 0)} 题）`);
  lines.push(`- 仔细阅读：${data.readings.length} 篇（共 ${data.readings.reduce((a, r) => a + r.questions.length, 0)} 题）`);
  lines.push(`- 作文真题：${data.writings.length} 题`);
  lines.push(`- 段落翻译：${data.translations.length} 题\n`);

  lines.push("## 一、听力真题\n");
  for (const l of data.listenings) {
    lines.push(`### ${l.title}（${l.paperKey}）\n`);
    for (const q of l.questions) {
      lines.push(`**${q.qNo}. ${q.stem || "(听录音作答)"}**`);
      for (const o of q.options) lines.push(`- ${o.k}. ${o.text}`);
      lines.push(`- 答案：**${q.answer}**\n`);
    }
  }

  lines.push("## 二、选词填空\n");
  for (const c of data.clozes) {
    lines.push(`### ${c.title}\n`);
    lines.push(`词库：${c.bank.map((b) => `${b.key ? `${b.key}. ` : ""}${b.word}`).join(" ｜ ")}\n`);
    lines.push(numberBlanks(c.text) + "\n");
    lines.push(`答案：${c.answers.map((a, i) => `(${26 + i}) **${c.answerKeys?.[i] || ""}. ${a}**`).join(" ｜ ")}\n`);
  }

  lines.push("## 三、长篇阅读信息匹配\n");
  for (const m of data.matchings) {
    lines.push(`### ${m.paperTitle} · ${m.title}\n`);
    for (const p of m.paragraphs) lines.push(`**${p.label}.** ${p.text}\n`);
    for (const s of m.statements) lines.push(`- **${s.qNo}.** ${s.stem} → **${s.answer}**`);
    lines.push("");
  }

  lines.push("## 四、仔细阅读\n");
  for (const r of data.readings) {
    lines.push(`### ${r.title}\n`);
    lines.push(r.text + "\n");
    for (const q of r.questions) {
      lines.push(`**${q.n}. ${q.stem}**`);
      for (const o of q.options) lines.push(`- ${o.k}. ${o.text}`);
      lines.push(`- 答案：**${q.answer}**\n`);
    }
  }

  lines.push("## 五、作文与翻译\n");
  for (const w of data.writings) {
    lines.push(`### [写作] ${w.label}\n`);
    lines.push(w.prompt + "\n\n```\n" + (w.samples[0]?.content || "") + "\n```\n");
  }
  for (const t of data.translations) {
    lines.push(`### [翻译] ${t.title}\n`);
    lines.push(t.prompt + "\n\n**参考译文**：" + t.referenceTranslation + "\n");
  }

  return lines.join("\n");
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime: string
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ReadinessSummary {
  attemptedSections: number;
  listeningAcc: number | null;
  clozeAcc: number | null;
  matchingAcc: number | null;
  readingAcc: number | null;
  writingDoneCount: number;
  estimatedScore: number | null;
  weakest: { label: string; accuracy: number; routeHash: string } | null;
}

export function estimateCet6Readiness(
  store: StudyStore,
  _data: Cet6BankData
): ReadinessSummary {
  const avg = (recs: Array<{ best: number; total: number }>): number | null => {
    if (recs.length === 0) return null;
    const sumBest = recs.reduce((a, r) => a + r.best, 0);
    const sumTotal = recs.reduce((a, r) => a + r.total, 0);
    return sumTotal > 0 ? Math.round((sumBest / sumTotal) * 100) : null;
  };

  const listeningAcc = avg(Object.values(store.listening));
  const clozeAcc = avg(Object.values(store.cloze));
  const matchingAcc = avg(Object.values(store.matching));
  const readingAcc = avg(Object.values(store.reading));
  const writingDoneCount = Object.values(store.drafts || {}).filter(
    (d) => d && d.text.trim().length > 20
  ).length;

  const candidates: Array<{ label: string; accuracy: number; routeHash: string }> = [];
  if (listeningAcc !== null)
    candidates.push({ label: "听力理解", accuracy: listeningAcc, routeHash: "#/listening" });
  if (clozeAcc !== null)
    candidates.push({ label: "选词填空", accuracy: clozeAcc, routeHash: "#/cloze" });
  if (matchingAcc !== null)
    candidates.push({ label: "长篇阅读", accuracy: matchingAcc, routeHash: "#/matching" });
  if (readingAcc !== null)
    candidates.push({ label: "仔细阅读", accuracy: readingAcc, routeHash: "#/reading" });

  let estimatedScore: number | null = null;
  if (candidates.length > 0) {
    const lRate = (listeningAcc ?? 60) / 100;
    const cRate = (clozeAcc ?? 55) / 100;
    const mRate = (matchingAcc ?? 65) / 100;
    const rRate = (readingAcc ?? 65) / 100;
    const objective248_5 = Math.round(
      (lRate * 248.5 + (cRate * 35.5 + mRate * 71 + rRate * 142))
    );
    const wtEst = writingDoneCount >= 4 ? 145 : writingDoneCount >= 1 ? 132 : 120;
    estimatedScore = Math.min(710, Math.max(220, objective248_5 + wtEst));
  }

  candidates.sort((a, b) => a.accuracy - b.accuracy);
  return {
    attemptedSections: candidates.length,
    listeningAcc,
    clozeAcc,
    matchingAcc,
    readingAcc,
    writingDoneCount,
    estimatedScore,
    weakest: candidates[0] || null,
  };
}

export function getTodayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function recordStudyActivity(
  store: StudyStore,
  deltaQuestions: number,
  deltaMinutes = 0,
  now: Date = new Date()
): StudyStore {
  const qInc = Number.isFinite(deltaQuestions) ? Math.max(0, Math.round(deltaQuestions)) : 0;
  const mInc = Number.isFinite(deltaMinutes) ? Math.max(0, Math.round(deltaMinutes)) : 0;
  if (qInc === 0 && mInc === 0) return store;

  const today = getTodayKey(now);
  const log = { ...(store.dailyLog || {}) };
  const prevEntry = log[today] || { questions: 0, minutes: 0 };
  log[today] = {
    questions: prevEntry.questions + qInc,
    minutes: prevEntry.minutes + mInc,
  };

  const keys = Object.keys(log).sort();
  if (keys.length > 60) {
    for (const k of keys.slice(0, keys.length - 60)) {
      delete log[k];
    }
  }

  return {
    ...store,
    dailyLog: log,
  };
}

export function computeStudyStreak(
  dailyLog?: Record<string, DailyStudyEntry>,
  now: Date = new Date()
): {
  streakDays: number;
  todayQuestions: number;
  todayMinutes: number;
  weekQuestions: number;
} {
  const log = dailyLog || {};
  const todayKey = getTodayKey(now);
  const todayEntry = log[todayKey] || { questions: 0, minutes: 0 };

  let weekQuestions = 0;
  for (let i = 0; i < 7; i++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = getTodayKey(dt);
    weekQuestions += log[key]?.questions || 0;
  }

  const hasActivity = (key: string) => {
    const e = log[key];
    return Boolean(e && (e.questions > 0 || e.minutes > 0));
  };

  let offset = 0;
  if (!hasActivity(todayKey)) {
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (!hasActivity(getTodayKey(yesterday))) {
      return {
        streakDays: 0,
        todayQuestions: todayEntry.questions,
        todayMinutes: todayEntry.minutes,
        weekQuestions,
      };
    }
    offset = 1;
  }

  let streakDays = 0;
  for (let i = offset; i < 365; i++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    if (hasActivity(getTodayKey(dt))) {
      streakDays += 1;
    } else {
      break;
    }
  }

  return {
    streakDays,
    todayQuestions: todayEntry.questions,
    todayMinutes: todayEntry.minutes,
    weekQuestions,
  };
}

export function computePaperProgress(
  paper: Cet6PaperMeta,
  store: StudyStore
): {
  doneParts: number;
  totalParts: number;
  pct: number;
  isStarted: boolean;
  isComplete: boolean;
} {
  const listenKey =
    paper.listeningId || `${paper.year}-${String(paper.month).padStart(2, "0")}-1`;
  let doneParts = 0;
  if (store.listening[listenKey]) doneParts += 1;
  if (store.cloze[paper.clozeNo]) doneParts += 1;
  if (store.matching[paper.matchingId]) doneParts += 1;
  if (store.reading[paper.readingNos[0]]) doneParts += 1;
  if (store.reading[paper.readingNos[1]]) doneParts += 1;
  if (store.drafts?.[paper.writingId]?.text.trim()) doneParts += 1;
  if (store.drafts?.[paper.translationId]?.text.trim()) doneParts += 1;

  const totalParts = 7;
  return {
    doneParts,
    totalParts,
    pct: Math.round((doneParts / totalParts) * 100),
    isStarted: doneParts > 0,
    isComplete: doneParts === totalParts,
  };
}

export function buildWrongBookTxt(store: StudyStore, data: Cet6BankData): string {
  const sorted = [...store.wrong].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const lines: string[] = [
    `大学英语六级 CET-6 错题本导出（共 ${sorted.length} 题）`,
    "=".repeat(60),
    "",
  ];
  if (sorted.length === 0) {
    lines.push("当前暂无错题记录。");
    return lines.join("\n");
  }

  const lMap = new Map(data.listenings.map((l) => [l.id, l]));
  const cMap = new Map(data.clozes.map((c) => [c.no, c]));
  const mMap = new Map(data.matchings.map((m) => [m.id, m]));
  const rMap = new Map(data.readings.map((r) => [r.no, r]));

  sorted.forEach((w, idx) => {
    if (w.type === "l" && w.paperKey && w.qNo !== undefined) {
      const ex = lMap.get(w.paperKey);
      const q = ex?.questions.find((item) => item.qNo === w.qNo);
      if (!ex || !q) return;
      lines.push(`${idx + 1}. [听力] ${ex.title} · Q${q.qNo}`);
      lines.push(q.stem || "(听录音作答)");
      for (const o of q.options) lines.push(`   ${o.k}. ${o.text}`);
      lines.push(`   你的选择：${w.chosen} ｜ 正确答案：${q.answer}`);
      if (q.explanation) lines.push(`   解析：${q.explanation}`);
      lines.push("");
    } else if (w.type === "c" && w.u !== undefined && w.i !== undefined) {
      const c = cMap.get(w.u);
      if (!c) return;
      const ctx = buildBlankContext(c, w.i);
      const right = c.answers[w.i];
      const analysis = c.analyses?.find((a) => a.qNo === 26 + w.i!);
      lines.push(`${idx + 1}. [选词填空] ${c.title} · 第 ${26 + w.i} 空`);
      lines.push(`   ${ctx.before} (${26 + w.i}) ______ ${ctx.after}`);
      lines.push(`   你的填入：${w.chosen} ｜ 正确答案：${right}`);
      if (analysis?.explanation) lines.push(`   解析：${analysis.explanation}`);
      lines.push("");
    } else if (w.type === "m" && w.paperKey && w.qNo !== undefined) {
      const m = mMap.get(w.paperKey);
      const st = m?.statements.find((s) => s.qNo === w.qNo);
      if (!m || !st) return;
      lines.push(`${idx + 1}. [长篇阅读] ${m.paperTitle} · Q${st.qNo}`);
      lines.push(`   ${st.stem}`);
      lines.push(`   你的选择：${w.chosen} ｜ 正确答案：${st.answer} 段`);
      if (st.explanation) lines.push(`   解析：${st.explanation}`);
      lines.push("");
    } else if (w.type === "r" && w.p !== undefined && w.q !== undefined) {
      const r = rMap.get(w.p);
      const q = r?.questions.find((item) => item.n === w.q);
      if (!r || !q) return;
      lines.push(`${idx + 1}. [仔细阅读] ${r.paperTitle} · ${r.title} · Q${q.n}`);
      lines.push(`   ${q.stem}`);
      for (const o of q.options) lines.push(`   ${o.k}. ${o.text}`);
      lines.push(`   你的选择：${w.chosen} ｜ 正确答案：${q.answer}`);
      if (q.explanation) lines.push(`   解析：${q.explanation}`);
      lines.push("");
    }
  });

  return lines.join("\n").trimEnd() + "\n";
}
