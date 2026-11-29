import { useMemo, useState } from "react";
import { ALL_OBJECTIVES, objectivesByMode } from "../data";
import type { ObjectiveMode, ObjectiveQuestion, StudyStore } from "../types/quiz";
import { pct, randomShuffle } from "../lib/storage";
import { isSpeechSupported, speakEnglish } from "../lib/speech";
import { ShuffleIcon, VolumeIcon } from "./Icons";

interface ObjectiveDrillViewProps {
  mode: ObjectiveMode;
  store: StudyStore;
  onAnswerObjective: (question: ObjectiveQuestion, chosenIdx: number) => void;
  onResetObjective?: (questionId: string) => void;
  onResetObjectiveMode?: (mode: ObjectiveMode) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
}

const MODE_META: Record<
  ObjectiveMode,
  {
    eyebrow: string;
    title: string;
    desc: string;
    shortLabel: string;
  }
> = {
  tf: {
    eyebrow: "True / False · Unit 1–5",
    title: "正误判断 · 公文核心考点",
    desc: "依据复习手册与思维导图编写，判断英文陈述是否符合应用文格式与写作规范，即选即评并附详细解析。",
    shortLabel: "正误判断",
  },
  terms: {
    eyebrow: "Term Definition · Unit 1–5",
    title: "名词解释 · 公文要素配对",
    desc: "根据英文定义选出对应的公文组成部分或工程文书概念，支持中英对照与离线发音。",
    shortLabel: "名词解释",
  },
  matching: {
    eyebrow: "Sentence Matching · Unit 1–5",
    title: "句意搭配 · 片段归属识别",
    desc: "阅读真实公文英文片段，判断其所属的功能段落或格式要素，强化结构与语体识别。",
    shortLabel: "句意搭配",
  },
};

const UNIT_TOPICS: Array<{ unit: number; label: string }> = [
  { unit: 1, label: "Unit 1 邀请函" },
  { unit: 2, label: "Unit 2 会议纪要" },
  { unit: 3, label: "Unit 3 谅解备忘录" },
  { unit: 4, label: "Unit 4 可研报告" },
  { unit: 5, label: "Unit 5 招标公告" },
];

type StatusFilter = "all" | "todo" | "wrong" | "correct";

