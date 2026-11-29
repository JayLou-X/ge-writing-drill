import { useEffect, useMemo, useState } from "react";
import type { StudyStore, TranslationTask } from "../types/quiz";
import { countEnglishWords, countSentences, formatDuration } from "../lib/storage";
import { isSpeechSupported, speakEnglish, stopSpeech } from "../lib/speech";
import { findUsedCet6Words } from "../lib/vocab";
import { BookmarkIcon, ClockIcon, CopyIcon, VolumeIcon } from "./Icons";
import { InkCanvasSurface } from "./InkCanvasSurface";

interface TranslationPracticeViewProps {
  task: TranslationTask;
  prevTask?: TranslationTask;
  nextTask?: TranslationTask;
  store: StudyStore;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  onSaveDraft: (taskId: string, text: string) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
  embedded?: boolean;
}

const TRANS_TEMPLATES = [
  {
    cat: "文化/历史",
    lines: [
      "dating back thousands of years / with a history of ...",
      "be listed as intangible cultural heritage",
    ],
  },
  {
    cat: "发展/变化",
    lines: [
      "has witnessed remarkable strides in ...",
      "play an indispensable role in promoting ...",
    ],
  },
  {
    cat: "句式转换",
    lines: [
      "不仅……而且…… → Not only does ..., but it also ...",
      "随着……的发展 → With the rapid development of ...",
    ],
  },
];

