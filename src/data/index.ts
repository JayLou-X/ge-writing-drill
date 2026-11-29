import rawBank from "./cet6-bank.json";
import rawVocab from "./cet6-vocab.json";
import type {
  Cet6BankData,
  Cet6PaperMeta,
  Cet6VocabRaw,
  ClozePassage,
  ListeningExam,
  MatchingPassage,
  ReadingPassage,
  TranslationTask,
  WritingTask,
} from "../types/quiz";

const bank = rawBank as unknown as Cet6BankData;
export const CET6_VOCAB: Cet6VocabRaw[] = rawVocab as unknown as Cet6VocabRaw[];

export const CET6_PAPERS: Cet6PaperMeta[] = bank.papers;
export const LISTENINGS: ListeningExam[] = bank.listenings;
export const CLOZES: ClozePassage[] = bank.clozes;
export const MATCHINGS: MatchingPassage[] = bank.matchings;
export const READINGS: ReadingPassage[] = bank.readings;
export const WRITINGS: WritingTask[] = bank.writings;
export const TRANSLATIONS: TranslationTask[] = bank.translations;

export const CET6_BANK: Cet6BankData = {
  papers: CET6_PAPERS,
  listenings: LISTENINGS,
  clozes: CLOZES,
  matchings: MATCHINGS,
  readings: READINGS,
  writings: WRITINGS,
  translations: TRANSLATIONS,
};

export function paperByKey(paperKey: string): Cet6PaperMeta | undefined {
  return CET6_PAPERS.find((p) => p.paperKey === paperKey);
}

export function listeningById(id: string): ListeningExam | undefined {
  return LISTENINGS.find((l) => l.id === id);
}

export function clozeByNo(no: number): ClozePassage | undefined {
  return CLOZES.find((c) => c.no === no);
}

export function matchingById(id: string): MatchingPassage | undefined {
  return MATCHINGS.find((m) => m.id === id);
}

export function readingByNo(no: number): ReadingPassage | undefined {
  return READINGS.find((r) => r.no === no);
}

export function writingById(id: string): WritingTask | undefined {
  return WRITINGS.find((w) => w.id === id);
}

export function translationById(id: string): TranslationTask | undefined {
  return TRANSLATIONS.find((t) => t.id === id);
}
