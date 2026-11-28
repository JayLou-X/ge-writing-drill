import { useCallback, useEffect, useMemo, useState } from "react";
import { CLOZES, READINGS, WRITINGS, ZONGCE } from "../data";
import type {
  ClozePassage,
  MockExamRecord,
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
  readings: ReadingPassage[];
  clozes: ClozePassage[];
  writing?: WritingTask;
}

type ExamTab =
  | { kind: "reading"; idx: number }
  | { kind: "cloze"; idx: number }
  | { kind: "writing" };

export function MockExamView({
  store,
  onCompleteMock,
  onNavigate,
}: MockExamViewProps) {
  const [paper, setPaper] = useState<ActivePaper | null>(null);
  const [activeTab, setActiveTab] = useState<ExamTab>({ kind: "reading", idx: 0 });
  const [secondsLeft, setSecondsLeft] = useState(0);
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
    const pickedReadings = randomShuffle(READINGS).slice(0, 2);
    const pickedClozes: ClozePassage[] = [];
    if (mode === "full") {
      pickedClozes.push(randomShuffle(CLOZES)[0]);
    }
    pickedClozes.push(randomShuffle(ZONGCE)[0]);
    const pickedWriting =
      mode === "full" ? randomShuffle(WRITINGS)[0] : undefined;

    const totalSec = mode === "full" ? 45 * 60 : 25 * 60;
    setPaper({
      mode,
      totalSec,
      readings: pickedReadings,
      clozes: pickedClozes,
      writing: pickedWriting,
    });
    setActiveTab({ kind: "reading", idx: 0 });
    setSecondsLeft(totalSec);
    setReadingAnswers(pickedReadings.map((r) => r.questions.map(() => null)));
    setClozeFilled(pickedClozes.map((c) => c.answers.map(() => null)));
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
      const missingR = readingAnswers.reduce(
        (acc, arr) => acc + arr.filter((v) => v === null).length,
        0
      );
      const missingC = clozeFilled.reduce(
        (acc, arr) => acc + arr.filter((v) => v === null).length,
        0
      );
      if (!force && (missingR > 0 || missingC > 0)) {
        const ok = window.confirm(
          `仍有 ${missingR} 道阅读题和 ${missingC} 个填空题未作答，确定提前交卷吗？`
        );
        if (!ok) return;
      }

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

      const objScore =
        readingResults.reduce((a, b) => a + b.score, 0) +
        clozeResults.reduce((a, b) => a + b.score, 0);
      const objTotal =
        readingResults.reduce((a, b) => a + b.passage.questions.length, 0) +
        clozeResults.reduce((a, b) => a + b.passage.answers.length, 0);
      const durationSec = Math.max(1, paper.totalSec - secondsLeft);

      const detailsParts = [
        ...readingResults.map((x) => `P${x.passage.no}: ${x.score}/${x.passage.questions.length}`),
        ...clozeResults.map(
          (x) => `${x.passage.label || `Unit ${x.passage.no}`}: ${x.score}/${x.passage.answers.length}`
        ),
      ];

      const record: MockExamRecord = {
        id: `mock-${Date.now()}`,
        mode: paper.mode,
        score: objScore,
        total: objTotal,
        durationSec,
        completedAt: Date.now(),
        details: detailsParts.join(" · "),
      };

      onCompleteMock({
        mode: paper.mode,
        durationSec,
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
      onCompleteMock,
      paper,
      readingAnswers,
      secondsLeft,
      submittedRecord,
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

  if (!paper) {
    const history = store.mockHistory || [];
    return (
      <section>
        <div className="hero">
          <div>
            <div className="hero-eyebrow">Timed Simulation</div>
            <h1>模拟考场 · 随机组卷实战</h1>
            <p className="hero-desc">
              从完整题库随机抽取阅读理解、选词填空与作文真题组成仿真考卷。交卷后自动批改客观题、同步错题本并保存作文草稿。
            </p>
          </div>
        </div>

        <div className="mock-preset-grid">
          <div className="quiz-card">
            <span className="tag-badge">45 分钟全真套卷</span>
            <h3 style={{ margin: "12px 0 6px" }}>期末全真模拟考试</h3>
            <p className="hero-desc" style={{ marginBottom: 16 }}>
              随机抽取 2 篇阅读理解（10 题）+ 1 单元教材填空 + 1 篇六级综测填空 + 1 道写作题。适合考前完整模拟时间分配。
            </p>
            <button
              type="button"
              className="btn primary"
              onClick={() => startExam("full")}
            >
              开始全真模拟（45:00） →
            </button>
          </div>

          <div className="quiz-card">
            <span className="tag-badge">25 分钟高频冲刺</span>
            <h3 style={{ margin: "12px 0 6px" }}>客观题快刷冲刺</h3>
            <p className="hero-desc" style={{ marginBottom: 16 }}>
              随机抽取 2 篇阅读理解（10 题）+ 1 篇六级综测选词填空（10 空），共 20 个客观得分点，快速检验阅读速度与选词准确率。
            </p>
            <button
              type="button"
              className="btn"
              onClick={() => startExam("sprint")}
            >
              开始客观题冲刺（25:00） →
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
                    <b>{h.mode === "full" ? "期末全真模拟" : "客观题快刷"}</b>
                    <div className="practice-meta">{h.details}</div>
                  </div>
                  <div className="tabular">
                    <b>
                      {h.score}/{h.total}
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
    return (
      <section>
        <div className="quiz-card">
          <div className="hero-eyebrow">Exam Report</div>
          <h1 style={{ margin: "0 0 8px" }}>
            模考成绩：{submittedRecord.score} / {submittedRecord.total}（
            {pct(submittedRecord.score, submittedRecord.total)}%）
          </h1>
          <p className="hero-desc" style={{ marginBottom: 16 }}>
            用时 {formatDuration(submittedRecord.durationSec)} · 错题已自动收录至错题本
            {paper.writing && writingText.trim()
              ? " · 写作草稿已同步保存"
              : ""}
            。
          </p>

          <div className="bank-summary-grid">
            {paper.readings.map((r, rIdx) => {
              const got = r.questions.filter(
                (q, qi) => readingAnswers[rIdx][qi] === q.answer
              ).length;
              return (
                <div key={r.no} className="summary-tile">
                  <div className="summary-tile-label">阅读 {r.title}</div>
                  <div className="summary-tile-val tabular">
                    {got} / {r.questions.length}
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
            {paper.clozes.map((c, cIdx) => {
              const got = c.answers.filter(
                (a, i) =>
                  (clozeFilled[cIdx][i] || "").toLowerCase() === a.toLowerCase()
              ).length;
              return (
                <div key={c.no} className="summary-tile">
                  <div className="summary-tile-label">
                    {c.label || `Unit ${c.no}`}
                  </div>
                  <div className="summary-tile-val tabular">
                    {got} / {c.answers.length}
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
            {paper.writing && (
              <div className="summary-tile">
                <div className="summary-tile-label">{paper.writing.label}</div>
                <div className="summary-tile-val tabular">
                  {countEnglishWords(writingText)} 词
                </div>
                <button
                  type="button"
                  className="btn small ghost"
                  onClick={() => onNavigate(`#/writing/${paper.writing!.id}`)}
                >
                  对照范文 →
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

  return (
    <section>
      <div className="mock-bar">
        <div className="filter-pills">
          {paper.readings.map((r, rIdx) => {
            const done = readingAnswers[rIdx].filter(Boolean).length;
            const active =
              activeTab.kind === "reading" && activeTab.idx === rIdx;
            return (
              <button
                key={`tr-${r.no}`}
                type="button"
                className={`fpill tabular${active ? " active" : ""}`}
                onClick={() => setActiveTab({ kind: "reading", idx: rIdx })}
              >
                阅读 {rIdx + 1} ({done}/{r.questions.length})
              </button>
            );
          })}
          {paper.clozes.map((c, cIdx) => {
            const done = clozeFilled[cIdx].filter(Boolean).length;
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
                {c.label || `Unit ${c.no}`} ({done}/{c.answers.length})
              </button>
            );
          })}
          {paper.writing && (
            <button
              type="button"
              className={`fpill tabular${
                activeTab.kind === "writing" ? " active" : ""
              }`}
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

      {activeTab.kind === "reading" && (() => {
        const rIdx = activeTab.idx;
        const r = paper.readings[rIdx];
        return (
          <div className="study-grid">
            <article className="passage-card">
              <div className="card-toolbar">
                <span className="tag-badge">
                  第 {rIdx + 1} 篇 · {r.title}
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
                <h2>Questions</h2>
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
                  {c.label || c.title} 词库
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
                {paper.writing.label} · {paper.writing.cnTitle}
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
