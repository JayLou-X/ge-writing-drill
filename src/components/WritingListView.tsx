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

type WritingFilter = "all" | "real" | "mock" | "drafted" | "bookmarked";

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

  const activeItems = tab === "writing" ? writings : translations;
  const realCount = activeItems.filter((x) => x.paperType !== "mock").length;
  const mockCount = activeItems.filter((x) => x.paperType === "mock").length;
  const wDrafted = writings.filter((w) => drafts[w.id]?.text.trim()).length;
  const tDrafted = translations.filter((t) => drafts[t.id]?.text.trim()).length;

  const filteredWritings = useMemo(() => {
    return writings.filter((w) => {
      if (filter === "real") return w.paperType !== "mock";
      if (filter === "mock") return w.paperType === "mock";
      if (filter === "drafted") return Boolean(drafts[w.id]?.text.trim());
      if (filter === "bookmarked") return bookmarks.has(`w:${w.id}`);
      return true;
    });
  }, [bookmarks, drafts, filter, writings]);

  const filteredTranslations = useMemo(() => {
    return translations.filter((t) => {
      if (filter === "real") return t.paperType !== "mock";
      if (filter === "mock") return t.paperType === "mock";
      if (filter === "drafted") return Boolean(drafts[t.id]?.text.trim());
      if (filter === "bookmarked") return bookmarks.has(`t:${t.id}`);
      return true;
    });
  }, [bookmarks, drafts, filter, translations]);

  const nextWriting = writings.find((w) => !drafts[w.id]?.text.trim()) || writings[0];
  const nextTrans =
    translations.find((t) => !drafts[t.id]?.text.trim()) || translations[0];

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">CET-6 Writing & Translation</div>
          <h1>
            {tab === "writing"
              ? `六级写作 · ${realCount} 真题 + ${mockCount} 模拟`
              : `六级段落翻译 · ${realCount} 真题 + ${mockCount} 模拟`}
          </h1>
          <p className="hero-desc">
            完整覆盖近三年 18 套真题与 6 套独立模拟卷：写作配备 150–200 词计数、高分句型模板、已用核心词检测与高分范文；翻译配备参考英译与逐句解析。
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
          <div className="hero-actions" style={{ gap: 8, flexWrap: "wrap" }}>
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
            {tab === "writing" && nextWriting && (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(`#/writing/${nextWriting.id}`)}
              >
                按顺序续写 →
              </button>
            )}
            {tab === "translation" && nextTrans && (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(`#/translation/${nextTrans.id}`)}
              >
                按顺序续译 →
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills">
          {(
            [
              { id: "all", label: `全部 (${activeItems.length})` },
              { id: "real", label: `近三年真题 (${realCount})` },
              { id: "mock", label: `独立模拟卷 (${mockCount})` },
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
                  <span
                    className={`badge ${
                      draftWords > 0 ? "done" : w.paperType === "mock" ? "partial" : "todo"
                    } tabular`}
                  >
                    {draftWords > 0
                      ? `草稿 ${draftWords} 词`
                      : w.paperType === "mock"
                      ? "模拟卷"
                      : "未练笔"}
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
                  <span
                    className={`badge ${
                      draftWords > 0 ? "done" : t.paperType === "mock" ? "partial" : "todo"
                    } tabular`}
                  >
                    {draftWords > 0
                      ? `草稿 ${draftWords} 词`
                      : t.paperType === "mock"
                      ? "模拟卷"
                      : "未练笔"}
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
