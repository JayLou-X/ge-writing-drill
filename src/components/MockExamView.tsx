import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CET6_PAPERS,
  LISTENINGS,
  clozeByNo,
  listeningById,
  matchingById,
  paperByKey,
  readingByNo,
  translationById,
  writingById,
} from "../data";
import type {
  ClozePassage,
  ListeningExam,
  MatchingPassage,
  MockExamRecord,
  ReadingPassage,
  StudyStore,
  TranslationTask,
  WritingTask,
} from "../types/quiz";
import { countEnglishWords, formatDuration } from "../lib/storage";
import { ClockIcon } from "./Icons";
import { InkCanvasSurface } from "./InkCanvasSurface";
import { ListeningAudioPlayer } from "./ListeningAudioPlayer";

interface MockExamViewProps {
  store: StudyStore;
  initialPaperKey?: string;
  onCompleteMock: (params: {
    mode: "paper";
    paperKey?: string;
    listeningExam?: ListeningExam;
    listeningAnswers: string[];
    clozePassage: ClozePassage;
    clozeFilled: string[];
    matchingPassage: MatchingPassage;
    matchingAnswers: string[];
    readingPassages: [ReadingPassage, ReadingPassage];
    readingAnswers: [string[], string[]];
    writingDraft?: { taskId: string; text: string };
    translationDraft?: { taskId: string; text: string };
    record: MockExamRecord;
  }) => void;
  onNavigate: (hash: string) => void;
}

interface ActivePaper {
  mode: "paper";
  paperKey?: string;
  title: string;
  totalSec: number;
  writing: WritingTask;
  listening: ListeningExam;
  cloze: ClozePassage;
  matching: MatchingPassage;
  readings: [ReadingPassage, ReadingPassage];
  translation: TranslationTask;
}

type ExamTab =
  | { kind: "writing" }
  | { kind: "listening" }
  | { kind: "cloze" }
  | { kind: "matching" }
  | { kind: "reading"; idx: 0 | 1 }
  | { kind: "translation" };

