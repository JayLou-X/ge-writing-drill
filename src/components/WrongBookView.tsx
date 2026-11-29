import { useMemo, useState } from "react";
import { clozeByNo, objectiveById, readingByNo } from "../data";
import type { StudyStore } from "../types/quiz";
import { buildBlankContext } from "../lib/storage";
import { CheckCircleIcon } from "./Icons";

interface WrongBookViewProps {
  store: StudyStore;
  onNavigate: (hash: string) => void;
  onRemoveWrong: (id: string) => void;
  onClearWrong: () => void;
}

type WrongFilter = "all" | "objective" | "reading" | "textbook" | "zongce";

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
    return sortedItems.filter((w) => {
      if (filter === "all") return true;
      if (filter === "objective") {
        return w.type === "tf" || w.type === "terms" || w.type === "matching";
      }
      if (filter === "reading") return w.type === "r";
      if (w.type !== "c") return false;
      const c = w.u !== undefined ? clozeByNo(w.u) : undefined;
      if (!c) return false;
      if (filter === "zongce") return c.group === "zc";
      return c.group !== "zc";
    });
  }, [filter, sortedItems]);

  const counts = useMemo(() => {
    let objective = 0;
    let reading = 0;
    let textbook = 0;
    let zongce = 0;
    for (const w of sortedItems) {
      if (w.type === "tf" || w.type === "terms" || w.type === "matching") {
        objective += 1;
      } else if (w.type === "r") {
        reading += 1;
      } else {
        const c = w.u !== undefined ? clozeByNo(w.u) : undefined;
        if (c?.group === "zc") zongce += 1;
        else textbook += 1;
      }
    }
    return { all: sortedItems.length, objective, reading, textbook, zongce };
  }, [sortedItems]);

  if (sortedItems.length === 0) {
    return (
      <section>
        <div className="hero">
          <div>
            <div className="hero-eyebrow">Mistake Notebook</div>
            <h1>错题本</h1>
            <p className="hero-desc">
              做错的阅读选择题与选词填空会自动收录到这里，再次答对后自动移出。
            </p>
          </div>
        </div>
        <div className="empty-state">
          <CheckCircleIcon />
          <h3>当前没有错题记录</h3>
          <p>去刷几篇阅读或选词填空，错题会自动归档便于复习。</p>
          <div className="hero-actions" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => onNavigate("#/")}
            >
              开始刷阅读
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onNavigate("#/cloze")}
            >
              去做选词填空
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
          <h1>错题本 · {sortedItems.length} 题</h1>
          <p className="hero-desc">
            按最新作答倒序排列。可按题型筛选，重做答对后自动移除，也可手动标为已掌握。
          </p>
        </div>
        <div className="hero-side">
          <div className="hero-actions">
            <button
              type="button"
              className="btn small"
              onClick={() => {
                if (window.confirm("确定清空所有错题记录吗？")) {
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
              { id: "objective", label: `公文客观题 (${counts.objective})` },
              { id: "reading", label: `阅读理解 (${counts.reading})` },
              { id: "textbook", label: `公文填空 (${counts.textbook})` },
              { id: "zongce", label: `综训填空 (${counts.zongce})` },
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
          if (w.type === "r" && w.p !== undefined && w.q !== undefined) {
            const r = readingByNo(w.p);
            const q = r?.questions.find((item) => item.n === w.q);
            if (!r || !q) return null;
            const chosenOpt = q.options.find((o) => o.k === w.chosen);
            const rightOpt = q.options.find((o) => o.k === q.answer);

            return (
              <div key={w.id} className="wrong-item">
                <div className="wrong-top">
                  <span className="wrong-src">
                    阅读 · Passage {r.no} · 第 {q.n} 题
                  </span>
                </div>
                <div className="wrong-stem">{q.stem}</div>
                <div className="ans-row">
                  <span className="ans-lbl">你的答案</span>
                  <span className="ans-you">
                    {chosenOpt ? `${w.chosen}) ${chosenOpt.text}` : w.chosen}
                  </span>
                </div>
                <div className="ans-row">
                  <span className="ans-lbl">正确答案</span>
                  <span className="ans-right">
                    {q.answer}) {rightOpt?.text || ""}
                  </span>
                </div>
                <div className="wrong-actions">
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => onNavigate(`#/read/${r.no}`)}
                  >
                    去重做
                  </button>
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() => onRemoveWrong(w.id)}
                  >
                    标为已掌握
                  </button>
                </div>
              </div>
            );
          }

          if (w.type === "c" && w.u !== undefined && w.i !== undefined) {
            const c = clozeByNo(w.u);
            if (!c) return null;
            const answer = c.answers[w.i] || "";
            const bankMeta = c.bank.find(
              (b) => b.word.toLowerCase() === answer.toLowerCase()
            );
            const ctx = buildBlankContext(c, w.i);

            return (
              <div key={w.id} className="wrong-item">
                <div className="wrong-top">
                  <span className="wrong-src">
                    填空 · {c.label || `Unit ${c.no}`}
                    {c.cn ? ` · ${c.cn}` : ""} · 第 {w.i + 1} 空
                  </span>
                </div>
                <div className="wrong-stem">
                  <span>{ctx.before}</span>
                  <span className="wrong-blank" aria-label="空格" />
                  <span>{ctx.after}</span>
                </div>
                <div className="ans-row">
                  <span className="ans-lbl">你的答案</span>
                  <span className="ans-you">{w.chosen}</span>
                </div>
                <div className="ans-row">
                  <span className="ans-lbl">正确答案</span>
                  <span className="ans-right">
                    {answer}
                    {bankMeta?.pos ? ` (${bankMeta.pos})` : ""}
                    {bankMeta?.meaning ? ` · ${bankMeta.meaning}` : ""}
                  </span>
                </div>
                <div className="wrong-actions">
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => onNavigate(`#/cloze/${c.no}`)}
                  >
                    去重做
                  </button>
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() => onRemoveWrong(w.id)}
                  >
                    标为已掌握
                  </button>
                </div>
              </div>
            );
          }

          if (w.type === "tf" || w.type === "terms" || w.type === "matching") {
            const q = w.qid ? objectiveById(w.qid) : undefined;
            if (!q) return null;
            const modeLabel =
              w.type === "tf"
                ? "正误判断"
                : w.type === "terms"
                ? "名词解释"
                : "句意搭配";
            return (
              <div key={w.id} className="wrong-item">
                <div className="wrong-top">
                  <span className="wrong-src">
                    {modeLabel} · Unit {q.unitNumber} · {q.topic}
                  </span>
                </div>
                <div className="wrong-stem">
                  {q.prompt}
                  <div className="obj-zh" style={{ marginTop: 4 }}>
                    {q.zh}
                  </div>
                </div>
                <div className="ans-row">
                  <span className="ans-lbl">你的答案</span>
                  <span className="ans-you">{w.chosen}</span>
                </div>
                <div className="ans-row">
                  <span className="ans-lbl">正确答案</span>
                  <span className="ans-right">
                    {q.options[q.answer]}
                    {q.optionZh?.[q.answer] &&
                    q.optionZh[q.answer] !== q.options[q.answer]
                      ? ` (${q.optionZh[q.answer]})`
                      : ""}
                  </span>
                </div>
                <div className="obj-explain" style={{ marginTop: 8 }}>
                  <b>解析：</b>
                  {q.explanation}
                </div>
                <div className="wrong-actions">
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => onNavigate(`#/drill/${w.type}`)}
                  >
                    去重做
                  </button>
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() => onRemoveWrong(w.id)}
                  >
                    标为已掌握
                  </button>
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
