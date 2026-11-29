export interface ListeningOption {
  k: string;
  text: string;
}

export interface ListeningQuestion {
  qNo: number;
  section: "A" | "B" | "C";
  groupKey: string;
  stem?: string;
  zhStem?: string;
  options: ListeningOption[];
  answer: string;
  explanation?: string;
}

export interface ListeningCue {
  number: number;
  from: number;
  to: number;
  start: number;
  estimated?: boolean;
}

export interface ListeningTranscriptLine {
  speaker?: string;
  en: string;
  cn?: string;
}

export interface ListeningGroup {
  key: string;
  number: number;
  section: "A" | "B" | "C";
  label: string;
  from: number;
  to: number;
  startSec?: number;
  lines: ListeningTranscriptLine[];
}

export type PaperType = "real" | "mock";

export type PaperPartKey =
  | "writing"
  | "listening"
  | "cloze"
  | "matching"
  | "reading1"
  | "reading2"
  | "translation";

export interface ListeningExam {
  id: string;
  no: number;
  paperKey: string;
  paperType?: PaperType;
  year: number;
  month: number;
  setNo: number;
  title: string;
  isLatest18: boolean;
  audioUrl: string;
  durationSec?: number;
  cues: ListeningCue[];
  groups: ListeningGroup[];
  questions: ListeningQuestion[];
}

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
  evidenceQuote?: string | null;
}

export interface ReadingPassage {
  no: number;
  id: string;
  paperKey: string;
  paperType?: PaperType;
  paperTitle: string;
  year: number;
  month: number;
  setNo: number;
  passageOrder: 1 | 2;
  isLatest18: boolean;
  title: string;
  subtitle?: string;
  source?: string[];
  text: string;
  zhPassage?: string;
  questions: ReadingQuestion[];
}

export interface ClozeBankItem {
  key?: string;
  word: string;
  pos?: string;
  phonetic?: string;
  meaning?: string;
}

export interface ClozeBlankAnalysis {
  qNo: number;
  answer: string;
  pos?: string;
  explanation: string;
}

export interface ClozePassage {
  no: number;
  id: string;
  paperKey: string;
  paperType?: PaperType;
  year: number;
  month: number;
  setNo: number;
  isLatest18: boolean;
  title: string;
  cn?: string;
  label?: string;
  group?: string;
  text: string;
  zhPassage?: string;
  answers: string[];
  answerKeys?: string[];
  bank: ClozeBankItem[];
  meaning?: Record<string, string | undefined>;
  analyses?: ClozeBlankAnalysis[];
}

export interface MatchingParagraph {
  label: string;
  text: string;
}

export interface MatchingStatement {
  qNo: number;
  stem: string;
  answer: string;
  anchor?: string;
  explanation?: string;
}

export interface MatchingPassage {
  id: string;
  no: number;
  paperKey: string;
  paperType?: PaperType;
  year: number;
  month: number;
  setNo: number;
  isLatest18: boolean;
  paperTitle: string;
  title: string;
  paragraphs: MatchingParagraph[];
  statements: MatchingStatement[];
}

export type WritingSampleLayout = "block" | "indented" | "structured" | "essay";

export interface WritingSample {
  id: string;
  label: string;
  layout: WritingSampleLayout;
  content: string;
  zhContent?: string;
  notes?: string;
}

export interface WritingTask {
  id: string;
  no: number;
  paperKey: string;
  paperType?: PaperType;
  year: number;
  month: number;
  setNo: number;
  isLatest18: boolean;
  group: string;
  label: string;
  enTitle: string;
  cnTitle: string;
  minWords?: number;
  maxWords?: number;
  prompt: string;
  zhPrompt?: string;
  checklist: string[];
  samples: WritingSample[];
}

export interface TranslationTask {
  id: string;
  no: number;
  paperKey: string;
  paperType?: PaperType;
  year: number;
  month: number;
  setNo: number;
  isLatest18: boolean;
  title: string;
  prompt: string;
  directions: string;
  referenceTranslation: string;
  notes?: string;
}

