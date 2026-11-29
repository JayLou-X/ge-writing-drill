import { useMemo, useState } from "react";
import type { ListeningExam, StudyStore } from "../types/quiz";
import { formatDuration, pct } from "../lib/storage";

interface ListeningListViewProps {
  listenings: ListeningExam[];
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type ListenFilter = "all" | "latest12" | "todo" | "done";

export function ListeningListView({
  listenings,
  store,
  onNavigate,
}: ListeningListViewProps) {
  const [filter, setFilter] = useState<ListenFilter>("all");

  const stats = useMemo(() => {
    const done = Object.keys(store.listening).length;
    const totalQ = listenings.reduce((acc, l) => acc + l.questions.length, 0);
    const bestSum = Object.values(store.listening).reduce(
      (acc, r) => acc + r.best,
      0
    );
    return { done, totalQ, bestSum, acc: pct(bestSum, totalQ) };
  }, [listenings, store.listening]);

  const filtered = useMemo(() => {
    return listenings.filter((l) => {
      const rec = store.listening[l.id];
      if (filter === "latest12") return l.isLatest18;
      if (filter === "todo") return !rec;
      if (filter === "done") return Boolean(rec);
      return true;
    });
  }, [filter, listenings, store.listening]);

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Listening · Audio + Bilingual Scripts</div>
          <h1>六级听力真题与原声音频 · {listenings.length} 套完整题库</h1>
          <p className="hero-desc">
            2023.06–2026.06 全部第 1 套与第 2 套独立真题听力（共 {stats.totalQ} 题；六级国考第 3 套共用同场第 1/2 套听力原声）。每套配备完整 `.m4a` 原声音频、篇目时间戳跳转、倍速调节与中英双语听力原文。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              已完成 <b>{stats.done}/{listenings.length}</b> 套
            </span>
            <span className="metric-chip tabular">
              累计答对 <b>{stats.bestSum}/{stats.totalQ}</b> 题
            </span>
          </div>
          <div className="hero-actions">
            {listenings[0] && (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(`#/listening/${listenings[0].id}`)}
              >
                练最新 {listenings[0].title} →
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills">
          {(
            [
              { id: "all", label: `全部 (${listenings.length})` },
              {
                id: "latest12",
                label: `近 6 考期 (${listenings.filter((l) => l.isLatest18).length})`,
              },
              {
                id: "todo",
                label: `未完成 (${listenings.filter((l) => !store.listening[l.id]).length})`,
              },
              { id: "done", label: `已作答 (${stats.done})` },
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

      <div className="grid">
        {filtered.map((l) => {
          const rec = store.listening[l.id];
          const total = l.questions.length;
          const isPerfect = Boolean(rec && rec.best >= total);
          const width = rec ? pct(rec.best, total) : 0;
          return (
            <button
              key={l.id}
              type="button"
              className="pcard"
              onClick={() => onNavigate(`#/listening/${l.id}`)}
            >
              <div className="pcard-top">
                <div className="pcard-index">
                  <span className="pcard-num tabular">
                    {String(l.no).padStart(2, "0")}
                  </span>
                  <span className="pcard-label">{l.title}</span>
                </div>
                <span className={`badge ${!rec ? "todo" : isPerfect ? "done" : "partial"} tabular`}>
                  {!rec ? "含原声音频" : `${rec.best}/${total}`}
                </span>
              </div>

              <div className="pcard-sub">
                Section A (Q1–8) · Section B (Q9–15) · Section C (Q16–25)
              </div>
              <div className="pcard-meta tabular">
                <span>25 题 · 7 组篇目定位</span>
                {l.durationSec && <span>时长 {formatDuration(l.durationSec)}</span>}
              </div>

              <div className="progress-track">
                <span
                  className={`progress-fill${isPerfect ? " perfect" : ""}`}
                  style={{ width: `${width}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
