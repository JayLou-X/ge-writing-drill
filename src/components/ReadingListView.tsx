import { useMemo, useState } from "react";
import type { ReadingPassage, StudyStore } from "../types/quiz";
import { countWords, estimateReadingMinutes, pct } from "../lib/storage";
import { BookmarkIcon } from "./Icons";

interface ReadingListViewProps {
  readings: ReadingPassage[];
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type ReadingFilter = "all" | "latest18" | "todo" | "partial" | "perfect" | "bookmarked";

export function ReadingListView({
  readings,
  store,
  onNavigate,
}: ReadingListViewProps) {
  const [filter, setFilter] = useState<ReadingFilter>("all");
  const bookmarks = useMemo(() => new Set(store.bookmarks || []), [store.bookmarks]);

  const stats = useMemo(() => {
    const done = Object.keys(store.reading).length;
    const scores = Object.values(store.reading).map((r) => r.best);
    const totalQuestions = readings.reduce((acc, r) => acc + r.questions.length, 0);
    const bestSum = scores.reduce((acc, s) => acc + s, 0);
    const avg = scores.length ? (bestSum / scores.length).toFixed(1) : "—";
    const masteryPct = pct(bestSum, totalQuestions);
    return { done, totalQuestions, bestSum, avg, masteryPct };
  }, [readings, store.reading]);

  const counts = useMemo(() => {
    let todo = 0;
    let partial = 0;
    let perfect = 0;
    let bookmarked = 0;
    for (const r of readings) {
      const rec = store.reading[r.no];
      if (!rec) todo += 1;
      else if (rec.best >= r.questions.length) perfect += 1;
      else partial += 1;
      if (bookmarks.has(`r:${r.no}`)) bookmarked += 1;
    }
    return {
      all: readings.length,
      latest18: readings.filter((r) => r.isLatest18).length,
      todo,
      partial,
      perfect,
      bookmarked,
    };
  }, [bookmarks, readings, store.reading]);

  const filteredReadings = useMemo(() => {
    return readings.filter((r) => {
      const rec = store.reading[r.no];
      if (filter === "latest18") return r.isLatest18;
      if (filter === "todo") return !rec;
      if (filter === "perfect") return Boolean(rec && rec.best >= r.questions.length);
      if (filter === "partial") return Boolean(rec && rec.best < r.questions.length);
      if (filter === "bookmarked") return bookmarks.has(`r:${r.no}`);
      return true;
    });
  }, [bookmarks, filter, readings, store.reading]);

  const nextTodo = readings.find((r) => !store.reading[r.no]) || readings[0];

  const handleRandom = () => {
    const target = readings[Math.floor(Math.random() * readings.length)];
    if (target) onNavigate(`#/read/${target.no}`);
  };

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Section C · Careful Reading (Q46–55)</div>
          <h1>仔细阅读 · {readings.length} 篇真题精读训练</h1>
          <p className="hero-desc">
            已同步 2023.06–2026.06 共 {readings.length} 篇六级仔细阅读真题（共 {stats.totalQuestions} 题），内置逐段中文译文、原文证据句高亮定位、划词笔记与错题收集。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              已完成 <b>{stats.done}/{readings.length}</b> 篇
            </span>
            <span className="metric-chip tabular">
              平均 <b>{stats.avg}</b> 分
            </span>
            <span className="metric-chip tabular">
              累计 <b>{stats.bestSum}/{stats.totalQuestions}</b> 题（{stats.masteryPct}%）
            </span>
          </div>
          <div className="hero-actions">
            {nextTodo && (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(`#/read/${nextTodo.no}`)}
              >
                {store.reading[nextTodo.no]
                  ? `重新刷 ${nextTodo.title}`
                  : `继续练习 ${nextTodo.no}. ${nextTodo.title}`}{" "}
                →
              </button>
            )}
            <button type="button" className="btn" onClick={handleRandom}>
              随机抽一篇
            </button>
            <button
              type="button"
              className="btn subtle"
              onClick={() => onNavigate("#/mock")}
            >
              进入 125 分钟六级模考
            </button>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills" role="tablist" aria-label="按完成状态筛选">
          {(
            [
              { id: "all", label: `全部 (${counts.all})` },
              { id: "latest18", label: `近 6 考期 18 套 (${counts.latest18})` },
              { id: "todo", label: `未完成 (${counts.todo})` },
              { id: "partial", label: `待满分 (${counts.partial})` },
              { id: "perfect", label: `已满分 (${counts.perfect})` },
              { id: "bookmarked", label: `收藏 (${counts.bookmarked})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`fpill${filter === item.id ? " active" : ""}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filteredReadings.length === 0 ? (
        <div className="empty-state">
          <h3>当前筛选下没有篇目</h3>
          <p>切换上方筛选条件即可查看其他阅读篇章。</p>
          <button type="button" className="btn" onClick={() => setFilter("all")}>
            查看全部 {readings.length} 篇
          </button>
        </div>
      ) : (
        <div className="grid">
          {filteredReadings.map((r) => {
            const rec = store.reading[r.no];
            const total = r.questions.length;
            const words = countWords(r.text);
            const mins = estimateReadingMinutes(r.text);
            const paras = r.text.split("\n\n").filter(Boolean).length;
            const width = rec ? pct(rec.best, total) : 0;
            const isPerfect = Boolean(rec && rec.best >= total);
            const isMarked = bookmarks.has(`r:${r.no}`);
            const badgeClass = !rec ? "todo" : isPerfect ? "done" : "partial";
            const badgeLabel = !rec
              ? "未完成"
              : isPerfect
              ? `满分 ${rec.best}/${total}`
              : `最好 ${rec.best}/${total}`;

            return (
              <button
                key={r.no}
                type="button"
                className="pcard"
                onClick={() => onNavigate(`#/read/${r.no}`)}
              >
                <div className="pcard-top">
                  <div className="pcard-index">
                    <span className="pcard-num tabular">
                      {String(r.no).padStart(2, "0")}
                    </span>
                    <span className="pcard-label">{r.title}</span>
                    {isMarked && (
                      <span className="bookmark-star" title="已收藏">
                        <BookmarkIcon filled />
                      </span>
                    )}
                  </div>
                  <span className={`badge ${badgeClass} tabular`}>{badgeLabel}</span>
                </div>

                <div className="pcard-excerpt">{r.text.replace(/\n\n/g, " ")}</div>

                <div className="pcard-meta tabular">
                  <span>
                    {total} 题 · {paras} 段 · {words} 词
                  </span>
                  <span>约 {mins} 分钟</span>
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
      )}
    </section>
  );
}