export function TranslationPracticeView({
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
}: TranslationPracticeViewProps) {
  const [draft, setDraft] = useState(store.drafts?.[task.id]?.text || "");
  const [showRef, setShowRef] = useState(true);
  const [showTemplates, setShowTemplates] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const speechAvailable = isSpeechSupported();

  useEffect(() => {
    setDraft(store.drafts?.[task.id]?.text || "");
    setElapsedSec(0);
    setTimerRunning(false);
    stopSpeech();
    setSpeaking(false);
    return () => {
      stopSpeech();
    };
  }, [task.id]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const wordCount = useMemo(() => countEnglishWords(draft), [draft]);
  const sentenceCount = useMemo(() => countSentences(draft), [draft]);
  const usedCoreWords = useMemo(() => findUsedCet6Words(draft), [draft]);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    onSaveDraft(task.id, val);
    if (!timerRunning && val.trim().length > 0) setTimerRunning(true);
  };

  const handleToggleSpeak = () => {
    if (speaking) {
      stopSpeech();
      setSpeaking(false);
      return;
    }
    const ok = speakEnglish(task.referenceTranslation, 0.94, () => setSpeaking(false));
    if (ok) setSpeaking(true);
    else onToast("当前浏览器不支持离线语音朗读");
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
          ← 返回翻译与写作
        </button>

        <div className="practice-title-wrap">
          <div className="practice-title">
            <span>{task.title}</span>
            <span className="practice-meta">Part IV · 汉译英段落翻译</span>
          </div>
        </div>

        <div className="practice-right">
          <div className="timer-pill tabular" title="翻译计时">
            <ClockIcon />
            <span className="mono">{formatDuration(elapsedSec)}</span>
            <button type="button" onClick={() => setTimerRunning((v) => !v)}>
              {timerRunning ? "暂停" : "开始"}
            </button>
          </div>
          <button
            type="button"
            className={`icon-btn${isBookmarked ? " active" : ""}`}
            onClick={() => onToggleBookmark(`t:${task.id}`)}
            title={isBookmarked ? "取消收藏" : "收藏本题"}
          >
            <BookmarkIcon filled={isBookmarked} />
          </button>
          {prevTask && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/translation/${prevTask.id}`)}
            >
              ← 上一篇
            </button>
          )}
          {nextTask && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/translation/${nextTask.id}`)}
            >
              下一篇 →
            </button>
          )}
        </div>
      </div>
      )}

      <InkCanvasSurface scopeKey={`translation:${task.id}`}>
      <div className="writing-grid">
        <div className="writing-left">
          <div className="quiz-card">
            <div className="quiz-head">
              <h2>中文原文 Source Passage</h2>
              <span className="tag-badge">建议用时 30 分钟</span>
            </div>
            <div className="practice-meta" style={{ marginBottom: 8 }}>
              {task.directions}
            </div>
            <div className="prompt-box" style={{ fontSize: "15.5px", lineHeight: 1.85 }}>
              {task.prompt}
            </div>
          </div>

          <div className="quiz-card">
            <div className="quiz-head">
              <h2>你的英文译稿 Translation Draft</h2>
              <span className="score-chip tabular">
                {wordCount} 词 · {sentenceCount} 句
              </span>
            </div>

            <textarea
              className="draft-textarea"
              placeholder="在此输入你的英文翻译（自动保存至本地）…"
              value={draft}
              onChange={(ev) => handleDraftChange(ev.target.value)}
            />

            <div className="quiz-actions" style={{ marginTop: 10 }}>
              <button
                type="button"
                className="btn small"
                onClick={async () => {
                  if (!draft.trim()) return onToast("草稿区为空");
                  try {
                    await navigator.clipboard.writeText(draft);
                    onToast("已复制你的译稿");
                  } catch {
                    onToast("请手动全选复制");
                  }
                }}
              >
                <CopyIcon />
                <span>复制译稿</span>
              </button>
              <button
                type="button"
                className="btn small ghost"
                onClick={() => {
                  if (draft && !window.confirm("确定清空当前翻译草稿吗？")) return;
                  setDraft("");
                  onSaveDraft(task.id, "");
                }}
              >
                清空草稿
              </button>
              <button
                type="button"
                className={`btn small${showTemplates ? " active-toggle" : ""}`}
                onClick={() => setShowTemplates((v) => !v)}
              >
                {showTemplates ? "收起高频表达" : "汉译英表达速查"}
              </button>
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
                {TRANS_TEMPLATES.map((grp) => (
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

        <div className="writing-right quiz-card">
          <div className="quiz-head">
            <h2>参考译文与逐句点拨</h2>
            <div className="toolbar-right">
              <button
                type="button"
                className="btn small"
                onClick={() => setShowRef((v) => !v)}
              >
                {showRef ? "隐藏对照（自测模式）" : "显示参考译文"}
              </button>
            </div>
          </div>

          {!showRef ? (
            <div className="empty-state">
              <h3>参考译文已隐藏</h3>
              <p>先在左侧独立完成汉译英练习，再点此展开逐句核对。</p>
              <button
                type="button"
                className="btn primary"
                onClick={() => setShowRef(true)}
              >
                显示参考译文
              </button>
            </div>
          ) : (
            <>
              <div className="toolbar-right" style={{ marginBottom: 10 }}>
                {speechAvailable && (
                  <button
                    type="button"
                    className={`icon-btn${speaking ? " active" : ""}`}
                    onClick={handleToggleSpeak}
                  >
                    <VolumeIcon />
                    <span>{speaking ? "停止" : "朗读参考译文"}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn small"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(task.referenceTranslation);
                      onToast("已复制参考译文");
                    } catch {
                      onToast("请手动选中复制");
                    }
                  }}
                >
                  <CopyIcon />
                  <span>复制译文</span>
                </button>
              </div>

              <div className="sample-paper layout-essay">
                {task.referenceTranslation.split("\n\n").map((p, idx) => (
                  <div key={idx} className="letter-line">
                    {p}
                  </div>
                ))}
              </div>

              {task.notes && (
                <div className="zh-panel" style={{ marginTop: 14 }}>
                  <div className="zh-panel-title">考点衔接与逐句解析</div>
                  {task.notes.split("\n").map((line, idx) => (
                    <p key={idx} style={{ margin: "4px 0" }}>
                      {line}
                    </p>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      </InkCanvasSurface>
    </section>
  );
}
