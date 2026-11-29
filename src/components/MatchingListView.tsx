import { useMemo, useState } from "react";
import type { MatchingPassage, StudyStore } from "../types/quiz";
import { pct } from "../lib/storage";

interface MatchingListViewProps {
  matchings: MatchingPassage[];
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type MatchFilter = "all" | "latest18" | "todo" | "done";

export function MatchingListView({
  matchings,
  store,
  onNavigate,
}: MatchingListViewProps) {
  const [filter, setFilter] = useState<MatchFilter>("all");

  const stats = useMemo(() => {
    const done = Object.keys(store.matching).length;
    const totalQ = matchings.reduce((a, m) => a + m.statements.length, 0);
    const bestSum = Object.values(store.matching).reduce(
      (a, r) => a + r.best,
      0
    );
    return { done, totalQ, bestSum };
  }, [matchings, store.matching]);

  const filtered = useMemo(() => {
    return matchings.filter((m) => {
      const rec = store.matching[m.id];
      if (filter === "latest18") return m.isLatest18;
      if (filter === "todo") return !rec;
      if (filter === "done") return Boolean(rec);
      return true;
    });
  }, [filter, matchings, store.matching]);

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Section B · Paragraph Matching</div>
          <h1>长篇阅读信息匹配 · {matchings.length} 篇完整真题</h1>
          <p className="hero-desc">
            2023.06–2026.06 全部 21 篇六级 Section B 段落信息匹配（每篇 10 题，共 {stats.totalQ} 题）。采用双栏对照排版，左侧带 A–O 段号长文章，右侧快速下拉配对并附强锚点定位解析。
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
            {matchings[0] && (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(`#/matching/${matchings[0].id}`)}
              >
                练最新 {matchings[0].paperTitle} →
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
              {
                id: "latest18",
                label: `近 6 考期 18 套 (${matchings.filter((m) => m.isLatest18).length})`,
              },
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
                <span className={`badge ${!rec ? "todo" : isPerfect ? "done" : "partial"} tabular`}>
                  {!rec ? "10 题" : `${rec.best}/${total}`}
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
