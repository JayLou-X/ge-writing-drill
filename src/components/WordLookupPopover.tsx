import { useEffect, useRef, useState } from "react";
import type { VocabCard } from "../types/quiz";
import { isSpeechSupported, speakEnglish } from "../lib/speech";
import { lookupVocabWord } from "../lib/vocab";
import { useStylus } from "./StylusContext";
import { VolumeIcon } from "./Icons";

interface WordLookupPopoverProps {
  savedIds: string[];
  onToggleSaved: (vocabId: string) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
}

interface LookupState {
  word: string;
  card: VocabCard | null;
  x: number;
  y: number;
}

const LOOKUP_ZONES =
  ".para-text, .cloze-prose, .matching-para, .transcript-en, .sample-body, .q-stem, .opt, .reading-pane, .prompt-box";

export function WordLookupPopover({
  savedIds,
  onToggleSaved,
  onNavigate,
  onToast,
}: WordLookupPopoverProps) {
  const { isActivelyDrawing } = useStylus();
  const [popup, setPopup] = useState<LookupState | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const savedSet = new Set(savedIds);
  const speechAvailable = isSpeechSupported();

  useEffect(() => {
    const onDblClick = (ev: MouseEvent) => {
      if (isActivelyDrawing) return;
      const target = ev.target as HTMLElement | null;
      if (!target || target.closest("[data-stylus-ui='true'], .word-lookup-popover, input, textarea")) {
        return;
      }
      if (!target.closest(LOOKUP_ZONES)) return;

      const raw = (window.getSelection()?.toString() || "").trim();
      if (!raw || raw.includes(" ") || raw.length > 36) return;
      const cleanWord = raw.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, "");
      if (!/^[A-Za-z][A-Za-z'-]{1,32}$/.test(cleanWord)) return;

      const card = lookupVocabWord(cleanWord);
      const x = Math.max(16, Math.min(window.innerWidth - 320, ev.clientX - 40));
      const y = Math.max(16, Math.min(window.innerHeight - 230, ev.clientY + 14));
      setPopup({ word: cleanWord, card, x, y });
    };

    const onDown = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null;
      if (popRef.current && target && !popRef.current.contains(target)) {
        setPopup(null);
      }
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setPopup(null);
    };

    document.addEventListener("dblclick", onDblClick);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("dblclick", onDblClick);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [isActivelyDrawing]);

  if (!popup) return null;

  const isSaved = popup.card ? savedSet.has(popup.card.id) : false;

  return (
    <div
      ref={popRef}
      className="word-lookup-popover"
      style={{ left: popup.x, top: popup.y }}
      data-stylus-ui="true"
    >
      <div className="lookup-head">
        <div>
          <strong className="lookup-term">{popup.card?.term || popup.word}</strong>
          {popup.card?.phonetic && (
            <span className="lookup-phonetic">{popup.card.phonetic}</span>
          )}
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {speechAvailable && (
            <button
              type="button"
              className="btn small"
              onClick={() => speakEnglish(popup.card?.term || popup.word, 0.92)}
              title="发音朗读"
            >
              <VolumeIcon />
            </button>
          )}
          <button
            type="button"
            className="btn small"
            onClick={() => setPopup(null)}
          >
            关闭
          </button>
        </div>
      </div>

      {popup.card ? (
        <>
          <div className="lookup-meaning">
            {popup.card.pos && <span className="tag-badge">{popup.card.pos}</span>}{" "}
            {popup.card.meaning}
          </div>
          <div className="lookup-meta">
            {popup.card.examCount > 0
              ? `近 3 年六级真题出现 ${popup.card.examCount} 次`
              : "六级大纲核心词"}
          </div>
          <div className="lookup-actions">
            <button
              type="button"
              className={`btn small${isSaved ? " active-toggle" : " primary"}`}
              onClick={() => {
                onToggleSaved(popup.card!.id);
                onToast(isSaved ? "已移出生词本" : `已将 ${popup.card!.term} 加入生词本`);
              }}
            >
              {isSaved ? "✓ 已在生词本" : "+ 加入生词本"}
            </button>
            <button
              type="button"
              className="btn small"
              onClick={() => {
                setPopup(null);
                onNavigate("#/vocab");
              }}
            >
              去词汇中心
            </button>
          </div>
        </>
      ) : (
        <div className="lookup-meaning">
          未命中 2,487 核心词表，可点击上方喇叭直接朗读发音。
        </div>
      )}
    </div>
  );
}
