import { useMemo, useState } from "react";
import type { MatchingPassage, StudyStore } from "../types/quiz";
import { pct } from "../lib/storage";

interface MatchingListViewProps {
  matchings: MatchingPassage[];
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type MatchFilter = "all" | "real" | "mock" | "todo" | "done";

export function MatchingListView({
  matchings,
  store,
  onNavigate,
}: MatchingListViewProps) {
  const [filter, setFilter] = useState<MatchFilter>("all");

  const stats = useMemo(() => {
    const realCount = matchings.filter((m) => m.paperType !== "mock").length;
    const mockCount = matchings.filter((m) => m.paperType === "mock").length;
    const done = Object.keys(store.matching).length;
    const totalQ = matchings.reduce((a, m) => a + m.statements.length, 0);
    const bestSum = Object.values(store.matching).reduce(
      (a, r) => a + r.best,
      0
    );
    return { realCount, mockCount, done, totalQ, bestSum };
  }, [matchings, store.matching]);

  const filtered = useMemo(() => {
    return matchings.filter((m) => {
      const rec = store.matching[m.id];
      if (filter === "real") return m.paperType !== "mock";
      if (filter === "mock") return m.paperType === "mock";
      if (filter === "todo") return !rec;
      if (filter === "done") return Boolean(rec);
      return true;
    });
  }, [filter, matchings, store.matching]);

  const nextTodo = matchings.find((m) => !store.matching[m.id]) || matchings[0];

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Section B · Paragraph Matching</div>
          <h1>长篇阅读信息匹配 · {stats.realCount} 真题 + {stats.mockCount} 模拟</h1>
          <p className="hero-desc">
            顺序涵盖近三年 {stats.realCount} 套真题与 {stats.mockCount} 套模拟卷（共 {matchings.length} 篇 / {stats.totalQ} 题）。采用双栏对照排版，左侧带段号长文章，右侧快速匹配并附锚点定位解析。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              已完成 <b>{stats.done}/{matchings.length}</b> 篇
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
                onClick={() => onNavigate(`#/matching/${nextTodo.id}`)}
              >
                {store.matching[nextTodo.id]
                  ? `再刷 ${nextTodo.paperTitle}`
                  : `按顺序续刷 ${nextTodo.paperTitle}`}{" "}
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
              { id: "all", label: `全部 (${matchings.length})` },
              { id: "real", label: `近三年真题 (${stats.realCount})` },
              { id: "mock", label: `独立模拟卷 (${stats.mockCount})` },
              {
                id: "todo",
                label: `未完成 (${matchings.filter((m) => !store.matching[m.id]).length})`,
              },
              { id: "done", label: `已完成 (${stats.done})` },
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
        {filtered.map((m) => {
          const rec = store.matching[m.id];
          const total = m.statements.length;
          const isPerfect = Boolean(rec && rec.best >= total);
          const width = rec ? pct(rec.best, total) : 0;
          return (
            <button
              key={m.id}
              type="button"
              className="pcard"
              onClick={() => onNavigate(`#/matching/${m.id}`)}
            >
              <div className="pcard-top">
                <div className="pcard-index">
                  <span className="pcard-num tabular">
                    {String(m.no).padStart(2, "0")}
                  </span>
                  <span className="pcard-label">{m.paperTitle}</span>
                </div>
                <span
                  className={`badge ${
                    !rec ? (m.paperType === "mock" ? "partial" : "todo") : isPerfect ? "done" : "partial"
                  } tabular`}
                >
                  {!rec ? (m.paperType === "mock" ? "模拟·10题" : "10 题") : `${rec.best}/${total}`}
                </span>
              </div>

              <div className="pcard-sub">{m.title}</div>
              <div className="pcard-meta tabular">
                <span>
                  {m.paragraphs.length} 段（A–{m.paragraphs[m.paragraphs.length - 1]?.label}）
                </span>
                <span>10 道匹配题</span>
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
