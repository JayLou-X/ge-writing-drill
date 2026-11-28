import rawBank from "./question-bank.json";
import type {
  ClozePassage,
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

export const QUESTION_BANK: QuestionBankData = {
  readings: READINGS,
  clozes: CLOZES,
  zongce: ZONGCE,
  writings: WRITINGS,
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
