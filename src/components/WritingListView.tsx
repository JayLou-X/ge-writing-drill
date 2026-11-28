import { useMemo, useState } from "react";
import type { StudyStore, WritingTask } from "../types/quiz";
import { countEnglishWords } from "../lib/storage";
import { BookmarkIcon } from "./Icons";

interface WritingListViewProps {
  writings: WritingTask[];
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type WritingFilter = "all" | "unit" | "zongxun" | "drafted" | "bookmarked";

export function WritingListView({
  writings,
  store,
  onNavigate,
}: WritingListViewProps) {
  const [filter, setFilter] = useState<WritingFilter>("all");
  const drafts = store.drafts || {};
  const bookmarks = useMemo(() => new Set(store.bookmarks || []), [store.bookmarks]);

  const counts = useMemo(() => {
    let unit = 0;
    let zongxun = 0;
    let drafted = 0;
    let bookmarked = 0;
    for (const w of writings) {
      if (w.group === "unit") unit += 1;
      else zongxun += 1;
      if (drafts[w.id]?.text.trim()) drafted += 1;
      if (bookmarks.has(`w:${w.id}`)) bookmarked += 1;
    }
    return { all: writings.length, unit, zongxun, drafted, bookmarked };
  }, [bookmarks, drafts, writings]);

  const filtered = useMemo(() => {
    return writings.filter((w) => {
      if (filter === "unit") return w.group === "unit";
      if (filter === "zongxun") return w.group === "zongxun";
      if (filter === "drafted") return Boolean(drafts[w.id]?.text.trim());
      if (filter === "bookmarked") return bookmarks.has(`w:${w.id}`);
      return true;
    });
  }, [bookmarks, drafts, filter, writings]);

  const unitItems = filtered.filter((w) => w.group === "unit");
  const zongxunItems = filtered.filter((w) => w.group === "zongxun");

  const renderCard = (w: WritingTask) => {
    const draftText = drafts[w.id]?.text || "";
    const draftWords = draftText.trim() ? countEnglishWords(draftText) : 0;
    const isMarked = bookmarks.has(`w:${w.id}`);

    return (
      <button
        key={w.id}
        type="button"
        className="pcard"
        onClick={() => onNavigate(`#/writing/${w.id}`)}
      >
        <div className="pcard-top">
          <div className="pcard-index">
            <span className="pcard-num tabular">
              {String(w.no).padStart(2, "0")}
            </span>
            <span className="pcard-label">{w.cnTitle}</span>
            {isMarked && (
              <span className="bookmark-star" title="已收藏">
                <BookmarkIcon filled />
              </span>
            )}
          </div>
          {draftWords > 0 ? (
            <span className="badge done tabular">草稿 {draftWords} 词</span>
          ) : (
            <span className="badge todo">未练笔</span>
          )}
        </div>

        <div className="pcard-sub">
          {w.label} · {w.enTitle}
        </div>
        <div className="pcard-excerpt">{w.prompt.replace(/\n+/g, " ")}</div>

        <div className="pcard-meta tabular">
          <span>
            {w.minWords && w.maxWords
              ? `字数要求 ${w.minWords}–${w.maxWords} 词`
              : `${w.samples.length} 篇格式范文`}
          </span>
          <span>{w.checklist.length} 项评分要点</span>
        </div>
      </button>
    );
  };

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">Writing Studio</div>
          <h1>作文精练 · 7 道真题与 8 篇范文</h1>
          <p className="hero-desc">
            完整收录习题册「第一部分 · 作文」全部补充题与综训 3 题库。支持在线写作实时字数统计、齐头式/缩进式切换、写作要点自查及核心表达「挖空背诵」。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              共 <b>{writings.length}</b> 道写作题
            </span>
            <span className="metric-chip tabular">
              范文 <b>{writings.reduce((a, w) => a + w.samples.length, 0)}</b> 篇
            </span>
            <span className="metric-chip tabular">
              已写草稿 <b>{counts.drafted}</b> 篇
            </span>
          </div>
          <div className="hero-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => onNavigate("#/writing/w1")}
            >
              从邀请函开始练笔 →
            </button>
            <button
              type="button"
              className="btn subtle"
              onClick={() => onNavigate("#/vocab")}
            >
              背诵作文高频表达
            </button>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills">
          {(
            [
              { id: "all", label: `全部 (${counts.all})` },
              { id: "unit", label: `应用文单元 (${counts.unit})` },
              { id: "zongxun", label: `综训 3 (${counts.zongxun})` },
              { id: "drafted", label: `已有草稿 (${counts.drafted})` },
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

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>当前筛选下没有写作题</h3>
          <p>切换上方筛选条件即可查看全部 7 道写作题。</p>
          <button type="button" className="btn" onClick={() => setFilter("all")}>
            查看全部写作题
          </button>
        </div>
      ) : (
        <>
          {unitItems.length > 0 && (
            <>
              <div className="sec-title">应用文写作 · 教材单元（3 篇）</div>
              <div className="grid">{unitItems.map(renderCard)}</div>
            </>
          )}
          {zongxunItems.length > 0 && (
            <>
              <div className="sec-title">综合写作 · 综训 3（4 篇 · 120–180 词）</div>
              <div className="grid">{zongxunItems.map(renderCard)}</div>
            </>
          )}
        </>
      )}
    </section>
  );
}
