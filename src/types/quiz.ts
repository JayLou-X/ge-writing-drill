export interface ReadingOption {
  k: string;
  text: string;
  zh?: string;
}

export interface ReadingQuestion {
  n: number;
  id?: string;
  stem: string;
  zhStem?: string;
  options: ReadingOption[];
  answer: string;
  explanation?: string;
  evidenceQuote?: string;
}

export interface ReadingPassage {
  no: number;
  id?: string;
  title: string;
  priority?: number;
  source?: string[];
  text: string;
  zhPassage?: string;
  questions: ReadingQuestion[];
}

export interface ClozeBankItem {
  word: string;
  pos?: string;
  phonetic?: string;
  meaning?: string;
}

export interface ClozePassage {
  no: number;
  id?: string;
  title: string;
  cn?: string;
  label?: string;
  seq?: number;
  group?: string;
  priority?: number;
  source?: string[];
  text: string;
  zhPassage?: string;
  answers: string[];
  bank: ClozeBankItem[];
  meaning?: Record<string, string | undefined>;
}

export type WritingSampleLayout = "block" | "indented" | "structured" | "essay";

export interface WritingSample {
  id: string;
  label: string;
  layout: WritingSampleLayout;
  content: string;
  zhContent?: string;
}

export interface WritingTask {
  id: string;
  no: number;
  group: "unit" | "zongxun";
  label: string;
  enTitle: string;
  cnTitle: string;
  priority?: number;
  source?: string[];
  minWords?: number;
  maxWords?: number;
  prompt: string;
  zhPrompt?: string;
  checklist: string[];
  samples: WritingSample[];
}

export type ObjectiveMode = "tf" | "terms" | "matching";

export interface ObjectiveQuestion {
  id: string;
  mode: ObjectiveMode;
  unitNumber: number;
  topic: string;
  prompt: string;
  zh: string;
  options: string[];
  optionZh: string[];
  answer: number;
  explanation: string;
  source?: string[];
}

export interface QuestionBankData {
  readings: ReadingPassage[];
  clozes: ClozePassage[];
  zongce: ClozePassage[];
  writings: WritingTask[];
  tf: ObjectiveQuestion[];
  terms: ObjectiveQuestion[];
  matching: ObjectiveQuestion[];
}

export interface VocabCard {
  id: string;
  term: string;
  pos?: string;
  phonetic?: string;
  meaning: string;
  source: string;
  category: "cloze" | "writing" | "term";
  example?: string;
  navigateTo: string;
}

export interface ScoreRecord {
  best: number;
  last: number;
  total: number;
  updatedAt?: number;
}

export interface ObjectiveRecord {
  correct: boolean;
  chosen: number;
  updatedAt: number;
}

export interface WrongItem {
  id: string;
  type: "r" | "c" | "tf" | "terms" | "matching";
  p?: number;
  q?: number;
  u?: number;
  i?: number;
  qid?: string;
  chosenIdx?: number;
  chosen: string;
  ts: number;
}

export interface WritingDraft {
  text: string;
  updatedAt: number;
}

export interface MockExamRecord {
  id: string;
  mode: "full" | "sprint";
  score: number;
  total: number;
  durationSec: number;
  completedAt: number;
  details: string;
}

export interface StudyStore {
  reading: Record<number, ScoreRecord>;
  cloze: Record<number, ScoreRecord>;
  objective?: Record<string, ObjectiveRecord>;
  objectiveVersion?: number;
  wrong: WrongItem[];
  bookmarks?: string[];
  drafts?: Record<string, WritingDraft>;
  vocabMastered?: string[];
  mockHistory?: MockExamRecord[];
}

export type ThemeMode = "paper" | "sepia" | "night";

export interface TextHighlightRange {
  start: number;
  end: number;
}

export type RouteState =
  | { view: "reading-list" }
  | { view: "reading"; no: number }
  | { view: "cloze-list" }
  | { view: "cloze"; no: number }
  | { view: "writing-list" }
  | { view: "writing"; id: string }
  | { view: "objective"; mode: ObjectiveMode }
  | { view: "vocab" }
  | { view: "mock" }
  | { view: "wrong" }
  | { view: "bank" };
