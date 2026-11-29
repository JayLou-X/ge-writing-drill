import { useCallback, useEffect, useMemo, useState } from "react";
import { QUESTION_BANK } from "../data";
import type { StudyStore, VocabCard } from "../types/quiz";
import { randomShuffle } from "../lib/storage";
import { buildVocabDeck } from "../lib/vocab";
import { isSpeechSupported, speakEnglish, stopSpeech } from "../lib/speech";
import { SearchIcon, ShuffleIcon, VolumeIcon } from "./Icons";

interface VocabViewProps {
  store: StudyStore;
  onToggleMastered: (id: string, mastered?: boolean) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
}

type VocabFilter = "all" | "cloze" | "term" | "writing" | "todo" | "mastered";
type VocabMode = "flashcard" | "list";

export function VocabView({
  store,
  onToggleMastered,
  onNavigate,
  onToast,
}: VocabViewProps) {
  const baseDeck = useMemo(() => buildVocabDeck(QUESTION_BANK), []);
  const masteredSet = useMemo(
    () => new Set(store.vocabMastered || []),
    [store.vocabMastered]
  );

  const [filter, setFilter] = useState<VocabFilter>("all");
  const [mode, setMode] = useState<VocabMode>("flashcard");
  const [query, setQuery] = useState("");
  const [orderSeed, setOrderSeed] = useState<string[] | null>(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [maskEn, setMaskEn] = useState(false);
  const [maskCn, setMaskCn] = useState(false);

  const speechAvailable = isSpeechSupported();

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = baseDeck.filter((c) => {
      if (filter === "cloze" && c.category !== "cloze") return false;
      if (filter === "term" && c.category !== "term") return false;
      if (filter === "writing" && c.category !== "writing") return false;
      if (filter === "mastered" && !masteredSet.has(c.id)) return false;
      if (filter === "todo" && masteredSet.has(c.id)) return false;
      if (!q) return true;
      return (
        c.term.toLowerCase().includes(q) ||
        c.meaning.toLowerCase().includes(q) ||
        c.source.toLowerCase().includes(q)
      );
    });
    if (!orderSeed) return matched;
    const map = new Map(matched.map((c) => [c.id, c]));
    const ordered: VocabCard[] = [];
    orderSeed.forEach((id) => {
      const card = map.get(id);
      if (card) ordered.push(card);
    });
    matched.forEach((c) => {
      if (!orderSeed.includes(c.id)) ordered.push(c);
    });
    return ordered;
  }, [baseDeck, filter, masteredSet, orderSeed, query]);

  useEffect(() => {
    setCardIdx(0);
    setFlipped(false);
  }, [filter, query, orderSeed]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const currentCard = filteredCards[cardIdx];

  const goNext = useCallback(() => {
    if (filteredCards.length === 0) return;
    setFlipped(false);
    setCardIdx((i) => (i + 1) % filteredCards.length);
  }, [filteredCards.length]);

  const goPrev = useCallback(() => {
    if (filteredCards.length === 0) return;
    setFlipped(false);
    setCardIdx((i) => (i - 1 + filteredCards.length) % filteredCards.length);
  }, [filteredCards.length]);

  useEffect(() => {
    if (mode !== "flashcard" || !currentCard) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (ev.code === "Space") {
        ev.preventDefault();
        setFlipped((v) => !v);
      } else if (ev.key === "ArrowRight" || ev.key === "1") {
        onToggleMastered(currentCard.id, true);
        goNext();
      } else if (ev.key === "ArrowLeft" || ev.key === "2") {
        onToggleMastered(currentCard.id, false);
        goNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentCard, goNext, mode, onToggleMastered]);

  const handleShuffle = () => {
    setOrderSeed(randomShuffle(baseDeck.map((c) => c.id)));
    onToast("已打乱词卡顺序");
  };

  const masteredTotal = baseDeck.filter((c) => masteredSet.has(c.id)).length;

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">Vocabulary & Collocations</div>
          <h1>词汇闪卡 · 填空词库与公文术语</h1>
          <p className="hero-desc">
            汇总 16 篇选词填空核心词汇（含音标）、52 项公文术语定义及作文精选表达（共 {baseDeck.length} 词条）。支持翻卡记忆、例句回溯、自测遮盖与离线朗读。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              总词条 <b>{baseDeck.length}</b>
            </span>
            <span className="metric-chip tabular">
              已掌握 <b>{masteredTotal}</b>
            </span>
            <span className="metric-chip tabular">
              待复习 <b>{baseDeck.length - masteredTotal}</b>
            </span>
          </div>
          <div className="hero-actions">
            <div className="filter-pills">
              <button
                type="button"
                className={`fpill${mode === "flashcard" ? " active" : ""}`}
                onClick={() => setMode("flashcard")}
              >
                闪卡背诵
              </button>
              <button
                type="button"
                className={`fpill${mode === "list" ? " active" : ""}`}
                onClick={() => setMode("list")}
              >
                词表速览
              </button>
            </div>
            <button type="button" className="btn small" onClick={handleShuffle}>
              <ShuffleIcon />
              <span>乱序</span>
            </button>
          </div>
        </div>
      </div>

      <div className="bank-controls">
        <div className="filter-pills">
          {(
            [
              { id: "all", label: `全部 (${baseDeck.length})` },
              {
                id: "cloze",
                label: `选词填空词 (${baseDeck.filter((c) => c.category === "cloze").length})`,
              },
              {
                id: "term",
                label: `公文术语 (${baseDeck.filter((c) => c.category === "term").length})`,
              },
              {
                id: "writing",
                label: `作文高分表达 (${baseDeck.filter((c) => c.category === "writing").length})`,
              },
              { id: "todo", label: `待复习 (${baseDeck.length - masteredTotal})` },
              { id: "mastered", label: `已掌握 (${masteredTotal})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              className={`fpill${filter === f.id ? " active" : ""}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="search-box">
          <span className="search-icon">
            <SearchIcon />
          </span>
          <input
            type="search"
            className="search-input"
            placeholder="搜索英文词条或中文释义…"
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
          />
        </div>
      </div>

      {filteredCards.length === 0 ? (
        <div className="empty-state">
          <h3>当前筛选下没有词条</h3>
          <p>尝试切换筛选分类或清空搜索词。</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setFilter("all");
              setQuery("");
            }}
          >
            重置筛选
          </button>
        </div>
      ) : mode === "flashcard" && currentCard ? (
        <div className="flashcard-stage">
          <div className="flashcard-meta tabular">
            <span>
              第 {cardIdx + 1} / {filteredCards.length} 张 · {currentCard.source}
            </span>
            <span>
              {masteredSet.has(currentCard.id) ? "已标为掌握" : "待复习"}
            </span>
          </div>

          <div
            className={`flashcard${flipped ? " flipped" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => setFlipped((v) => !v)}
            onKeyDown={(ev) => {
              if (ev.key === "Enter") setFlipped((v) => !v);
            }}
          >
            <div className="flashcard-top">
              <span className="tag-badge">
                {currentCard.category === "cloze"
                  ? "选词填空词"
                  : currentCard.category === "term"
                  ? "公文术语"
                  : "作文表达"}
              </span>
              {speechAvailable && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    speakEnglish(currentCard.term, 0.92);
                  }}
                >
                  <VolumeIcon />
                  <span>发音</span>
                </button>
              )}
            </div>

            <div className="flashcard-term">{currentCard.term}</div>
            {(currentCard.phonetic || currentCard.pos) && (
              <div className="flashcard-pos">
                {currentCard.phonetic ? `/${currentCard.phonetic}/` : ""}{" "}
                {currentCard.pos || ""}
              </div>
            )}

            {!flipped ? (
              <div className="flashcard-prompt">
                点击卡片（或按 Space）翻转查看中文释义与原句例证
              </div>
            ) : (
              <div className="flashcard-back">
                <div className="flashcard-meaning">{currentCard.meaning}</div>
                {currentCard.example && (
                  <p className="flashcard-example">“{currentCard.example}”</p>
                )}
                <button
                  type="button"
                  className="btn small ghost"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onNavigate(currentCard.navigateTo);
                  }}
                >
                  回到出处练习 →
                </button>
              </div>
            )}
          </div>

          <div className="flashcard-actions">
            <button type="button" className="btn" onClick={goPrev}>
              ← 上一张
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                onToggleMastered(currentCard.id, false);
                goNext();
              }}
            >
              还需巩固 (←)
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                onToggleMastered(currentCard.id, true);
                goNext();
              }}
            >
              已掌握 (→)
            </button>
            <button type="button" className="btn" onClick={goNext}>
              下一张 →
            </button>
          </div>
        </div>
      ) : (
        <div className="quiz-card">
          <div className="quiz-head">
            <h2>词表速览（{filteredCards.length} 词）</h2>
            <div className="toolbar-right">
              <button
                type="button"
                className={`btn small${maskEn ? " active-toggle" : ""}`}
                onClick={() => setMaskEn((v) => !v)}
              >
                {maskEn ? "显示英文" : "遮盖英文自测"}
              </button>
              <button
                type="button"
                className={`btn small${maskCn ? " active-toggle" : ""}`}
                onClick={() => setMaskCn((v) => !v)}
              >
                {maskCn ? "显示释义" : "遮盖中文自测"}
              </button>
            </div>
          </div>

          <div className="vocab-list">
            {filteredCards.map((c) => {
              const isMastered = masteredSet.has(c.id);
              return (
                <div key={c.id} className="vocab-row">
                  <div className="vocab-term-col">
                    <span className={`vocab-term${maskEn ? " masked" : ""}`}>
                      {c.term}
                    </span>
                    {c.phonetic && (
                      <span className="chip-pos">/{c.phonetic}/</span>
                    )}
                    {c.pos && <span className="chip-pos">{c.pos}</span>}
                  </div>
                  <div className={`vocab-mean-col${maskCn ? " masked" : ""}`}>
                    {c.meaning}
                  </div>
                  <div className="vocab-src-col">{c.source}</div>
                  <div className="vocab-act-col">
                    {speechAvailable && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => speakEnglish(c.term, 0.92)}
                        title="发音"
                      >
                        <VolumeIcon />
                      </button>
                    )}
                    <button
                      type="button"
                      className={`btn small${isMastered ? " active-toggle" : ""}`}
                      onClick={() => onToggleMastered(c.id)}
                    >
                      {isMastered ? "已掌握" : "掌握"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
