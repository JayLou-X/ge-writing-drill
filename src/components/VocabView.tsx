import { useCallback, useEffect, useMemo, useState } from "react";
import type { StudyStore, VocabCard } from "../types/quiz";
import { pct, randomShuffle } from "../lib/storage";
import { buildVocabDeck } from "../lib/vocab";
import { isSpeechSupported, speakEnglish, stopSpeech } from "../lib/speech";
import { SearchIcon, ShuffleIcon, VolumeIcon } from "./Icons";

interface VocabViewProps {
  store: StudyStore;
  onToggleMastered: (id: string, mastered?: boolean) => void;
  onToggleSaved: (id: string) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
}

type VocabFilter =
  | "all"
  | "highfreq"
  | "appeared"
  | "saved"
  | "level3"
  | "level2"
  | "level1"
  | "todo"
  | "mastered";
type VocabMode = "flashcard" | "quiz" | "list";

interface QuizQuestion {
  card: VocabCard;
  direction: "en2cn" | "cn2en";
  options: Array<{ text: string; correct: boolean }>;
}

const PAGE_SIZE = 60;

export function VocabView({
  store,
  onToggleMastered,
  onToggleSaved,
  onNavigate,
  onToast,
}: VocabViewProps) {
  const baseDeck = useMemo(() => buildVocabDeck(), []);
  const masteredSet = useMemo(
    () => new Set(store.vocabMastered || []),
    [store.vocabMastered]
  );
  const savedSet = useMemo(
    () => new Set(store.vocabSaved || []),
    [store.vocabSaved]
  );

  const [filter, setFilter] = useState<VocabFilter>("highfreq");
  const [mode, setMode] = useState<VocabMode>("flashcard");
  const [query, setQuery] = useState("");
  const [orderSeed, setOrderSeed] = useState<string[] | null>(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [maskEn, setMaskEn] = useState(false);
  const [maskCn, setMaskCn] = useState(false);
  const [listLimit, setListLimit] = useState(PAGE_SIZE);

  const [quizItems, setQuizItems] = useState<QuizQuestion[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizChosen, setQuizChosen] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);

  const speechAvailable = isSpeechSupported();

  const counts = useMemo(() => {
    let highfreq = 0;
    let appeared = 0;
    let level3 = 0;
    let level2 = 0;
    let level1 = 0;
    let mastered = 0;
    for (const c of baseDeck) {
      if (c.examCount >= 3) highfreq += 1;
      if (c.examCount >= 1) appeared += 1;
      if (c.level === 3) level3 += 1;
      else if (c.level === 2) level2 += 1;
      else level1 += 1;
      if (masteredSet.has(c.id)) mastered += 1;
    }
    return {
      all: baseDeck.length,
      highfreq,
      appeared,
      saved: savedSet.size,
      level3,
      level2,
      level1,
      mastered,
      todo: baseDeck.length - mastered,
    };
  }, [baseDeck, masteredSet, savedSet]);

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = baseDeck.filter((c) => {
      if (filter === "highfreq" && c.examCount < 3) return false;
      if (filter === "appeared" && c.examCount < 1) return false;
      if (filter === "saved" && !savedSet.has(c.id)) return false;
      if (filter === "level3" && c.level !== 3) return false;
      if (filter === "level2" && c.level !== 2) return false;
      if (filter === "level1" && c.level !== 1) return false;
      if (filter === "mastered" && !masteredSet.has(c.id)) return false;
      if (filter === "todo" && masteredSet.has(c.id)) return false;
      if (!q) return true;
      return (
        c.term.toLowerCase().includes(q) ||
        c.meaning.toLowerCase().includes(q) ||
        (c.example && c.example.toLowerCase().includes(q))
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

  const generateQuizRound = useCallback(
    (source: VocabCard[]) => {
      const pool = source.length >= 4 ? source : baseDeck;
      const picked = randomShuffle(pool).slice(0, Math.min(10, pool.length));
      const items: QuizQuestion[] = picked.map((card, i) => {
        const direction: "en2cn" | "cn2en" = i % 2 === 0 ? "en2cn" : "cn2en";
        const distractors = randomShuffle(
          baseDeck.filter((other) => other.id !== card.id && other.meaning !== card.meaning)
        ).slice(0, 3);
        const options = randomShuffle([
          {
            text: direction === "en2cn" ? card.meaning : card.term,
            correct: true,
          },
          ...distractors.map((d) => ({
            text: direction === "en2cn" ? d.meaning : d.term,
            correct: false,
          })),
        ]);
        return { card, direction, options };
      });
      setQuizItems(items);
      setQuizIdx(0);
      setQuizChosen(null);
      setQuizScore(0);
    },
    [baseDeck]
  );

  useEffect(() => {
    setCardIdx(0);
    setFlipped(false);
    setListLimit(PAGE_SIZE);
    if (mode === "quiz") {
      generateQuizRound(filteredCards);
    }
  }, [filter, query, orderSeed, mode]); // eslint-disable-line react-hooks/exhaustive-deps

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
    onToast("已随机打乱词库顺序");
  };

  const currentQuiz = quizItems[quizIdx];
  const quizDone = mode === "quiz" && quizItems.length > 0 && quizIdx >= quizItems.length;

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Core Vocabulary · {counts.all} Words</div>
          <h1>六级词汇中心 · 大纲核心与近3年真题高频词</h1>
          <p className="hero-desc">
            汇总 {counts.all} 个六级核心大纲词汇（全配音标、词性、大纲分级），并自动关联 2023–2026 真题语料：其中 {counts.appeared} 词直接出自近三年真题，{counts.highfreq} 词出现 ≥3 次并附真题原句直达链接。支持闪卡背诵、英汉互译 4 选 1 自测与分页速览。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              总词汇 <b>{counts.all}</b>
            </span>
            <span className="metric-chip tabular">
              真题复现 <b>{counts.appeared}</b>
            </span>
            <span className="metric-chip tabular">
              已掌握 <b>{counts.mastered}</b>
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
                className={`fpill${mode === "quiz" ? " active" : ""}`}
                onClick={() => {
                  setMode("quiz");
                  generateQuizRound(filteredCards);
                }}
              >
                词汇自测 (10题)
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
              { id: "highfreq", label: `真题高频 ≥3次 (${counts.highfreq})` },
              { id: "appeared", label: `近3年真题词 (${counts.appeared})` },
              { id: "saved", label: `我的生词本 (${counts.saved})` },
              { id: "all", label: `全部大纲词 (${counts.all})` },
              { id: "level3", label: `冲刺 Lv.3 (${counts.level3})` },
              { id: "level2", label: `重点 Lv.2 (${counts.level2})` },
              { id: "level1", label: `基础 Lv.1 (${counts.level1})` },
              { id: "todo", label: `待复习 (${counts.todo})` },
              { id: "mastered", label: `已掌握 (${counts.mastered})` },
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
            placeholder="搜索英文单词、中文释义或真题例句…"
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
                Lv.{currentCard.level}
                {currentCard.examCount > 0 ? ` · 真题×${currentCard.examCount}` : ""}
              </span>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <button
                  type="button"
                  className={`btn small${savedSet.has(currentCard.id) ? " active-toggle" : ""}`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onToggleSaved(currentCard.id);
                  }}
                >
                  {savedSet.has(currentCard.id) ? "✓ 生词本" : "+ 生词本"}
                </button>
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
                点击卡片（或按 Space）翻转查看中文释义与真题原句例证
              </div>
            ) : (
              <div className="flashcard-back">
                <div className="flashcard-meaning">{currentCard.meaning}</div>
                {currentCard.example && (
                  <p className="flashcard-example">“{currentCard.example}”</p>
                )}
                {currentCard.examCount > 0 && (
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onNavigate(currentCard.navigateTo);
                    }}
                  >
                    回到真题出处 →
                  </button>
                )}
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
      ) : mode === "quiz" ? (
        <div className="quiz-card vocab-quiz-card">
          {quizDone ? (
            <div className="empty-state">
              <h3>
                本轮 10 题自测完成 · 得分 {quizScore}/{quizItems.length}（{pct(quizScore, quizItems.length)}%）
              </h3>
              <p>答对的词条已自动标记为「已掌握」，可以再来一组继续刷词。</p>
              <div className="hero-actions" style={{ justifyContent: "center" }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => generateQuizRound(filteredCards)}
                >
                  再来一组 10 题 →
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setMode("flashcard")}
                >
                  切回闪卡背诵
                </button>
              </div>
            </div>
          ) : (
            currentQuiz && (
              <div>
                <div className="quiz-head">
                  <span className="tag-badge tabular">
                    第 {quizIdx + 1} / {quizItems.length} 题 ·{" "}
                    {currentQuiz.direction === "en2cn" ? "英译中" : "中译英"}
                  </span>
                  <span className="score-chip tabular">
                    当前得分 {quizScore}/{quizIdx + (quizChosen !== null ? 1 : 0)}
                  </span>
                </div>

                <div className="vocab-quiz-prompt">
                  <div className="vocab-quiz-word">
                    {currentQuiz.direction === "en2cn"
                      ? currentQuiz.card.term
                      : currentQuiz.card.meaning}
                  </div>
                  {currentQuiz.direction === "en2cn" && (
                    <div className="vocab-quiz-sub">
                      {currentQuiz.card.phonetic ? `/${currentQuiz.card.phonetic}/` : ""}{" "}
                      {currentQuiz.card.pos || ""}
                      {speechAvailable && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ marginLeft: 8 }}
                          onClick={() => speakEnglish(currentQuiz.card.term, 0.92)}
                        >
                          <VolumeIcon />
                          <span>发音</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="q-opts">
                  {currentQuiz.options.map((opt, oi) => {
                    let cls = "opt";
                    if (quizChosen !== null) {
                      if (opt.correct) cls += " correct";
                      else if (oi === quizChosen) cls += " wrong";
                    }
                    return (
                      <button
                        key={oi}
                        type="button"
                        className={cls}
                        disabled={quizChosen !== null}
                        onClick={() => {
                          setQuizChosen(oi);
                          if (opt.correct) {
                            setQuizScore((s) => s + 1);
                            onToggleMastered(currentQuiz.card.id, true);
                          }
                        }}
                      >
                        <span className="opt-k">{["A", "B", "C", "D"][oi]}</span>
                        <span>{opt.text}</span>
                      </button>
                    );
                  })}
                </div>

                {quizChosen !== null && (
                  <div className="obj-explain" style={{ marginTop: 14 }}>
                    <div>
                      <b>{currentQuiz.card.term}</b>{" "}
                      {currentQuiz.card.phonetic ? `/${currentQuiz.card.phonetic}/` : ""}{" "}
                      {currentQuiz.card.pos || ""}：{currentQuiz.card.meaning}
                    </div>
                    {currentQuiz.card.example && (
                      <div style={{ marginTop: 4, color: "var(--muted)" }}>
                        真题例句：{currentQuiz.card.example}
                      </div>
                    )}
                    <div style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn small primary"
                        onClick={() => {
                          setQuizChosen(null);
                          setQuizIdx((i) => i + 1);
                        }}
                      >
                        {quizIdx + 1 >= quizItems.length ? "查看本轮成绩 →" : "下一题 →"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      ) : (
        <div className="quiz-card">
          <div className="quiz-head">
            <h2>词表速览（显示 {Math.min(listLimit, filteredCards.length)} / {filteredCards.length} 词）</h2>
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
            {filteredCards.slice(0, listLimit).map((c) => {
              const isMastered = masteredSet.has(c.id);
              return (
                <div key={c.id} className="vocab-row">
                  <div className="vocab-term-col">
                    <span className={`vocab-term${maskEn ? " masked" : ""}`}>
                      {c.term}
                    </span>
                    {c.phonetic && <span className="chip-pos">/{c.phonetic}/</span>}
                    {c.pos && <span className="chip-pos">{c.pos}</span>}
                  </div>
                  <div className={`vocab-mean-col${maskCn ? " masked" : ""}`}>
                    {c.meaning}
                  </div>
                  <div className="vocab-src-col">
                    {c.examCount > 0 ? `真题×${c.examCount}` : `Lv.${c.level}`}
                  </div>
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
                      className={`btn small${savedSet.has(c.id) ? " active-toggle" : ""}`}
                      onClick={() => onToggleSaved(c.id)}
                    >
                      {savedSet.has(c.id) ? "✓ 生词本" : "+ 生词"}
                    </button>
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

          {listLimit < filteredCards.length && (
            <div style={{ marginTop: 14, textAlign: "center" }}>
              <button
                type="button"
                className="btn"
                onClick={() => setListLimit((n) => n + PAGE_SIZE)}
              >
                加载更多（还有 {filteredCards.length - listLimit} 词）
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
