import { useEffect, useState } from "react";
import {
  CET6_PAPERS,
  LISTENINGS,
  clozeByNo,
  listeningById,
  matchingById,
  readingByNo,
  translationById,
  writingById,
} from "../data";
import type {
  Cet6PaperMeta,
  PaperPartKey,
  StudyStore,
  TextHighlightRange,
} from "../types/quiz";
import { formatDuration } from "../lib/storage";
import { ClozePracticeView } from "./ClozePracticeView";
import { ClockIcon } from "./Icons";
import { ListeningPracticeView } from "./ListeningPracticeView";
import { MatchingPracticeView } from "./MatchingPracticeView";
import { ReadingPracticeView } from "./ReadingPracticeView";
import { TranslationPracticeView } from "./TranslationPracticeView";
import { WritingPracticeView } from "./WritingPracticeView";

interface PaperPracticeViewProps {
  paper: Cet6PaperMeta;
  initialPart?: PaperPartKey;
  store: StudyStore;
  fontSize: number;
  onFontChange: (delta: number) => void;
  highlightsMap: Record<number, TextHighlightRange[]>;
  onUpdateHighlights: (passageNo: number, next: TextHighlightRange[]) => void;
  onToggleBookmark: (id: string) => void;
  onSubmitListening: (examId: string, answers: string[], score: number) => void;
  onCheckCloze: (passageNo: number, filled: string[], score: number) => void;
  onSubmitMatching: (matchingId: string, answers: string[], score: number) => void;
  onSubmitReading: (passageNo: number, answers: string[], score: number) => void;
  onSaveDraft: (taskId: string, text: string) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
}

const PART_SPECS: Array<{ key: PaperPartKey; label: string; targetMin: number }> = [
  { key: "writing", label: "Part I · 写作", targetMin: 30 },
  { key: "listening", label: "Part II · 听力 (25题)", targetMin: 25 },
  { key: "cloze", label: "Part III A · 选词 (10空)", targetMin: 7 },
  { key: "matching", label: "Part III B · 长篇 (10题)", targetMin: 15 },
  { key: "reading1", label: "Part III C · 精读1", targetMin: 9 },
  { key: "reading2", label: "Part III C · 精读2", targetMin: 9 },
  { key: "translation", label: "Part IV · 翻译", targetMin: 30 },
];

