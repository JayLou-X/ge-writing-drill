import { Fragment, useEffect, useMemo, useState } from "react";
import type { StudyStore, WritingSample, WritingTask } from "../types/quiz";
import {
  countEnglishWords,
  countSentences,
  formatDuration,
} from "../lib/storage";
import { findUsedCet6Words, parseAnnotatedLine, stripChineseAnnotations } from "../lib/vocab";
import { isSpeechSupported, speakEnglish, stopSpeech } from "../lib/speech";
import { BookmarkIcon, ClockIcon, CopyIcon, VolumeIcon } from "./Icons";
import { InkCanvasSurface } from "./InkCanvasSurface";

interface WritingPracticeViewProps {
  task: WritingTask;
  prevTask?: WritingTask;
  nextTask?: WritingTask;
  store: StudyStore;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  onSaveDraft: (taskId: string, text: string) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
  embedded?: boolean;
}

type SampleMode = "annotated" | "clean" | "recite";

const WRITING_TEMPLATES = [
  {
    cat: "引出话题",
    lines: [
      "Currently, there is a widespread concern over ...",
      "When it comes to ..., opinions vary considerably among people.",
    ],
  },
  {
    cat: "原因/论证",
    lines: [
      "What accounts for this phenomenon is primarily twofold.",
      "This trend can be largely attributed to the rapid advancement of ...",
    ],
  },
  {
    cat: "转折对比",
    lines: [
      "Granted, ... brings undeniable benefits; however, its potential pitfalls cannot be overlooked.",
      "Contrary to the popular belief that ..., empirical evidence suggests otherwise.",
    ],
  },
  {
    cat: "总结建议",
    lines: [
      "Taking all these factors into consideration, it is imperative that effective measures be taken to ...",
      "Only through concerted efforts by both individuals and society can we ...",
    ],
  },
];