export interface Cet6PaperMeta {
  paperKey: string;
  no: number;
  paperType?: PaperType;
  year: number;
  month: number;
  setNo: number;
  title: string;
  shortTitle: string;
  isLatest18: boolean;
  hasAudio: boolean;
  audioUrl?: string | null;
  listeningId?: string | null;
  clozeNo: number;
  matchingId: string;
  readingNos: [number, number];
  writingId: string;
  translationId: string;
}

export interface Cet6BankData {
  papers: Cet6PaperMeta[];
  listenings: ListeningExam[];
  clozes: ClozePassage[];
  matchings: MatchingPassage[];
  readings: ReadingPassage[];
  writings: WritingTask[];
  translations: TranslationTask[];
}

export interface Cet6VocabRaw {
  id: string;
  no: number;
  term: string;
  phonetic?: string;
  pos?: string;
  meaning: string;
  level: 1 | 2 | 3;
  source: string;
  examRefs: string[];
  examCount: number;
  example?: string;
  navigateTo?: string;
}

export interface VocabCard {
  id: string;
  term: string;
  pos?: string;
  phonetic?: string;
  meaning: string;
  level: 1 | 2 | 3;
  source: string;
  examCount: number;
  examRefs: string[];
  category: "highfreq" | "level3" | "level2" | "level1";
  example?: string;
  navigateTo: string;
}

export interface ScoreRecord {
  best: number;
  last: number;
  total: number;
  updatedAt?: number;
}

export interface WrongItem {
  id: string;
  type: "l" | "c" | "m" | "r";
  paperKey?: string;
  qNo?: number;
  p?: number;
  q?: number;
  u?: number;
  i?: number;
  chosen: string;
  ts: number;
}

export interface WritingDraft {
  text: string;
  updatedAt: number;
}

export interface MockExamRecord {
  id: string;
  mode: "paper";
  paperKey?: string;
  title: string;
  score: number;
  total: number;
  scaledScore: number;
  durationSec: number;
  completedAt: number;
  details: string;
}

export interface LastVisitedItem {
  hash: string;
  label: string;
  sublabel?: string;
  updatedAt: number;
}

export interface DailyStudyEntry {
  questions: number;
  minutes: number;
}

export interface StudyStore {
  listening: Record<string, ScoreRecord>;
  cloze: Record<number, ScoreRecord>;
  matching: Record<string, ScoreRecord>;
  reading: Record<number, ScoreRecord>;
  wrong: WrongItem[];
  bookmarks?: string[];
  drafts?: Record<string, WritingDraft>;
  vocabMastered?: string[];
  vocabSaved?: string[];
  goalScore?: number;
  examDate?: string;
  mockHistory?: MockExamRecord[];
  lastVisited?: LastVisitedItem;
  dailyLog?: Record<string, DailyStudyEntry>;
  dailyGoal?: number;
}

export type ThemeMode = "paper" | "sepia" | "night";

export type FontPreset = "editorial" | "modern" | "exam" | "kai";
export type LeadingPreset = "compact" | "balanced" | "airy";
export type TextAlignPreset = "left" | "justify";

export interface TypographyPrefs {
  fontPreset: FontPreset;
  leading: LeadingPreset;
  textAlign: TextAlignPreset;
}

export interface TextHighlightRange {
  start: number;
  end: number;
}

export type RouteState =
  | { view: "paper-list" }
  | { view: "paper"; paperKey: string; part?: PaperPartKey }
  | { view: "listening-list" }
  | { view: "listening"; id: string }
  | { view: "cloze-list" }
  | { view: "cloze"; no: number }
  | { view: "matching-list" }
  | { view: "matching"; id: string }
  | { view: "reading-list" }
  | { view: "reading"; no: number }
  | { view: "writing-list"; tab?: "writing" | "translation" }
  | { view: "writing"; id: string }
  | { view: "translation"; id: string }
  | { view: "vocab" }
  | { view: "mock"; paperKey?: string }
  | { view: "wrong" }
  | { view: "bank" };
