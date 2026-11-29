import type { RouteState, StudyStore, ThemeMode } from "../types/quiz";
import {
  AwardIcon,
  BankIcon,
  BookIcon,
  BrandEmblem,
  ClozeIcon,
  CompassIcon,
  FocusIcon,
  HeadphonesIcon,
  LayersIcon,
  ListMatchIcon,
  PenToolIcon,
  SearchIcon,
  TimerIcon,
  WrongIcon,
} from "./Icons";

interface TopBarProps {
  route: RouteState;
  store: StudyStore;
  theme: ThemeMode;
  typoOpen: boolean;
  focusMode: boolean;
  timerBadge: string | null;
  onThemeChange: (theme: ThemeMode) => void;
  onToggleTypo: () => void;
  onToggleFocus: () => void;
  onOpenPalette: () => void;
  onToggleTimer: () => void;
  onNavigate: (hash: string) => void;
}

const THEMES: Array<{ id: ThemeMode; label: string }> = [
  { id: "paper", label: "纸质" },
  { id: "sepia", label: "护眼" },
  { id: "night", label: "深色" },
];

export function TopBar({
  route,
  store,
  theme,
  typoOpen,
  focusMode,
  timerBadge,
  onThemeChange,
  onToggleTypo,
  onToggleFocus,
  onOpenPalette,
  onToggleTimer,
  onNavigate,
}: TopBarProps) {
  const wrongCount = store.wrong.length;

  const isPapers = route.view === "paper-list" || route.view === "paper";
  const isListening = route.view === "listening-list" || route.view === "listening";
  const isCloze = route.view === "cloze-list" || route.view === "cloze";
  const isMatching = route.view === "matching-list" || route.view === "matching";
  const isReading = route.view === "reading-list" || route.view === "reading";
  const isWriting =
    route.view === "writing-list" ||
    route.view === "writing" ||
    route.view === "translation";
  const isSkill = isListening || isCloze || isMatching || isReading || isWriting;
  const isVocab = route.view === "vocab";
  const isMock = route.view === "mock";
  const isWrong = route.view === "wrong";
  const isBank = route.view === "bank";

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button
          type="button"
          className="brand"
          onClick={() => onNavigate("#/")}
          aria-label="返回六级真题首页"
        >
          <span className="brand-mark">
            <BrandEmblem />
          </span>
          <span>
            <span className="brand-title">CET-6 六级刷题台</span>
            <span className="brand-sub">18真题 + 6模拟 · 双端同步</span>
          </span>
        </button>

        <nav className="tabs" aria-label="主导航">
          <button
            type="button"
            className={`tab${isPapers ? " active" : ""}`}
            onClick={() => onNavigate("#/")}
          >
            <AwardIcon />
            <span>套卷中心</span>
          </button>
          <button
            type="button"
            className={`tab${isSkill ? " active" : ""}`}
            onClick={() => onNavigate("#/listening")}
          >
            <CompassIcon />
            <span>专项刷题</span>
          </button>
          <button
            type="button"
            className={`tab${isVocab ? " active" : ""}`}
            onClick={() => onNavigate("#/vocab")}
          >
            <LayersIcon />
            <span>词汇中心</span>
          </button>
          <button
            type="button"
            className={`tab${isMock ? " active" : ""}`}
            onClick={() => onNavigate("#/mock")}
          >
            <ClockHint />
            <span>整卷模考</span>
          </button>
          <button
            type="button"
            className={`tab${isWrong ? " active" : ""}`}
            onClick={() => onNavigate("#/wrong")}
          >
            <WrongIcon />
            <span>错题本</span>
            {wrongCount > 0 && (
              <span className="tab-count tabular">{wrongCount}</span>
            )}
          </button>
          <button
            type="button"
            className={`tab${isBank ? " active" : ""}`}
            onClick={() => onNavigate("#/bank")}
          >
            <BankIcon />
            <span>题库同步</span>
          </button>
        </nav>

        <div className="top-right">
          <div className="top-util-capsule">
            <button
              type="button"
              className="top-icon-btn cmd-trigger"
              onClick={onOpenPalette}
              title="全局速搜套卷、单词与功能 (⌘K / Ctrl+K)"
              aria-label="打开全局速搜"
            >
              <SearchIcon />
              <span className="top-btn-label">速搜</span>
              <kbd className="kbd-hint">⌘K</kbd>
            </button>

            <button
              type="button"
              className={`top-icon-btn${timerBadge ? " active timer-live" : ""}`}
              onClick={onToggleTimer}
              title="打开学习计时器 / 番茄钟"
              aria-label="学习计时器"
            >
              <TimerIcon />
              <span className="tabular">{timerBadge || "计时"}</span>
            </button>

            <button
              type="button"
              className={`top-icon-btn${typoOpen ? " active" : ""}`}
              onClick={onToggleTypo}
              title="字体风格、字号、行距与阅读排版设置 (Aa)"
              aria-label="排版与阅读外观设置"
              aria-expanded={typoOpen}
            >
              <span className="typo-aa-badge">Aa</span>
              <span className="top-btn-label">排版</span>
            </button>

            <button
              type="button"
              className={`top-icon-btn focus-trigger${focusMode ? " active" : ""}`}
              onClick={onToggleFocus}
              title="专注模式（隐藏干扰元素，快捷键 Alt+Z）"
              aria-pressed={focusMode}
            >
              <FocusIcon />
              <span className="top-btn-label">{focusMode ? "退出" : "专注"}</span>
            </button>
          </div>

          <div className="theme-switch" role="group" aria-label="界面主题">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`theme-btn${theme === t.id ? " active" : ""}`}
                onClick={() => onThemeChange(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isSkill && (
        <div className="skill-subbar" role="navigation" aria-label="专项题型切换">
          <div className="skill-subbar-inner">
            <button
              type="button"
              className={`subtab${isListening ? " active" : ""}`}
              onClick={() => onNavigate("#/listening")}
            >
              <HeadphonesIcon />
              <span>听力音频</span>
              <span className="subtab-num tabular">18</span>
            </button>
            <button
              type="button"
              className={`subtab${isCloze ? " active" : ""}`}
              onClick={() => onNavigate("#/cloze")}
            >
              <ClozeIcon />
              <span>选词填空</span>
              <span className="subtab-num tabular">24</span>
            </button>
            <button
              type="button"
              className={`subtab${isMatching ? " active" : ""}`}
              onClick={() => onNavigate("#/matching")}
            >
              <ListMatchIcon />
              <span>长篇阅读</span>
              <span className="subtab-num tabular">24</span>
            </button>
            <button
              type="button"
              className={`subtab${isReading ? " active" : ""}`}
              onClick={() => onNavigate("#/reading")}
            >
              <BookIcon />
              <span>仔细阅读</span>
              <span className="subtab-num tabular">48</span>
            </button>
            <button
              type="button"
              className={`subtab${isWriting ? " active" : ""}`}
              onClick={() => onNavigate("#/writing")}
            >
              <PenToolIcon />
              <span>翻译写作</span>
              <span className="subtab-num tabular">48</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

function ClockHint() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15.5 14" />
    </svg>
  );
}

export function MobileBottomNav({
  route,
  wrongCount,
  onOpenPalette,
  onNavigate,
}: {
  route: RouteState;
  wrongCount: number;
  onOpenPalette: () => void;
  onNavigate: (hash: string) => void;
}) {
  const isPapers = route.view === "paper-list" || route.view === "paper";
  const isSkill =
    route.view === "listening-list" ||
    route.view === "listening" ||
    route.view === "cloze-list" ||
    route.view === "cloze" ||
    route.view === "matching-list" ||
    route.view === "matching" ||
    route.view === "reading-list" ||
    route.view === "reading" ||
    route.view === "writing-list" ||
    route.view === "writing" ||
    route.view === "translation";
  const isVocab = route.view === "vocab";
  const isMock = route.view === "mock";
  const isWrong = route.view === "wrong";

  const activeIndex = isPapers
    ? 0
    : isSkill
    ? 1
    : isVocab
    ? 2
    : isMock
    ? 3
    : isWrong
    ? 4
    : -1;

  return (
    <div className="mobile-bottom-dock" role="navigation" aria-label="移动端快捷导航">
      <div className="mnav-capsule">
        {activeIndex >= 0 && (
          <span
            className="mnav-indicator"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
            aria-hidden="true"
          />
        )}
        <button
          type="button"
          className={`mnav-btn${isPapers ? " active" : ""}`}
          onClick={() => onNavigate("#/")}
        >
          <span className="mnav-icon">
            <AwardIcon />
          </span>
          <span>套卷</span>
        </button>
        <button
          type="button"
          className={`mnav-btn${isSkill ? " active" : ""}`}
          onClick={() => onNavigate("#/listening")}
        >
          <span className="mnav-icon">
            <CompassIcon />
          </span>
          <span>专项</span>
        </button>
        <button
          type="button"
          className={`mnav-btn${isVocab ? " active" : ""}`}
          onClick={() => onNavigate("#/vocab")}
        >
          <span className="mnav-icon">
            <LayersIcon />
          </span>
          <span>词汇</span>
        </button>
        <button
          type="button"
          className={`mnav-btn${isMock ? " active" : ""}`}
          onClick={() => onNavigate("#/mock")}
        >
          <span className="mnav-icon">
            <ClockHint />
          </span>
          <span>模考</span>
        </button>
        <button
          type="button"
          className={`mnav-btn${isWrong ? " active" : ""}`}
          onClick={() => onNavigate("#/wrong")}
        >
          <span className="mnav-icon">
            <WrongIcon />
            {wrongCount > 0 && (
              <span className="mnav-badge tabular">
                {wrongCount > 99 ? "99+" : wrongCount}
              </span>
            )}
          </span>
          <span>错题</span>
        </button>
      </div>

      <button
        type="button"
        className="mnav-search-orb"
        onClick={onOpenPalette}
        aria-label="打开全局速搜"
        title="全局速搜"
      >
        <SearchIcon width="18" height="18" />
      </button>
    </div>
  );
}
