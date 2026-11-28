import type {
  ClozePassage,
  MockExamRecord,
  QuestionBankData,
  StudyStore,
  TextHighlightRange,
  ThemeMode,
  WritingDraft,
} from "../types/quiz";

export const STORE_KEY = "eng-writing-drill-v2";
export const LEGACY_STORE_KEY = "ge-writing-quiz-v1";
export const THEME_KEY = "eng-writing-theme";
export const FONT_KEY = "eng-writing-font-size";
export const HIGHLIGHT_KEY = "eng-writing-highlights-v1";

const EMPTY_STORE: StudyStore = {
  reading: {},
  cloze: {},
  wrong: [],
  bookmarks: [],
  drafts: {},
  vocabMastered: [],
  mockHistory: [],
};

export function parseStudyStore(raw: unknown): StudyStore | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (!("reading" in obj) && !("cloze" in obj) && !("wrong" in obj)) {
    return null;
  }
  const reading =
    obj.reading && typeof obj.reading === "object" && !Array.isArray(obj.reading)
      ? (obj.reading as StudyStore["reading"])
      : {};
  const cloze =
    obj.cloze && typeof obj.cloze === "object" && !Array.isArray(obj.cloze)
      ? (obj.cloze as StudyStore["cloze"])
      : {};
  const wrong = Array.isArray(obj.wrong) ? (obj.wrong as StudyStore["wrong"]) : [];
  const bookmarks = Array.isArray(obj.bookmarks)
    ? (obj.bookmarks as string[])
    : [];
  const drafts =
    obj.drafts && typeof obj.drafts === "object" && !Array.isArray(obj.drafts)
      ? (obj.drafts as Record<string, WritingDraft>)
      : {};
  const vocabMastered = Array.isArray(obj.vocabMastered)
    ? (obj.vocabMastered as string[])
    : [];
  const mockHistory = Array.isArray(obj.mockHistory)
    ? (obj.mockHistory as MockExamRecord[])
    : [];

  return {
    reading,
    cloze,
    wrong,
    bookmarks,
    drafts,
    vocabMastered,
    mockHistory,
  };
}