export function MockExamView({
  store,
  initialPaperKey,
  onCompleteMock,
  onNavigate,
}: MockExamViewProps) {
  const realPapers = useMemo(
    () => CET6_PAPERS.filter((p) => p.paperType !== "mock"),
    []
  );
  const mockPapers = useMemo(
    () => CET6_PAPERS.filter((p) => p.paperType === "mock"),
    []
  );
  const [selectedRealKey, setSelectedRealKey] = useState<string>(() => {
    if (initialPaperKey && paperByKey(initialPaperKey)?.paperType !== "mock") {
      return initialPaperKey;
    }
    return realPapers[0]?.paperKey || CET6_PAPERS[0].paperKey;
  });
  const [selectedMockKey, setSelectedMockKey] = useState<string>(() => {
    if (initialPaperKey && paperByKey(initialPaperKey)?.paperType === "mock") {
      return initialPaperKey;
    }
    return mockPapers[0]?.paperKey || CET6_PAPERS[0].paperKey;
  });

  const [paper, setPaper] = useState<ActivePaper | null>(null);
  const [activeTab, setActiveTab] = useState<ExamTab>({ kind: "listening" });
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [listeningAnswers, setListeningAnswers] = useState<Array<string | null>>([]);
  const [clozeFilled, setClozeFilled] = useState<Array<string | null>>([]);
  const [clozeFocusBlank, setClozeFocusBlank] = useState<number | null>(null);
  const [clozeSelWord, setClozeSelWord] = useState<string | null>(null);
  const [matchingAnswers, setMatchingAnswers] = useState<string[]>([]);
  const [readingAnswers, setReadingAnswers] = useState<[Array<string | null>, Array<string | null>]>([
    [],
    [],
  ]);
  const [eliminated, setEliminated] = useState<Record<string, boolean>>({});
  const [writingText, setWritingText] = useState("");
  const [translationText, setTranslationText] = useState("");
  const [submittedRecord, setSubmittedRecord] = useState<MockExamRecord | null>(null);

  const startPaperExam = useCallback(
    (explicitKey?: string) => {
      const chosenMeta =
        paperByKey(explicitKey || selectedRealKey) || CET6_PAPERS[0];
      const fallbackListeningKey = `${chosenMeta.year}-${String(chosenMeta.month).padStart(2, "0")}-1`;
      const listening =
        (chosenMeta.listeningId ? listeningById(chosenMeta.listeningId) : undefined) ||
        listeningById(fallbackListeningKey) ||
        LISTENINGS[0];
      const cloze = clozeByNo(chosenMeta.clozeNo);
      const matching = matchingById(chosenMeta.matchingId);
      const r1 = readingByNo(chosenMeta.readingNos[0]);
      const r2 = readingByNo(chosenMeta.readingNos[1]);
      const writing = writingById(chosenMeta.writingId);
      const translation = translationById(chosenMeta.translationId);

      if (!listening || !cloze || !matching || !r1 || !r2 || !writing || !translation) {
        return;
      }

      const totalSec = 125 * 60;
      setPaper({
        mode: "paper",
        paperKey: chosenMeta.paperKey,
        title: `${chosenMeta.title}（整卷全真模考）`,
        totalSec,
        writing,
        listening,
        cloze,
        matching,
        readings: [r1, r2],
        translation,
      });
      setActiveTab({ kind: "listening" });
      setSecondsLeft(totalSec);
      setListeningAnswers(listening.questions.map(() => null));
      setClozeFilled(cloze.answers.map(() => null));
      setClozeFocusBlank(null);
      setClozeSelWord(null);
      setMatchingAnswers(matching.statements.map(() => ""));
      setReadingAnswers([
        r1.questions.map(() => null),
        r2.questions.map(() => null),
      ]);
      setEliminated({});
      setWritingText(store.drafts?.[writing.id]?.text || "");
      setTranslationText(store.drafts?.[translation.id]?.text || "");
      setSubmittedRecord(null);
    },
    [selectedRealKey, store.drafts]
  );

  useEffect(() => {
    if (initialPaperKey && paperByKey(initialPaperKey)) {
      if (paperByKey(initialPaperKey)?.paperType === "mock") {
        setSelectedMockKey(initialPaperKey);
      } else {
        setSelectedRealKey(initialPaperKey);
      }
      startPaperExam(initialPaperKey);
    }
  }, [initialPaperKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const finishExam = useCallback(
    (force = false) => {
      if (!paper || submittedRecord) return;
      const missingL = listeningAnswers.filter((v) => v === null).length;
      const missingC = clozeFilled.filter((v) => v === null).length;
      const missingM = matchingAnswers.filter((v) => !v).length;
      const missingR =
        readingAnswers[0].filter((v) => v === null).length +
        readingAnswers[1].filter((v) => v === null).length;
      const missingTotal = missingL + missingC + missingM + missingR;

      if (!force && missingTotal > 0) {
        const ok = window.confirm(
          `仍有 ${missingTotal} 个客观题未作答（听力${missingL} · 选词${missingC} · 长篇${missingM} · 阅读${missingR}），确定交卷吗？`
        );
        if (!ok) return;
      }

      const lClean = listeningAnswers.map((v) => v || "");
      const cClean = clozeFilled.map((v) => v || "");
      const mClean = matchingAnswers.map((v) => v || "");
      const rClean: [string[], string[]] = [
        readingAnswers[0].map((v) => v || ""),
        readingAnswers[1].map((v) => v || ""),
      ];

      const lCorrect = paper.listening.questions.filter(
        (q, i) => lClean[i] === q.answer
      ).length;
      const cCorrect = paper.cloze.answers.filter(
        (ans, i) => cClean[i].toLowerCase() === ans.toLowerCase()
      ).length;
      const mCorrect = paper.matching.statements.filter(
        (s, i) => mClean[i] === s.answer
      ).length;
      const r1Correct = paper.readings[0].questions.filter(
        (q, i) => rClean[0][i] === q.answer
      ).length;
      const r2Correct = paper.readings[1].questions.filter(
        (q, i) => rClean[1][i] === q.answer
      ).length;

      // Official CET-6 weights:
      // Listening: Q1-15 = 7.1 pts each (106.5), Q16-25 = 14.2 pts each (142.0) -> 248.5
      // Reading: Cloze 10*3.55 (35.5) + Matching 10*7.1 (71.0) + Reading 10*14.2 (142.0) -> 248.5
      let listenPts = 0;
      paper.listening.questions.forEach((q, i) => {
        if (lClean[i] === q.answer) {
          listenPts += q.qNo >= 16 ? 14.2 : 7.1;
        }
      });
      const readPts =
        cCorrect * 3.55 + mCorrect * 7.1 + (r1Correct + r2Correct) * 14.2;
      const scaledScore = Math.round(listenPts + readPts);

      const rawScore = lCorrect + cCorrect + mCorrect + r1Correct + r2Correct;
      const rawTotal =
        paper.listening.questions.length +
        paper.cloze.answers.length +
        paper.matching.statements.length +
        paper.readings[0].questions.length +
        paper.readings[1].questions.length;

      const durationSec = Math.max(1, paper.totalSec - secondsLeft);
      const record: MockExamRecord = {
        id: `mock-${Date.now()}`,
        mode: paper.mode,
        paperKey: paper.paperKey,
        title: paper.title,
        score: rawScore,
        total: rawTotal,
        scaledScore,
        durationSec,
        completedAt: Date.now(),
        details: `听力 ${lCorrect}/25 · 选词 ${cCorrect}/10 · 长篇 ${mCorrect}/10 · 阅读 ${r1Correct + r2Correct}/10（客观分约 ${scaledScore}/497）`,
      };

      onCompleteMock({
        mode: paper.mode,
        paperKey: paper.paperKey,
        listeningExam: paper.listening,
        listeningAnswers: lClean,
        clozePassage: paper.cloze,
        clozeFilled: cClean,
        matchingPassage: paper.matching,
        matchingAnswers: mClean,
        readingPassages: paper.readings,
        readingAnswers: rClean,
        writingDraft: writingText.trim()
          ? { taskId: paper.writing.id, text: writingText }
          : undefined,
        translationDraft: translationText.trim()
          ? { taskId: paper.translation.id, text: translationText }
          : undefined,
        record,
      });
      setSubmittedRecord(record);
    },
    [
      clozeFilled,
      listeningAnswers,
      matchingAnswers,
      onCompleteMock,
      paper,
      readingAnswers,
      secondsLeft,
      submittedRecord,
      translationText,
      writingText,
    ]
  );

  useEffect(() => {
    if (!paper || submittedRecord) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          finishExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [finishExam, paper, submittedRecord]);

  const handleClozeWordTap = (word: string) => {
    if (!paper || submittedRecord) return;
    if (clozeFocusBlank !== null) {
      const next = clozeFilled.slice();
      next[clozeFocusBlank] = word;
      setClozeFilled(next);
      setClozeSelWord(null);
      const nextEmpty = next.findIndex((v, i) => i > clozeFocusBlank && !v);
      setClozeFocusBlank(
        nextEmpty >= 0 ? nextEmpty : next.findIndex((v) => !v) >= 0 ? next.findIndex((v) => !v) : null
      );
      return;
    }
    setClozeSelWord((prev) => (prev === word ? null : word));
  };

  const handleClozeBlankTap = (bIdx: number) => {
    if (!paper || submittedRecord) return;
    if (clozeSelWord) {
      const next = clozeFilled.slice();
      next[bIdx] = clozeSelWord;
      setClozeFilled(next);
      setClozeSelWord(null);
      return;
    }
    if (clozeFilled[bIdx]) {
      const next = clozeFilled.slice();
      next[bIdx] = null;
      setClozeFilled(next);
      setClozeFocusBlank(bIdx);
      return;
    }
    setClozeFocusBlank((prev) => (prev === bIdx ? null : bIdx));
  };

  const history = store.mockHistory || [];

  if (!paper) {
    return (
      <section>
        <div className="hero">
          <div>
            <div className="hero-eyebrow">CET-6 Mock Exam · 125 Minutes</div>
            <h1>六级全真模拟考场 · 真实音频与标准赋分</h1>
            <p className="hero-desc">
              按真实大学英语六级考试结构组织（125 分钟）：含听力真题音频 25 题、选词填空 10 空、长篇阅读 10 题、仔细阅读 2 篇 10 题，以及作文与汉译英翻译练笔区。交卷后按六级标准折算客观分（满分 497 分），并自动归档错题与草稿。
            </p>
          </div>
          <div className="hero-side">
            <div className="hero-stats">
              <span className="metric-chip tabular">
                可选真题卷 <b>{CET6_PAPERS.length}</b> 套
              </span>
              <span className="metric-chip tabular">
                模考记录 <b>{history.length}</b> 次
              </span>
            </div>
          </div>
        </div>

        <div className="mock-modes">
          <div className="quiz-card mode-card">
            <div className="tag-badge">近三年真题按套模考 · {realPapers.length} 套</div>
            <h3>选择 2023.12–2026.06 任意真题开考</h3>
            <p className="hero-desc" style={{ marginBottom: 12 }}>
              第 1/2 套使用原配真题录音，第 3 套自动匹配同场第 1 套真题音频；不随机打乱题目，整套原卷 125 分钟标准赋分。
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <select
                className="matching-select"
                value={selectedRealKey}
                onChange={(ev) => setSelectedRealKey(ev.target.value)}
              >
                {realPapers.map((p) => (
                  <option key={p.paperKey} value={p.paperKey}>
                    {p.title} {p.hasAudio ? "(含独立音频)" : "(共用同场音频)"}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn primary"
                onClick={() => startPaperExam(selectedRealKey)}
              >
                开始本套真题模考 →
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const doneSet = new Set(history.map((h) => h.paperKey).filter(Boolean));
                  const nextUntested =
                    CET6_PAPERS.find((p) => !doneSet.has(p.paperKey)) || CET6_PAPERS[0];
                  startPaperExam(nextUntested.paperKey);
                }}
              >
                顺序开下一未考套卷 →
              </button>
            </div>
          </div>

          <div className="quiz-card mode-card">
            <div className="tag-badge">独立模拟卷按套模考 · {mockPapers.length} 套</div>
            <h3>全真考前模拟卷（含独立录音）</h3>
            <p className="hero-desc" style={{ marginBottom: 12 }}>
              6 套独立六级全真模拟卷，每套均包含 150–200 词写作、25 题听力原声音频、10 空选词、10 题长篇、2 篇仔细阅读与汉译英。
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <select
                className="matching-select"
                value={selectedMockKey}
                onChange={(ev) => setSelectedMockKey(ev.target.value)}
              >
                {mockPapers.map((p) => (
                  <option key={p.paperKey} value={p.paperKey}>
                    {p.title} (含独立模拟音频)
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn primary"
                onClick={() => startPaperExam(selectedMockKey)}
              >
                开始该套模拟模考 →
              </button>
            </div>
          </div>
        </div>

        {history.length > 0 && (
          <div className="quiz-card" style={{ marginTop: 18 }}>
            <div className="quiz-head">
              <h2>最近模考记录</h2>
            </div>
            <div className="vocab-list">
              {history.map((h) => (
                <div key={h.id} className="vocab-row">
                  <div className="vocab-term-col">
                    <span className="vocab-term">{h.title}</span>
                    <span className="score-chip tabular">
                      客观 {h.score}/{h.total} · 折合 {h.scaledScore}/497
                    </span>
                  </div>
                  <div className="vocab-mean-col">{h.details}</div>
                  <div className="vocab-src-col tabular">
                    用时 {formatDuration(h.durationSec)}
                  </div>
                  <div className="vocab-act-col">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => onNavigate("#/wrong")}
                    >
                      查看错题
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  const parts = paper.cloze.text.split("___");

  return (
    <section>
      <div className="practice-top">
        <button
          type="button"
          className="btn small"
          onClick={() => {
            if (
              !submittedRecord &&
              !window.confirm("确定退出当前模考？未交卷进度将不会保存。")
            ) {
              return;
            }
            setPaper(null);
          }}
        >
          ← 退出模考
        </button>

        <div className="practice-head-meta">
          <span className="tag-badge">{paper.title}</span>
        </div>

        <div className="toolbar-right">
          <span className="timer-pill tabular">
            <ClockIcon />
            <span className="mono">{formatDuration(secondsLeft)}</span>
          </span>
          {!submittedRecord && (
            <button
              type="button"
              className="btn small primary"
              onClick={() => finishExam(false)}
            >
              交卷并判分
            </button>
          )}
        </div>
      </div>

      {submittedRecord && (
        <div className="score-banner" style={{ flexWrap: "wrap", gap: 10 }}>
          <div>
            <b>已交卷</b> · {submittedRecord.details}（用时{" "}
            {formatDuration(submittedRecord.durationSec)}，错题已收录错题本）
          </div>
          <button
            type="button"
            className="btn small"
            onClick={() => onNavigate("#/wrong")}
          >
            去错题本复盘 →
          </button>
        </div>
      )}

      <div className="filter-bar">
        <div className="filter-pills">
          <button
            type="button"
            className={`fpill${activeTab.kind === "writing" ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "writing" })}
          >
            1. 写作 Writing
          </button>
          <button
            type="button"
            className={`fpill${activeTab.kind === "listening" ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "listening" })}
          >
            2. 听力 ({listeningAnswers.filter(Boolean).length}/25)
          </button>
          <button
            type="button"
            className={`fpill${activeTab.kind === "cloze" ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "cloze" })}
          >
            3. 选词 ({clozeFilled.filter(Boolean).length}/10)
          </button>
          <button
            type="button"
            className={`fpill${activeTab.kind === "matching" ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "matching" })}
          >
            4. 长篇 ({matchingAnswers.filter(Boolean).length}/10)
          </button>
          <button
            type="button"
            className={`fpill${activeTab.kind === "reading" && activeTab.idx === 0 ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "reading", idx: 0 })}
          >
            5a. 阅读1 ({readingAnswers[0].filter(Boolean).length}/5)
          </button>
          <button
            type="button"
            className={`fpill${activeTab.kind === "reading" && activeTab.idx === 1 ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "reading", idx: 1 })}
          >
            5b. 阅读2 ({readingAnswers[1].filter(Boolean).length}/5)
          </button>
          <button
            type="button"
            className={`fpill${activeTab.kind === "translation" ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "translation" })}
          >
            6. 翻译 Translation
          </button>
        </div>
      </div>

      {activeTab.kind === "writing" && (
        <InkCanvasSurface scopeKey={`mock:${paper.paperKey || "exam"}:writing`}>
        <div className="quiz-card">
          <div className="quiz-head">
            <h2>Part I · Writing ({paper.writing.label})</h2>
            <span className="score-chip tabular">
              {countEnglishWords(writingText)} 词
            </span>
          </div>
          <div className="prompt-box">{paper.writing.prompt}</div>
          <textarea
            className="draft-textarea"
            style={{ marginTop: 12 }}
            placeholder="在此输入六级作文..."
            value={writingText}
            onChange={(ev) => setWritingText(ev.target.value)}
          />
          {submittedRecord && paper.writing.samples[0] && (
            <div className="zh-panel" style={{ marginTop: 14 }}>
              <div className="zh-panel-title">参考范文</div>
              <p style={{ whiteSpace: "pre-line" }}>{paper.writing.samples[0].content}</p>
            </div>
          )}
        </div>
        </InkCanvasSurface>
      )}

      {activeTab.kind === "listening" && (
        <InkCanvasSurface scopeKey={`mock:${paper.paperKey || "exam"}:listening`}>
        <div>
          <div className="sticky-audio-wrap">
            <ListeningAudioPlayer
              src={paper.listening.audioUrl}
              title={`${paper.listening.title} · 听力录音`}
              cues={paper.listening.cues}
              expectedDuration={paper.listening.durationSec}
            />
          </div>
          <div className="listening-groups">
            {paper.listening.questions.map((q, qi) => {
              const chosen = listeningAnswers[qi];
              return (
                <div key={q.qNo} className="quiz-card">
                  <div className="q-stem">
                    <b>Q{q.qNo}.</b>{" "}
                    {submittedRecord && q.stem ? q.stem : `Section ${q.section} 听力题`}
                  </div>
                  <div className="q-opts">
                    {q.options.map((o) => {
                      const eKey = `l:${q.qNo}:${o.k}`;
                      const isElim = Boolean(eliminated[eKey]);
                      let cls = "opt";
                      if (!submittedRecord) {
                        if (chosen === o.k) cls += " selected";
                        if (isElim) cls += " eliminated";
                      } else {
                        if (o.k === q.answer) cls += " correct";
                        else if (chosen === o.k) cls += " wrong";
                      }
                      return (
                        <div key={o.k} className="opt-wrap">
                          <button
                            type="button"
                            className={cls}
                            disabled={Boolean(submittedRecord)}
                            onContextMenu={(ev) => {
                              if (submittedRecord) return;
                              ev.preventDefault();
                              setEliminated((prev) => ({ ...prev, [eKey]: !prev[eKey] }));
                            }}
                            onClick={() => {
                              setListeningAnswers((prev) => {
                                const next = prev.slice();
                                next[qi] = o.k;
                                return next;
                              });
                            }}
                          >
                            <span className="opt-k">{o.k}</span>
                            <span>{o.text}</span>
                          </button>
                          {!submittedRecord && (
                            <button
                              type="button"
                              className={`opt-strike-btn${isElim ? " active" : ""}`}
                              title="排除/恢复该选项（也可右键选项）"
                              onClick={() =>
                                setEliminated((prev) => ({ ...prev, [eKey]: !prev[eKey] }))
                              }
                            >
                              ×
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {submittedRecord && q.explanation && (
                    <div className="obj-explain">{q.explanation}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        </InkCanvasSurface>
      )}

      {activeTab.kind === "cloze" && (
        <InkCanvasSurface scopeKey={`mock:${paper.paperKey || "exam"}:cloze`}>
        <div className="cloze-layout">
          <div className="bank-panel">
            <div className="bank-head">
              <span className="bank-title">Section A 选词词库 (15 选 10)</span>
            </div>
            <div className="bank-chips">
              {paper.cloze.bank.map((b) => {
                const used = clozeFilled.some(
                  (w) => w && w.toLowerCase() === b.word.toLowerCase()
                );
                return (
                  <button
                    key={b.word}
                    type="button"
                    className={`chip${clozeSelWord === b.word ? " active" : ""}${
                      used ? " used" : ""
                    }`}
                    disabled={Boolean(submittedRecord)}
                    onClick={() => handleClozeWordTap(b.word)}
                  >
                    {b.key && <span className="chip-pos">{b.key}.</span>}
                    <span>{b.word}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="cloze-card">
            <div className="cloze-prose">
              {parts.map((textPart, pIdx) => (
                <span key={pIdx}>
                  {textPart}
                  {pIdx < parts.length - 1 && (
                    <span>
                      <button
                        type="button"
                        className={`blank${clozeFilled[pIdx] ? " filled" : ""}${
                          clozeFocusBlank === pIdx && !submittedRecord ? " focused" : ""
                        }${
                          submittedRecord
                            ? (clozeFilled[pIdx] || "").toLowerCase() ===
                              paper.cloze.answers[pIdx].toLowerCase()
                              ? " ok"
                              : " bad"
                            : ""
                        }`}
                        onClick={() => handleClozeBlankTap(pIdx)}
                      >
                        <span className="blank-idx tabular">{26 + pIdx}</span>
                        <span>{clozeFilled[pIdx] || "______"}</span>
                      </button>
                      {submittedRecord &&
                        (clozeFilled[pIdx] || "").toLowerCase() !==
                          paper.cloze.answers[pIdx].toLowerCase() && (
                          <span className="blank-fix">→ {paper.cloze.answers[pIdx]}</span>
                        )}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
        </InkCanvasSurface>
      )}

      {activeTab.kind === "matching" && (
        <InkCanvasSurface scopeKey={`mock:${paper.paperKey || "exam"}:matching`}>
        <div className="split-pane matching-layout">
          <div className="reading-pane matching-article-pane">
            <h2 className="matching-title">{paper.matching.title}</h2>
            <div className="matching-paras">
              {paper.matching.paragraphs.map((p) => (
                <div key={p.label} className="matching-para">
                  <span className="para-badge">{p.label}</span>
                  <p>{p.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="questions-pane">
            {paper.matching.statements.map((st, idx) => (
              <div
                key={st.qNo}
                className={`quiz-card matching-q-card${
                  submittedRecord
                    ? matchingAnswers[idx] === st.answer
                      ? " is-ok"
                      : " is-bad"
                    : ""
                }`}
              >
                <div className="q-stem">
                  <b>Q{st.qNo}.</b> {st.stem}
                </div>
                <select
                  className="matching-select"
                  value={matchingAnswers[idx] || ""}
                  disabled={Boolean(submittedRecord)}
                  onChange={(ev) => {
                    const val = ev.target.value;
                    setMatchingAnswers((prev) => {
                      const next = prev.slice();
                      next[idx] = val;
                      return next;
                    });
                  }}
                >
                  <option value="">请选择段落</option>
                  {paper.matching.paragraphs.map((p) => (
                    <option key={p.label} value={p.label}>
                      {p.label} 段
                    </option>
                  ))}
                </select>
                {submittedRecord && (
                  <div className="obj-explain">
                    正确答案：<b>{st.answer} 段</b>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        </InkCanvasSurface>
      )}

      {activeTab.kind === "reading" && (() => {
        const idx = activeTab.idx;
        const r = paper.readings[idx];
        return (
          <InkCanvasSurface scopeKey={`mock:${paper.paperKey || "exam"}:reading${idx}`}>
          <div className="split-pane">
            <div className="reading-pane">
              <div className="quiz-card">
                <h2>{r.title}</h2>
                {r.text.split("\n\n").map((para, pi) => (
                  <p key={pi} style={{ lineHeight: 1.85, marginBottom: 12 }}>
                    {para}
                  </p>
                ))}
              </div>
            </div>
            <div className="questions-pane">
              {r.questions.map((q, qi) => {
                const chosen = readingAnswers[idx][qi];
                return (
                  <div key={q.n} className="quiz-card">
                    <div className="q-stem">
                      <b>Q{q.n}.</b> {q.stem}
                    </div>
                    <div className="q-opts">
                      {q.options.map((o) => {
                        const eKey = `r:${idx}:${q.n}:${o.k}`;
                        const isElim = Boolean(eliminated[eKey]);
                        let cls = "opt";
                        if (!submittedRecord) {
                          if (chosen === o.k) cls += " selected";
                          if (isElim) cls += " eliminated";
                        } else {
                          if (o.k === q.answer) cls += " correct";
                          else if (chosen === o.k) cls += " wrong";
                        }
                        return (
                          <div key={o.k} className="opt-wrap">
                            <button
                              type="button"
                              className={cls}
                              disabled={Boolean(submittedRecord)}
                              onContextMenu={(ev) => {
                                if (submittedRecord) return;
                                ev.preventDefault();
                                setEliminated((prev) => ({ ...prev, [eKey]: !prev[eKey] }));
                              }}
                              onClick={() => {
                                setReadingAnswers((prev) => {
                                  const next: [Array<string | null>, Array<string | null>] = [
                                    prev[0].slice(),
                                    prev[1].slice(),
                                  ];
                                  next[idx][qi] = o.k;
                                  return next;
                                });
                              }}
                            >
                              <span className="opt-k">{o.k}</span>
                              <span>{o.text}</span>
                            </button>
                            {!submittedRecord && (
                              <button
                                type="button"
                                className={`opt-strike-btn${isElim ? " active" : ""}`}
                                title="排除/恢复该选项（也可右键选项）"
                                onClick={() =>
                                  setEliminated((prev) => ({ ...prev, [eKey]: !prev[eKey] }))
                                }
                              >
                                ×
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {submittedRecord && q.explanation && (
                      <div className="obj-explain">{q.explanation}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          </InkCanvasSurface>
        );
      })()}

      {activeTab.kind === "translation" && (
        <InkCanvasSurface scopeKey={`mock:${paper.paperKey || "exam"}:translation`}>
        <div className="quiz-card">
          <div className="quiz-head">
            <h2>Part IV · Translation ({paper.translation.title})</h2>
            <span className="score-chip tabular">
              {countEnglishWords(translationText)} 词
            </span>
          </div>
          <div className="prompt-box">{paper.translation.prompt}</div>
          <textarea
            className="draft-textarea"
            style={{ marginTop: 12 }}
            placeholder="在此输入你的英文段落翻译..."
            value={translationText}
            onChange={(ev) => setTranslationText(ev.target.value)}
          />
          {submittedRecord && (
            <div className="zh-panel" style={{ marginTop: 14 }}>
              <div className="zh-panel-title">参考译文</div>
              <p>{paper.translation.referenceTranslation}</p>
            </div>
          )}
        </div>
        </InkCanvasSurface>
      )}
    </section>
  );
}
