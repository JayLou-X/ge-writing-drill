import type {
  Cet6BankData,
  ClozePassage,
  MockExamRecord,
  StudyStore,
  TextHighlightRange,
  ThemeMode,
  WritingDraft,
} from "../types/quiz";

export const STORE_KEY = "cet6-drill-v1";
export const THEME_KEY = "eng-writing-theme";
export const FONT_KEY = "eng-writing-font-size";
export const HIGHLIGHT_KEY = "cet6-highlights-v1";

const EMPTY_STORE: StudyStore = {
  listening: {},
  cloze: {},
  matching: {},
  reading: {},
  wrong: [],
  bookmarks: [],
  drafts: {},
  vocabMastered: [],
  mockHistory: [],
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
  const mockHistory = Array.isArray(obj.mockHistory)
    ? (obj.mockHistory as MockExamRecord[])
    : [];

  return {
    listening,
    cloze,
    matching,
    reading,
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
    lines.push(`大学英语六级听力真题（共 ${data.listenings.length} 套）`, "=".repeat(60), "");
    for (const l of data.listenings) {
      lines.push(`【${l.title}】(${l.paperKey}) · 音频文件：${l.audioUrl}`, "-".repeat(60));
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
      lines.push(`【${c.title}】`, "-".repeat(60));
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
      lines.push(`【${m.paperTitle}】${m.title}`, "-".repeat(60));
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
      lines.push(`【${r.title}】`, "-".repeat(60));
      lines.push(r.text, "");
      for (const q of r.questions) {
        lines.push(`${q.n}. ${q.stem}`);
        for (const o of q.options) lines.push(`${o.k}. ${o.text}`);
        lines.push(`答案：${q.answer}`, "");
      }
      lines.push("");
    }
  } else if (category === "writings") {
    lines.push(`大学英语六级作文真题与范文（共 ${data.writings.length} 题）`, "=".repeat(60), "");
    for (const w of data.writings) {
      lines.push(`【${w.label}】`, "-".repeat(60), "题目：", w.prompt, "");
      lines.push("参考答案：", w.samples[0]?.content || "", "", "");
    }
  } else {
    lines.push(`大学英语六级段落翻译（共 ${data.translations.length} 题）`, "=".repeat(60), "");
    for (const t of data.translations) {
      lines.push(`【${t.title}】`, "-".repeat(60), "题目：", t.prompt, "");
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

  const lines: string[] = [];
  lines.push("# 大学英语六级 CET-6 近三年真题全库（2023.06–2026.06）\n");
  lines.push(`- 完整套卷：${data.papers.length} 套（涵括 2023.12–2026.06 最近 18 套及 2023.06 3 套）`);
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
