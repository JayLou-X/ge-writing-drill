import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { CET6_BANK } from "../data";
import { computePaperProgress, computeStudyStreak, estimateCet6Readiness, pct } from "../lib/storage";
import type { Cet6PaperMeta, StudyStore } from "../types/quiz";
import {
  BookIcon,
  ChevronDownIcon,
  FlameIcon,
  GridIcon,
  HeadphonesIcon,
  ListIcon,
  PenToolIcon,
  SearchIcon,
  SparklesIcon,
  StarIcon,
} from "./Icons";

interface PaperListViewProps {
  papers: Cet6PaperMeta[];
  vocabCount: number;
  store: StudyStore;
  onUpdateGoal: (goalScore?: number, examDate?: string) => void;
  onUpdateDailyGoal: (dailyGoal: number) => void;
  onToggleBookmark: (id: string) => void;
  onOpenPalette: () => void;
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

type StatusFilter = "all" | "todo" | "progress" | "done" | "starred";
type ViewMode = "grid" | "list";
type SummaryMetric = "score" | "today" | "streak" | "week" | "writing" | "exam";

const DEFAULT_CET6_EXAM_DATE = "2026-12-12"; // NEEA: https://cet.neea.cn/html1/report/2609/1-1.htm
const SUMMARY_METRICS_KEY = "cet6-home-summary-metrics-v1";
const SUMMARY_METRICS: Array<{ id: SummaryMetric; label: string }> = [
  { id: "score", label: "估算成绩与目标分" },
  { id: "today", label: "今日刷题" },
  { id: "streak", label: "连续学习天数" },
  { id: "week", label: "近 7 天题量" },
  { id: "writing", label: "写译完成篇数" },
  { id: "exam", label: "距考试天数" },
];

function loadSummaryMetrics(): SummaryMetric[] {
  try {
    const saved = window.localStorage.getItem(SUMMARY_METRICS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as unknown;
      if (Array.isArray(parsed)) {
        const valid = parsed.filter((id): id is SummaryMetric =>
          SUMMARY_METRICS.some((metric) => metric.id === id)
        );
        return valid.length ? valid : ["score", "today", "streak"];
      }
    }
  } catch {
    // Keep the default summary if storage is unavailable or malformed.
  }
  return ["score", "today", "streak"];
}

export function PaperListView({
  papers,
  vocabCount,
  store,
  onUpdateGoal,
  onUpdateDailyGoal,
  onToggleBookmark,
  onOpenPalette,
  onNavigate,
}: PaperListViewProps) {
  const [filter, setFilter] = useState<PaperFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [sessionFilter, setSessionFilter] = useState<string | null>(null);
  const [summaryMetrics, setSummaryMetrics] = useState<SummaryMetric[]>(loadSummaryMetrics);
  const [summaryCustomizeOpen, setSummaryCustomizeOpen] = useState(false);
  const summaryDetailsRef = useRef<HTMLDetailsElement | null>(null);
  const summaryLongPressTimerRef = useRef<number | null>(null);
  const summaryLongPressTriggeredRef = useRef(false);

  const clearSummaryLongPress = useCallback(() => {
    if (summaryLongPressTimerRef.current !== null) {
      window.clearTimeout(summaryLongPressTimerRef.current);
      summaryLongPressTimerRef.current = null;
    }
  }, []);

  const startSummaryLongPress = useCallback((ev: ReactPointerEvent<HTMLElement>) => {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    clearSummaryLongPress();
    summaryLongPressTriggeredRef.current = false;
    summaryLongPressTimerRef.current = window.setTimeout(() => {
      summaryLongPressTriggeredRef.current = true;
      if (summaryDetailsRef.current) summaryDetailsRef.current.open = true;
      setSummaryCustomizeOpen(true);
    }, 550);
  }, [clearSummaryLongPress]);

  const suppressLongPressToggle = useCallback((ev: ReactMouseEvent<HTMLElement>) => {
    if (!summaryLongPressTriggeredRef.current) return;
    ev.preventDefault();
    ev.stopPropagation();
    summaryLongPressTriggeredRef.current = false;
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SUMMARY_METRICS_KEY, JSON.stringify(summaryMetrics));
    } catch {
      // Keep the current summary for this session if storage is unavailable.
    }
  }, [summaryMetrics]);

  const bookmarkSet = useMemo(() => new Set(store.bookmarks || []), [store.bookmarks]);

  const realPapers = useMemo(
    () => papers.filter((p) => p.paperType !== "mock"),
    [papers]
  );
  const mockPapers = useMemo(
    () => papers.filter((p) => p.paperType === "mock"),
    [papers]
  );

  const examYears = useMemo(
    () => Array.from(new Set(realPapers.map((p) => p.year))).sort((a, b) => b - a),
    [realPapers]
  );

  const examSessions = useMemo(() => {
    const groups = new Map<string, { year: number; month: number; count: number }>();
    for (const paper of realPapers) {
      const key = `${paper.year}-${String(paper.month).padStart(2, "0")}`;
      const existing = groups.get(key);
      groups.set(key, existing
        ? { ...existing, count: existing.count + 1 }
        : { year: paper.year, month: paper.month, count: 1 });
    }
    return Array.from(groups.values()).sort((a, b) =>
      b.year - a.year || b.month - a.month
    );
  }, [realPapers]);

  const progressByKey = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computePaperProgress>>();
    for (const p of papers) {
      map.set(p.paperKey, computePaperProgress(p, store));
    }
    return map;
  }, [papers, store]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return papers.filter((p) => {
      if (filter === "real" && p.paperType === "mock") return false;
      if (filter === "mock" && p.paperType !== "mock") return false;
      if (filter === "audio" && !p.hasAudio) return false;
      if (
        (filter === "2026" || filter === "2025" || filter === "2024" || filter === "2023") &&
        (p.paperType === "mock" || String(p.year) !== filter)
      ) {
        return false;
      }
      if (sessionFilter) {
        const key = `${p.year}-${String(p.month).padStart(2, "0")}`;
        if (p.paperType === "mock" || key !== sessionFilter) return false;
      }

      const prog = progressByKey.get(p.paperKey);
      if (statusFilter === "todo" && prog?.isStarted) return false;
      if (statusFilter === "progress" && (!prog?.isStarted || prog?.isComplete)) return false;
      if (statusFilter === "done" && !prog?.isComplete) return false;
      if (statusFilter === "starred" && !bookmarkSet.has(`p:${p.paperKey}`)) return false;

      if (q) {
        const hay = `${p.title} ${p.shortTitle} ${p.paperKey} ${p.year}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookmarkSet, filter, papers, progressByKey, search, sessionFilter, statusFilter]);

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

  const readiness = useMemo(() => estimateCet6Readiness(store, CET6_BANK), [store]);
  const streak = useMemo(() => computeStudyStreak(store.dailyLog), [store.dailyLog]);

  const goalScore = store.goalScore || 500;
  const dailyGoal = store.dailyGoal || 30;
  const examDate = store.examDate || "";
  const effectiveExamDate = examDate || DEFAULT_CET6_EXAM_DATE;
  const daysLeft = useMemo(() => {
    const target = new Date(`${effectiveExamDate}T15:00:00+08:00`).getTime();
    if (Number.isNaN(target)) return null;
    return Math.ceil((target - Date.now()) / (24 * 3600 * 1000));
  }, [effectiveExamDate]);

  const summaryMetricValues: Record<SummaryMetric, string> = {
    score: readiness.estimatedScore !== null
      ? `估分 ${readiness.estimatedScore}/710 · 目标 ${goalScore}`
      : `估分待测 · 目标 ${goalScore}`,
    today: `今日 ${streak.todayQuestions}/${dailyGoal} 题`,
    streak: `连学 ${streak.streakDays} 天`,
    week: `近7天 ${streak.weekQuestions} 题`,
    writing: `写译 ${readiness.writingDoneCount} 篇`,
    exam: daysLeft !== null && daysLeft >= 0 ? `距考试 ${daysLeft} 天` : "本次考试已过",
  };
  const summaryText = SUMMARY_METRICS
    .filter((metric) => summaryMetrics.includes(metric.id))
    .map((metric) => summaryMetricValues[metric.id])
    .join(" · ");

  const scorePct = readiness.estimatedScore !== null
    ? Math.min(100, Math.max(8, pct(readiness.estimatedScore, goalScore)))
    : 0;
  const dailyPct = Math.min(100, pct(streak.todayQuestions, dailyGoal));

  const skillBars = [
    { label: "听力", acc: readiness.listeningAcc, hash: "#/listening" },
    { label: "选词", acc: readiness.clozeAcc, hash: "#/cloze" },
    { label: "长篇", acc: readiness.matchingAcc, hash: "#/matching" },
    { label: "精读", acc: readiness.readingAcc, hash: "#/reading" },
  ];

  return (
    <section>
      <header className="archive-intro">
        <div className="hero-eyebrow">CET-6 · 2023.12—2026.06</div>
        <div className="archive-heading-row">
          <div className="archive-heading-copy">
            <div>
              <h1>六级真题</h1>
              <p className="hero-desc">
                {realPapers.length} 套近三年真题 · {mockPapers.length} 套独立模拟卷 · {stats.totalListen} 套原声听力
              </p>
            </div>
            <ExamCountdown examDate={effectiveExamDate} />
          </div>
          <div className="archive-intro-actions">
            {store.lastVisited && (
              <button type="button" className="btn primary" onClick={() => onNavigate(store.lastVisited!.hash)}>
                继续上次：{store.lastVisited.label}
              </button>
            )}
            {!store.lastVisited && papers[0] && (
              <button type="button" className="btn primary" onClick={() => onNavigate(`#/paper/${papers[0].paperKey}`)}>
                开始刷 {papers[0].shortTitle}
              </button>
            )}
            <button type="button" className="btn" onClick={() => onNavigate("#/mock")}>125m 模考</button>
            <button type="button" className="btn" onClick={() => onNavigate("#/vocab")}>词汇 {vocabCount}</button>
          </div>
        </div>
      </header>

      <details
        ref={summaryDetailsRef}
        className="archive-summary"
        onToggle={(ev) => {
          if (!ev.currentTarget.open) setSummaryCustomizeOpen(false);
        }}
      >
        <summary
          className="archive-summary-toggle"
          title="轻点展开学习状态，长按自定义摘要内容"
          onPointerDown={startSummaryLongPress}
          onPointerUp={clearSummaryLongPress}
          onPointerCancel={clearSummaryLongPress}
          onPointerLeave={clearSummaryLongPress}
          onClickCapture={suppressLongPressToggle}
          onContextMenu={(ev) => {
            if (summaryLongPressTriggeredRef.current) ev.preventDefault();
          }}
        >
          <span>学习状态</span>
          <span className="archive-summary-meta tabular">
            {summaryText || "展开后自定义摘要内容"}
          </span>
          <ChevronDownIcon className="archive-summary-chevron" aria-hidden="true" />
        </summary>
        {summaryCustomizeOpen && (
        <div className="archive-summary-customize">
          <div className="archive-summary-customize-heading">
            <strong>摘要显示</strong>
            <span>可多选，设置会保存在本机</span>
            <button type="button" className="btn small" onClick={() => setSummaryCustomizeOpen(false)}>
              完成
            </button>
          </div>
          <div className="archive-summary-options" role="group" aria-label="自定义学习状态摘要">
            {SUMMARY_METRICS.map((metric) => (
              <label key={metric.id} className="archive-summary-option">
                <input
                  type="checkbox"
                  checked={summaryMetrics.includes(metric.id)}
                  onChange={() =>
                    setSummaryMetrics((current) =>
                      current.includes(metric.id)
                        ? current.filter((id) => id !== metric.id)
                        : [...current, metric.id]
                    )
                  }
                />
                <span>{metric.label}</span>
              </label>
            ))}
          </div>
        </div>
        )}
      <div className="home-bento">
        <div className="home-hero-card">
          <div className="hero-eyebrow">真题 · 模拟卷</div>
          <h1>六级练习</h1>
          <p className="hero-desc">
            按套完成听力、阅读、写作与翻译。练习进度和手写批注会自动保存。
          </p>

          <div className="hero-actions" style={{ marginTop: 14 }}>
            {store.lastVisited ? (
              <button
                type="button"
                className="btn primary"
                onClick={() => onNavigate(store.lastVisited!.hash)}
              >
                继续上次：{store.lastVisited.label} →
              </button>
            ) : (
              papers[0] && (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => onNavigate(`#/paper/${papers[0].paperKey}`)}
                >
                  开始刷 {papers[0].shortTitle} →
                </button>
              )
            )}
            <button type="button" className="btn" onClick={() => onNavigate("#/mock")}>
              125m 全真模考
            </button>
            <button type="button" className="btn" onClick={() => onNavigate("#/vocab")}>
              词汇记忆 ({vocabCount})
            </button>
            <button type="button" className="btn subtle" onClick={onOpenPalette}>
              <SearchIcon />
              <span>全局速搜 ⌘K</span>
            </button>
          </div>

          <div className="hero-stats" style={{ marginTop: 16 }}>
            <span className="metric-chip tabular">
              听力音频 <b>{stats.doneListening}/{stats.totalListen}</b>
            </span>
            <span className="metric-chip tabular">
              选词+长篇 <b>{stats.doneMatching + stats.doneCloze}/{papers.length * 2}</b>
            </span>
            <span className="metric-chip tabular">
              仔细阅读 <b>{stats.doneReading}/{papers.length * 2}</b>
            </span>
            <span className="metric-chip tabular">
              已掌握词汇 <b>{stats.vocabDone}/{vocabCount}</b>
            </span>
          </div>
        </div>

        <aside className="dashboard-card" aria-label="备考仪表盘">
          <div className="dash-head">
            <div>
              <div className="practice-meta">当前估算成绩 · 目标 {goalScore}</div>
              <div className="dash-score-row">
                <strong className="tabular readiness-score">
                  {readiness.estimatedScore !== null ? `${readiness.estimatedScore} / 710` : "待测试"}
                </strong>
                {readiness.writingDoneCount > 0 && (
                  <span className="badge done tabular">写译 {readiness.writingDoneCount} 篇</span>
                )}
              </div>
            </div>
            <span className="streak-pill tabular" title="连续学习天数">
              <FlameIcon />
              <span>连学 {streak.streakDays} 天</span>
            </span>
          </div>

          <div className="archive-progress-counts tabular" aria-label="各类练习完成情况">
            <span>听力 <b>{stats.doneListening}/{stats.totalListen}</b></span>
            <span>选词与长篇 <b>{stats.doneMatching + stats.doneCloze}/{papers.length * 2}</b></span>
            <span>仔细阅读 <b>{stats.doneReading}/{papers.length * 2}</b></span>
            <span>词汇 <b>{stats.vocabDone}/{vocabCount}</b></span>
          </div>

          <div className="dash-bar-wrap" title={`距目标 ${goalScore} 分`}>
            <div className="paper-progress-track">
              <div className="paper-progress-fill" style={{ width: `${scorePct}%` }} />
            </div>
          </div>

          <div className="daily-goal-box">
            <div className="daily-goal-head">
              <span className="tabular">
                今日刷题 <b>{streak.todayQuestions}</b> / {dailyGoal} 题
                {streak.todayMinutes > 0 ? ` · ${streak.todayMinutes}m` : ""}
              </span>
              <span className="practice-meta tabular">近7天 {streak.weekQuestions} 题</span>
            </div>
            <div className="paper-progress-track small">
              <div className="paper-progress-fill good" style={{ width: `${dailyPct}%` }} />
            </div>
          </div>

          <div className="skill-bars-grid">
            {skillBars.map((sb) => (
              <button
                key={sb.label}
                type="button"
                className="skill-mini-item"
                onClick={() => onNavigate(sb.hash)}
                title={`进入${sb.label}专项训练`}
              >
                <div className="skill-mini-top">
                  <span>{sb.label}</span>
                  <b className="tabular">{sb.acc !== null ? `${sb.acc}%` : "—"}</b>
                </div>
                <div className="paper-progress-track small">
                  <div className="paper-progress-fill" style={{ width: `${sb.acc ?? 0}%` }} />
                </div>
              </button>
            ))}
          </div>

          <div className="dash-ctrls">
            <label className="readiness-ctrl">
              <span>目标</span>
              <select
                className="mini-select"
                value={goalScore}
                onChange={(ev) => onUpdateGoal(Number(ev.target.value), examDate || undefined)}
              >
                {[425, 500, 550, 600].map((g) => (
                  <option key={g} value={g}>{g} 分</option>
                ))}
              </select>
            </label>
            <label className="readiness-ctrl">
              <span>日标</span>
              <select
                className="mini-select"
                value={dailyGoal}
                onChange={(ev) => onUpdateDailyGoal(Number(ev.target.value))}
              >
                {[15, 30, 50, 80].map((g) => (
                  <option key={g} value={g}>{g} 题</option>
                ))}
              </select>
            </label>
            <label className="readiness-ctrl">
              <span>考期</span>
              <input
                type="date"
                className="date-input"
                value={effectiveExamDate}
                onChange={(ev) => onUpdateGoal(goalScore, ev.target.value)}
              />
            </label>
            {daysLeft !== null && (
              <span className="badge partial tabular">
                {daysLeft >= 0 ? `剩 ${daysLeft} 天` : "已过"}
              </span>
            )}
          </div>

          {readiness.weakest && (
            <button
              type="button"
              className="btn small dash-weak-btn"
              onClick={() => onNavigate(readiness.weakest!.routeHash)}
            >
              针对补弱：{readiness.weakest.label}（{readiness.weakest.accuracy}%）→
            </button>
          )}
        </aside>
      </div>
      </details>

      <details className="archive-shortcuts">
        <summary className="archive-summary-toggle">
          <span>专项与复盘入口</span>
          <ChevronDownIcon className="archive-summary-chevron" aria-hidden="true" />
        </summary>
      <div className="scenario-grid" aria-label="多场景备考快捷入口">
        <div className="scenario-card" onClick={() => onNavigate(papers[0] ? `#/paper/${papers[0].paperKey}` : "#/mock")}>
          <div className="scenario-head">
            <span className="scenario-icon"><SparklesIcon /></span>
            <strong>按套沉浸精练</strong>
          </div>
          <p>按真题考场顺序写作→听力→阅读→翻译逐节练，即时查解析与手写批注。</p>
        </div>

        <div className="scenario-card" onClick={() => onNavigate("#/listening")}>
          <div className="scenario-head">
            <span className="scenario-icon"><HeadphonesIcon /></span>
            <strong>跨套听力精听 ({stats.totalListen}套)</strong>
          </div>
          <p>原声 .m4a、0.75–1.5x 倍速、A-B 句段复读与双语原文逐句点听。</p>
        </div>

        <div className="scenario-card">
          <div className="scenario-head">
            <span className="scenario-icon"><BookIcon /></span>
            <strong>阅读与写译专项连刷</strong>
          </div>
          <div className="scenario-chips">
            <button type="button" className="paper-chip" onClick={() => onNavigate("#/cloze")}>选词填空 24</button>
            <button type="button" className="paper-chip" onClick={() => onNavigate("#/matching")}>长篇阅读 24</button>
            <button type="button" className="paper-chip" onClick={() => onNavigate("#/reading")}>仔细阅读 48</button>
            <button type="button" className="paper-chip" onClick={() => onNavigate("#/writing")}>写译 48</button>
          </div>
        </div>

        <div className="scenario-card">
          <div className="scenario-head">
            <span className="scenario-icon"><PenToolIcon /></span>
            <strong>复盘、错题与备份</strong>
          </div>
          <div className="scenario-chips">
            <button type="button" className="paper-chip" onClick={() => onNavigate("#/wrong")}>
              错题本 ({store.wrong.length})
            </button>
            <button type="button" className="paper-chip" onClick={() => onNavigate("#/vocab")}>
              生词 ({(store.vocabSaved || []).length})
            </button>
            <button type="button" className="paper-chip" onClick={() => onNavigate("#/bank")}>
              导出 TXT / 同步码
            </button>
          </div>
        </div>
      </div>
      </details>

      <div className="paper-archive-layout">
        <aside className="paper-index-nav" aria-label="按考期浏览">
          <div className="paper-index-kicker">考期索引</div>
          <button
            type="button"
            className={`paper-index-all${!sessionFilter && filter === "all" ? " active" : ""}`}
            onClick={() => { setFilter("all"); setSessionFilter(null); }}
          >
            <span>全部试卷</span><span className="tabular">{papers.length}</span>
          </button>
          {examYears.map((year) => (
            <div className="paper-index-year" key={year}>
              <button
                type="button"
                className={`paper-index-year-button${!sessionFilter && filter === String(year) ? " active" : ""}`}
                onClick={() => { setFilter(String(year) as PaperFilter); setSessionFilter(null); }}
              >
                <span>{year}</span><span className="tabular">{realPapers.filter((p) => p.year === year).length}</span>
              </button>
              <div className="paper-index-sessions">
                {examSessions.filter((session) => session.year === year).map((session) => {
                  const key = `${session.year}-${String(session.month).padStart(2, "0")}`;
                  return (
                    <button
                      type="button"
                      key={key}
                      className={`paper-index-session${sessionFilter === key ? " active" : ""}`}
                      onClick={() => { setFilter(String(session.year) as PaperFilter); setSessionFilter(key); }}
                    >
                      <span>{session.month}月</span><span className="tabular">{session.count}套</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <button
            type="button"
            className={`paper-index-year-button paper-index-mock${filter === "mock" && !sessionFilter ? " active" : ""}`}
            onClick={() => { setFilter("mock"); setSessionFilter(null); }}
          >
            <span>模拟卷</span><span className="tabular">{mockPapers.length}</span>
          </button>
        </aside>

        <main className="paper-archive-main">
      <div className="workspace-controls">
        <div className="workspace-top-row">
          <div className="search-box compact-search">
            <SearchIcon />
            <input
              type="search"
              value={search}
              onChange={(ev) => setSearch(ev.target.value)}
              placeholder="搜年份、卷号或模拟卷名（如 2026、卷2、模拟）…"
            />
          </div>

          <div className="filter-pills" role="group" aria-label="按作答状态筛选">
            {(
              [
                { id: "all", label: "全部状态" },
                { id: "todo", label: "未开始" },
                { id: "progress", label: "进行中" },
                { id: "done", label: "已完成" },
                { id: "starred", label: `已收藏 (${papers.filter((p) => bookmarkSet.has(`p:${p.paperKey}`)).length})` },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                className={`fpill${statusFilter === s.id ? " active" : ""}`}
                onClick={() => setStatusFilter(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="view-switch" role="group" aria-label="切换套卷布局">
            <button
              type="button"
              className={`theme-btn${viewMode === "grid" ? " active" : ""}`}
              onClick={() => setViewMode("grid")}
              title="卡片网格视图"
              aria-label="卡片网格视图"
              aria-pressed={viewMode === "grid"}
            >
              <GridIcon />
            </button>
            <button
              type="button"
              className={`theme-btn${viewMode === "list" ? " active" : ""}`}
              onClick={() => setViewMode("list")}
              title="紧凑列表视图"
              aria-label="紧凑列表视图"
              aria-pressed={viewMode === "list"}
            >
              <ListIcon />
            </button>
          </div>
        </div>

        <div className="filter-bar archive-type-row" style={{ marginBottom: 14 }}>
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
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={`fpill${filter === f.id ? " active" : ""}`}
                onClick={() => { setFilter(f.id); setSessionFilter(null); }}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="practice-meta tabular">显示 {filtered.length} / {papers.length} 套</span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>没有符合条件的套卷</h3>
          <p>请清空搜索关键词或切换其他年份、状态筛选条件。</p>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              setFilter("all");
              setSessionFilter(null);
              setStatusFilter("all");
              setSearch("");
            }}
          >
            重置所有筛选
          </button>
        </div>
      ) : (
        <div className={viewMode === "grid" ? "paper-grid" : "paper-list-compact"}>
          {filtered.map((p) => {
            const lRec = p.listeningId ? store.listening[p.listeningId] : undefined;
            const cRec = store.cloze[p.clozeNo];
            const mRec = store.matching[p.matchingId];
            const r1Rec = store.reading[p.readingNos[0]];
            const r2Rec = store.reading[p.readingNos[1]];
            const wDone = Boolean(store.drafts?.[p.writingId]?.text.trim());
            const tDone = Boolean(store.drafts?.[p.translationId]?.text.trim());
            const prog = progressByKey.get(p.paperKey) || computePaperProgress(p, store);
            const isStarred = bookmarkSet.has(`p:${p.paperKey}`);

            return (
              <div key={p.paperKey} className={`pcard paper-card${viewMode === "list" ? " list-row" : ""}`}>
                <div className="pcard-top paper-archive-row-head">
                  <div className="pcard-index">
                    <span className="pcard-num tabular">
                      {String(p.no).padStart(2, "0")}
                    </span>
                    <div>
                      <span className="pcard-label">第{p.setNo}套</span>
                      <span className="paper-archive-date tabular">
                        {p.paperType === "mock" ? "独立模拟卷" : `${p.year}年${p.month}月`}
                      </span>
                    </div>
                  </div>
                  <div className="pcard-badges">
                    {p.paperType === "mock" ? (
                      <span className="badge partial">模拟 · 音频</span>
                    ) : p.hasAudio ? (
                      <span className="badge done">真题 · 音频</span>
                    ) : (
                      <span className="badge todo">真题 · 卷1音</span>
                    )}
                    <button
                      type="button"
                      className={`star-btn${isStarred ? " active" : ""}`}
                      onClick={() => onToggleBookmark(`p:${p.paperKey}`)}
                      aria-label={isStarred ? "取消收藏套卷" : "收藏套卷"}
                      title={isStarred ? "取消收藏" : "收藏到精选"}
                    >
                      <StarIcon filled={isStarred} />
                    </button>
                  </div>
                </div>

                <div className="paper-prog-row">
                  <div className="paper-progress-track small">
                    <div className="paper-progress-fill" style={{ width: `${prog.pct}%` }} />
                  </div>
                  <span className="practice-meta tabular">{prog.doneParts}/7</span>
                </div>

                <details className="paper-archive-details">
                  <summary>
                    <span>专项入口</span>
                    <span className="tabular">7 项</span>
                  </summary>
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
                </details>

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
      )}
        </main>
      </div>
    </section>
  );
}

function ExamCountdown({ examDate }: { examDate: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const targetTime = new Date(`${examDate}T15:00:00+08:00`).getTime();
  const endTime = targetTime + 2 * 60 * 60 * 1000 + 25 * 60 * 1000;
  const remaining = targetTime - now;
  const [year, month, day] = examDate.split("-");
  const dateLabel = `${year}.${month}.${day}`;

  if (!Number.isFinite(targetTime)) {
    return <div className="archive-countdown is-past">请设置考试日期</div>;
  }

  const phase = now < targetTime ? "upcoming" : now < endTime ? "running" : "finished";
  const safeRemaining = Math.max(0, remaining);
  const days = Math.floor(safeRemaining / 86_400_000);
  const hours = Math.floor((safeRemaining % 86_400_000) / 3_600_000);
  const minutes = Math.floor((safeRemaining % 3_600_000) / 60_000);
  const seconds = Math.floor((safeRemaining % 60_000) / 1000);
  const clock = [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");

  return (
    <div
      className={`archive-countdown${phase === "finished" ? " is-past" : ""}`}
      role="timer"
      aria-label={
        phase === "upcoming"
          ? `距离六级笔试还有${days}天${clock}，${dateLabel}北京时间15点开考`
          : phase === "running"
          ? "六级笔试正在进行"
          : "本次六级笔试已结束"
      }
      title="开考时间按北京时间 UTC+8 计算"
    >
      <div className="archive-countdown-value">
        {phase === "upcoming" ? (
          <>
            <span className="archive-countdown-days">{days}<small>天</small></span>
            <time className="archive-countdown-clock">{clock}</time>
          </>
        ) : (
          <span className="archive-countdown-phase">
            {phase === "running" ? "考试进行中" : "本次考试已结束"}
          </span>
        )}
      </div>
      <span className="archive-countdown-label">
        六级笔试 · <time dateTime={`${examDate}T15:00:00+08:00`}>{Number(month)}月{Number(day)}日 15:00</time>
      </span>
    </div>
  );
}
