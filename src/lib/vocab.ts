import { CET6_VOCAB } from "../data";
import type { VocabCard } from "../types/quiz";
import {
  buildVocabDeckFromRaw,
  buildVocabLookupMap,
  findUsedCet6WordsInMap,
  lookupVocabWordInMap,
} from "./vocabLookup";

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
  return buildVocabDeckFromRaw(CET6_VOCAB);
}

let cachedVocabMap: Map<string, VocabCard> | null = null;

function getVocabMap(): Map<string, VocabCard> {
  if (cachedVocabMap) return cachedVocabMap;
  cachedVocabMap = buildVocabLookupMap(buildVocabDeck());
  return cachedVocabMap;
}

export function lookupVocabWord(rawWord: string): VocabCard | null {
  return lookupVocabWordInMap(rawWord, getVocabMap());
}

export function findUsedCet6Words(text: string): VocabCard[] {
  return findUsedCet6WordsInMap(text, getVocabMap());
}
