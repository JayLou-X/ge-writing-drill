import { useMemo, useState } from "react";
import type { ClozePassage, StudyStore } from "../types/quiz";
import { pct } from "../lib/storage";

interface ClozeListViewProps {
  clozes: ClozePassage[];
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type ClozeFilter = "all" | "latest18" | "todo" | "done";

export function ClozeListView({
  clozes,
  store,
  onNavigate,
}: ClozeListViewProps) {
  const [filter, setFilter] = useState<ClozeFilter>("all");
  const doneCount = Object.keys(store.cloze).length;
  const totalBlanks = clozes.reduce((acc, c) => acc + c.answers.length, 0);
  const bestSum = Object.values(store.cloze).reduce((acc, r) => acc + r.best, 0);

  const filtered = useMemo(() => {
    return clozes.filter((c) => {
      const rec = store.cloze[c.no];
      if (filter === "latest18") return c.isLatest18;
      if (filter === "todo") return !rec;
      if (filter === "done") return Boolean(rec);
      return true;
    });
  }, [clozes, filter, store.cloze]);

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Section A · Banked Cloze (Q26–35)</div>
          <h1>选词填空 · {clozes.length} 篇真题全库</h1>
          <p className="hero-desc">
            2023.06–2026.06 全部 {clozes.length} 篇六级阅读 Section A 15 选 10 选词填空（共 {totalBlanks} 空），保留标准 A–O 词库排序、逐空词性槽分析与搭配解析。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              已完成 <b>{doneCount}/{clozes.length}</b> 篇
            </span>
            <span className="metric-chip tabular">
              累计答对 <b>{bestSum}/{totalBlanks}</b> 空
            </span>
          </div>
          <div className="hero-actions">
            {clozes[0] && (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(`#/cloze/${clozes[0].no}`)}
              >
                练最新 {clozes[0].title} →
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills">
          {(
            [
              { id: "all", label: `全部 (${clozes.length})` },
              {
                id: "latest18",
                label: `近 6 考期 18 套 (${clozes.filter((c) => c.isLatest18).length})`,
              },
              {
                id: "todo",
                label: `未完成 (${clozes.filter((c) => !store.cloze[c.no]).length})`,
              },
              { id: "done", label: `已作答 (${doneCount})` },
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
        {filtered.map((c) => {
          const rec = store.cloze[c.no];
          const total = c.answers.length;
          const width = rec ? pct(rec.best, total) : 0;
          const isPerfect = Boolean(rec && rec.best >= total);
          const badgeClass = !rec ? "todo" : isPerfect ? "done" : "partial";
          const badgeLabel = !rec
            ? "未完成"
            : isPerfect
            ? `满分 ${rec.best}/${total}`
            : `最好 ${rec.best}/${total}`;
          const excerpt = c.text.replace(/___/g, "____").replace(/\n+/g, " ");

          return (
            <button
              key={c.no}
              type="button"
              className="pcard"
              onClick={() => onNavigate(`#/cloze/${c.no}`)}
            >
              <div className="pcard-top">
                <div className="pcard-index">
                  <span className="pcard-num tabular">
                    {String(c.no).padStart(2, "0")}
                  </span>
                  <span className="pcard-label">{c.title}</span>
                </div>
                <span className={`badge ${badgeClass} tabular`}>{badgeLabel}</span>
              </div>

              <div className="pcard-excerpt">{excerpt}</div>

              <div className="pcard-meta tabular">
                <span>
                  {c.bank.length} 选 {total} · Q26–35
                </span>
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
