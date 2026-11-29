import { useCallback, useEffect, useMemo, useState } from "react";
import type { ClozeBankItem, ClozePassage, StudyStore } from "../types/quiz";
import { pct, randomShuffle } from "../lib/storage";
import { isSpeechSupported, speakEnglish } from "../lib/speech";
import { ShuffleIcon, VolumeIcon } from "./Icons";
import { InkCanvasSurface } from "./InkCanvasSurface";

interface ClozePracticeViewProps {
  passage: ClozePassage;
  prevPassage?: ClozePassage;
  nextPassage?: ClozePassage;
  store: StudyStore;
  onCheckCloze: (passageNo: number, filled: string[], score: number) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
  embedded?: boolean;
}

type ProseToken =
  | { type: "text"; text: string }
  | { type: "blank"; index: number };

export function ClozePracticeView({
  passage,
  prevPassage,
  nextPassage,
  store,
  onCheckCloze,
  onNavigate,
  onToast,
  embedded = false,
}: ClozePracticeViewProps) {
  const blanksCount = passage.answers.length;
  const hasMeaning = useMemo(
    () => passage.bank.some((b) => Boolean(b.meaning)),
    [passage.bank]
  );
  const hasReusableWord = useMemo(
    () =>
      new Set(passage.answers.map((a) => a.toLowerCase())).size <
      passage.answers.length,
    [passage.answers]
  );

  const [bank, setBank] = useState<ClozeBankItem[]>(() => passage.bank);
  const [filled, setFilled] = useState<Array<string | null>>(() =>
    new Array(blanksCount).fill(null)
  );
  const [checked, setChecked] = useState(false);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [focusedBlank, setFocusedBlank] = useState<number | null>(null);
  const [showMean, setShowMean] = useState(false);
  const [showZh, setShowZh] = useState(false);
  const [speakOnTap, setSpeakOnTap] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const speechAvailable = isSpeechSupported();

  useEffect(() => {
    setBank(passage.bank);
    setFilled(new Array(passage.answers.length).fill(null));
    setChecked(false);
    setSelectedWord(null);
    setFocusedBlank(null);
    setShowMean(false);
    setShowZh(false);
    setShowHint(false);
  }, [passage.no, passage.answers.length, passage.bank]);

  const usageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const word of filled) {
      if (word) {
        const key = word.toLowerCase();
        counts[key] = (counts[key] || 0) + 1;
      }
    }
    return counts;
  }, [filled]);

  const filledCount = useMemo(
    () => filled.filter((v) => Boolean(v)).length,
    [filled]
  );

  const paragraphs = useMemo(() => {
    const parts = passage.text.split("___");
    const result: ProseToken[][] = [[]];
    parts.forEach((part, idx) => {
      const chunks = part.split("\n");
      chunks.forEach((chunk, cIdx) => {
        if (cIdx > 0) result.push([]);
        if (chunk.length > 0) {
          result[result.length - 1].push({ type: "text", text: chunk });
        }
      });
      if (idx < parts.length - 1) {
        result[result.length - 1].push({ type: "blank", index: idx });
      }
    });
    return result.filter((p) => p.length > 0);
  }, [passage.text]);

  const findNextEmptyBlank = useCallback(
    (arr: Array<string | null>, fromIdx: number): number | null => {
      for (let i = fromIdx + 1; i < arr.length; i++) {
        if (!arr[i]) return i;
      }
      for (let i = 0; i < fromIdx; i++) {
        if (!arr[i]) return i;
      }
      return null;
    },
    []
  );

  const handleCheck = useCallback(() => {
    if (checked) return;
    const firstEmpty = filled.findIndex((v) => !v);
    if (firstEmpty >= 0) {
      setShowHint(true);
      setFocusedBlank(firstEmpty);
      const el = document.querySelector(`[data-blank="${firstEmpty}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const finalFilled = filled.map((v) => v || "");
    const score = passage.answers.filter(
      (ans, idx) => finalFilled[idx].toLowerCase() === ans.toLowerCase()
    ).length;
    onCheckCloze(passage.no, finalFilled, score);
    setChecked(true);
    setSelectedWord(null);
    setFocusedBlank(null);
    setShowMean(true);
    setShowHint(false);
  }, [checked, filled, onCheckCloze, passage.answers, passage.no]);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (checked) return;
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (ev.key === "Enter" && !ev.shiftKey && tag !== "BUTTON") {
        handleCheck();
        return;
      }

      if (focusedBlank === null) return;
      if (ev.key === "Backspace" || ev.key === "Delete") {
        ev.preventDefault();
        setFilled((prev) => {
          const next = prev.slice();
          next[focusedBlank] = null;
          return next;
        });
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        setFocusedBlank((focusedBlank + 1) % blanksCount);
      } else if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        setFocusedBlank((focusedBlank - 1 + blanksCount) % blanksCount);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [blanksCount, checked, focusedBlank, handleCheck]);

  const handleChipClick = (word: string) => {
    if (speakOnTap && speechAvailable) {
      speakEnglish(word, 0.95);
    }
    if (checked) return;
    setShowHint(false);

    if (focusedBlank !== null) {
      const nextFilled = filled.slice();
      nextFilled[focusedBlank] = word;
      setFilled(nextFilled);
      setSelectedWord(null);
      setFocusedBlank(findNextEmptyBlank(nextFilled, focusedBlank));
      return;
    }

    setSelectedWord((prev) => (prev === word ? null : word));
  };

  const handleBlankClick = (idx: number) => {
    if (checked) return;
    setShowHint(false);

    if (selectedWord) {
      const nextFilled = filled.slice();
      nextFilled[idx] = selectedWord;
      setFilled(nextFilled);
      setSelectedWord(null);
      setFocusedBlank(null);
      return;
    }

    if (filled[idx]) {
      const nextFilled = filled.slice();
      nextFilled[idx] = null;
      setFilled(nextFilled);
      setFocusedBlank(idx);
      return;
    }

    setFocusedBlank((prev) => (prev === idx ? null : idx));
    if (focusedBlank === idx) {
      onToast("已取消选中空格，可先点词库单词或重选空格");
    }
  };

  const handleReset = () => {
    setFilled(new Array(blanksCount).fill(null));
    setChecked(false);
    setSelectedWord(null);
    setFocusedBlank(null);
    setShowMean(false);
    setShowHint(false);
  };

  const emptyCount = blanksCount - filledCount;
  const rec = store.cloze[passage.no];
  const score = checked
    ? passage.answers.filter(
        (ans, idx) => (filled[idx] || "").toLowerCase() === ans.toLowerCase()
      ).length
    : 0;
  const isZc = passage.group === "zc";

  return (
    <section>
      {!embedded && (
      <div className="practice-head">
        <button
          type="button"
          className="btn ghost"
          onClick={() => onNavigate("#/cloze")}
        >
          ← 返回列表
        </button>

        <div className="practice-title-wrap">
          <div className="practice-title">
            <span>{passage.label || passage.title}</span>
            {passage.cn && <span>· {passage.cn}</span>}
            <span className="practice-meta tabular">
              {blanksCount} 空 · {passage.bank.length} 词
            </span>
          </div>
          {passage.cn && passage.label !== passage.title && (
            <div className="practice-meta">{passage.title}</div>
          )}
        </div>

        <div className="practice-right">
          {rec && (
            <span className="score-chip tabular">
              最好成绩 {rec.best}/{blanksCount}
            </span>
          )}
          {prevPassage && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/cloze/${prevPassage.no}`)}
            >
              ← 上{isZc ? "一篇" : "单元"}
            </button>
          )}
          {nextPassage && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(`#/cloze/${nextPassage.no}`)}
            >
              下{isZc ? "一篇" : "单元"} →
            </button>
          )}
        </div>
      </div>
      )}

      <InkCanvasSurface scopeKey={`cloze:${passage.no}`}>
      <div className="cloze-layout">
        <div className="bank-panel">
          <div className="bank-head">
            <span className="bank-title">Word Bank 词库</span>
            <span className="bank-progress tabular">
              已填 {filledCount} / {blanksCount}
            </span>

            <div className="bank-tools">
              {speechAvailable && (
                <button
                  type="button"
                  className={`btn small${speakOnTap ? " active-toggle" : ""}`}
                  onClick={() => setSpeakOnTap((v) => !v)}
                >
                  <VolumeIcon />
                  <span>{speakOnTap ? "点词发音：开" : "点词发音"}</span>
                </button>
              )}
              <button
                type="button"
                className="btn small"
                onClick={() => setBank((prev) => randomShuffle(prev))}
                disabled={checked}
              >
                <ShuffleIcon />
                <span>重新洗牌</span>
              </button>
              {hasMeaning && (
                <button
                  type="button"
                  className={`btn small${showMean ? " active-toggle" : ""}`}
                  onClick={() => setShowMean((v) => !v)}
                >
                  {showMean ? "隐藏音标与释义" : "显示音标与释义"}
                </button>
              )}
              {passage.zhPassage && (
                <button
                  type="button"
                  className={`btn small${showZh ? " active-toggle" : ""}`}
                  onClick={() => setShowZh((v) => !v)}
                >
                  {showZh ? "隐藏参考译文" : "参考译文"}
                </button>
              )}
            </div>
          </div>

          <div className="bank-chips">
            {bank.map((b) => {
              const usedTimes = usageCounts[b.word.toLowerCase()] || 0;
              const isActive = !checked && selectedWord === b.word;
              const cls = [
                "chip",
                isActive ? "active" : "",
                usedTimes > 0 ? "used" : "",
                checked ? "readonly" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <button
                  key={b.word}
                  type="button"
                  className={cls}
                  onClick={() => handleChipClick(b.word)}
                >
                  {b.key && <span className="chip-pos">{b.key}.</span>}
                  <span>{b.word}</span>
                  {usedTimes > 0 && (
                    <span className="chip-use tabular">×{usedTimes}</span>
                  )}
                  {showMean && b.phonetic && (
                    <span className="chip-pos">/{b.phonetic}/</span>
                  )}
                  {showMean && b.pos && <span className="chip-pos">{b.pos}</span>}
                  {showMean && b.meaning && (
                    <span className="chip-mean">{b.meaning}</span>
                  )}
                </button>
              );
            })}
          </div>

          {hasReusableWord && (
            <div className="bank-note">
              提示：本单元有一个单词需要重复使用，已使用过的词卡仍可再次点击填入。
            </div>
          )}
        </div>

        <div className="cloze-card">
          <div className="cloze-tip">
            {checked
              ? "核对完成：绿色为正确，红色为错选（箭头后为正确答案）。"
              : focusedBlank !== null
              ? `当前已锁定第 ${focusedBlank + 1} 空，点击上方词库单词即可快速填入（←/→ 可切换空格，Backspace 清除）。`
              : selectedWord
              ? `已选中「${selectedWord}」，点击文中任意横线填入。`
              : "操作提示：可先点上方单词再点横线；也可先点空白横线锁定位置，再连续点词自动跳转下一空。已填空格点击即可清除。"}
          </div>

          <div className="cloze-prose">
            {paragraphs.map((tokens, pIdx) => (
              <p key={pIdx}>
                {tokens.map((tok, tIdx) => {
                  if (tok.type === "text") {
                    return <span key={`t-${tIdx}`}>{tok.text}</span>;
                  }
                  const val = filled[tok.index];
                  const isOk =
                    Boolean(val) &&
                    val!.toLowerCase() === passage.answers[tok.index].toLowerCase();
                  const cls = [
                    "blank",
                    val ? "filled" : "",
                    !checked && focusedBlank === tok.index ? "focused" : "",
                    checked ? (isOk ? "ok" : "bad") : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <span key={`b-${tok.index}`}>
                      <button
                        type="button"
                        data-blank={tok.index}
                        className={cls}
                        onClick={() => handleBlankClick(tok.index)}
                        title={
                          checked
                            ? undefined
                            : val
                            ? "点击清空此空"
                            : `选中第 ${tok.index + 1} 空`
                        }
                      >
                        <span className="blank-idx tabular">{26 + tok.index}</span>
                        <span>{val || "______"}</span>
                      </button>
                      {checked && !isOk && (
                        <span className="blank-fix">→ {passage.answers[tok.index]}</span>
                      )}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>

          <div className="quiz-actions">
            {!checked && (
              <button type="button" className="btn primary" onClick={handleCheck}>
                检查答案
              </button>
            )}
            <button type="button" className="btn ghost" onClick={handleReset}>
              重做本篇
            </button>
            {showHint && emptyCount > 0 && (
              <span className="inline-hint">还有 {emptyCount} 空未填</span>
            )}
          </div>

          {checked && (
            <div className={`result-banner${score === blanksCount ? " good" : ""}`}>
              <div>
                <div className="result-sum tabular">
                  {score} / {blanksCount} 空正确
                </div>
                <span className="result-sub tabular">
                  正确率 {pct(score, blanksCount)}% · 最好成绩{" "}
                  {store.cloze[passage.no]?.best ?? score}/{blanksCount}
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
                  onClick={() => onNavigate(`#/cloze/${nextPassage.no}`)}
                >
                  下一篇 →
                </button>
              )}
            </div>
          )}

          {checked && passage.analyses && passage.analyses.length > 0 && (
            <div className="zh-panel" style={{ marginTop: 14 }}>
              <div className="zh-panel-title">逐空词性槽与搭配解析</div>
              {passage.analyses.map((a) => (
                <p key={a.qNo} style={{ margin: "6px 0", whiteSpace: "pre-line" }}>
                  {a.explanation}
                </p>
              ))}
            </div>
          )}

          {showZh && passage.zhPassage && (
            <div className="zh-panel">
              <div className="zh-panel-title">参考译文</div>
              {passage.zhPassage.split("\n\n").map((zp, i) => (
                <p key={i}>{zp}</p>
              ))}
            </div>
          )}

          <div className="legend">
            <span>
              <i
                style={{
                  background: "var(--accent-soft)",
                  border: "1px solid var(--accent-border)",
                }}
              />
              已填
            </span>
            <span>
              <i
                style={{
                  background: "var(--good-soft)",
                  border: "1px solid var(--good-border)",
                }}
              />
              正确
            </span>
            <span>
              <i
                style={{
                  background: "var(--bad-soft)",
                  border: "1px solid var(--bad-border)",
                }}
              />
              错误（箭头后为正确答案）
            </span>
          </div>
        </div>
      </div>
      </InkCanvasSurface>
    </section>
  );
}