export function PaperPracticeView({
  paper,
  initialPart,
  store,
  fontSize,
  onFontChange,
  highlightsMap,
  onUpdateHighlights,
  onToggleBookmark,
  onSubmitListening,
  onCheckCloze,
  onSubmitMatching,
  onSubmitReading,
  onSaveDraft,
  onNavigate,
  onToast,
}: PaperPracticeViewProps) {
  const [activePart, setActivePart] = useState<PaperPartKey>(
    initialPart || "writing"
  );
  const [secElapsed, setSecElapsed] = useState(0);

  useEffect(() => {
    setActivePart(initialPart || "writing");
  }, [initialPart, paper.paperKey]);

  useEffect(() => {
    setSecElapsed(0);
    const id = window.setInterval(() => setSecElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [activePart, paper.paperKey]);

  const paperIndex = CET6_PAPERS.findIndex((p) => p.paperKey === paper.paperKey);
  const prevPaper = paperIndex > 0 ? CET6_PAPERS[paperIndex - 1] : undefined;
  const nextPaper =
    paperIndex >= 0 && paperIndex + 1 < CET6_PAPERS.length
      ? CET6_PAPERS[paperIndex + 1]
      : undefined;

  const fallbackListeningKey = `${paper.year}-${String(paper.month).padStart(2, "0")}-1`;
  const listening =
    (paper.listeningId ? listeningById(paper.listeningId) : undefined) ||
    listeningById(fallbackListeningKey) ||
    LISTENINGS[0];
  const cloze = clozeByNo(paper.clozeNo);
  const matching = matchingById(paper.matchingId);
  const reading1 = readingByNo(paper.readingNos[0]);
  const reading2 = readingByNo(paper.readingNos[1]);
  const writing = writingById(paper.writingId);
  const translation = translationById(paper.translationId);

  const bookmarks = new Set(store.bookmarks || []);

  const partStatus = (key: PaperPartKey): string | null => {
    if (key === "writing") {
      return store.drafts?.[paper.writingId]?.text.trim() ? "已写" : null;
    }
    if (key === "listening" && listening) {
      const r = store.listening[listening.id];
      return r ? `${r.best}/${r.total}` : null;
    }
    if (key === "cloze") {
      const r = store.cloze[paper.clozeNo];
      return r ? `${r.best}/${r.total}` : null;
    }
    if (key === "matching") {
      const r = store.matching[paper.matchingId];
      return r ? `${r.best}/${r.total}` : null;
    }
    if (key === "reading1") {
      const r = store.reading[paper.readingNos[0]];
      return r ? `${r.best}/${r.total}` : null;
    }
    if (key === "reading2") {
      const r = store.reading[paper.readingNos[1]];
      return r ? `${r.best}/${r.total}` : null;
    }
    if (key === "translation") {
      return store.drafts?.[paper.translationId]?.text.trim() ? "已译" : null;
    }
    return null;
  };

  const partIdx = PART_SPECS.findIndex((p) => p.key === activePart);
  const activeSpec = PART_SPECS[partIdx] || PART_SPECS[0];
  const prevPart = partIdx > 0 ? PART_SPECS[partIdx - 1] : undefined;
  const nextPart =
    partIdx >= 0 && partIdx + 1 < PART_SPECS.length
      ? PART_SPECS[partIdx + 1]
      : undefined;
  const completedPartsCount = PART_SPECS.filter((s) => Boolean(partStatus(s.key))).length;

  const jumpPart = (key: PaperPartKey) => {
    setActivePart(key);
    try {
      window.history.replaceState(null, "", `#/paper/${paper.paperKey}/${key}`);
    } catch {
      // ignore history errors
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <section>
      <div className="practice-top">
        <button
          type="button"
          className="btn small"
          onClick={() => onNavigate("#/")}
        >
          ← 返回套卷全库
        </button>

        <div className="practice-head-meta">
          <span className="tag-badge">
            {paper.paperType === "mock" ? "独立模拟卷" : "近三年真题"} · {paper.title}
          </span>
          <span className="practice-meta">按套精练（每部分提交后即时看解析）</span>
        </div>

        <div className="toolbar-right">
          <span
            className={`timer-pill tabular${
              secElapsed > activeSpec.targetMin * 60 ? " over" : ""
            }`}
            title={`本部分六级建议用时 ${activeSpec.targetMin} 分钟`}
          >
            <ClockIcon />
            <span className="mono">{formatDuration(secElapsed)}</span>
            <span className="practice-meta">/ {activeSpec.targetMin}m</span>
          </span>
          <button
            type="button"
            className="btn small"
            onClick={() => onNavigate(`#/mock/${paper.paperKey}`)}
          >
            整卷模考 (125m)
          </button>
          {prevPaper && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/paper/${prevPaper.paperKey}`)}
            >
              上一套
            </button>
          )}
          {nextPaper && (
            <button
              type="button"
              className="btn small primary"
              onClick={() => onNavigate(`#/paper/${nextPaper.paperKey}`)}
            >
              下一套
            </button>
          )}
        </div>
      </div>

      <div className="paper-stepper-wrap">
        <div className="paper-stepper-head">
          <span className="practice-meta">
            当前部分：<b>{activeSpec.label}</b> · 建议用时 {activeSpec.targetMin} 分钟
          </span>
          <span className="practice-meta tabular">
            本套完成度 <b>{completedPartsCount}/{PART_SPECS.length}</b>
          </span>
        </div>
        <div className="paper-progress-track" style={{ marginBottom: 10 }}>
          <div
            className="paper-progress-fill"
            style={{ width: `${Math.round((completedPartsCount / PART_SPECS.length) * 100)}%` }}
          />
        </div>
        <div className="paper-stepper">
          {PART_SPECS.map((spec) => {
            const st = partStatus(spec.key);
            return (
              <button
                key={spec.key}
                type="button"
                className={`fpill${activePart === spec.key ? " active" : ""}${
                  st ? " done-step" : ""
                }`}
                onClick={() => jumpPart(spec.key)}
              >
                <span>{spec.label}</span>
                {st && <span className="step-score tabular">{st}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {activePart === "writing" && writing && (
        <WritingPracticeView
          task={writing}
          store={store}
          isBookmarked={bookmarks.has(`w:${writing.id}`)}
          onToggleBookmark={onToggleBookmark}
          onSaveDraft={onSaveDraft}
          onNavigate={onNavigate}
          onToast={onToast}
          embedded
        />
      )}

      {activePart === "listening" && listening && (
        <div>
          {!paper.hasAudio && (
            <div className="note-panel" style={{ marginBottom: 12 }}>
              <strong>提示：</strong>
              大学英语六级国考第 3 套不单独命制听力，此处已自动匹配同考期第 1 套（{listening.title}）原声听力供整套练习。
            </div>
          )}
          <ListeningPracticeView
            exam={listening}
            store={store}
            onSubmitListening={onSubmitListening}
            onNavigate={onNavigate}
            onToast={onToast}
            embedded
          />
        </div>
      )}

      {activePart === "cloze" && cloze && (
        <ClozePracticeView
          passage={cloze}
          store={store}
          onCheckCloze={onCheckCloze}
          onNavigate={onNavigate}
          onToast={onToast}
          embedded
        />
      )}

      {activePart === "matching" && matching && (
        <MatchingPracticeView
          passage={matching}
          store={store}
          onSubmitMatching={onSubmitMatching}
          onNavigate={onNavigate}
          onToast={onToast}
          embedded
        />
      )}

      {activePart === "reading1" && reading1 && (
        <ReadingPracticeView
          passage={reading1}
          store={store}
          fontSize={fontSize}
          onFontChange={onFontChange}
          highlights={highlightsMap[reading1.no] || []}
          onUpdateHighlights={onUpdateHighlights}
          isBookmarked={bookmarks.has(`r:${reading1.no}`)}
          onToggleBookmark={onToggleBookmark}
          onSubmitPassage={onSubmitReading}
          onNavigate={onNavigate}
          onToast={onToast}
          embedded
        />
      )}

      {activePart === "reading2" && reading2 && (
        <ReadingPracticeView
          passage={reading2}
          store={store}
          fontSize={fontSize}
          onFontChange={onFontChange}
          highlights={highlightsMap[reading2.no] || []}
          onUpdateHighlights={onUpdateHighlights}
          isBookmarked={bookmarks.has(`r:${reading2.no}`)}
          onToggleBookmark={onToggleBookmark}
          onSubmitPassage={onSubmitReading}
          onNavigate={onNavigate}
          onToast={onToast}
          embedded
        />
      )}

      {activePart === "translation" && translation && (
        <TranslationPracticeView
          task={translation}
          store={store}
          isBookmarked={bookmarks.has(`t:${translation.id}`)}
          onToggleBookmark={onToggleBookmark}
          onSaveDraft={onSaveDraft}
          onNavigate={onNavigate}
          onToast={onToast}
          embedded
        />
      )}

      <div className="paper-nav-footer">
        {prevPart ? (
          <button
            type="button"
            className="btn"
            onClick={() => jumpPart(prevPart.key)}
          >
            ← 上一部分：{prevPart.label}
          </button>
        ) : (
          <span />
        )}

        {nextPart ? (
          <button
            type="button"
            className="btn primary"
            onClick={() => jumpPart(nextPart.key)}
          >
            下一部分：{nextPart.label} →
          </button>
        ) : nextPaper ? (
          <button
            type="button"
            className="btn primary"
            onClick={() => onNavigate(`#/paper/${nextPaper.paperKey}`)}
          >
            本套已学完，进入下一套：{nextPaper.title} →
          </button>
        ) : null}
      </div>
    </section>
  );
}
