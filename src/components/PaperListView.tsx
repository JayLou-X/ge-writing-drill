import { useMemo, useState } from "react";
import type { Cet6PaperMeta, StudyStore } from "../types/quiz";

interface PaperListViewProps {
  papers: Cet6PaperMeta[];
  vocabCount: number;
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type PaperFilter = "all" | "latest18" | "audio" | "2026" | "2025" | "2024" | "2023";

export function PaperListView({
  papers,
  vocabCount,
  store,
  onNavigate,
}: PaperListViewProps) {
  const [filter, setFilter] = useState<PaperFilter>("all");

  const filtered = useMemo(() => {
    return papers.filter((p) => {
      if (filter === "latest18") return p.isLatest18;
      if (filter === "audio") return p.hasAudio;
      if (filter === "2026" || filter === "2025" || filter === "2024" || filter === "2023") {
        return String(p.year) === filter;
      }
      return true;
    });
  }, [filter, papers]);

  const stats = useMemo(() => {
    const doneListening = Object.keys(store.listening).length;
    const doneCloze = Object.keys(store.cloze).length;
    const doneMatching = Object.keys(store.matching).length;
    const doneReading = Object.keys(store.reading).length;
    const doneDrafts = Object.keys(store.drafts || {}).length;
    return {
      doneListening,
      doneCloze,
      doneMatching,
      doneReading,
      doneDrafts,
      vocabDone: (store.vocabMastered || []).length,
    };
  }, [store]);

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Archive · 2023.06 – 2026.06</div>
          <h1>大学英语六级近三年真题全库 · {papers.length} 套完整真题</h1>
          <p className="hero-desc">
            完整收录 2023.06–2026.06 共 7 个考期 21 套真题（含最近 6 次统考 2023.12–2026.06 全部 18 套）：包含 14 套独立真题听力原声 `.m4a` 音频与双语原文、选词填空 21 篇、长篇阅读 21 篇、仔细阅读 42 篇、写作 21 题、翻译 21 题及 {vocabCount} 个六级核心词汇。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              听力音频 <b>{stats.doneListening}/14</b>
            </span>
            <span className="metric-chip tabular">
              长篇+选词 <b>{stats.doneMatching + stats.doneCloze}/42</b>
            </span>
            <span className="metric-chip tabular">
              仔细阅读 <b>{stats.doneReading}/42</b>
            </span>
            <span className="metric-chip tabular">
              已掌握词汇 <b>{stats.vocabDone}/{vocabCount}</b>
            </span>
          </div>
          <div className="hero-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => onNavigate("#/listening/2026-06-1")}
            >
              听最新 2026.06 真题音频 →
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onNavigate("#/mock")}
            >
              进入整卷模考 (125m)
            </button>
            <button
              type="button"
              className="btn subtle"
              onClick={() => onNavigate("#/vocab")}
            >
              背核心词汇 ({vocabCount})
            </button>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills" role="tablist" aria-label="按考期与类型筛选">
          {(
            [
              { id: "all", label: `全部真题 (${papers.length})` },
              {
                id: "latest18",
                label: `近 6 考期 18 套 (${papers.filter((p) => p.isLatest18).length})`,
              },
              {
                id: "audio",
                label: `含独立音频 (${papers.filter((p) => p.hasAudio).length})`,
              },
              { id: "2026", label: "2026 年" },
              { id: "2025", label: "2025 年" },
              { id: "2024", label: "2024 年" },
              { id: "2023", label: "2023 年" },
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
      </div>

      <div className="paper-grid">
        {filtered.map((p) => {
          const lRec = p.listeningId ? store.listening[p.listeningId] : undefined;
          const cRec = store.cloze[p.clozeNo];
          const mRec = store.matching[p.matchingId];
          const r1Rec = store.reading[p.readingNos[0]];
          const r2Rec = store.reading[p.readingNos[1]];
          const wDone = Boolean(store.drafts?.[p.writingId]?.text.trim());
          const tDone = Boolean(store.drafts?.[p.translationId]?.text.trim());

          return (
            <div key={p.paperKey} className="pcard paper-card">
              <div className="pcard-top">
                <div className="pcard-index">
                  <span className="pcard-num tabular">
                    {String(p.no).padStart(2, "0")}
                  </span>
                  <span className="pcard-label">{p.title}</span>
                </div>
                {p.hasAudio ? (
                  <span className="badge done">含真题音频</span>
                ) : (
                  <span className="badge todo">共用套1/2听力</span>
                )}
              </div>

              <div className="paper-links">
                {p.listeningId ? (
                  <button
                    type="button"
                    className={`paper-chip${lRec ? " done" : ""}`}
                    onClick={() => onNavigate(`#/listening/${p.listeningId}`)}
                  >
                    听力 {lRec ? `${lRec.best}/${lRec.total}` : "25题 · 音频"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="paper-chip muted"
                    onClick={() => onNavigate(`#/listening/${p.year}-${String(p.month).padStart(2, "0")}-1`)}
                    title="国考第3套不单独命制听力，可听同场第1/2套原声"
                  >
                    听力(同场卷1)
                  </button>
                )}

                <button
                  type="button"
                  className={`paper-chip${cRec ? " done" : ""}`}
                  onClick={() => onNavigate(`#/cloze/${p.clozeNo}`)}
                >
                  选词 {cRec ? `${cRec.best}/${cRec.total}` : "10空"}
                </button>

                <button
                  type="button"
                  className={`paper-chip${mRec ? " done" : ""}`}
                  onClick={() => onNavigate(`#/matching/${p.matchingId}`)}
                >
                  长篇 {mRec ? `${mRec.best}/${mRec.total}` : "10题"}
                </button>

                <button
                  type="button"
                  className={`paper-chip${r1Rec ? " done" : ""}`}
                  onClick={() => onNavigate(`#/read/${p.readingNos[0]}`)}
                >
                  精读1 {r1Rec ? `${r1Rec.best}/${r1Rec.total}` : "5题"}
                </button>

                <button
                  type="button"
                  className={`paper-chip${r2Rec ? " done" : ""}`}
                  onClick={() => onNavigate(`#/read/${p.readingNos[1]}`)}
                >
                  精读2 {r2Rec ? `${r2Rec.best}/${r2Rec.total}` : "5题"}
                </button>

                <button
                  type="button"
                  className={`paper-chip${wDone ? " done" : ""}`}
                  onClick={() => onNavigate(`#/writing/${p.writingId}`)}
                >
                  写作{wDone ? " ✓" : ""}
                </button>

                <button
                  type="button"
                  className={`paper-chip${tDone ? " done" : ""}`}
                  onClick={() => onNavigate(`#/translation/${p.translationId}`)}
                >
                  翻译{tDone ? " ✓" : ""}
                </button>
              </div>

              <div className="paper-foot">
                <button
                  type="button"
                  className="btn small"
                  onClick={() => onNavigate(`#/mock/${p.paperKey}`)}
                >
                  本套整卷模考 →
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