export function WritingPracticeView({
  task,
  prevTask,
  nextTask,
  store,
  isBookmarked,
  onToggleBookmark,
  onSaveDraft,
  onNavigate,
  onToast,
  embedded = false,
}: WritingPracticeViewProps) {
  const savedDraft = store.drafts?.[task.id]?.text || "";
  const [draft, setDraft] = useState(savedDraft);
  const [checks, setChecks] = useState<boolean[]>(() =>
    task.checklist.map(() => false)
  );
  const [sampleIdx, setSampleIdx] = useState(0);
  const [sampleMode, setSampleMode] = useState<SampleMode>("annotated");
  const [showSample, setShowSample] = useState(true);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showPromptZh, setShowPromptZh] = useState(false);
  const [showSampleZh, setShowSampleZh] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const speechAvailable = isSpeechSupported();

  useEffect(() => {
    setDraft(store.drafts?.[task.id]?.text || "");
    setChecks(task.checklist.map(() => false));
    setSampleIdx(0);
    setShowPromptZh(false);
    setShowSampleZh(false);
    setRevealedIds({});
    setElapsedSec(0);
    setTimerRunning(false);
    stopSpeech();
    setSpeaking(false);
    return () => {
      stopSpeech();
    };
  }, [task.id, task.checklist]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const activeSample: WritingSample | undefined =
    task.samples[sampleIdx] || task.samples[0];

  const wordCount = useMemo(() => countEnglishWords(draft), [draft]);
  const sentenceCount = useMemo(() => countSentences(draft), [draft]);
  const usedCoreWords = useMemo(() => findUsedCet6Words(draft), [draft]);

  const wordStatus = useMemo(() => {
    if (!task.minWords || !task.maxWords) return "neutral";
    if (wordCount === 0) return "neutral";
    if (wordCount >= task.minWords && wordCount <= task.maxWords) return "ok";
    return "warn";
  }, [task.maxWords, task.minWords, wordCount]);

  const handleDraftChange = (value: string) => {
    setDraft(value);
    onSaveDraft(task.id, value);
    if (!timerRunning && value.trim().length > 0) {
      setTimerRunning(true);
    }
  };

  const handleCopyDraft = async () => {
    if (!draft.trim()) {
      onToast("草稿区为空");
      return;
    }
    try {
      await navigator.clipboard.writeText(draft);
      onToast("已复制你的作文草稿");
    } catch {
      onToast("复制失败，请手动全选复制");
    }
  };

  const handleCopySample = async () => {
    if (!activeSample) return;
    const pure = stripChineseAnnotations(activeSample.content);
    try {
      await navigator.clipboard.writeText(pure);
      onToast("已复制纯净英文参考范文");
    } catch {
      onToast("复制失败，请手动选中复制");
    }
  };

  const handleToggleSpeak = () => {
    if (!activeSample) return;
    if (speaking) {
      stopSpeech();
      setSpeaking(false);
      return;
    }
    const pure = stripChineseAnnotations(activeSample.content);
    const ok = speakEnglish(pure, 0.94, () => setSpeaking(false));
    if (ok) setSpeaking(true);
    else onToast("当前浏览器不支持离线语音朗读");
  };

  const allGlossIds = useMemo(() => {
    if (!activeSample) return [];
    const ids: string[] = [];
    activeSample.content.split("\n").forEach((line, lIdx) => {
      parseAnnotatedLine(line, `${activeSample.id}-${lIdx}`).forEach((seg) => {
        if (seg.type === "gloss") ids.push(seg.id);
      });
    });
    return ids;
  }, [activeSample]);

  const renderSampleLines = (sample: WritingSample) => {
    const lines = sample.content.split("\n");
    const bodyStart = lines.findIndex((l) => l.startsWith("Your honor"));
    const signOffStart = lines.findIndex((l) => l.startsWith("Yours faithfully"));

    return lines.map((line, lIdx) => {
      if (!line.trim()) {
        return <div key={`sp-${lIdx}`} className="letter-gap" />;
      }

      let lineClass = "letter-line";
      if (sample.layout === "block" && lIdx === 0 && line === "Invitation Letter") {
        lineClass += " letter-title-center";
      } else if (sample.layout === "indented") {
        if (lIdx === 0 && line === "Invitation Letter") {
          lineClass += " letter-title-center";
        } else if (lIdx === 1 || lIdx === 2 || (signOffStart >= 0 && lIdx >= signOffStart)) {
          lineClass += " letter-right";
        } else if (
          bodyStart >= 0 &&
          lIdx > bodyStart &&
          (signOffStart < 0 || lIdx < signOffStart)
        ) {
          lineClass += " letter-indented";
        }
      } else if (sample.layout === "structured") {
        if (
          lIdx === 0 ||
          /^[一二三四五六]、/.test(line) ||
          /^(Preamble|Project Objectives|Project Scope|Obligation|Other Terms|Signature)/.test(
            line
          )
        ) {
          lineClass += " sample-sec-head";
        } else if (line.startsWith("•")) {
          lineClass += " sample-bullet";
        }
      }

      if (sampleMode === "clean") {
        return (
          <div key={`l-${lIdx}`} className={lineClass}>
            {stripChineseAnnotations(line)}
          </div>
        );
      }

      const segs = parseAnnotatedLine(line, `${sample.id}-${lIdx}`);
      return (
        <div key={`l-${lIdx}`} className={lineClass}>
          {segs.map((seg, sIdx) => {
            if (seg.type === "text") {
              return <Fragment key={sIdx}>{seg.text}</Fragment>;
            }
            if (sampleMode === "annotated") {
              return (
                <span key={seg.id} className="gloss-chip">
                  <span className="gloss-en">{seg.en}</span>
                  <span className="gloss-cn">（{seg.cn}）</span>
                </span>
              );
            }
            const isRevealed = Boolean(revealedIds[seg.id]);
            return (
              <button
                key={seg.id}
                type="button"
                className={`recite-blank${isRevealed ? " revealed" : ""}`}
                onClick={() =>
                  setRevealedIds((prev) => ({
                    ...prev,
                    [seg.id]: !prev[seg.id],
                  }))
                }
              >
                {isRevealed ? seg.en : `[点击背诵 · ${seg.cn}]`}
              </button>
            );
          })}
        </div>
      );
    });
  };

  return (
    <section>
      {!embedded && (
      <div className="practice-head">
        <button
          type="button"
          className="btn ghost"
          onClick={() => onNavigate("#/writing")}
        >
          ← 返回列表
        </button>

        <div className="practice-title-wrap">
          <div className="practice-title">
            <span>{task.label}</span>
            <span>· {task.cnTitle}</span>
            <span className="practice-meta">
              {task.enTitle}
              {task.minWords && task.maxWords
                ? ` · ${task.minWords}–${task.maxWords} 词`
                : ""}
            </span>
          </div>
        </div>

        <div className="practice-right">
          <div className="timer-pill tabular" title="写作计时">
            <ClockIcon />
            <span className="mono">{formatDuration(elapsedSec)}</span>
            <button type="button" onClick={() => setTimerRunning((v) => !v)}>
              {timerRunning ? "暂停" : "开始"}
            </button>
          </div>
          <button
            type="button"
            className={`icon-btn${isBookmarked ? " active" : ""}`}
            onClick={() => onToggleBookmark(`w:${task.id}`)}
            title={isBookmarked ? "取消收藏" : "收藏本题"}
          >
            <BookmarkIcon filled={isBookmarked} />
          </button>
          {prevTask && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/writing/${prevTask.id}`)}
            >
              ← 上一题
            </button>
          )}
          {nextTask && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/writing/${nextTask.id}`)}
            >
              下一题 →
            </button>
          )}
        </div>
      </div>
      )}

      <InkCanvasSurface scopeKey={`writing:${task.id}`}>
      <div className="writing-grid">
        <div className="writing-left">
          <div className="quiz-card">
            <div className="quiz-head">
              <h2>题目要求 Prompt</h2>
              <div className="toolbar-right">
                {task.minWords && task.maxWords && (
                  <span className="tag-badge tabular">
                    {task.minWords}–{task.maxWords} words
                  </span>
                )}
                {task.zhPrompt && (
                  <button
                    type="button"
                    className={`btn small${showPromptZh ? " active-toggle" : ""}`}
                    onClick={() => setShowPromptZh((v) => !v)}
                  >
                    {showPromptZh ? "隐藏题干译文" : "题干中文译文"}
                  </button>
                )}
              </div>
            </div>
            <div className="prompt-box">
              {task.prompt.split("\n\n").map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            {showPromptZh && task.zhPrompt && (
              <div className="zh-panel">
                <div className="zh-panel-title">题干中文译文</div>
                {task.zhPrompt.split("\n\n").map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            )}

            <div className="checklist-box">
              <div className="checklist-title">写作要点自查清单</div>
              {task.checklist.map((item, idx) => (
                <label key={idx} className="check-item">
                  <input
                    type="checkbox"
                    checked={checks[idx] || false}
                    onChange={() =>
                      setChecks((prev) => {
                        const next = prev.slice();
                        next[idx] = !next[idx];
                        return next;
                      })
                    }
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="quiz-card">
            <div className="quiz-head">
              <h2>在线练笔区 Draft Editor</h2>
              <div className="word-meter tabular">
                <span className={`score-chip ${wordStatus === "ok" ? "good" : ""}`}>
                  {wordCount} 词 · {sentenceCount} 句
                  {task.minWords && task.maxWords
                    ? wordStatus === "ok"
                      ? "（符合字数要求）"
                      : wordCount > 0 && wordCount < task.minWords
                      ? `（还差 ${task.minWords - wordCount} 词）`
                      : wordCount > task.maxWords
                      ? `（超出 ${wordCount - task.maxWords} 词）`
                      : `（目标 ${task.minWords}–${task.maxWords}）`
                    : ""}
                </span>
              </div>
            </div>

            <textarea
              className="draft-textarea"
              placeholder="在此输入你的英文写作草稿（自动保存至本地，刷新不丢失）…"
              value={draft}
              onChange={(ev) => handleDraftChange(ev.target.value)}
            />

            <div className="quiz-actions">
              <button type="button" className="btn small" onClick={handleCopyDraft}>
                <CopyIcon />
                <span>复制草稿</span>
              </button>
              <button
                type="button"
                className="btn small ghost"
                onClick={() => {
                  if (!draft.trim()) return;
                  if (window.confirm("确定清空当前作文草稿吗？")) {
                    handleDraftChange("");
                  }
                }}
              >
                清空草稿
              </button>
              <button
                type="button"
                className={`btn small${showTemplates ? " active-toggle" : ""}`}
                onClick={() => setShowTemplates((v) => !v)}
              >
                {showTemplates ? "收起高分句型" : "高分句型速查"}
              </button>
              <span className="practice-meta" style={{ marginLeft: "auto" }}>
                {draft.trim() ? "已自动保存至本地" : "开始输入即可自动计时并保存"}
              </span>
            </div>

            {usedCoreWords.length > 0 && (
              <div className="used-vocab-row">
                <span className="practice-meta tabular">
                  已用六级核心词 ({usedCoreWords.length})：
                </span>
                {usedCoreWords.slice(0, 12).map((w) => (
                  <span key={w.id} className="tag-badge" title={w.meaning}>
                    {w.term}
                  </span>
                ))}
              </div>
            )}

            {showTemplates && (
              <div className="phrase-drawer">
                {WRITING_TEMPLATES.map((grp) => (
                  <div key={grp.cat} className="phrase-grp">
                    <strong>{grp.cat}：</strong>
                    {grp.lines.map((ln) => (
                      <div key={ln} className="phrase-line">
                        {ln}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="quiz-card sample-card">
          <div className="quiz-head">
            <div className="quiz-head-left">
              <h2>参考范文 Model Essay</h2>
            </div>
            <button
              type="button"
              className="btn small"
              onClick={() => setShowSample((v) => !v)}
            >
              {showSample ? "隐藏范文（盲写）" : "展开参考范文"}
            </button>
          </div>

          {!showSample ? (
            <div className="empty-state" style={{ padding: "36px 20px" }}>
              <h3>已切换至盲写练习模式</h3>
              <p>先在左侧独立完成草稿，写完再展开参考范文逐句对照。</p>
              <button
                type="button"
                className="btn primary"
                onClick={() => setShowSample(true)}
              >
                显示参考范文
              </button>
            </div>
          ) : (
            activeSample && (
              <>
                <div className="sample-toolbar">
                  {task.samples.length > 1 && (
                    <div className="filter-pills">
                      {task.samples.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          className={`fpill${sampleIdx === idx ? " active" : ""}`}
                          onClick={() => {
                            setSampleIdx(idx);
                            setRevealedIds({});
                          }}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="filter-pills">
                    {(
                      [
                        { id: "annotated", label: "中英词注" },
                        { id: "clean", label: "纯净英文" },
                        { id: "recite", label: "挖空背诵" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`fpill${sampleMode === m.id ? " active" : ""}`}
                        onClick={() => setSampleMode(m.id)}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="toolbar-right" style={{ marginLeft: "auto" }}>
                    {sampleMode === "recite" && allGlossIds.length > 0 && (
                      <>
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => {
                            const all: Record<string, boolean> = {};
                            allGlossIds.forEach((id) => {
                              all[id] = true;
                            });
                            setRevealedIds(all);
                          }}
                        >
                          全部显示
                        </button>
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => setRevealedIds({})}
                        >
                          全部遮盖
                        </button>
                      </>
                    )}
                    {speechAvailable && (
                      <button
                        type="button"
                        className={`icon-btn${speaking ? " active" : ""}`}
                        onClick={handleToggleSpeak}
                      >
                        <VolumeIcon />
                        <span>{speaking ? "停止" : "朗读"}</span>
                      </button>
                    )}
                    {activeSample.zhContent && (
                      <button
                        type="button"
                        className={`btn small${showSampleZh ? " active-toggle" : ""}`}
                        onClick={() => setShowSampleZh((v) => !v)}
                      >
                        {showSampleZh ? "隐藏范文译文" : "范文中文译文"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn small"
                      onClick={handleCopySample}
                    >
                      <CopyIcon />
                      <span>复制英文</span>
                    </button>
                  </div>
                </div>

                {sampleMode === "recite" && allGlossIds.length === 0 && (
                  <div className="bank-note" style={{ marginBottom: 12 }}>
                    本篇范文结构清晰，未标注生词挖空；可切换「纯净英文」进行整篇仿写。
                  </div>
                )}

                <div className={`sample-paper layout-${activeSample.layout}`}>
                  {renderSampleLines(activeSample)}
                </div>
                {activeSample.notes && (
                  <div className="zh-panel" style={{ marginTop: 14 }}>
                    <div className="zh-panel-title">结构拆解与高分点拨</div>
                    {activeSample.notes.split("\n\n").map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                )}
                {showSampleZh && activeSample.zhContent && (
                  <div className="zh-panel">
                    <div className="zh-panel-title">参考范文中文译文</div>
                    {activeSample.zhContent.split("\n\n").map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                )}
              </>
            )
          )}
        </div>
      </div>
      </InkCanvasSurface>
    </section>
  );
}
