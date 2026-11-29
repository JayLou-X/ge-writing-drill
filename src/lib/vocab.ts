import { CET6_VOCAB } from "../data";
import type { VocabCard } from "../types/quiz";

export type AnnotatedSegment =
  | { type: "text"; text: string }
  | { type: "gloss"; id: string; en: string; cn: string };

export function stripChineseAnnotations(text: string): string {
  return text.replace(/（([^）]+)）/g, "");
}

export function parseAnnotatedLine(
  line: string,
  _lineKey?: string
): AnnotatedSegment[] {
  return line ? [{ type: "text", text: line }] : [];
}

export function buildVocabDeck(): VocabCard[] {
  return CET6_VOCAB.map((item) => {
    const category: VocabCard["category"] =
      item.examCount >= 3
        ? "highfreq"
        : item.level === 3
        ? "level3"
        : item.level === 2
        ? "level2"
        : "level1";

    const cleanMeaning = item.meaning
      .replace(/；；+/g, "；")
      .replace(/，；+/g, "；")
      .trim();

    return {
      id: item.id,
      term: item.term,
      pos: item.pos || undefined,
      phonetic: item.phonetic || undefined,
      meaning: cleanMeaning,
      level: item.level,
      source:
        item.examCount > 0
          ? `${item.source} · 近3年真题出现 ${item.examCount} 次`
          : item.source,
      examCount: item.examCount,
      examRefs: item.examRefs || [],
      category,
      example: item.example || undefined,
      navigateTo: item.navigateTo || "#/cloze",
    };
  });
}