export function loadStore(): StudyStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = parseStudyStore(JSON.parse(raw));
      if (parsed) return parsed;
    }
    const legacyRaw = localStorage.getItem(LEGACY_STORE_KEY);
    if (legacyRaw) {
      const parsed = parseStudyStore(JSON.parse(legacyRaw));
      if (parsed) {
        localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    ...EMPTY_STORE,
    reading: {},
    cloze: {},
    wrong: [],
    bookmarks: [],
    drafts: {},
    vocabMastered: [],
    mockHistory: [],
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
  return `GEW2:${btoa(bin)}`;
}

export function decodeProgressCode(code: string): StudyStore | null {
  try {
    const trimmed = code.trim();
    const rawB64 = trimmed.startsWith("GEW2:") ? trimmed.slice(5) : trimmed;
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

export function buildQuestionBankMarkdown(data: QuestionBankData): string {
  const numberBlanks = (text: string): string => {
    let idx = 0;
    return text.replace(/___/g, () => {
      idx += 1;
      return `___(${idx})___`;
    });
  };

  const totalRq = data.readings.reduce((acc, r) => acc + r.questions.length, 0);
  const totalCb = data.clozes.reduce((acc, c) => acc + c.answers.length, 0);
  const totalZb = data.zongce.reduce((acc, z) => acc + z.answers.length, 0);
  const totalWs = (data.writings || []).reduce(
    (acc, w) => acc + w.samples.length,
    0
  );

  const lines: string[] = [];
  lines.push("# 通用工程英语写作 · 完整题库\n");
  lines.push("## 题库概览\n");
  lines.push(
    `- **阅读理解**：${data.readings.length} 篇 × 5 题 = **${totalRq} 题**（含自然段落划分）`
  );
  lines.push(
    `- **教材核心单元选词填空**：${data.clozes.length} 单元 = **${totalCb} 空**`
  );
  lines.push(
    `- **综测 · 六级选词填空**：${data.zongce.length} 篇 = **${totalZb} 空**`
  );
  lines.push(
    `- **作文训练与参考范文**：${(data.writings || []).length} 题 · **${totalWs} 篇范文**\n`
  );

  lines.push("## 一、阅读理解（12 篇 · 60 题）\n");
  for (const r of data.readings) {
    lines.push(`### ${r.title}（5 题 · ${countWords(r.text)} 词）\n`);
    lines.push(r.text.trim() + "\n");
    for (const q of r.questions) {
      lines.push(`**${q.n}. ${q.stem}**\n`);
      for (const opt of q.options) {
        lines.push(`- **${opt.k}.** ${opt.text}`);
      }
      lines.push("");
    }
    const ansSummary = r.questions
      .map((q) => `Q${q.n}: **${q.answer}**`)
      .join(" ｜ ");
    lines.push("<details>");
    lines.push("<summary>参考答案</summary>\n");
    lines.push(ansSummary + "\n");
    lines.push("</details>\n");
  }

  lines.push("## 二、教材选词填空（5 单元 · 49 空）\n");
  for (const c of data.clozes) {
    const cn = c.cn ? ` · ${c.cn}` : "";
    lines.push(`### ${c.title}${cn}（${c.answers.length} 空）\n`);
    if (
      new Set(c.answers.map((a) => a.toLowerCase())).size < c.answers.length
    ) {
      lines.push("> 提示：本单元有一个单词需要重复使用。\n");
    }
    lines.push("#### 词库（Word Bank）\n");
    lines.push("| 单词 | 词性 | 释义 |");
    lines.push("| --- | --- | --- |");
    for (const b of c.bank) {
      lines.push(`| \`${b.word}\` | ${b.pos || ""} | ${b.meaning || ""} |`);
    }
    lines.push("");
    lines.push("#### 正文\n");
    lines.push(numberBlanks(c.text).trim() + "\n");
    lines.push("<details>");
    lines.push("<summary>参考答案</summary>\n");
    lines.push(
      c.answers.map((ans, i) => `(${i + 1}) **${ans}**`).join(" ｜ ") + "\n"
    );
    lines.push("</details>\n");
  }

  lines.push("## 三、综测 · 六级选词填空（6 篇 · 60 空）\n");
  const sortedZc = [...data.zongce].sort(
    (a, b) => (a.seq || 0) - (b.seq || 0)
  );
  for (const z of sortedZc) {
    lines.push(
      `### ${z.label || z.title}（${z.bank.length} 选 ${z.answers.length}）\n`
    );
    lines.push(
      `**词库**：${z.bank.map((b) => `\`${b.word}\``).join("、")}\n`
    );
    lines.push("#### 正文\n");
    const paras = numberBlanks(z.text)
      .trim()
      .split("\n")
      .map((p) => p.trim())
      .filter(Boolean);
    lines.push(paras.join("\n\n") + "\n");
    lines.push("<details>");
    lines.push("<summary>参考答案</summary>\n");
    lines.push(
      z.answers.map((ans, i) => `(${i + 1}) **${ans}**`).join(" ｜ ") + "\n"
    );
    lines.push("</details>\n");
  }

  lines.push("## 四、作文训练与参考范文（7 题 · 8 篇范文）\n");
  for (const w of data.writings || []) {
    const rangeNote = w.minWords ? `（${w.minWords}–${w.maxWords} 词）` : "";
    lines.push(
      `### ${w.label} · ${w.cnTitle}（${w.enTitle}）${rangeNote}\n`
    );
    lines.push("#### 题目要求\n");
    lines.push(w.prompt.trim() + "\n");
    for (const s of w.samples) {
      lines.push("<details>");
      lines.push(`<summary>${s.label}</summary>\n`);
      lines.push("```text");
      lines.push(s.content.trim());
      lines.push("```\n");
      lines.push("</details>\n");
    }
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
