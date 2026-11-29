import { useMemo, useState } from "react";
import type { ListeningExam, StudyStore } from "../types/quiz";
import { formatDuration, pct } from "../lib/storage";

interface ListeningListViewProps {
  listenings: ListeningExam[];
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type ListenFilter = "all" | "real" | "mock" | "todo" | "done";

export function ListeningListView({
  listenings,
  store,
  onNavigate,
}: ListeningListViewProps) {
  const [filter, setFilter] = useState<ListenFilter>("all");

  const stats = useMemo(() => {
    const realCount = listenings.filter((l) => l.paperType !== "mock").length;
    const mockCount = listenings.filter((l) => l.paperType === "mock").length;
    const done = Object.keys(store.listening).length;
    const totalQ = listenings.reduce((acc, l) => acc + l.questions.length, 0);
    const bestSum = Object.values(store.listening).reduce(
      (acc, r) => acc + r.best,
      0
    );
    return { realCount, mockCount, done, totalQ, bestSum, acc: pct(bestSum, totalQ) };
  }, [listenings, store.listening]);

  const filtered = useMemo(() => {
    return listenings.filter((l) => {
      const rec = store.listening[l.id];
      if (filter === "real") return l.paperType !== "mock";
      if (filter === "mock") return l.paperType === "mock";
      if (filter === "todo") return !rec;
      if (filter === "done") return Boolean(rec);
      return true;
    });
  }, [filter, listenings, store.listening]);

  const nextTodo =
    listenings.find((l) => !store.listening[l.id]) || listenings[0];

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">
            CET-6 Listening · {stats.realCount} Real + {stats.mockCount} Mock
          </div>
          <h1>六级听力原声刷题 · {listenings.length} 套完整套卷</h1>
          <p className="hero-desc">
            包含近三年 6 次统考第 1/2 套独立真题听力（{stats.realCount} 套，国考第 3 套共用同场音频）与 {stats.mockCount} 套独立模拟卷听力，共 {stats.totalQ} 题。全套保持整套不切割，配备 `.m4a` 原声音频、篇目时间戳跳转、A–B 句段循环、倍速调节与双语原文。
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
            {nextTodo && (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(`#/listening/${nextTodo.id}`)}
              >
                {store.listening[nextTodo.id]
                  ? `再刷 ${nextTodo.title}`
                  : `按顺序续刷 ${nextTodo.title}`}{" "}
                →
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
              { id: "real", label: `近三年真题 (${stats.realCount})` },
              { id: "mock", label: `独立模拟卷 (${stats.mockCount})` },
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
                <span
                  className={`badge ${
                    rec ? (isPerfect ? "done" : "partial") : l.paperType === "mock" ? "partial" : "todo"
                  } tabular`}
                >
                  {rec
                    ? `${rec.best}/${total}`
                    : l.paperType === "mock"
                    ? "模拟 · 含音频"
                    : "含原声音频"}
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
