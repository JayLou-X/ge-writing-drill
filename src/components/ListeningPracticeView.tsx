import { useEffect, useMemo, useState } from "react";
import type { ListeningExam, StudyStore } from "../types/quiz";
import { pct } from "../lib/storage";
import { InkCanvasSurface } from "./InkCanvasSurface";
import { ListeningAudioPlayer } from "./ListeningAudioPlayer";

interface ListeningPracticeViewProps {
  exam: ListeningExam;
  prevExam?: ListeningExam;
  nextExam?: ListeningExam;
  store: StudyStore;
  onSubmitListening: (
    examId: string,
    answers: string[],
    score: number
  ) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
  embedded?: boolean;
}

type SectionTab = "ALL" | "A" | "B" | "C";

export function ListeningPracticeView({
  exam,
  prevExam,
  nextExam,
  store,
  onSubmitListening,
  onNavigate,
  onToast,
  embedded = false,
}: ListeningPracticeViewProps) {
  const [answers, setAnswers] = useState<Array<string | null>>(() =>
    exam.questions.map(() => null)
  );
  const [submitted, setSubmitted] = useState(false);
  const [sectionTab, setSectionTab] = useState<SectionTab>("ALL");
  const [showTranscript, setShowTranscript] = useState(false);
  const [showStem, setShowStem] = useState(false);
  const [eliminated, setEliminated] = useState<Record<string, boolean>>({});
  const [seekTrigger, setSeekTrigger] = useState<{
    time: number;
    seq: number;
  } | null>(null);

  useEffect(() => {
    setAnswers(exam.questions.map(() => null));
    setSubmitted(false);
    setSectionTab("ALL");
    setShowTranscript(false);
    setShowStem(false);
    setEliminated({});
    setSeekTrigger(null);
  }, [exam.id, exam.questions]);

  const answeredCount = answers.filter(Boolean).length;
  const score = useMemo(
    () =>
      exam.questions.filter((q, idx) => answers[idx] === q.answer).length,
    [answers, exam.questions]
  );

  const visibleGroups = useMemo(() => {
    if (sectionTab === "ALL") return exam.groups;
    return exam.groups.filter((g) => g.section === sectionTab);
  }, [exam.groups, sectionTab]);

  const handleSelect = (qIdx: number, letter: string) => {
    if (submitted) return;
    setAnswers((prev) => {
      const next = prev.slice();
      next[qIdx] = letter;
      return next;
    });
  };

  const handleSubmit = () => {
    const clean = answers.map((a) => a || "");
    const finalScore = exam.questions.filter(
      (q, i) => clean[i] === q.answer
    ).length;
    setSubmitted(true);
    setShowTranscript(true);
    setShowStem(true);
    onSubmitListening(exam.id, clean, finalScore);
    onToast(`听力批改完成：${finalScore}/${exam.questions.length} 题正确`);
  };

  const handleReset = () => {
    setAnswers(exam.questions.map(() => null));
    setSubmitted(false);
    setShowTranscript(false);
    setShowStem(false);
  };

  const prevScore = store.listening[exam.id];

  return (
    <section>
      {!embedded && (
      <div className="practice-top">
        <button
          type="button"
          className="btn small"
          onClick={() => onNavigate("#/listening")}
        >
          ← 返回听力列表
        </button>

        <div className="practice-head-meta">
          <span className="tag-badge">{exam.title} · Part II Listening</span>
          {prevScore && (
            <span className="practice-meta tabular">
              历史最高 {prevScore.best}/{prevScore.total}
            </span>
          )}
        </div>

        <div className="toolbar-right">
          {prevExam && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/listening/${prevExam.id}`)}
            >
              上一套
            </button>
          )}
          {nextExam && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/listening/${nextExam.id}`)}
            >
              下一套
            </button>
          )}
        </div>
      </div>
      )}

      <div className="sticky-audio-wrap">
        <ListeningAudioPlayer
          src={exam.audioUrl}
          title={`${exam.title} · 英语六级听力原声`}
          cues={exam.cues}
          expectedDuration={exam.durationSec}
          seekTrigger={seekTrigger}
        />
      </div>

      <div className="bank-controls">
        <div className="filter-pills">
          {(
            [
              { id: "ALL", label: "全部 25 题" },
              { id: "A", label: "Section A · 长对话 (1–8)" },
              { id: "B", label: "Section B · 短文 (9–15)" },
              { id: "C", label: "Section C · 讲座 (16–25)" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              className={`fpill${sectionTab === t.id ? " active" : ""}`}
              onClick={() => setSectionTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="toolbar-right">
          <button
            type="button"
            className={`btn small${showStem ? " active-toggle" : ""}`}
            onClick={() => setShowStem((v) => !v)}
          >
            {showStem ? "隐藏口播题干" : "显示口播题干"}
          </button>
          <button
            type="button"
            className={`btn small${showTranscript ? " active-toggle" : ""}`}
            onClick={() => setShowTranscript((v) => !v)}
          >
            {showTranscript ? "收起听力原文" : "查看双语原文"}
          </button>
        </div>
      </div>

      {submitted && (
        <div className="score-banner">
          <div>
            本次成绩：
            <b>
              {score} / {exam.questions.length}
            </b>{" "}
            题（正确率 {pct(score, exam.questions.length)}%）
          </div>
          <button type="button" className="btn small" onClick={handleReset}>
            重做本套听力
          </button>
        </div>
      )}

      <InkCanvasSurface scopeKey={`listening:${exam.id}`}>
      <div className="listening-groups">
        {visibleGroups.map((g) => {
          const groupQuestions = exam.questions.filter(
            (q) => q.groupKey === g.key
          );
          return (
            <div key={g.key} className="quiz-card listening-group-card">
              <div className="obj-head">
                <div className="pcard-index">
                  <span className="pcard-num tabular">0{g.number}</span>
                  <span className="tag-badge">{g.label}</span>
                </div>
                {g.startSec !== undefined && (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() =>
                      setSeekTrigger((prev) => ({
                        time: g.startSec!,
                        seq: (prev?.seq || 0) + 1,
                      }))
                    }
                  >
                    播放本组录音
                  </button>
                )}
              </div>

              {showTranscript && g.lines.length > 0 && (
                <div className="transcript-box">
                  <div className="transcript-title">录音原文与参考译文</div>
                  {g.lines.map((ln, idx) => (
                    <div key={idx} className="transcript-line">
                      <div className="transcript-en">
                        {ln.speaker && <b>{ln.speaker}: </b>}
                        {ln.en}
                      </div>
                      {ln.cn && <div className="transcript-cn">{ln.cn}</div>}
                    </div>
                  ))}
                </div>
              )}

              <div className="listening-q-list">
                {groupQuestions.map((q) => {
                  const qIdx = exam.questions.findIndex((x) => x.qNo === q.qNo);
                  const chosen = answers[qIdx];
                  return (
                    <div key={q.qNo} className="q-block">
                      <div className="q-stem">
                        <b>Q{q.qNo}.</b>{" "}
                        {(showStem || submitted) && q.stem
                          ? q.stem
                          : "请听录音选择最佳答案"}
                      </div>
                      {(showStem || submitted) && q.zhStem && (
                        <div className="obj-zh">{q.zhStem}</div>
                      )}

                      <div className="q-opts">
                        {q.options.map((opt) => {
                          const eKey = `${q.qNo}:${opt.k}`;
                          const isElim = Boolean(eliminated[eKey]);
                          let cls = "opt";
                          if (!submitted) {
                            if (chosen === opt.k) cls += " selected";
                            if (isElim) cls += " eliminated";
                          } else {
                            if (opt.k === q.answer) cls += " correct";
                            else if (chosen === opt.k) cls += " wrong";
                          }
                          return (
                            <div key={opt.k} className="opt-wrap">
                              <button
                                type="button"
                                className={cls}
                                disabled={submitted}
                                onContextMenu={(ev) => {
                                  if (submitted) return;
                                  ev.preventDefault();
                                  setEliminated((prev) => ({
                                    ...prev,
                                    [eKey]: !prev[eKey],
                                  }));
                                }}
                                onClick={() => handleSelect(qIdx, opt.k)}
                              >
                                <span className="opt-k">{opt.k}</span>
                                <span>{opt.text}</span>
                              </button>
                              {!submitted && (
                                <button
                                  type="button"
                                  className={`opt-strike-btn${isElim ? " active" : ""}`}
                                  title="排除/恢复该选项（也可右键选项）"
                                  onClick={() =>
                                    setEliminated((prev) => ({
                                      ...prev,
                                      [eKey]: !prev[eKey],
                                    }))
                                  }
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {submitted && q.explanation && (
                        <div className="obj-explain">
                          <b>解析：</b>
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      </InkCanvasSurface>

      {!submitted && (
        <div className="submit-bar">
          <span className="tabular">
            已选 {answeredCount} / {exam.questions.length} 题
          </span>
          <button
            type="button"
            className="btn primary"
            onClick={handleSubmit}
          >
            提交批改听力（查看原文与解析）
          </button>
        </div>
      )}
    </section>
  );
}
