import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ALL_CLOZES,
  MATCHING_QUESTIONS,
  READINGS,
  TERM_QUESTIONS,
  TF_QUESTIONS,
  WRITINGS,
} from "../data";
import type {
  ClozePassage,
  MockExamRecord,
  ObjectiveQuestion,
  ReadingPassage,
  StudyStore,
  WritingTask,
} from "../types/quiz";
import {
  countEnglishWords,
  formatDuration,
  pct,
  randomShuffle,
  seededShuffle,
} from "../lib/storage";
import { ClockIcon } from "./Icons";

interface MockExamViewProps {
  store: StudyStore;
  onCompleteMock: (params: {
    mode: "full" | "sprint";
    durationSec: number;
    tfResults: Array<{
      question: ObjectiveQuestion;
      chosen: number | null;
      correct: boolean;
    }>;
    termResults: Array<{
      question: ObjectiveQuestion;
      chosen: number | null;
      correct: boolean;
    }>;
    matchingResults: Array<{
      question: ObjectiveQuestion;
      chosen: number | null;
      correct: boolean;
    }>;
    readingResults: Array<{
      passage: ReadingPassage;
      answers: string[];
      score: number;
    }>;
    clozeResults: Array<{
      passage: ClozePassage;
      filled: string[];
      score: number;
    }>;
    writingDraft?: { taskId: string; text: string };
    record: MockExamRecord;
  }) => void;
  onNavigate: (hash: string) => void;
}

interface ActivePaper {
  mode: "full" | "sprint";
  totalSec: number;
  tf: ObjectiveQuestion[];
  terms: ObjectiveQuestion[];
  matching: ObjectiveQuestion[];
  readings: ReadingPassage[];
  clozes: ClozePassage[];
  writing?: WritingTask;
}

type ExamTab =
  | { kind: "tf" }
  | { kind: "cloze"; idx: number }
  | { kind: "terms" }
  | { kind: "matching" }
  | { kind: "reading"; idx: number }
  | { kind: "writing" };

function shuffleObjectiveQuestion(q: ObjectiveQuestion): ObjectiveQuestion {
  if (q.mode === "tf") return q;
  const indices = q.options.map((_, i) => i);
  const perm = randomShuffle(indices);
  const options = perm.map((idx) => q.options[idx]);
  const optionZh = perm.map(
    (idx) => (q.optionZh && q.optionZh[idx]) || q.options[idx]
  );
  const answer = perm.indexOf(q.answer);
  return {
    ...q,
    options,
    optionZh,
    answer: answer >= 0 ? answer : q.answer,
  };
}

