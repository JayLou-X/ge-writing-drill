import type { Cet6VocabRaw, VocabCard } from "../types/quiz";

export function buildVocabDeckFromRaw(rawVocab: Cet6VocabRaw[]): VocabCard[] {
  return rawVocab.map((item) => {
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

export function buildVocabLookupMap(cards: VocabCard[]): Map<string, VocabCard> {
  const map = new Map<string, VocabCard>();
  for (const card of cards) {
    map.set(card.term.toLowerCase(), card);
  }
  return map;
}

export function lookupVocabWordInMap(
  rawWord: string,
  map: Map<string, VocabCard>
): VocabCard | null {
  const clean = rawWord
    .toLowerCase()
    .replace(/^[^a-z]+|[^a-z-]+$/g, "")
    .trim();
  if (!clean || clean.length < 2) return null;

  const direct = map.get(clean);
  if (direct) return direct;

  const candidates: string[] = [];
  if (clean.endsWith("ies") && clean.length > 4) {
    candidates.push(clean.slice(0, -3) + "y");
  }
  if (clean.endsWith("ied") && clean.length > 4) {
    candidates.push(clean.slice(0, -3) + "y");
  }
  if (clean.endsWith("ves") && clean.length > 4) {
    candidates.push(clean.slice(0, -3) + "f", clean.slice(0, -3) + "fe");
  }
  if (clean.endsWith("es") && clean.length > 3) {
    candidates.push(clean.slice(0, -2), clean.slice(0, -1));
  }
  if (clean.endsWith("s") && !clean.endsWith("ss") && clean.length > 3) {
    candidates.push(clean.slice(0, -1));
  }
  if (clean.endsWith("ing") && clean.length > 5) {
    const stem = clean.slice(0, -3);
    candidates.push(stem, stem + "e");
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (clean.endsWith("ed") && clean.length > 4) {
    const stem = clean.slice(0, -2);
    candidates.push(stem, stem + "e", clean.slice(0, -1));
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (clean.endsWith("er") && clean.length > 4) {
    candidates.push(clean.slice(0, -2), clean.slice(0, -1));
  }
  if (clean.endsWith("est") && clean.length > 5) {
    candidates.push(clean.slice(0, -3), clean.slice(0, -2));
  }
  if (clean.endsWith("ly") && clean.length > 4) {
    const stem = clean.slice(0, -2);
    candidates.push(stem, stem + "le");
    if (clean.endsWith("ily")) {
      candidates.push(clean.slice(0, -3) + "y");
    }
  }

  for (const cand of candidates) {
    const found = map.get(cand);
    if (found) return found;
  }
  return null;
}

export function findUsedCet6WordsInMap(
  text: string,
  map: Map<string, VocabCard>
): VocabCard[] {
  const tokens = text.match(/[A-Za-z][A-Za-z'-]{2,}/g);
  if (!tokens) return [];
  const seen = new Map<string, VocabCard>();
  for (const tok of tokens) {
    const card = lookupVocabWordInMap(tok, map);
    if (card && !seen.has(card.id)) {
      seen.set(card.id, card);
    }
  }
  return Array.from(seen.values()).sort(
    (a, b) => b.examCount - a.examCount || b.level - a.level
  );
}
