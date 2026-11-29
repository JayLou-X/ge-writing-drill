import type {
  FontPreset,
  LeadingPreset,
  TextAlignPreset,
  ThemeMode,
  TypographyPrefs,
} from "../types/quiz";
import { CloseIcon } from "./Icons";

interface TypographyPopoverProps {
  open: boolean;
  onClose: () => void;
  fontSize: number;
  onFontChange: (delta: number) => void;
  typography: TypographyPrefs;
  onChangeTypography: (next: TypographyPrefs) => void;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  onToast: (msg: string) => void;
}

const FONT_OPTIONS: Array<{
  id: FontPreset;
  name: string;
  desc: string;
  specimen: string;
  sampleFont: string;
}> = [
  {
    id: "editorial",
    name: "书卷双排",
    desc: "Charter 衬线正文",
    specimen: "Aa 书卷",
    sampleFont: "var(--font-serif)",
  },
  {
    id: "modern",
    name: "现代清爽",
    desc: "iOS / 苹方无衬线",
    specimen: "Aa 清爽",
    sampleFont: "var(--font-sans)",
  },
  {
    id: "exam",
    name: "真题考卷",
    desc: "Times + 宋体仿真",
    specimen: "Aa 考卷",
    sampleFont: "var(--font-exam)",
  },
  {
    id: "kai",
    name: "温润楷韵",
    desc: "Palatino + 楷体护眼",
    specimen: "Aa 楷韵",
    sampleFont: "var(--font-kai)",
  },
];

const LEADING_OPTIONS: Array<{ id: LeadingPreset; label: string }> = [
  { id: "compact", label: "紧凑" },
  { id: "balanced", label: "舒适" },
  { id: "airy", label: "手写宽松" },
];

const ALIGN_OPTIONS: Array<{ id: TextAlignPreset; label: string }> = [
  { id: "left", label: "左对齐" },
  { id: "justify", label: "两端对齐" },
];

const THEMES: Array<{ id: ThemeMode; label: string }> = [
  { id: "paper", label: "纸质" },
  { id: "sepia", label: "护眼" },
  { id: "night", label: "深色" },
];

const SIZE_STEPS = [15, 17, 19, 21, 22];

export function TypographyPopover({
  open,
  onClose,
  fontSize,
  onFontChange,
  typography,
  onChangeTypography,
  theme,
  onThemeChange,
  onToast,
}: TypographyPopoverProps) {
  if (!open) return null;

  const handleReset = () => {
    onChangeTypography({
      fontPreset: "editorial",
      leading: "balanced",
      textAlign: "left",
    });
    const delta = Math.round((17 - fontSize) / 2);
    if (delta !== 0) onFontChange(delta);
    onToast("已恢复默认排版设置");
  };

  return (
    <div
      className="typo-popover"
      role="dialog"
      aria-label="排版与阅读外观设置"
      data-stylus-ui="true"
    >
      <div className="timer-pop-head">
        <span className="timer-pop-title">
          <span className="typo-aa-badge">Aa</span>
          <span>排版与阅读外观</span>
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button type="button" className="btn small ghost" onClick={handleReset}>
            恢复默认
          </button>
          <button
            type="button"
            className="btn small ghost"
            onClick={onClose}
            aria-label="关闭排版面板"
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="typo-section">
        <div className="typo-section-head">
          <span>正文字号</span>
          <b className="tabular">{fontSize}px</b>
        </div>
        <div className="typo-size-row">
          <button
            type="button"
            className="btn small"
            onClick={() => onFontChange(-1)}
            disabled={fontSize <= 15}
            aria-label="缩小正文字号"
          >
            A-
          </button>
          <div className="typo-size-dots" aria-hidden="true">
            {SIZE_STEPS.map((s) => (
              <span
                key={s}
                className={`typo-dot${Math.abs(fontSize - s) <= 1 ? " active" : ""}`}
              />
            ))}
          </div>
          <button
            type="button"
            className="btn small"
            onClick={() => onFontChange(1)}
            disabled={fontSize >= 22}
            aria-label="放大正文字号"
          >
            A+
          </button>
        </div>
      </div>

      <div className="typo-section">
        <div className="typo-section-head">
          <span>正文与试题字体</span>
        </div>
        <div className="typo-font-grid">
          {FONT_OPTIONS.map((opt) => {
            const active = typography.fontPreset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={`typo-font-card${active ? " active" : ""}`}
                onClick={() =>
                  onChangeTypography({ ...typography, fontPreset: opt.id })
                }
              >
                <span
                  className="typo-font-specimen"
                  style={{ fontFamily: opt.sampleFont }}
                >
                  {opt.specimen}
                </span>
                <span className="typo-font-meta">
                  <strong>{opt.name}</strong>
                  <small>{opt.desc}</small>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="typo-section">
        <div className="typo-section-head">
          <span>段落行距</span>
          <small className="practice-meta">手写宽松留足行间批注空隙</small>
        </div>
        <div className="typo-seg">
          {LEADING_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`typo-seg-btn${typography.leading === opt.id ? " active" : ""}`}
              onClick={() =>
                onChangeTypography({ ...typography, leading: opt.id })
              }
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="typo-row-2col">
        <div className="typo-section">
          <div className="typo-section-head">
            <span>英文对齐</span>
          </div>
          <div className="typo-seg">
            {ALIGN_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`typo-seg-btn${typography.textAlign === opt.id ? " active" : ""}`}
                onClick={() =>
                  onChangeTypography({ ...typography, textAlign: opt.id })
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="typo-section">
          <div className="typo-section-head">
            <span>阅读底色</span>
          </div>
          <div className="typo-seg">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`typo-seg-btn${theme === t.id ? " active" : ""}`}
                onClick={() => onThemeChange(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
