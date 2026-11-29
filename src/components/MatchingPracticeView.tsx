import { useEffect, useMemo, useState } from "react";
import type { MatchingPassage, StudyStore } from "../types/quiz";
import { pct } from "../lib/storage";
import { InkCanvasSurface } from "./InkCanvasSurface";

interface MatchingPracticeViewProps {
  passage: MatchingPassage;
  prevPassage?: MatchingPassage;
  nextPassage?: MatchingPassage;
  store: StudyStore;
  onSubmitMatching: (
    matchingId: string,
    answers: string[],
    score: number
  ) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
  embedded?: boolean;
}

export function MatchingPracticeView({
  passage,
  prevPassage,
  nextPassage,
  store,
  onSubmitMatching,
  onNavigate,
  onToast,
  embedded = false,
}: MatchingPracticeViewProps) {
  const [answers, setAnswers] = useState<string[]>(() =>
    passage.statements.map(() => "")
  );
  const [submitted, setSubmitted] = useState(false);
  const [highlightPara, setHighlightPara] = useState<string | null>(null);

  useEffect(() => {
    setAnswers(passage.statements.map(() => ""));
    setSubmitted(false);
    setHighlightPara(null);
  }, [passage.id, passage.statements]);

  const labels = useMemo(
    () => passage.paragraphs.map((p) => p.label),
    [passage.paragraphs]
  );

  const score = useMemo(
    () =>
      passage.statements.filter((s, idx) => answers[idx] === s.answer).length,
    [answers, passage.statements]
  );

  const handleChange = (idx: number, val: string) => {
    if (submitted) return;
    setAnswers((prev) => {
      const next = prev.slice();
      next[idx] = val;
      return next;
    });
  };

  const handleSubmit = () => {
    setSubmitted(true);
    onSubmitMatching(passage.id, answers, score);
    onToast(`长篇阅读批改完成：${score}/${passage.statements.length} 题正确`);
  };

  const handleReset = () => {
    setAnswers(passage.statements.map(() => ""));
    setSubmitted(false);
    setHighlightPara(null);
  };

  const prevScore = store.matching[passage.id];

  return (
    <section>
      {!embedded && (
      <div className="practice-top">
        <button
          type="button"
          className="btn small"
          onClick={() => onNavigate("#/matching")}
        >
          ← 返回长篇阅读列表
        </button>

        <div className="practice-head-meta">
          <span className="tag-badge">
            {passage.paperTitle} · Section B 信息匹配
          </span>
          {prevScore && (
            <span className="practice-meta tabular">
              历史最高 {prevScore.best}/{prevScore.total}
            </span>
          )}
        </div>

        <div className="toolbar-right">
          {prevPassage && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/matching/${prevPassage.id}`)}
            >
              上一篇
            </button>
          )}
          {nextPassage && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/matching/${nextPassage.id}`)}
            >
              下一篇
            </button>
          )}
        </div>
      </div>
      )}

      {submitted && (
        <div className="score-banner">
          <div>
            本次成绩：
            <b>
              {score} / {passage.statements.length}
            </b>{" "}
            题（正确率 {pct(score, passage.statements.length)}%）
          </div>
          <button type="button" className="btn small" onClick={handleReset}>
            重做本篇
          </button>
        </div>
      )}

      <InkCanvasSurface scopeKey={`matching:${passage.id}`}>
      <div className="split-pane matching-layout">
        <div className="reading-pane matching-article-pane">
          <h2 className="matching-title">{passage.title}</h2>
          <div className="matching-paras">
            {passage.paragraphs.map((p) => (
              <div
                key={p.label}
                id={`match-para-${p.label}`}
                className={`matching-para${
                  highlightPara === p.label ? " is-highlighted" : ""
                }`}
              >
                <span className="para-badge">{p.label}</span>
                <p>{p.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="questions-pane">
          {passage.statements.map((st, idx) => {
            const chosen = answers[idx] || "";
            const isRight = submitted && chosen === st.answer;
            return (
              <div
                key={st.qNo}
                className={`quiz-card matching-q-card${
                  submitted ? (isRight ? " is-ok" : " is-bad") : ""
                }`}
              >
                <div className="q-stem">
                  <b>Q{st.qNo}.</b> {st.stem}
                </div>

                <div className="matching-select-row">
                  <label className="matching-select-label">
                    匹配段落：
                    <select
                      className="matching-select"
                      value={chosen}
                      disabled={submitted}
                      onChange={(ev) => handleChange(idx, ev.target.value)}
                    >
                      <option value="">请选择 (A–{labels[labels.length - 1]})</option>
                      {labels.map((lb) => (
                        <option key={lb} value={lb}>
                          {lb} 段
                        </option>
                      ))}
                    </select>
                  </label>

                  {submitted && (
                    <button
                      type="button"
                      className="btn small ghost"
                      onClick={() => {
                        setHighlightPara(st.answer);
                        document
                          .getElementById(`match-para-${st.answer}`)
                          ?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                    >
                      定位 {st.answer} 段
                    </button>
                  )}
                </div>

                {submitted && (
                  <div className="obj-explain">
                    <div>
                      <b>你的作答：</b>
                      {chosen || "未答"} · <b>正确答案：</b>
                      {st.answer} 段
                      {st.anchor && (
                        <span>
                          {" "}
                          · <b>锚点：</b>
                          {st.anchor}
                        </span>
                      )}
                    </div>
                    {st.explanation && (
                      <div style={{ marginTop: 4 }}>{st.explanation}</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {!submitted && (
            <div className="submit-bar">
              <span className="tabular">
                已配对 {answers.filter(Boolean).length} /{" "}
                {passage.statements.length} 题
              </span>
              <button
                type="button"
                className="btn primary"
                onClick={handleSubmit}
              >
                提交批改（显示答案与段落定位）
              </button>
            </div>
          )}
        </div>
      </div>
      </InkCanvasSurface>
    </section>
  );
}
