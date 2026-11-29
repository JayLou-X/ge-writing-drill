import type { RouteState, StudyStore, ThemeMode } from "../types/quiz";
import {
  AwardIcon,
  BankIcon,
  BookIcon,
  BrandEmblem,
  CheckCircleIcon,
  ClozeIcon,
  LayersIcon,
  PenToolIcon,
  WrongIcon,
} from "./Icons";

interface TopBarProps {
  route: RouteState;
  store: StudyStore;
  totalReading: number;
  totalCloze: number;
  totalObjective: number;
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
  totalReading,
  totalCloze,
  totalObjective,
  theme,
  onThemeChange,
  onNavigate,
}: TopBarProps) {
  const doneReading = Object.keys(store.reading).length;
  const doneCloze = Object.keys(store.cloze).length;
  const doneObjective = Object.keys(store.objective || {}).length;
  const wrongCount = store.wrong.length;

  const isReading = route.view === "reading-list" || route.view === "reading";
  const isObjective = route.view === "objective";
  const isCloze = route.view === "cloze-list" || route.view === "cloze";
  const isWriting = route.view === "writing-list" || route.view === "writing";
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
          aria-label="返回阅读列表首页"
        >
          <span className="brand-mark">
            <BrandEmblem />
          </span>
          <span>
            <span className="brand-title">通用工程英语写作</span>
            <span className="brand-sub">Engineering English Studio</span>
          </span>
        </button>

        <nav className="tabs" aria-label="主导航">
          <button
            type="button"
            className={`tab${isObjective ? " active" : ""}`}
            onClick={() => onNavigate("#/drill/tf")}
          >
            <CheckCircleIcon width={15} height={15} />
            <span>公文客观题</span>
          </button>
          <button
            type="button"
            className={`tab${isReading ? " active" : ""}`}
            onClick={() => onNavigate("#/")}
          >
            <BookIcon />
            <span>阅读理解</span>
          </button>
          <button
            type="button"
            className={`tab${isCloze ? " active" : ""}`}
            onClick={() => onNavigate("#/cloze")}
          >
            <ClozeIcon />
            <span>完型填空</span>
          </button>
          <button
            type="button"
            className={`tab${isWriting ? " active" : ""}`}
            onClick={() => onNavigate("#/writing")}
          >
            <PenToolIcon />
            <span>作文精练</span>
          </button>
          <button
            type="button"
            className={`tab${isVocab ? " active" : ""}`}
            onClick={() => onNavigate("#/vocab")}
          >
            <LayersIcon />
            <span>词汇闪卡</span>
          </button>
          <button
            type="button"
            className={`tab${isMock ? " active" : ""}`}
            onClick={() => onNavigate("#/mock")}
          >
            <AwardIcon />
            <span>模拟考场</span>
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
              客观 <b>{doneObjective}/{totalObjective}</b>
            </span>
            <span className="stat-pill tabular">
              阅读 <b>{doneReading}/{totalReading}</b>
            </span>
            <span className="stat-pill tabular">
              填空 <b>{doneCloze}/{totalCloze}</b>
            </span>
          </div>

          <div className="theme-switch" role="group" aria-label="界面主题切换">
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