export function ObjectiveDrillView({
  mode,
  store,
  onAnswerObjective,
  onResetObjective,
  onResetObjectiveMode,
  onNavigate,
  onToast,
}: ObjectiveDrillViewProps) {
  const [unitFilter, setUnitFilter] = useState<number | "all">("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showZh, setShowZh] = useState(false);
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);

  const speechAvailable = isSpeechSupported();
  const objectiveMap = store.objective || {};
  const list = useMemo(() => objectivesByMode(mode), [mode]);
  const meta = MODE_META[mode];

  const stats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const q of list) {
      const rec = objectiveMap[q.id];
      if (rec) {
        answered += 1;
        if (rec.correct) correct += 1;
      }
    }
    return {
      total: list.length,
      answered,
      correct,
      wrong: answered - correct,
      todo: list.length - answered,
      acc: pct(correct, answered),
    };
  }, [list, objectiveMap]);

  const filtered = useMemo(() => {
    const base = list.filter((q) => {
      if (unitFilter !== "all" && q.unitNumber !== unitFilter) return false;
      const rec = objectiveMap[q.id];
      if (statusFilter === "todo") return !rec;
      if (statusFilter === "correct") return Boolean(rec && rec.correct);
      if (statusFilter === "wrong") return Boolean(rec && !rec.correct);
      return true;
    });
    if (!shuffledIds) return base;
    const byId = new Map(base.map((q) => [q.id, q]));
    const ordered: ObjectiveQuestion[] = [];
    for (const id of shuffledIds) {
      const item = byId.get(id);
      if (item) ordered.push(item);
    }
    for (const q of base) {
      if (!shuffledIds.includes(q.id)) ordered.push(q);
    }
    return ordered;
  }, [list, objectiveMap, shuffledIds, statusFilter, unitFilter]);

  const handleShuffle = () => {
    setShuffledIds(randomShuffle(list.map((q) => q.id)));
    onToast("已随机打乱题目顺序");
  };

  const letters = ["A", "B", "C", "D"];

  return (
    <section>
      <div className="hero">
        <div>
          <div className="hero-eyebrow">{meta.eyebrow}</div>
          <h1>
            {meta.title} · {list.length} 题
          </h1>
          <p className="hero-desc">{meta.desc}</p>
        </div>

        <div className="hero-side">
          <div className="hero-stats">
            <span className="metric-chip tabular">
              已练 <b>{stats.answered}/{stats.total}</b> 题
            </span>
            <span className="metric-chip tabular">
              答对 <b>{stats.correct}</b>（{stats.acc}%）
            </span>
            <span className="metric-chip tabular">
              全库客观题 <b>{ALL_OBJECTIVES.length}</b> 题
            </span>
          </div>

          <div className="hero-actions">
            {(["tf", "terms", "matching"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={`btn small${mode === m ? " primary" : ""}`}
                onClick={() => {
                  setShuffledIds(null);
                  setStatusFilter("all");
                  onNavigate(`#/drill/${m}`);
                }}
              >
                {MODE_META[m].shortLabel} ({objectivesByMode(m).length})
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bank-controls">
        <div className="filter-pills" role="tablist" aria-label="按单元筛选">
          <button
            type="button"
            className={`fpill${unitFilter === "all" ? " active" : ""}`}
            onClick={() => setUnitFilter("all")}
          >
            全部单元
          </button>
          {UNIT_TOPICS.map((u) => (
            <button
              key={u.unit}
              type="button"
              className={`fpill${unitFilter === u.unit ? " active" : ""}`}
              onClick={() => setUnitFilter(u.unit)}
            >
              {u.label}
            </button>
          ))}
        </div>

        <div className="toolbar-right">
          <button
            type="button"
            className={`btn small${showZh ? " active-toggle" : ""}`}
            onClick={() => setShowZh((v) => !v)}
          >
            {showZh ? "隐藏中文译文" : "显示中文译文"}
          </button>
          <button type="button" className="btn small" onClick={handleShuffle}>
            <ShuffleIcon />
            <span>乱序</span>
          </button>
          {onResetObjectiveMode && (
            <button
              type="button"
              className="btn small ghost"
              disabled={stats.answered === 0}
              onClick={() => {
                if (
                  stats.answered > 0 &&
                  !window.confirm(
                    `确定清空「${meta.shortLabel}」的全部 ${stats.answered} 条作答记录并重做吗？`
                  )
                ) {
                  return;
                }
                onResetObjectiveMode(mode);
                onToast(`已重置「${meta.shortLabel}」作答记录`);
              }}
            >
              重置本模块
            </button>
          )}
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-pills" role="tablist" aria-label="按作答状态筛选">
          {(
            [
              { id: "all", label: `全部 (${stats.total})` },
              { id: "todo", label: `未做 (${stats.todo})` },
              { id: "wrong", label: `错题 (${stats.wrong})` },
              { id: "correct", label: `已对 (${stats.correct})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              className={`fpill${statusFilter === f.id ? " active" : ""}`}
              onClick={() => setStatusFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>当前筛选下没有题目</h3>
          <p>切换单元或作答状态筛选，即可浏览其他题目。</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setUnitFilter("all");
              setStatusFilter("all");
            }}
          >
            重置筛选
          </button>
        </div>
      ) : (
        <div className="obj-list">
          {filtered.map((q, idx) => {
            const rec = objectiveMap[q.id];
            const answered = Boolean(rec);
            return (
              <div
                key={q.id}
                className={`quiz-card obj-card${
                  rec ? (rec.correct ? " is-ok" : " is-bad") : ""
                }`}
              >
                <div className="obj-head">
                  <div className="pcard-index">
                    <span className="pcard-num tabular">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="tag-badge">
                      Unit {q.unitNumber} · {q.topic}
                    </span>
                    {q.source && q.source.length > 0 && (
                      <span className="practice-meta">{q.source[0]}</span>
                    )}
                  </div>
                  <div className="toolbar-right">
                    {speechAvailable && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => speakEnglish(q.prompt, 0.94)}
                        title="朗读题干"
                      >
                        <VolumeIcon />
                        <span>朗读</span>
                      </button>
                    )}
                    {rec && (
                      <span
                        className={`badge tabular ${
                          rec.correct ? "done" : "partial"
                        }`}
                      >
                        {rec.correct ? "回答正确" : "回答错误"}
                      </span>
                    )}
                  </div>
                </div>

                <div className="obj-prompt">{q.prompt}</div>
                {(showZh || answered) && <div className="obj-zh">{q.zh}</div>}

                <div
                  className={`q-opts${
                    mode === "tf" ? " obj-opts-two" : " obj-opts-grid"
                  }`}
                >
                  {q.options.map((opt, oi) => {
                    let cls = "opt";
                    if (rec) {
                      if (oi === q.answer) cls += " correct";
                      else if (oi === rec.chosen) cls += " wrong";
                    }
                    const zhOpt = q.optionZh?.[oi];
                    return (
                      <button
                        key={oi}
                        type="button"
                        className={cls}
                        disabled={answered}
                        onClick={() => onAnswerObjective(q, oi)}
                      >
                        <span className="opt-k">{letters[oi] || oi + 1}</span>
                        <span>
                          {opt}
                          {(showZh || answered) && zhOpt && zhOpt !== opt && (
                            <span className="opt-zh"> · {zhOpt}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {rec && (
                  <div className="obj-explain">
                    <div className="obj-explain-meta">
                      <span>
                        <b>你的作答：</b>
                        {letters[rec.chosen] || rec.chosen + 1}.{" "}
                        {q.options[rec.chosen] ?? "已作答"}
                      </span>
                      <span>
                        <b>正确答案：</b>
                        {letters[q.answer] || q.answer + 1}.{" "}
                        {q.options[q.answer]}
                      </span>
                      {onResetObjective && (
                        <button
                          type="button"
                          className="btn small ghost"
                          onClick={() => onResetObjective(q.id)}
                        >
                          重做本题
                        </button>
                      )}
                    </div>
                    <div>
                      <b>解析：</b>
                      {q.explanation}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
