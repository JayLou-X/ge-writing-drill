import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReadingPassage, StudyStore, TextHighlightRange } from "../types/quiz";
import {
  countWords,
  estimateReadingMinutes,
  formatDuration,
  mergeRanges,
  pct,
} from "../lib/storage";
import { isSpeechSupported, speakEnglish, stopSpeech } from "../lib/speech";
import {
  BookmarkIcon,
  ClockIcon,
  ExpandIcon,
  HighlighterIcon,
  VolumeIcon,
} from "./Icons";

interface ReadingPracticeViewProps {
  passage: ReadingPassage;
  prevPassage?: ReadingPassage;
  nextPassage?: ReadingPassage;
  store: StudyStore;
  fontSize: number;
  onFontChange: (delta: number) => void;
  highlights: TextHighlightRange[];
  onUpdateHighlights: (passageNo: number, next: TextHighlightRange[]) => void;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  onSubmitPassage: (passageNo: number, answers: string[], score: number) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
}

export function ReadingPracticeView({
  passage,
  prevPassage,
  nextPassage,
  store,
  fontSize,
  onFontChange,
  highlights,
  onUpdateHighlights,
  isBookmarked,
  onToggleBookmark,
  onSubmitPassage,
  onNavigate,
  onToast,
}: ReadingPracticeViewProps) {
  const [answers, setAnswers] = useState<Array<string | null>>(() =>
    passage.questions.map(() => null)
  );
  const [submitted, setSubmitted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [highlightMode, setHighlightMode] = useState(false);
  const [showParaNums, setShowParaNums] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [pendingRange, setPendingRange] = useState<TextHighlightRange | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const speechAvailable = isSpeechSupported();

  useEffect(() => {
    setAnswers(passage.questions.map(() => null));
    setSubmitted(false);
    setShowHint(false);
    setExpanded(false);
    setPendingRange(null);
    setElapsedSec(0);
    setTimerRunning(true);
    stopSpeech();
    setSpeaking(false);
    return () => {
      stopSpeech();
    };
  }, [passage.no, passage.questions]);

  useEffect(() => {
    document.body.classList.toggle("reader-lock", expanded);
    return () => {
      document.body.classList.remove("reader-lock");
    };
  }, [expanded]);

  useEffect(() => {
    if (!timerRunning || submitted) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, submitted]);

  const paragraphs = useMemo(() => {
    const rawParas = passage.text.split("\n\n");
    const result: Array<{ index: number; text: string; start: number; end: number }> =
      [];
    let offset = 0;
    rawParas.forEach((p, idx) => {
      result.push({
        index: idx,
        text: p,
        start: offset,
        end: offset + p.length,
      });
      offset += p.length + 2; // account for "\n\n"
    });
    return result;
  }, [passage.text]);

  const unansweredIndices = useMemo(
    () => answers.map((a, idx) => (a === null ? idx : -1)).filter((i) => i >= 0),
    [answers]
  );

  const handleSubmit = useCallback(() => {
    if (submitted) return;
    if (unansweredIndices.length > 0) {
      setShowHint(true);
      const el = document.querySelector(`[data-qwrap="${unansweredIndices[0]}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const finalAnswers = answers.map((a) => a || "");
    const score = passage.questions.filter(
      (q, idx) => finalAnswers[idx] === q.answer
    ).length;
    onSubmitPassage(passage.no, finalAnswers, score);
    setSubmitted(true);
    setShowHint(false);
  }, [
    answers,
    onSubmitPassage,
    passage.no,
    passage.questions,
    submitted,
    unansweredIndices,
  ]);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && expanded) {
        setExpanded(false);
        return;
      }
      if (ev.key === "Enter" && !ev.shiftKey) {
        const tag = (document.activeElement?.tagName || "").toUpperCase();
        if (tag !== "BUTTON" && tag !== "TEXTAREA" && tag !== "INPUT" && !submitted) {
          handleSubmit();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded, handleSubmit, submitted]);

  const handleReset = () => {
    setAnswers(passage.questions.map(() => null));
    setSubmitted(false);
    setShowHint(false);
    setElapsedSec(0);
    setTimerRunning(true);
  };

  const applyHighlightRange = (range: TextHighlightRange) => {
    const next = mergeRanges([...highlights, range]);
    onUpdateHighlights(passage.no, next);
    setPendingRange(null);
    window.getSelection()?.removeAllRanges();
  };

  const resolveGlobalOffset = (node: Node, nodeOffset: number): number | null => {
    const el =
      node.nodeType === Node.ELEMENT_NODE
        ? (node as Element)
        : node.parentElement;
    const pEl = el?.closest("[data-p-start]") as HTMLElement | null;
    if (!pEl) return null;
    const pStart = parseInt(pEl.dataset.pStart || "0", 10);
    const preRange = document.createRange();
    preRange.selectNodeContents(pEl);
    preRange.setEnd(node, nodeOffset);
    return pStart + preRange.toString().length;
  };

  const handleTextSelection = () => {
    const container = bodyRef.current;
    const sel = window.getSelection();
    if (!container || !sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setPendingRange(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) {
      setPendingRange(null);
      return;
    }
    const start = resolveGlobalOffset(range.startContainer, range.startOffset);
    const end = resolveGlobalOffset(range.endContainer, range.endOffset);
    if (start === null || end === null || end - start < 2) {
      setPendingRange(null);
      return;
    }
    const nextRange = {
      start: Math.max(0, start),
      end: Math.min(passage.text.length, end),
    };
    if (highlightMode) {
      applyHighlightRange(nextRange);
      onToast("已高亮选中片段（点击高亮处可取消）");
    } else {
      setPendingRange(nextRange);
    }
  };

  const removeHighlightAt = (idx: number) => {
    const next = highlights.filter((_, i) => i !== idx);
    onUpdateHighlights(passage.no, next);
  };

  const handleToggleSpeak = () => {
    if (speaking) {
      stopSpeech();
      setSpeaking(false);
      return;
    }
    const ok = speakEnglish(passage.text.replace(/\n\n/g, " "), 0.96, () => {
      setSpeaking(false);
    });
    if (ok) setSpeaking(true);
    else onToast("当前浏览器不支持离线语音朗读");
  };

  const sortedHighlights = useMemo(() => mergeRanges(highlights), [highlights]);

  const renderParagraphText = (pStart: number, pEnd: number, pText: string) => {
    const localRanges = sortedHighlights
      .map((r, globalIdx) => ({
        start: Math.max(r.start, pStart) - pStart,
        end: Math.min(r.end, pEnd) - pStart,
        globalIdx,
      }))
      .filter((r) => r.end > r.start);

    if (localRanges.length === 0) return pText;

    const nodes: Array<{ text: string; hlIndex: number | null }> = [];
    let cursor = 0;
    for (const r of localRanges) {
      if (r.start > cursor) {
        nodes.push({ text: pText.slice(cursor, r.start), hlIndex: null });
      }
      nodes.push({ text: pText.slice(r.start, r.end), hlIndex: r.globalIdx });
      cursor = r.end;
    }
    if (cursor < pText.length) {
      nodes.push({ text: pText.slice(cursor), hlIndex: null });
    }
    return nodes.map((seg, i) =>
      seg.hlIndex === null ? (
        <Fragment key={i}>{seg.text}</Fragment>
      ) : (
        <mark
          key={i}
          className="passage-hl"
          title="点击移除此高亮"
          onClick={() => removeHighlightAt(seg.hlIndex!)}
        >
          {seg.text}
        </mark>
      )
    );
  };

  const words = countWords(passage.text);
  const mins = estimateReadingMinutes(passage.text);
  const rec = store.reading[passage.no];
  const score = passage.questions.filter(
    (q, idx) => answers[idx] === q.answer
  ).length;

  return (
    <section>
      <div className="practice-head">
        <button
          type="button"
          className="btn ghost"
          onClick={() => onNavigate("#/")}
        >
          ← 返回列表
        </button>

        <div className="practice-title-wrap">
          <div className="practice-title">
            <span>{passage.title}</span>
            <span className="practice-meta tabular">
              {passage.questions.length} 题 · {paragraphs.length} 段 · {words} 词 · 约{" "}
              {mins} 分钟
            </span>
          </div>
        </div>

        <div className="practice-right">
          <div className="timer-pill tabular" title="阅读计时">
            <ClockIcon />
            <span className="mono">{formatDuration(elapsedSec)}</span>
            {!submitted && (
              <button type="button" onClick={() => setTimerRunning((v) => !v)}>
                {timerRunning ? "暂停" : "继续"}
              </button>
            )}
          </div>
          {prevPassage && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/read/${prevPassage.no}`)}
            >
              ← 上一篇
            </button>
          )}
          {nextPassage && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/read/${nextPassage.no}`)}
            >
              下一篇 →
            </button>
          )}
        </div>
      </div>

      <div className="study-grid">
        <article className={`passage-card${expanded ? " expanded" : ""}`}>
          <div className="card-toolbar">
            <span className="tag-badge">Passage {passage.no}</span>
            <div className="toolbar-right">
              <button
                type="button"
                className="icon-btn"
                onClick={() => onFontChange(-1)}
                disabled={fontSize <= 15}
                title="缩小字号"
                aria-label="缩小字号"
              >
                A−
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onFontChange(1)}
                disabled={fontSize >= 22}
                title="放大字号"
                aria-label="放大字号"
              >
                A+
              </button>
              <button
                type="button"
                className={`icon-btn${showParaNums ? " active" : ""}`}
                onClick={() => setShowParaNums((v) => !v)}
                title="显示或隐藏自然段标号"
              >
                段落号
              </button>
              <button
                type="button"
                className={`icon-btn${highlightMode ? " active" : ""}`}
                onClick={() => setHighlightMode((v) => !v)}
                title="开启后划词将自动荧光高亮"
              >
                <HighlighterIcon />
                <span>{highlightMode ? "自动高亮中" : "高亮"}</span>
              </button>
              {highlights.length > 0 && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onUpdateHighlights(passage.no, [])}
                >
                  清除 ({highlights.length})
                </button>
              )}
              {speechAvailable && (
                <button
                  type="button"
                  className={`icon-btn${speaking ? " active" : ""}`}
                  onClick={handleToggleSpeak}
                  title="英文朗读全文"
                >
                  <VolumeIcon />
                  <span>{speaking ? "停止" : "朗读"}</span>
                </button>
              )}
              <button
                type="button"
                className={`icon-btn${isBookmarked ? " active" : ""}`}
                onClick={() => onToggleBookmark(`r:${passage.no}`)}
                title={isBookmarked ? "取消收藏" : "收藏本篇"}
              >
                <BookmarkIcon filled={isBookmarked} />
              </button>
              <button
                type="button"
                className="btn small"
                onClick={() => setExpanded((v) => !v)}
              >
                <ExpandIcon />
                <span>{expanded ? "退出专注" : "专注全文"}</span>
              </button>
            </div>
          </div>

          {pendingRange && !highlightMode && (
            <div className="hl-bar">
              <span>
                已选中 “
                {passage.text
                  .slice(pendingRange.start, pendingRange.start + 32)
                  .replace(/\n+/g, " ")}
                {pendingRange.end - pendingRange.start > 32 ? "…" : ""}”
              </span>
              <button
                type="button"
                className="btn small primary"
                onClick={() => applyHighlightRange(pendingRange)}
              >
                添加高亮
              </button>
            </div>
          )}

          <div
            ref={bodyRef}
            className="passage-body"
            onMouseUp={handleTextSelection}
            onTouchEnd={handleTextSelection}
          >
            {paragraphs.map((p) => (
              <div key={p.index} className="para-row">
                {showParaNums && (
                  <span className="para-tag tabular" aria-hidden="true">
                    P{p.index + 1}
                  </span>
                )}
                <p className="para-text" data-p-start={p.start}>
                  {renderParagraphText(p.start, p.end, p.text)}
                </p>
              </div>
            ))}
          </div>
        </article>

        <div className="quiz-card">
          <div className="quiz-head">
            <div className="quiz-head-left">
              <h2>Questions</h2>
              <div className="q-dots" aria-label="题目快速跳转">
                {passage.questions.map((q, qi) => {
                  const ans = answers[qi];
                  let dotCls = "q-dot tabular";
                  if (!submitted && ans) dotCls += " answered";
                  else if (submitted) dotCls += ans === q.answer ? " ok" : " bad";
                  return (
                    <button
                      key={q.n}
                      type="button"
                      className={dotCls}
                      onClick={() => {
                        const target = document.querySelector(`[data-qwrap="${qi}"]`);
                        target?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                      title={`跳至第 ${q.n} 题`}
                    >
                      {q.n}
                    </button>
                  );
                })}
              </div>
            </div>

            <span
              className={`score-chip tabular${
                submitted && score === passage.questions.length ? " good" : ""
              }`}
            >
              {submitted
                ? `${score} / ${passage.questions.length}`
                : rec
                ? `最好成绩 ${rec.best}/${passage.questions.length}`
                : "未作答"}
            </span>
          </div>

          <div>
            {passage.questions.map((q, qi) => {
              const chosen = answers[qi];
              return (
                <div key={q.n} className="q-block" data-qwrap={qi}>
                  <div className="q-stem">
                    <span className="q-no tabular">{q.n}</span>
                    <span>{q.stem}</span>
                  </div>
                  <div className="q-opts">
                    {q.options.map((o) => {
                      let cls = "opt";
                      if (!submitted) {
                        if (chosen === o.k) cls += " selected";
                      } else {
                        if (o.k === q.answer) cls += " correct";
                        else if (o.k === chosen) cls += " wrong";
                      }
                      return (
                        <button
                          key={o.k}
                          type="button"
                          className={cls}
                          disabled={submitted}
                          onClick={() => {
                            setShowHint(false);
                            setAnswers((prev) => {
                              const next = prev.slice();
                              next[qi] = o.k;
                              return next;
                            });
                          }}
                        >
                          <span className="opt-k">{o.k}</span>
                          <span>{o.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="quiz-actions">
            {!submitted && (
              <button type="button" className="btn primary" onClick={handleSubmit}>
                提交答案
              </button>
            )}
            <button type="button" className="btn ghost" onClick={handleReset}>
              重做本篇
            </button>
            {showHint && unansweredIndices.length > 0 && (
              <span className="inline-hint">
                还有 {unansweredIndices.length} 题未作答
              </span>
            )}
          </div>

          {submitted && (
            <div
              className={`result-banner${
                score === passage.questions.length ? " good" : ""
              }`}
            >
              <div>
                <div className="result-sum tabular">
                  {score} / {passage.questions.length} 正确
                </div>
                <span className="result-sub tabular">
                  正确率 {pct(score, passage.questions.length)}% · 用时{" "}
                  {formatDuration(elapsedSec)} · 最好成绩{" "}
                  {store.reading[passage.no]?.best ?? score}/
                  {passage.questions.length}
                </span>
              </div>
              <div className="spacer" />
              <button type="button" className="btn" onClick={handleReset}>
                再做一次
              </button>
              {nextPassage && (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => onNavigate(`#/read/${nextPassage.no}`)}
                >
                  下一篇 →
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
