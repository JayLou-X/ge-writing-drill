import type { RouteState, StudyStore, ThemeMode } from "../types/quiz";
import {
  AwardIcon,
  BankIcon,
  BookIcon,
  BrandEmblem,
  ClozeIcon,
  HeadphonesIcon,
  LayersIcon,
  ListMatchIcon,
  PenToolIcon,
  WrongIcon,
} from "./Icons";

interface TopBarProps {
  route: RouteState;
  store: StudyStore;
  totalListening: number;
  totalReading: number;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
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
  totalListening,
  totalReading,
  theme,
  onThemeChange,
  onNavigate,
}: TopBarProps) {
  const doneListening = Object.keys(store.listening).length;
  const doneReading = Object.keys(store.reading).length;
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
            <span className="brand-title">大学英语六级刷题</span>
            <span className="brand-sub">CET-6 · 18真题+6模拟</span>
          </span>
        </button>

        <nav className="tabs" aria-label="主导航">
          <button
            type="button"
            className={`tab${isPapers ? " active" : ""}`}
            onClick={() => onNavigate("#/")}
          >
            <AwardIcon />
            <span>套卷刷题</span>
          </button>
          <button
            type="button"
            className={`tab${isListening ? " active" : ""}`}
            onClick={() => onNavigate("#/listening")}
          >
            <HeadphonesIcon />
            <span>听力音频</span>
          </button>
          <button
            type="button"
            className={`tab${isCloze ? " active" : ""}`}
            onClick={() => onNavigate("#/cloze")}
          >
            <ClozeIcon />
            <span>选词填空</span>
          </button>
          <button
            type="button"
            className={`tab${isMatching ? " active" : ""}`}
            onClick={() => onNavigate("#/matching")}
          >
            <ListMatchIcon />
            <span>长篇阅读</span>
          </button>
          <button
            type="button"
            className={`tab${isReading ? " active" : ""}`}
            onClick={() => onNavigate("#/reading")}
          >
            <BookIcon />
            <span>仔细阅读</span>
          </button>
          <button
            type="button"
            className={`tab${isWriting ? " active" : ""}`}
            onClick={() => onNavigate("#/writing")}
          >
            <PenToolIcon />
            <span>翻译写作</span>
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
            <AwardIcon />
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
            <span>题库中心</span>
          </button>
        </nav>

        <div className="top-right">
          <div className="top-stats">
            <span className="stat-pill tabular">
              听力 <b>{doneListening}/{totalListening}</b>
            </span>
            <span className="stat-pill tabular">
              阅读 <b>{doneReading}/{totalReading}</b>
            </span>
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
    </header>
  );
}
