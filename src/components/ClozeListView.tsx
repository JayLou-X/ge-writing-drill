import type { ClozePassage, StudyStore } from "../types/quiz";
import { pct } from "../lib/storage";

interface ClozeListViewProps {
  clozes: ClozePassage[];
  zongce: ClozePassage[];
  store: StudyStore;
  onNavigate: (hash: string) => void;
}

export function ClozeListView({
  clozes,
  zongce,
  store,
  onNavigate,
}: ClozeListViewProps) {
  const all = [...clozes, ...zongce];
  const doneCount = Object.keys(store.cloze).length;
  const totalBlanks = all.reduce((acc, c) => acc + c.answers.length, 0);
  const bestSum = Object.values(store.cloze).reduce((acc, r) => acc + r.best, 0);

  const renderCard = (c: ClozePassage, displayIdx: number) => {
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
    const isZc = c.group === "zc";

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
              {String(displayIdx).padStart(2, "0")}
            </span>
            <span className="pcard-label">{c.label || `Unit ${c.no}`}</span>
          </div>
          <span className={`badge ${badgeClass} tabular`}>{badgeLabel}</span>
        </div>

        {c.cn ? (
          <>
            <div className="pcard-cn">{c.cn}</div>
            <div className="pcard-sub">{c.title}</div>
          </>
        ) : (
          <div className="pcard-excerpt">{excerpt}</div>
        )}

        <div className="pcard-meta tabular">
          <span>
            {total} 空 · {isZc ? `${c.bank.length} 选 ${total}` : `${c.bank.length} 词词库`}
          </span>
          {new Set(c.answers.map((a) => a.toLowerCase())).size < c.answers.length && (
            <span>含复选词</span>
          )}
        </div>

        <div className="progress-track">
          <span
            className={`progress-fill${isPerfect ? " perfect" : ""}`}
            style={{ width: `${width}%` }}
          />
        </div>
      </button>
    );
  };

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">Banked Cloze Drill</div>
          <h1>完型 / 选词填空 · {all.length} 篇完整题库</h1>
          <p className="hero-desc">
            包含公文应用文核心单元 {clozes.length} 篇与综训精练 {zongce.length} 篇（共 {totalBlanks} 空），完整配备音标、词义解析与全文参考译文。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              已完成 <b>{doneCount}/{all.length}</b> 篇
            </span>
            <span className="metric-chip tabular">
              累计答对 <b>{bestSum}/{totalBlanks}</b> 空
            </span>
          </div>
          <div className="hero-actions">
            <button
              type="button"
              className="btn subtle"
              onClick={() => onNavigate("#/bank")}
            >
              查看完整词库与答案
            </button>
          </div>
        </div>
      </div>

      <div className="sec-title">公文应用文填空 · {clozes.length} 篇</div>
      <div className="grid">{clozes.map((c, idx) => renderCard(c, idx + 1))}</div>

      {zongce.length > 0 && (
        <>
          <div className="sec-title">综合训练选词填空 · {zongce.length} 篇</div>
          <div className="grid">
            {zongce.map((c, idx) => renderCard(c, idx + 1))}
          </div>
        </>
      )}
    </section>
  );
}
