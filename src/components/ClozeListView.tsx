import { useMemo, useState } from "react";
import type { ClozePassage, StudyStore } from "../types/quiz";
import { pct } from "../lib/storage";

interface ClozeListViewProps {
  clozes: ClozePassage[];
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type ClozeFilter = "all" | "real" | "mock" | "todo" | "done";

export function ClozeListView({
  clozes,
  store,
  onNavigate,
}: ClozeListViewProps) {
  const [filter, setFilter] = useState<ClozeFilter>("all");
  const doneCount = Object.keys(store.cloze).length;
  const totalBlanks = clozes.reduce((acc, c) => acc + c.answers.length, 0);
  const bestSum = Object.values(store.cloze).reduce((acc, r) => acc + r.best, 0);
  const realCount = clozes.filter((c) => c.paperType !== "mock").length;
  const mockCount = clozes.filter((c) => c.paperType === "mock").length;

  const filtered = useMemo(() => {
    return clozes.filter((c) => {
      const rec = store.cloze[c.no];
      if (filter === "real") return c.paperType !== "mock";
      if (filter === "mock") return c.paperType === "mock";
      if (filter === "todo") return !rec;
      if (filter === "done") return Boolean(rec);
      return true;
    });
  }, [clozes, filter, store.cloze]);

  const nextTodo = clozes.find((c) => !store.cloze[c.no]) || clozes[0];

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Section A · Banked Cloze (Q26–35)</div>
          <h1>选词填空 · {realCount} 真题 + {mockCount} 模拟（共 {clozes.length} 篇）</h1>
          <p className="hero-desc">
            顺序收录近三年 {realCount} 套真题与 {mockCount} 套独立模拟卷 Section A 选词填空（共 {totalBlanks} 空），保留标准 A–O 词库、词性槽分析与搭配解析。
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
            {nextTodo && (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(`#/cloze/${nextTodo.no}`)}
              >
                {store.cloze[nextTodo.no]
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
              { id: "all", label: `全部 (${clozes.length})` },
              { id: "real", label: `近三年真题 (${realCount})` },
              { id: "mock", label: `独立模拟卷 (${mockCount})` },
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
          const badgeClass = !rec ? (c.paperType === "mock" ? "partial" : "todo") : isPerfect ? "done" : "partial";
          const badgeLabel = !rec
            ? c.paperType === "mock"
              ? "模拟卷"
              : "未完成"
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
