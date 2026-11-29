import rawBank from "./question-bank.json";
import type {
  ClozePassage,
  ObjectiveMode,
  ObjectiveQuestion,
  QuestionBankData,
  ReadingPassage,
  WritingTask,
} from "../types/quiz";

const bank = rawBank as unknown as QuestionBankData;

export const READINGS: ReadingPassage[] = bank.readings;
export const CLOZES: ClozePassage[] = bank.clozes;
export const ZONGCE: ClozePassage[] = [...(bank.zongce || [])].sort(
  (a, b) => (a.seq || 0) - (b.seq || 0)
);
export const ALL_CLOZES: ClozePassage[] = [...CLOZES, ...ZONGCE];
export const WRITINGS: WritingTask[] = bank.writings || [];
export const UNIT_WRITINGS: WritingTask[] = WRITINGS.filter(
  (w) => w.group === "unit"
);
export const ZONGXUN_WRITINGS: WritingTask[] = WRITINGS.filter(
  (w) => w.group === "zongxun"
);

export const TF_QUESTIONS: ObjectiveQuestion[] = bank.tf || [];
export const TERM_QUESTIONS: ObjectiveQuestion[] = bank.terms || [];
export const MATCHING_QUESTIONS: ObjectiveQuestion[] = bank.matching || [];
export const ALL_OBJECTIVES: ObjectiveQuestion[] = [
  ...TF_QUESTIONS,
  ...TERM_QUESTIONS,
  ...MATCHING_QUESTIONS,
];

export const QUESTION_BANK: QuestionBankData = {
  readings: READINGS,
  clozes: CLOZES,
  zongce: ZONGCE,
  writings: WRITINGS,
  tf: TF_QUESTIONS,
  terms: TERM_QUESTIONS,
  matching: MATCHING_QUESTIONS,
};

export function readingByNo(no: number): ReadingPassage | undefined {
  return READINGS.find((r) => r.no === no);
}

export function clozeByNo(no: number): ClozePassage | undefined {
  return ALL_CLOZES.find((c) => c.no === no);
}

export function writingById(id: string): WritingTask | undefined {
  return WRITINGS.find((w) => w.id === id);
}

export function objectivesByMode(mode: ObjectiveMode): ObjectiveQuestion[] {
  if (mode === "tf") return TF_QUESTIONS;
  if (mode === "terms") return TERM_QUESTIONS;
  return MATCHING_QUESTIONS;
}

export function objectiveById(id: string): ObjectiveQuestion | undefined {
  return ALL_OBJECTIVES.find((q) => q.id === id);
}
