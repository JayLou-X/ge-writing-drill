import { useMemo, useState } from "react";
import type { StudyStore, TranslationTask, WritingTask } from "../types/quiz";
import { countEnglishWords } from "../lib/storage";
import { BookmarkIcon } from "./Icons";

interface WritingListViewProps {
  writings: WritingTask[];
  translations: TranslationTask[];
  initialTab?: "writing" | "translation";
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

type WritingFilter = "all" | "latest18" | "drafted" | "bookmarked";

export function WritingListView({
  writings,
  translations,
  initialTab = "writing",
  store,
  onNavigate,
}: WritingListViewProps) {
  const [tab, setTab] = useState<"writing" | "translation">(initialTab);
  const [filter, setFilter] = useState<WritingFilter>("all");
  const drafts = store.drafts || {};
  const bookmarks = useMemo(() => new Set(store.bookmarks || []), [store.bookmarks]);

  const activeTotal = tab === "writing" ? writings.length : translations.length;
  const wDrafted = writings.filter((w) => drafts[w.id]?.text.trim()).length;
  const tDrafted = translations.filter((t) => drafts[t.id]?.text.trim()).length;

  const filteredWritings = useMemo(() => {
    return writings.filter((w) => {
      if (filter === "latest18") return w.isLatest18;
      if (filter === "drafted") return Boolean(drafts[w.id]?.text.trim());
      if (filter === "bookmarked") return bookmarks.has(`w:${w.id}`);
      return true;
    });
  }, [bookmarks, drafts, filter, writings]);

  const filteredTranslations = useMemo(() => {
    return translations.filter((t) => {
      if (filter === "latest18") return t.isLatest18;
      if (filter === "drafted") return Boolean(drafts[t.id]?.text.trim());
      if (filter === "bookmarked") return bookmarks.has(`t:${t.id}`);
      return true;
    });
  }, [bookmarks, drafts, filter, translations]);

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Writing & Translation</div>
          <h1>
            {tab === "writing"
              ? `六级作文真题 · ${writings.length} 套真题与高分范文`
              : `六级段落翻译 · ${translations.length} 套汉译英与逐句精析`}
          </h1>
          <p className="hero-desc">
            完整覆盖 2023.06–2026.06 全部 {activeTotal} 套真题：写作配备 150–200 词实时计数、高分范文、参考译文与逐段解析；翻译配备中国文化/科技热词原文、参考英译与逐句拆解。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              作文草稿 <b>{wDrafted}/{writings.length}</b>
            </span>
            <span className="metric-chip tabular">
              翻译草稿 <b>{tDrafted}/{translations.length}</b>
            </span>
          </div>
          <div className="hero-actions">
            <div className="filter-pills">
              <button
                type="button"
                className={`fpill${tab === "writing" ? " active" : ""}`}
                onClick={() => setTab("writing")}
              >
                作文写作 ({writings.length})
              </button>
              <button
                type="button"
                className={`fpill${tab === "translation" ? " active" : ""}`}
                onClick={() => setTab("translation")}
              >
                段落翻译 ({translations.length})
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills">
          {(
            [
              { id: "all", label: `全部 (${activeTotal})` },
              {
                id: "latest18",
                label: "近 6 考期 18 套",
              },
              { id: "drafted", label: "已有草稿" },
              { id: "bookmarked", label: "收藏" },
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

      {tab === "writing" ? (
        <div className="grid">
          {filteredWritings.map((w) => {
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
                    <span className="pcard-label">{w.label}</span>
                    {isMarked && (
                      <span className="bookmark-star" title="已收藏">
                        <BookmarkIcon filled />
                      </span>
                    )}
                  </div>
                  <span className={`badge ${draftWords > 0 ? "done" : "todo"} tabular`}>
                    {draftWords > 0 ? `草稿 ${draftWords} 词` : "未练笔"}
                  </span>
                </div>
                <div className="pcard-sub">{w.enTitle}</div>
                <div className="pcard-excerpt">{w.prompt.replace(/\n+/g, " ")}</div>
                <div className="pcard-meta tabular">
                  <span>{w.minWords || 150}–{w.maxWords || 200} 词</span>
                  <span>含高分范文与结构拆解</span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid">
          {filteredTranslations.map((t) => {
            const draftText = drafts[t.id]?.text || "";
            const draftWords = draftText.trim() ? countEnglishWords(draftText) : 0;
            const isMarked = bookmarks.has(`t:${t.id}`);
            return (
              <button
                key={t.id}
                type="button"
                className="pcard"
                onClick={() => onNavigate(`#/translation/${t.id}`)}
              >
                <div className="pcard-top">
                  <div className="pcard-index">
                    <span className="pcard-num tabular">
                      {String(t.no).padStart(2, "0")}
                    </span>
                    <span className="pcard-label">{t.title}</span>
                    {isMarked && (
                      <span className="bookmark-star" title="已收藏">
                        <BookmarkIcon filled />
                      </span>
                    )}
                  </div>
                  <span className={`badge ${draftWords > 0 ? "done" : "todo"} tabular`}>
                    {draftWords > 0 ? `草稿 ${draftWords} 词` : "未练笔"}
                  </span>
                </div>
                <div className="pcard-excerpt">{t.prompt}</div>
                <div className="pcard-meta tabular">
                  <span>Part IV 汉译英段落翻译</span>
                  <span>含参考译文与逐句点拨</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