export function MockExamView({
  store,
  onCompleteMock,
  onNavigate,
}: MockExamViewProps) {
  const [paper, setPaper] = useState<ActivePaper | null>(null);
  const [activeTab, setActiveTab] = useState<ExamTab>({ kind: "tf" });
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [tfAnswers, setTfAnswers] = useState<Array<number | null>>([]);
  const [termAnswers, setTermAnswers] = useState<Array<number | null>>([]);
  const [matchingAnswers, setMatchingAnswers] = useState<Array<number | null>>([]);
  const [readingAnswers, setReadingAnswers] = useState<Array<Array<string | null>>>(
    []
  );
  const [clozeFilled, setClozeFilled] = useState<Array<Array<string | null>>>([]);
  const [clozeFocusBlank, setClozeFocusBlank] = useState<number | null>(null);
  const [clozeSelWord, setClozeSelWord] = useState<string | null>(null);
  const [writingText, setWritingText] = useState("");
  const [submittedRecord, setSubmittedRecord] = useState<MockExamRecord | null>(
    null
  );

  const startExam = (mode: "full" | "sprint") => {
    const isFull = mode === "full";
    const pickedTf = randomShuffle(TF_QUESTIONS).slice(0, isFull ? 10 : 5);
    const pickedCloze = randomShuffle(ALL_CLOZES).slice(0, 1);
    const pickedTerms = randomShuffle(TERM_QUESTIONS)
      .slice(0, isFull ? 10 : 5)
      .map(shuffleObjectiveQuestion);
    const pickedMatching = randomShuffle(MATCHING_QUESTIONS)
      .slice(0, isFull ? 5 : 3)
      .map(shuffleObjectiveQuestion);
    const pickedReadings = randomShuffle(READINGS).slice(0, 1);
    const pickedWriting = isFull ? randomShuffle(WRITINGS)[0] : undefined;

    const totalSec = isFull ? 70 * 60 : 25 * 60;
    setPaper({
      mode,
      totalSec,
      tf: pickedTf,
      terms: pickedTerms,
      matching: pickedMatching,
      readings: pickedReadings,
      clozes: pickedCloze,
      writing: pickedWriting,
    });
    setActiveTab({ kind: "tf" });
    setSecondsLeft(totalSec);
    setTfAnswers(pickedTf.map(() => null));
    setTermAnswers(pickedTerms.map(() => null));
    setMatchingAnswers(pickedMatching.map(() => null));
    setReadingAnswers(pickedReadings.map((r) => r.questions.map(() => null)));
    setClozeFilled(pickedCloze.map((c) => c.answers.map(() => null)));
    setClozeFocusBlank(null);
    setClozeSelWord(null);
    setWritingText(
      pickedWriting ? store.drafts?.[pickedWriting.id]?.text || "" : ""
    );
    setSubmittedRecord(null);
  };

  const finishExam = useCallback(
    (force = false) => {
      if (!paper || submittedRecord) return;
      const missingTf = tfAnswers.filter((v) => v === null).length;
      const missingTerms = termAnswers.filter((v) => v === null).length;
      const missingMatch = matchingAnswers.filter((v) => v === null).length;
      const missingR = readingAnswers.reduce(
        (acc, arr) => acc + arr.filter((v) => v === null).length,
        0
      );
      const missingC = clozeFilled.reduce(
        (acc, arr) => acc + arr.filter((v) => v === null).length,
        0
      );
      const missingTotal =
        missingTf + missingTerms + missingMatch + missingR + missingC;
      if (!force && missingTotal > 0) {
        const ok = window.confirm(
          `仍有 ${missingTotal} 个客观小题/空格未作答（判断${missingTf}·词${missingC}·术语${missingTerms}·搭配${missingMatch}·阅读${missingR}），确定提前交卷吗？`
        );
        if (!ok) return;
      }

      const tfResults = paper.tf.map((q, i) => ({
        question: q,
        chosen: tfAnswers[i] ?? null,
        correct: tfAnswers[i] === q.answer,
      }));
      const termResults = paper.terms.map((q, i) => ({
        question: q,
        chosen: termAnswers[i] ?? null,
        correct: termAnswers[i] === q.answer,
      }));
      const matchingResults = paper.matching.map((q, i) => ({
        question: q,
        chosen: matchingAnswers[i] ?? null,
        correct: matchingAnswers[i] === q.answer,
      }));
      const readingResults = paper.readings.map((r, rIdx) => {
        const ans = (readingAnswers[rIdx] || []).map((v) => v || "");
        const score = r.questions.filter((q, qi) => ans[qi] === q.answer).length;
        return { passage: r, answers: ans, score };
      });
      const clozeResults = paper.clozes.map((c, cIdx) => {
        const filled = (clozeFilled[cIdx] || []).map((v) => v || "");
        const score = c.answers.filter(
          (a, i) => filled[i].toLowerCase() === a.toLowerCase()
        ).length;
        return { passage: c, filled, score };
      });

      const tfCorrect = tfResults.filter((x) => x.correct).length;
      const termCorrect = termResults.filter((x) => x.correct).length;
      const matchCorrect = matchingResults.filter((x) => x.correct).length;
      const rCorrect = readingResults.reduce((a, b) => a + b.score, 0);
      const cCorrect = clozeResults.reduce((a, b) => a + b.score, 0);

      // Each objective item is worth 2 points (total 80 in 70-min full exam, 56 in sprint)
      const objPoints =
        (tfCorrect + termCorrect + matchCorrect + rCorrect + cCorrect) * 2;
      const objTotalPoints =
        (paper.tf.length +
          paper.terms.length +
          paper.matching.length +
          readingResults.reduce((a, b) => a + b.passage.questions.length, 0) +
          clozeResults.reduce((a, b) => a + b.passage.answers.length, 0)) *
        2;
      const durationSec = Math.max(1, paper.totalSec - secondsLeft);

      const detailsParts = [
        `判断 ${tfCorrect}/${paper.tf.length}`,
        `完型 ${cCorrect}/${clozeResults.reduce((a, b) => a + b.passage.answers.length, 0)}`,
        `术语 ${termCorrect}/${paper.terms.length}`,
        `搭配 ${matchCorrect}/${paper.matching.length}`,
        `阅读 ${rCorrect}/${readingResults.reduce((a, b) => a + b.passage.questions.length, 0)}`,
      ];

      const record: MockExamRecord = {
        id: `mock-${Date.now()}`,
        mode: paper.mode,
        score: objPoints,
        total: objTotalPoints,
        durationSec,
        completedAt: Date.now(),
        details: detailsParts.join(" · "),
      };

      onCompleteMock({
        mode: paper.mode,
        durationSec,
        tfResults,
        termResults,
        matchingResults,
        readingResults,
        clozeResults,
        writingDraft:
          paper.writing && writingText.trim()
            ? { taskId: paper.writing.id, text: writingText }
            : undefined,
        record,
      });
      setSubmittedRecord(record);
    },
    [
      clozeFilled,
      matchingAnswers,
      onCompleteMock,
      paper,
      readingAnswers,
      secondsLeft,
      submittedRecord,
      termAnswers,
      tfAnswers,
      writingText,
    ]
  );

  useEffect(() => {
    if (!paper || submittedRecord) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [paper, submittedRecord]);

  useEffect(() => {
    if (paper && !submittedRecord && secondsLeft === 0) {
      finishExam(true);
    }
  }, [finishExam, paper, secondsLeft, submittedRecord]);

  const shuffledBanks = useMemo(() => {
    if (!paper) return [];
    return paper.clozes.map((c) => seededShuffle(c.bank, c.no * 17 + 5));
  }, [paper]);

  const letters = ["A", "B", "C", "D"];

  if (!paper) {
    const history = store.mockHistory || [];
    return (
      <section>
        <div className="hero">
          <div>
            <div className="hero-eyebrow">Timed 6-Section Exam</div>
            <h1>模拟考场 · 六大题型全真组卷</h1>
            <p className="hero-desc">
              完整对标《实用工程英语写作》70 分钟期末考纲：正误判断、完型填空、名词解释、句意搭配、阅读理解与写作。交卷自动批改客观题（80 分）并收集错题。
            </p>
          </div>
        </div>

        <div className="mock-preset-grid">
          <div className="quiz-card">
            <span className="tag-badge">70 分钟完整考纲套卷</span>
            <h3 style={{ margin: "12px 0 6px" }}>70 分钟六大题型全真模拟</h3>
            <p className="hero-desc" style={{ marginBottom: 16 }}>
              正误判断 10 题 (20分) + 完型填空 1 篇 10 空 (20分) + 名词解释 10 题 (20分) + 句意搭配 5 题 (10分) + 阅读理解 1 篇 5 题 (10分) + 写作 1 题 (20分，提交对照范文)。
            </p>
            <button
              type="button"
              className="btn primary"
              onClick={() => startExam("full")}
            >
              开始 70 分钟全真模拟 →
            </button>
          </div>

          <div className="quiz-card">
            <span className="tag-badge">25 分钟客观题快刷</span>
            <h3 style={{ margin: "12px 0 6px" }}>客观五大题型高频冲刺</h3>
            <p className="hero-desc" style={{ marginBottom: 16 }}>
              正误判断 5 题 + 名词解释 5 题 + 句意搭配 3 题 + 完型填空 1 篇 (10空) + 阅读理解 1 篇 (5题)，共 28 个得分点（56 分），快速查漏补缺。
            </p>
            <button
              type="button"
              className="btn"
              onClick={() => startExam("sprint")}
            >
              开始 25 分钟客观冲刺 →
            </button>
          </div>
        </div>

        {history.length > 0 && (
          <div className="quiz-card" style={{ marginTop: 18 }}>
            <div className="quiz-head">
              <h2>近期模考记录</h2>
              <span className="practice-meta tabular">最近 {history.length} 次</span>
            </div>
            <div className="vocab-list">
              {history.map((h) => (
                <div key={h.id} className="vocab-row">
                  <div>
                    <b>{h.mode === "full" ? "70 分钟全真模拟" : "25 分钟客观冲刺"}</b>
                    <div className="practice-meta">{h.details}</div>
                  </div>
                  <div className="tabular">
                    <b>
                      {h.score}/{h.total} 分
                    </b>{" "}
                    ({pct(h.score, h.total)}%)
                  </div>
                  <div className="practice-meta tabular">
                    用时 {formatDuration(h.durationSec)}
                  </div>
                  <div className="practice-meta tabular">
                    {new Date(h.completedAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  if (submittedRecord) {
    const tfGot = paper.tf.filter((q, i) => tfAnswers[i] === q.answer).length;
    const termGot = paper.terms.filter((q, i) => termAnswers[i] === q.answer).length;
    const matchGot = paper.matching.filter((q, i) => matchingAnswers[i] === q.answer).length;

    return (
      <section>
        <div className="quiz-card">
          <div className="hero-eyebrow">Exam Report</div>
          <h1 style={{ margin: "0 0 8px" }}>
            客观题得分：{submittedRecord.score} / {submittedRecord.total} 分（
            {pct(submittedRecord.score, submittedRecord.total)}%）
          </h1>
          <p className="hero-desc" style={{ marginBottom: 16 }}>
            用时 {formatDuration(submittedRecord.durationSec)} · 错题已自动收录至错题本
            {paper.writing ? " · 写作题可点击下方按钮对照参考范文与译文" : ""}。
          </p>

          <div className="bank-summary-grid">
            <div className="summary-tile">
              <div className="summary-tile-label">正误判断</div>
              <div className="summary-tile-val tabular">
                {tfGot * 2} / {paper.tf.length * 2} 分
              </div>
              <button
                type="button"
                className="btn small ghost"
                onClick={() => onNavigate("#/drill/tf")}
              >
                去专项复习 →
              </button>
            </div>

            {paper.clozes.map((c, cIdx) => {
              const got = c.answers.filter(
                (a, i) =>
                  (clozeFilled[cIdx][i] || "").toLowerCase() === a.toLowerCase()
              ).length;
              return (
                <div key={c.no} className="summary-tile">
                  <div className="summary-tile-label">
                    完型 · {c.cn || c.title}
                  </div>
                  <div className="summary-tile-val tabular">
                    {got * 2} / {c.answers.length * 2} 分
                  </div>
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() => onNavigate(`#/cloze/${c.no}`)}
                  >
                    复盘本篇 →
                  </button>
                </div>
              );
            })}

            <div className="summary-tile">
              <div className="summary-tile-label">名词解释</div>
              <div className="summary-tile-val tabular">
                {termGot * 2} / {paper.terms.length * 2} 分
              </div>
              <button
                type="button"
                className="btn small ghost"
                onClick={() => onNavigate("#/drill/terms")}
              >
                去专项复习 →
              </button>
            </div>

            <div className="summary-tile">
              <div className="summary-tile-label">句意搭配</div>
              <div className="summary-tile-val tabular">
                {matchGot * 2} / {paper.matching.length * 2} 分
              </div>
              <button
                type="button"
                className="btn small ghost"
                onClick={() => onNavigate("#/drill/matching")}
              >
                去专项复习 →
              </button>
            </div>

            {paper.readings.map((r, rIdx) => {
              const got = r.questions.filter(
                (q, qi) => readingAnswers[rIdx][qi] === q.answer
              ).length;
              return (
                <div key={r.no} className="summary-tile">
                  <div className="summary-tile-label">阅读 · {r.title}</div>
                  <div className="summary-tile-val tabular">
                    {got * 2} / {r.questions.length * 2} 分
                  </div>
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() => onNavigate(`#/read/${r.no}`)}
                  >
                    精读复盘 →
                  </button>
                </div>
              );
            })}

            {paper.writing && (
              <div className="summary-tile">
                <div className="summary-tile-label">写作 · {paper.writing.cnTitle}</div>
                <div className="summary-tile-val tabular">
                  {countEnglishWords(writingText)} 词（自评 20 分）
                </div>
                <button
                  type="button"
                  className="btn small ghost"
                  onClick={() => onNavigate(`#/writing/${paper.writing!.id}`)}
                >
                  对照范文与译文 →
                </button>
              </div>
            )}
          </div>

          <div className="quiz-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => startExam(paper.mode)}
            >
              再组一套新卷
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onNavigate("#/wrong")}
            >
              查看错题本
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => setPaper(null)}
            >
              返回模考首页
            </button>
          </div>
        </div>
      </section>
    );
  }

  const renderObjectiveSection = (
    items: ObjectiveQuestion[],
    chosenList: Array<number | null>,
    setChosenList: React.Dispatch<React.SetStateAction<Array<number | null>>>,
    title: string
  ) => (
    <div className="obj-list">
      <div className="quiz-card">
        <div className="quiz-head">
          <h2>{title}</h2>
          <span className="score-chip tabular">
            已答 {chosenList.filter((v) => v !== null).length} / {items.length}（每题 2 分）
          </span>
        </div>
      </div>
      {items.map((q, qi) => (
        <div key={q.id} className="quiz-card obj-card">
          <div className="obj-head">
            <div className="pcard-index">
              <span className="pcard-num tabular">
                {String(qi + 1).padStart(2, "0")}
              </span>
              <span className="tag-badge">
                Unit {q.unitNumber} · {q.topic}
              </span>
            </div>
          </div>
          <div className="obj-prompt">{q.prompt}</div>
          <div
            className={`q-opts${
              q.mode === "tf" ? " obj-opts-two" : " obj-opts-grid"
            }`}
          >
            {q.options.map((opt, oi) => (
              <button
                key={oi}
                type="button"
                className={`opt${chosenList[qi] === oi ? " selected" : ""}`}
                onClick={() =>
                  setChosenList((prev) =>
                    prev.map((v, idx) => (idx === qi ? oi : v))
                  )
                }
              >
                <span className="opt-k">{letters[oi] || oi + 1}</span>
                <span>{opt}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <section>
      <div className="mock-bar">
        <div className="filter-pills">
          <button
            type="button"
            className={`fpill tabular${activeTab.kind === "tf" ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "tf" })}
          >
            正误判断 ({tfAnswers.filter((v) => v !== null).length}/{paper.tf.length})
          </button>
          {paper.clozes.map((c, cIdx) => {
            const done = (clozeFilled[cIdx] || []).filter(Boolean).length;
            const active = activeTab.kind === "cloze" && activeTab.idx === cIdx;
            return (
              <button
                key={`tc-${c.no}`}
                type="button"
                className={`fpill tabular${active ? " active" : ""}`}
                onClick={() => {
                  setActiveTab({ kind: "cloze", idx: cIdx });
                  setClozeFocusBlank(null);
                  setClozeSelWord(null);
                }}
              >
                完型填空 ({done}/{c.answers.length})
              </button>
            );
          })}
          <button
            type="button"
            className={`fpill tabular${activeTab.kind === "terms" ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "terms" })}
          >
            名词解释 ({termAnswers.filter((v) => v !== null).length}/{paper.terms.length})
          </button>
          <button
            type="button"
            className={`fpill tabular${activeTab.kind === "matching" ? " active" : ""}`}
            onClick={() => setActiveTab({ kind: "matching" })}
          >
            句意搭配 ({matchingAnswers.filter((v) => v !== null).length}/{paper.matching.length})
          </button>
          {paper.readings.map((r, rIdx) => {
            const done = (readingAnswers[rIdx] || []).filter(Boolean).length;
            const active = activeTab.kind === "reading" && activeTab.idx === rIdx;
            return (
              <button
                key={`tr-${r.no}`}
                type="button"
                className={`fpill tabular${active ? " active" : ""}`}
                onClick={() => setActiveTab({ kind: "reading", idx: rIdx })}
              >
                阅读理解 ({done}/{r.questions.length})
              </button>
            );
          })}
          {paper.writing && (
            <button
              type="button"
              className={`fpill tabular${activeTab.kind === "writing" ? " active" : ""}`}
              onClick={() => setActiveTab({ kind: "writing" })}
            >
              写作 ({countEnglishWords(writingText)} 词)
            </button>
          )}
        </div>

        <div className="practice-right">
          <span
            className={`timer-pill tabular${
              secondsLeft < 300 ? " timer-warn" : ""
            }`}
          >
            <ClockIcon />
            <span className="mono">{formatDuration(secondsLeft)}</span>
          </span>
          <button
            type="button"
            className="btn primary small"
            onClick={() => finishExam(false)}
          >
            交卷阅卷
          </button>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => {
              if (window.confirm("确定放弃本次模拟考试吗？")) setPaper(null);
            }}
          >
            退出
          </button>
        </div>
      </div>

      {activeTab.kind === "tf" &&
        renderObjectiveSection(
          paper.tf,
          tfAnswers,
          setTfAnswers,
          "第一部分 · 正误判断 (True / False)"
        )}

      {activeTab.kind === "terms" &&
        renderObjectiveSection(
          paper.terms,
          termAnswers,
          setTermAnswers,
          "第三部分 · 名词解释 (Term Definition)"
        )}

      {activeTab.kind === "matching" &&
        renderObjectiveSection(
          paper.matching,
          matchingAnswers,
          setMatchingAnswers,
          "第四部分 · 句意搭配 (Sentence Matching)"
        )}

      {activeTab.kind === "reading" && (() => {
        const rIdx = activeTab.idx;
        const r = paper.readings[rIdx];
        return (
          <div className="study-grid">
            <article className="passage-card">
              <div className="card-toolbar">
                <span className="tag-badge">
                  第 {r.no} 篇 · {r.title}
                </span>
              </div>
              <div className="passage-body">
                {r.text.split("\n\n").map((p, pi) => (
                  <div key={pi} className="para-row">
                    <span className="para-tag tabular">P{pi + 1}</span>
                    <p className="para-text">{p}</p>
                  </div>
                ))}
              </div>
            </article>
            <div className="quiz-card">
              <div className="quiz-head">
                <h2>第五部分 · 阅读理解 Questions</h2>
              </div>
              {r.questions.map((q, qi) => (
                <div key={q.n} className="q-block">
                  <div className="q-stem">
                    <span className="q-no tabular">{q.n}</span>
                    <span>{q.stem}</span>
                  </div>
                  <div className="q-opts">
                    {q.options.map((o) => (
                      <button
                        key={o.k}
                        type="button"
                        className={`opt${
                          readingAnswers[rIdx][qi] === o.k ? " selected" : ""
                        }`}
                        onClick={() =>
                          setReadingAnswers((prev) =>
                            prev.map((row, i) =>
                              i === rIdx
                                ? row.map((v, j) => (j === qi ? o.k : v))
                                : row
                            )
                          )
                        }
                      >
                        <span className="opt-k">{o.k}</span>
                        <span>{o.text}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {activeTab.kind === "cloze" && (() => {
        const cIdx = activeTab.idx;
        const c = paper.clozes[cIdx];
        const bank = shuffledBanks[cIdx] || c.bank;
        const curFilled = clozeFilled[cIdx] || [];
        const parts = c.text.split("___");
        return (
          <div className="cloze-layout">
            <div className="bank-panel">
              <div className="bank-head">
                <span className="bank-title">
                  第二部分 · {c.cn || c.title} 词库
                </span>
                <span className="bank-progress tabular">
                  已填 {curFilled.filter(Boolean).length} / {c.answers.length}
                </span>
              </div>
              <div className="bank-chips">
                {bank.map((b) => {
                  const usedCount = curFilled.filter(
                    (w) => w && w.toLowerCase() === b.word.toLowerCase()
                  ).length;
                  return (
                    <button
                      key={b.word}
                      type="button"
                      className={`chip${
                        clozeSelWord === b.word ? " active" : ""
                      }${usedCount > 0 ? " used" : ""}`}
                      onClick={() => {
                        if (clozeFocusBlank !== null) {
                          setClozeFilled((prev) =>
                            prev.map((row, idx) => {
                              if (idx !== cIdx) return row;
                              const next = row.slice();
                              next[clozeFocusBlank] = b.word;
                              const nextEmpty = next.findIndex((v) => !v);
                              setClozeFocusBlank(
                                nextEmpty >= 0 ? nextEmpty : null
                              );
                              return next;
                            })
                          );
                          setClozeSelWord(null);
                        } else {
                          setClozeSelWord((w) =>
                            w === b.word ? null : b.word
                          );
                        }
                      }}
                    >
                      <span>{b.word}</span>
                      {usedCount > 0 && (
                        <span className="chip-use tabular">×{usedCount}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cloze-card">
              <div className="cloze-prose">
                {parts
                  .map((part, pIdx) => ({ part, pIdx }))
                  .reduce<Array<Array<{ text?: string; blank?: number }>>>(
                    (acc, { part, pIdx }) => {
                      part.split("\n").forEach((chunk, k) => {
                        if (k > 0) acc.push([]);
                        if (chunk) acc[acc.length - 1].push({ text: chunk });
                      });
                      if (pIdx < parts.length - 1) {
                        acc[acc.length - 1].push({ blank: pIdx });
                      }
                      return acc;
                    },
                    [[]]
                  )
                  .filter((p) => p.length > 0)
                  .map((tokens, pi) => (
                    <p key={pi}>
                      {tokens.map((tok, ti) => {
                        if (tok.text !== undefined) {
                          return <span key={ti}>{tok.text}</span>;
                        }
                        const bi = tok.blank!;
                        const val = curFilled[bi];
                        return (
                          <button
                            key={`b-${bi}`}
                            type="button"
                            className={`blank${val ? " filled" : ""}${
                              clozeFocusBlank === bi ? " focused" : ""
                            }`}
                            onClick={() => {
                              if (clozeSelWord) {
                                setClozeFilled((prev) =>
                                  prev.map((row, idx) =>
                                    idx === cIdx
                                      ? row.map((v, j) =>
                                          j === bi ? clozeSelWord : v
                                        )
                                      : row
                                  )
                                );
                                setClozeSelWord(null);
                                setClozeFocusBlank(null);
                              } else if (val) {
                                setClozeFilled((prev) =>
                                  prev.map((row, idx) =>
                                    idx === cIdx
                                      ? row.map((v, j) => (j === bi ? null : v))
                                      : row
                                  )
                                );
                                setClozeFocusBlank(bi);
                              } else {
                                setClozeFocusBlank(
                                  clozeFocusBlank === bi ? null : bi
                                );
                              }
                            }}
                          >
                            <span className="blank-idx tabular">{bi + 1}</span>
                            <span>{val || "______"}</span>
                          </button>
                        );
                      })}
                    </p>
                  ))}
              </div>
            </div>
          </div>
        );
      })()}

      {activeTab.kind === "writing" && paper.writing && (
        <div className="writing-grid">
          <div className="quiz-card">
            <div className="quiz-head">
              <h2>
                第六部分 · {paper.writing.label} · {paper.writing.cnTitle}
              </h2>
              {paper.writing.minWords && paper.writing.maxWords && (
                <span className="tag-badge tabular">
                  {paper.writing.minWords}–{paper.writing.maxWords} 词
                </span>
              )}
            </div>
            <div className="prompt-box">
              {paper.writing.prompt.split("\n\n").map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>
          <div className="quiz-card">
            <div className="quiz-head">
              <h2>考场作文作答区</h2>
              <span className="score-chip tabular">
                {countEnglishWords(writingText)} 词
              </span>
            </div>
            <textarea
              className="draft-textarea"
              placeholder="在此撰写英文作文，交卷后自动保存草稿并可对照范文…"
              value={writingText}
              onChange={(ev) => setWritingText(ev.target.value)}
            />
          </div>
        </div>
      )}
    </section>
  );
}
