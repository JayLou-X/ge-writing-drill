import { useMemo, useState } from "react";
import { CET6_BANK } from "../data";
import type { Cet6PaperMeta, StudyStore } from "../types/quiz";
import { estimateCet6Readiness } from "../lib/storage";

interface PaperListViewProps {
  papers: Cet6PaperMeta[];
  vocabCount: number;
  store: StudyStore;
  onUpdateGoal: (goalScore?: number, examDate?: string) => void;
  onNavigate: (hash: string) => void;
}

type PaperFilter =
  | "all"
  | "real"
  | "mock"
  | "audio"
  | "2026"
  | "2025"
  | "2024"
  | "2023";

export function PaperListView({
  papers,
  vocabCount,
  store,
  onUpdateGoal,
  onNavigate,
}: PaperListViewProps) {
  const [filter, setFilter] = useState<PaperFilter>("all");

  const realPapers = useMemo(
    () => papers.filter((p) => p.paperType !== "mock"),
    [papers]
  );
  const mockPapers = useMemo(
    () => papers.filter((p) => p.paperType === "mock"),
    [papers]
  );

  const filtered = useMemo(() => {
    return papers.filter((p) => {
      if (filter === "real") return p.paperType !== "mock";
      if (filter === "mock") return p.paperType === "mock";
      if (filter === "audio") return p.hasAudio;
      if (
        filter === "2026" ||
        filter === "2025" ||
        filter === "2024" ||
        filter === "2023"
      ) {
        return p.paperType !== "mock" && String(p.year) === filter;
      }
      return true;
    });
  }, [filter, papers]);

  const stats = useMemo(() => {
    const doneListening = Object.keys(store.listening).length;
    const doneCloze = Object.keys(store.cloze).length;
    const doneMatching = Object.keys(store.matching).length;
    const doneReading = Object.keys(store.reading).length;
    const totalListen = CET6_BANK.listenings.length;
    return {
      doneListening,
      doneCloze,
      doneMatching,
      doneReading,
      totalListen,
      vocabDone: (store.vocabMastered || []).length,
    };
  }, [store]);

  const readiness = useMemo(
    () => estimateCet6Readiness(store, CET6_BANK),
    [store]
  );

  const goalScore = store.goalScore || 500;
  const examDate = store.examDate || "";
  const daysLeft = useMemo(() => {
    if (!examDate) return null;
    const target = new Date(`${examDate}T09:00:00`).getTime();
    if (Number.isNaN(target)) return null;
    const diff = Math.ceil((target - Date.now()) / (24 * 3600 * 1000));
    return diff;
  }, [examDate]);

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">
            CET-6 · 2023.12–2026.06 (18 Real) + 6 Mock Sets
          </div>
          <h1>
            大学英语六级全真与模拟套卷 · {realPapers.length} 套真题 +{" "}
            {mockPapers.length} 套模拟
          </h1>
          <p className="hero-desc">
            精准收录近三年全部 6 次统考 18 套真题（2023.12–2026.06，含 12 套独立真题原声与 6 套同场卷听力）与 6 套独立完整模拟卷（全配真人录音 .m4a 音频），总计 {papers.length} 套完整试卷、{stats.totalListen} 套原声听力、{vocabCount} 个核心词汇；支持整套顺序刷题、跨套专项顺序连刷及苹果/华为/小米等多品牌手写笔批注。
          </p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              听力音频{" "}
              <b>
                {stats.doneListening}/{stats.totalListen}
              </b>
            </span>
            <span className="metric-chip tabular">
              选词+长篇{" "}
              <b>
                {stats.doneMatching + stats.doneCloze}/{papers.length * 2}
              </b>
            </span>
            <span className="metric-chip tabular">
              仔细阅读{" "}
              <b>
                {stats.doneReading}/{papers.length * 2}
              </b>
            </span>
            <span className="metric-chip tabular">
              已掌握词汇{" "}
              <b>
                {stats.vocabDone}/{vocabCount}
              </b>
            </span>
          </div>
          <div className="hero-actions">
            {papers[0] && (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(`#/paper/${papers[0].paperKey}`)}
              >
                按套刷 {papers[0].shortTitle} →
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => onNavigate("#/mock")}
            >
              全真计时模考 (125m)
            </button>
            <button
              type="button"
              className="btn subtle"
              onClick={() => onNavigate("#/vocab")}
            >
              背词汇 ({vocabCount})
            </button>
          </div>
        </div>
      </div>

      <div className="readiness-bar">
        <div className="readiness-left">
          <div className="readiness-metric">
            <span className="practice-meta">当前估算成绩</span>
            <strong className="tabular readiness-score">
              {readiness.estimatedScore !== null
                ? `${readiness.estimatedScore} / 710`
                : "待测试"}
            </strong>
          </div>
          <div className="readiness-chips">
            <span className="metric-chip tabular">
              听力 <b>{readiness.listeningAcc ?? "—"}%</b>
            </span>
            <span className="metric-chip tabular">
              选词 <b>{readiness.clozeAcc ?? "—"}%</b>
            </span>
            <span className="metric-chip tabular">
              长篇 <b>{readiness.matchingAcc ?? "—"}%</b>
            </span>
            <span className="metric-chip tabular">
              精读 <b>{readiness.readingAcc ?? "—"}%</b>
            </span>
            <span className="metric-chip tabular">
              写译练笔 <b>{readiness.writingDoneCount}</b>
            </span>
          </div>
        </div>

        <div className="readiness-right">
          <label className="readiness-ctrl">
            <span>目标</span>
            <select
              className="matching-select"
              style={{ minWidth: 86, padding: "4px 8px" }}
              value={goalScore}
              onChange={(ev) =>
                onUpdateGoal(Number(ev.target.value), examDate || undefined)
              }
            >
              {[425, 500, 550, 600].map((g) => (
                <option key={g} value={g}>
                  {g} 分
                </option>
              ))}
            </select>
          </label>
          <label className="readiness-ctrl">
            <span>考期</span>
            <input
              type="date"
              className="date-input"
              value={examDate}
              onChange={(ev) => onUpdateGoal(goalScore, ev.target.value)}
            />
          </label>
          {daysLeft !== null && (
            <span className="badge partial tabular">
              {daysLeft >= 0 ? `距开考 ${daysLeft} 天` : "考期已过"}
            </span>
          )}
          {readiness.weakest && (
            <button
              type="button"
              className="btn small"
              onClick={() => onNavigate(readiness.weakest!.routeHash)}
            >
              补弱项：{readiness.weakest.label} ({readiness.weakest.accuracy}%) →
            </button>
          )}
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills" role="tablist" aria-label="按考期与类型筛选">
          {(
            [
              { id: "all", label: `全部套卷 (${papers.length})` },
              { id: "real", label: `近三年真题 (${realPapers.length})` },
              { id: "mock", label: `独立模拟卷 (${mockPapers.length})` },
              {
                id: "audio",
                label: `含独立音频 (${papers.filter((p) => p.hasAudio).length})`,
              },
              { id: "2026", label: "2026" },
              { id: "2025", label: "2025" },
              { id: "2024", label: "2024" },
              { id: "2023", label: "2023" },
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

      <div className="paper-grid">
        {filtered.map((p) => {
          const lRec = p.listeningId ? store.listening[p.listeningId] : undefined;
          const cRec = store.cloze[p.clozeNo];
          const mRec = store.matching[p.matchingId];
          const r1Rec = store.reading[p.readingNos[0]];
          const r2Rec = store.reading[p.readingNos[1]];
          const wDone = Boolean(store.drafts?.[p.writingId]?.text.trim());
          const tDone = Boolean(store.drafts?.[p.translationId]?.text.trim());

          return (
            <div key={p.paperKey} className="pcard paper-card">
              <div className="pcard-top">
                <div className="pcard-index">
                  <span className="pcard-num tabular">
                    {String(p.no).padStart(2, "0")}
                  </span>
                  <span className="pcard-label">{p.title}</span>
                </div>
                {p.paperType === "mock" ? (
                  <span className="badge partial">模拟卷 · 含音频</span>
                ) : p.hasAudio ? (
                  <span className="badge done">真题 · 含音频</span>
                ) : (
                  <span className="badge todo">真题 · 共用卷1/2</span>
                )}
              </div>

              <div className="paper-links">
                {p.listeningId ? (
                  <button
                    type="button"
                    className={`paper-chip${lRec ? " done" : ""}`}
                    onClick={() => onNavigate(`#/listening/${p.listeningId}`)}
                  >
                    听力 {lRec ? `${lRec.best}/${lRec.total}` : "25题·音频"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="paper-chip muted"
                    onClick={() =>
                      onNavigate(
                        `#/listening/${p.year}-${String(p.month).padStart(2, "0")}-1`
                      )
                    }
                    title="国考第3套不单独命制听力，可听同场第1/2套原声"
                  >
                    听力(同场卷1)
                  </button>
                )}

                <button
                  type="button"
                  className={`paper-chip${cRec ? " done" : ""}`}
                  onClick={() => onNavigate(`#/cloze/${p.clozeNo}`)}
                >
                  选词 {cRec ? `${cRec.best}/${cRec.total}` : "10空"}
                </button>

                <button
                  type="button"
                  className={`paper-chip${mRec ? " done" : ""}`}
                  onClick={() => onNavigate(`#/matching/${p.matchingId}`)}
                >
                  长篇 {mRec ? `${mRec.best}/${mRec.total}` : "10题"}
                </button>

                <button
                  type="button"
                  className={`paper-chip${r1Rec ? " done" : ""}`}
                  onClick={() => onNavigate(`#/read/${p.readingNos[0]}`)}
                >
                  精读1 {r1Rec ? `${r1Rec.best}/${r1Rec.total}` : "5题"}
                </button>

                <button
                  type="button"
                  className={`paper-chip${r2Rec ? " done" : ""}`}
                  onClick={() => onNavigate(`#/read/${p.readingNos[1]}`)}
                >
                  精读2 {r2Rec ? `${r2Rec.best}/${r2Rec.total}` : "5题"}
                </button>

                <button
                  type="button"
                  className={`paper-chip${wDone ? " done" : ""}`}
                  onClick={() => onNavigate(`#/writing/${p.writingId}`)}
                >
                  写作{wDone ? " ✓" : ""}
                </button>

                <button
                  type="button"
                  className={`paper-chip${tDone ? " done" : ""}`}
                  onClick={() => onNavigate(`#/translation/${p.translationId}`)}
                >
                  翻译{tDone ? " ✓" : ""}
                </button>
              </div>

              <div className="paper-foot" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn small primary"
                  onClick={() => onNavigate(`#/paper/${p.paperKey}`)}
                >
                  按套刷题 →
                </button>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => onNavigate(`#/mock/${p.paperKey}`)}
                >
                  整卷模考 (125m)
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
