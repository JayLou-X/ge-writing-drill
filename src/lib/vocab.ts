import type { QuestionBankData, VocabCard } from "../types/quiz";

export type AnnotatedSegment =
  | { type: "text"; text: string }
  | { type: "gloss"; id: string; en: string; cn: string };

const CN_PHRASE_HINTS: Record<string, string> = {
  住宿: "accommodation",
  生活: "subsistence",
  有害化学品: "harmful chemicals",
  合作: "collaboration",
  双方共识: "mutual consensus",
  "本着平等、互利、诚信的精神": "in the spirit of equality, mutual benefit and good faith",
  合理的: "rational",
  联合调查: "Joint investigation",
  可行性研究: "Feasibility study",
  技术交流: "Technical exchange",
  争议: "dispute",
  背包客: "backpacker",
  季节性工作: "seasonal work",
  能胜任的: "qualified",
  直播带货: "Livestreaming e-commerce",
  消费主义: "consumerism",
  限时优惠与折扣: "limited-time offers and discounts",
  错过的心理: "fear of missing out",
  冲动消费: "impulse buying",
  紧迫感: "sense of urgency",
  理性地: "rationally",
  李约瑟: "Joseph Needham",
  成就: "achievement",
  巨著: "monumental work",
  文明: "civilization",
  好奇心: "curiosity",
  租房: "rent an apartment",
  独立的: "independent",
  隐私: "privacy",
  个人成长: "personal growth",
};

const STRUCTURAL_CN_LABELS = new Set([
  "水资源保护班会",
  "会议细节",
  "点名",
  "议程",
  "遗留议题",
  "新议程",
  "下次会议",
  "谅解备忘录",
  "前言",
  "以下简称甲方",
  "以下简称乙方",
  "项目目标",
  "项目范围",
  "双方职责",
  "补充条款",
  "签名",
]);

function needsSpaceBetween(beforeChar: string, afterChar: string): boolean {
  if (!beforeChar || !afterChar) return false;
  if (/[\s(]/.test(beforeChar)) return false;
  if (/^[\s.,;:!?)\]）】]/.test(afterChar)) return false;
  return /[A-Za-z0-9]/.test(afterChar);
}

export function stripChineseAnnotations(text: string): string {
  return text.replace(/(.)?（([^）]+)）(.)?/g, (_full, prev = "", _cn, next = "") => {
    const gap = needsSpaceBetween(prev, next) ? " " : "";
    return `${prev}${gap}${next}`;
  });
}

export function parseAnnotatedLine(
  line: string,
  lineKey: string
): AnnotatedSegment[] {
  const segments: AnnotatedSegment[] = [];
  const regex = /（([^）]+)）/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  let glossCount = 0;

  while ((match = regex.exec(line)) !== null) {
    const cn = match[1];
    const parenStart = match.index;
    const parenEnd = regex.lastIndex;
    const beforeSlice = line.slice(cursor, parenStart);

    if (STRUCTURAL_CN_LABELS.has(cn)) {
      if (parenEnd > cursor) {
        segments.push({ type: "text", text: line.slice(cursor, parenEnd) });
      }
      cursor = parenEnd;
      continue;
    }

    const expected = CN_PHRASE_HINTS[cn];
    let enPhrase = "";
    if (expected) {
      const idx = beforeSlice.toLowerCase().lastIndexOf(expected.toLowerCase());
      if (idx >= 0 && idx + expected.length === beforeSlice.length) {
        enPhrase = beforeSlice.slice(idx);
      }
    }
    if (!enPhrase) {
      const fallback = beforeSlice.match(/([A-Za-z][A-Za-z0-9'-]*)$/);
      if (fallback) enPhrase = fallback[1];
    }

    if (enPhrase) {
      const prefix = beforeSlice.slice(0, beforeSlice.length - enPhrase.length);
      if (prefix) segments.push({ type: "text", text: prefix });
      segments.push({
        type: "gloss",
        id: `${lineKey}-g${glossCount++}`,
        en: enPhrase,
        cn,
      });
      const nextChar = line[parenEnd] || "";
      if (needsSpaceBetween(enPhrase.slice(-1), nextChar)) {
        segments.push({ type: "text", text: " " });
      }
    } else {
      segments.push({ type: "text", text: line.slice(cursor, parenEnd) });
    }
    cursor = parenEnd;
  }

  if (cursor < line.length) {
    segments.push({ type: "text", text: line.slice(cursor) });
  }
  return segments;
}

export function buildVocabDeck(data: QuestionBankData): VocabCard[] {
  const cards: VocabCard[] = [];
  const seenCloze = new Set<string>();

  for (const c of [...data.clozes, ...(data.zongce || [])]) {
    const parts = c.text.split("___");
    const filledText = parts
      .map((part, i) => (i < c.answers.length ? `${part}[${c.answers[i]}]` : part))
      .join("");
    const sentences = filledText.split(/(?<=[.!?])\s+/);

    for (const b of c.bank) {
      const key = b.word.toLowerCase();
      if (seenCloze.has(key)) continue;
      seenCloze.add(key);

      const sentence = sentences.find((s) =>
        s.toLowerCase().includes(`[${key}]`)
      );
      cards.push({
        id: `cloze:${key}`,
        term: b.word,
        pos: b.pos || undefined,
        phonetic: b.phonetic || undefined,
        meaning: b.meaning || "",
        source: `${c.label || `Unit ${c.no}`}${c.cn ? ` · ${c.cn}` : ""}`,
        category: "cloze",
        example: sentence
          ? sentence.replace(/\[([^\]]+)\]/g, "$1")
          : undefined,
        navigateTo: `#/cloze/${c.no}`,
      });
    }
  }

  const seenTerm = new Set<string>();
  for (const t of data.terms || []) {
    const ansEn = t.options[t.answer] || "";
    const ansZh = (t.optionZh && t.optionZh[t.answer]) || "";
    const key = ansEn.toLowerCase();
    if (!ansEn || seenTerm.has(key)) continue;
    seenTerm.add(key);
    cards.push({
      id: `term:${key}`,
      term: ansEn,
      meaning: `${ansZh} — ${t.zh}`,
      source: `Unit ${t.unitNumber} · ${t.topic}`,
      category: "term",
      example: t.prompt,
      navigateTo: "#/drill/terms",
    });
  }

  const seenWriting = new Set<string>();
  for (const w of data.writings || []) {
    const sample = w.samples[0];
    if (!sample) continue;
    const lines = sample.content.split("\n");
    lines.forEach((line, lIdx) => {
      const segs = parseAnnotatedLine(line, `${w.id}-${lIdx}`);
      const cleanLine = stripChineseAnnotations(line).trim();
      for (const seg of segs) {
        if (seg.type !== "gloss") continue;
        if (seg.en === "Joseph Needham") continue;
        const key = seg.en.toLowerCase();
        if (seenWriting.has(key)) continue;
        seenWriting.add(key);
        cards.push({
          id: `writing:${key}`,
          term: seg.en,
          meaning: seg.cn,
          source: `${w.label} · ${w.cnTitle}`,
          category: "writing",
          example: cleanLine,
          navigateTo: `#/writing/${w.id}`,
        });
      }
    });
  }

  return cards;
}
