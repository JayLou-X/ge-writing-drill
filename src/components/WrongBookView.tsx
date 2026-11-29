import { useMemo, useState } from "react";
import {
  clozeByNo,
  listeningById,
  matchingById,
  readingByNo,
} from "../data";
import type { StudyStore } from "../types/quiz";
import { buildBlankContext } from "../lib/storage";
import { CheckCircleIcon } from "./Icons";

interface WrongBookViewProps {
  store: StudyStore;
  onNavigate: (hash: string) => void;
  onRemoveWrong: (id: string) => void;
  onClearWrong: () => void;
}

type WrongFilter = "all" | "l" | "c" | "m" | "r";

export function WrongBookView({
  store,
  onNavigate,
  onRemoveWrong,
  onClearWrong,
}: WrongBookViewProps) {
  const [filter, setFilter] = useState<WrongFilter>("all");

  const sortedItems = useMemo(
    () => [...store.wrong].sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    [store.wrong]
  );

  const filteredItems = useMemo(() => {
    if (filter === "all") return sortedItems;
    return sortedItems.filter((w) => w.type === filter);
  }, [filter, sortedItems]);

  const counts = useMemo(() => {
    const res = { all: sortedItems.length, l: 0, c: 0, m: 0, r: 0 };
    for (const w of sortedItems) {
      res[w.type] += 1;
    }
    return res;
  }, [sortedItems]);

  if (sortedItems.length === 0) {
    return (
      <section>
        <div className="hero">
          <div>
            <div className="hero-eyebrow">Mistake Notebook</div>
            <h1>错题本</h1>
            <p className="hero-desc">
              听力、选词填空、长篇阅读与仔细阅读中的错题会自动收录到这里，再次答对后自动移出。
            </p>
          </div>
        </div>
        <div className="empty-state">
          <CheckCircleIcon />
          <h3>当前没有错题记录</h3>
          <p>去做一套六级听力、阅读或选词填空，错题会自动归档便于复习。</p>
          <div className="hero-actions" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => onNavigate("#/listening")}
            >
              去听六级真题
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onNavigate("#/reading")}
            >
              去刷仔细阅读
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">Mistake Notebook</div>
          <h1>错题本 · 共 {sortedItems.length} 题</h1>
          <p className="hero-desc">
            支持按题型筛选并一键跳回对应真题页面重练。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-actions">
            <button
              type="button"
              className="btn small ghost"
              onClick={() => {
                if (window.confirm(`确定清空全部 ${sortedItems.length} 条错题记录吗？`)) {
                  onClearWrong();
                }
              }}
            >
              清空错题本
            </button>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills">
          {(
            [
              { id: "all", label: `全部 (${counts.all})` },
              { id: "l", label: `听力 (${counts.l})` },
              { id: "c", label: `选词填空 (${counts.c})` },
              { id: "m", label: `长篇阅读 (${counts.m})` },
              { id: "r", label: `仔细阅读 (${counts.r})` },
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

      <div className="wrong-list">
        {filteredItems.map((w) => {
          if (w.type === "l" && w.paperKey && w.qNo !== undefined) {
            const exam = listeningById(w.paperKey);
            const q = exam?.questions.find((item) => item.qNo === w.qNo);
            if (!exam || !q) return null;
            return (
              <div key={w.id} className="quiz-card wrong-item">
                <div className="obj-head">
                  <span className="tag-badge">
                    听力 · {exam.title} · Q{q.qNo}
                  </span>
                  <div className="toolbar-right">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => onNavigate(`#/listening/${exam.id}`)}
                    >
                      去重练 →
                    </button>
                    <button
                      type="button"
                      className="btn small ghost"
                      onClick={() => onRemoveWrong(w.id)}
                    >
                      已掌握
                    </button>
                  </div>
                </div>
                <div className="obj-prompt">{q.stem || `Q${q.qNo}`}</div>
                <div className="obj-explain">
                  你的选择：<b>{w.chosen}</b> · 正确答案：<b>{q.answer}</b>
                  {q.explanation && <div style={{ marginTop: 4 }}>{q.explanation}</div>}
                </div>
              </div>
            );
          }

          if (w.type === "m" && w.paperKey && w.qNo !== undefined) {
            const m = matchingById(w.paperKey);
            const st = m?.statements.find((s) => s.qNo === w.qNo);
            if (!m || !st) return null;
            return (
              <div key={w.id} className="quiz-card wrong-item">
                <div className="obj-head">
                  <span className="tag-badge">
                    长篇阅读 · {m.paperTitle} · Q{st.qNo}
                  </span>
                  <div className="toolbar-right">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => onNavigate(`#/matching/${m.id}`)}
                    >
                      去重练 →
                    </button>
                    <button
                      type="button"
                      className="btn small ghost"
                      onClick={() => onRemoveWrong(w.id)}
                    >
                      已掌握
                    </button>
                  </div>
                </div>
                <div className="obj-prompt">{st.stem}</div>
                <div className="obj-explain">
                  你的选择：<b>{w.chosen}</b> · 正确答案：<b>{st.answer} 段</b>
                  {st.explanation && <div style={{ marginTop: 4 }}>{st.explanation}</div>}
                </div>
              </div>
            );
          }

          if (w.type === "r" && w.p !== undefined && w.q !== undefined) {
            const r = readingByNo(w.p);
            const q = r?.questions.find((item) => item.n === w.q);
            if (!r || !q) return null;
            return (
              <div key={w.id} className="quiz-card wrong-item">
                <div className="obj-head">
                  <span className="tag-badge">
                    仔细阅读 · {r.title} · Q{q.n}
                  </span>
                  <div className="toolbar-right">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => onNavigate(`#/read/${r.no}`)}
                    >
                      去重练 →
                    </button>
                    <button
                      type="button"
                      className="btn small ghost"
                      onClick={() => onRemoveWrong(w.id)}
                    >
                      已掌握
                    </button>
                  </div>
                </div>
                <div className="obj-prompt">{q.stem}</div>
                <div className="obj-explain">
                  你的选择：<b>{w.chosen}</b> · 正确答案：<b>{q.answer}</b>
                  {q.explanation && <div style={{ marginTop: 4 }}>{q.explanation}</div>}
                </div>
              </div>
            );
          }

          if (w.type === "c" && w.u !== undefined && w.i !== undefined) {
            const c = clozeByNo(w.u);
            if (!c) return null;
            const ctx = buildBlankContext(c, w.i);
            const right = c.answers[w.i];
            return (
              <div key={w.id} className="quiz-card wrong-item">
                <div className="obj-head">
                  <span className="tag-badge">
                    选词填空 · {c.title} · 第 {26 + w.i} 空
                  </span>
                  <div className="toolbar-right">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => onNavigate(`#/cloze/${c.no}`)}
                    >
                      去重练 →
                    </button>
                    <button
                      type="button"
                      className="btn small ghost"
                      onClick={() => onRemoveWrong(w.id)}
                    >
                      已掌握
                    </button>
                  </div>
                </div>
                <div className="obj-prompt">
                  {ctx.before} <b>({26 + w.i}) ______</b> {ctx.after}
                </div>
                <div className="obj-explain">
                  你的填入：<b>{w.chosen}</b> · 正确答案：<b>{right}</b>
                </div>
              </div>
            );
          }

          return null;
        })}
      </div>
    </section>
  );
}
