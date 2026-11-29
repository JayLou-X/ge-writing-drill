import { useEffect, useMemo, useRef, useState } from "react";
import { CET6_BANK, CET6_PAPERS } from "../data";
import { buildVocabDeck } from "../lib/vocab";
import { computePaperProgress, encodeProgressCode } from "../lib/storage";
import type { StudyStore, ThemeMode } from "../types/quiz";
import {
  AwardIcon,
  BankIcon,
  BookIcon,
  CloseIcon,
  ClozeIcon,
  FocusIcon,
  HeadphonesIcon,
  LayersIcon,
  ListMatchIcon,
  PenToolIcon,
  SearchIcon,
  TimerIcon,
  WrongIcon,
} from "./Icons";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  store: StudyStore;
  theme: ThemeMode;
  focusMode: boolean;
  onThemeChange: (t: ThemeMode) => void;
  onToggleFocus: () => void;
  onOpenTimer: () => void;
  onOpenTypo: () => void;
  onToggleVocabSaved: (id: string) => void;
  onNavigate: (hash: string) => void;
  onToast: (msg: string) => void;
}

interface PaletteEntry {
  id: string;
  group: string;
  title: string;
  sub?: string;
  badge?: string;
  icon: "paper" | "listening" | "cloze" | "matching" | "reading" | "writing" | "vocab" | "timer" | "focus" | "wrong" | "bank" | "action";
  vocabId?: string;
  secondaryLabel?: string;
  secondaryAction?: () => void;
  run: () => void;
}

const THEME_LABELS: Record<ThemeMode, string> = {
  paper: "纸质",
  sepia: "护眼",
  night: "深色",
};

const NEXT_THEME: Record<ThemeMode, ThemeMode> = {
  paper: "sepia",
  sepia: "night",
  night: "paper",
};

export function CommandPalette({
  open,
  onClose,
  store,
  theme,
  focusMode,
  onThemeChange,
  onToggleFocus,
  onOpenTimer,
  onOpenTypo,
  onToggleVocabSaved,
  onNavigate,
  onToast,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const vocabDeck = useMemo(() => buildVocabDeck(), []);
  const savedSet = useMemo(() => new Set(store.vocabSaved || []), [store.vocabSaved]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteEntry[] = [];

    const quickActions: PaletteEntry[] = [];
    if (store.lastVisited) {
      quickActions.push({
        id: "act:resume",
        group: "快捷操作",
        title: `继续上次学习：${store.lastVisited.label}`,
        sub: store.lastVisited.sublabel || "回到上次刷题位置",
        badge: "续学",
        icon: "action",
        run: () => onNavigate(store.lastVisited!.hash),
      });
    }
    quickActions.push(
      {
        id: "act:mock",
        group: "快捷操作",
        title: "进入整卷全真计时模考 (125m)",
        sub: "按六级正式流程写作、听力、阅读与翻译一次性作答并折算 710 分",
        badge: "模考",
        icon: "paper",
        run: () => onNavigate("#/mock"),
      },
      {
        id: "act:timer",
        group: "快捷操作",
        title: "打开学习计时器 / 番茄钟",
        sub: "支持 25m 番茄、45m 专项、125m 全真及正计时并自动记录今日时长",
        badge: "工具",
        icon: "timer",
        run: () => onOpenTimer(),
      },
      {
        id: "act:typo",
        group: "快捷操作",
        title: "打开排版与字体设置 (Aa)",
        sub: "切换书卷衬线、现代无衬线、真题宋体、楷体及行距对齐",
        badge: "排版",
        icon: "action",
        run: () => onOpenTypo(),
      },
      {
        id: "act:focus",
        group: "快捷操作",
        title: focusMode ? "退出专注模式" : "开启专注模式",
        sub: "隐藏页脚及非必要装饰，专心刷题与批注 (Alt+Z)",
        badge: focusMode ? "已开启" : "专注",
        icon: "focus",
        run: () => onToggleFocus(),
      },
      {
        id: "act:theme",
        group: "快捷操作",
        title: `切换主题（当前：${THEME_LABELS[theme]} → ${THEME_LABELS[NEXT_THEME[theme]]}）`,
        sub: "在纸质、暖黄护眼与深色夜间之间切换",
        badge: "外观",
        icon: "action",
        run: () => {
          const next = NEXT_THEME[theme];
          onThemeChange(next);
          onToast(`已切换至${THEME_LABELS[next]}主题`);
        },
      },
      {
        id: "act:wrong",
        group: "快捷操作",
        title: `查看错题本（当前 ${store.wrong.length} 题）`,
        sub: "支持遮盖答案自测、原题重练与 TXT 导出",
        badge: "复盘",
        icon: "wrong",
        run: () => onNavigate("#/wrong"),
      },
      {
        id: "act:sync",
        group: "快捷操作",
        title: "复制学习进度同步码 (CET6:)",
        sub: "一键复制全部刷题记录，前往题库中心或换设备粘贴恢复",
        badge: "备份",
        icon: "bank",
        run: async () => {
          try {
            await navigator.clipboard.writeText(encodeProgressCode(store));
            onToast("已复制 CET6: 同步码");
          } catch {
            onNavigate("#/bank");
            onToast("请在题库同步页导出 JSON 备份");
          }
        },
      }
    );

    if (!q) {
      list.push(...quickActions);
      for (const p of CET6_PAPERS.slice(0, 6)) {
        const prog = computePaperProgress(p, store);
        list.push({
          id: `paper:${p.paperKey}`,
          group: "近期真题与模拟卷",
          title: p.title,
          sub: `${p.paperType === "mock" ? "独立模拟卷 · 含原声" : p.hasAudio ? "近三年真题 · 含原声" : "近三年真题 · 同场卷1音频"} · 进度 ${prog.doneParts}/7`,
          badge: p.paperType === "mock" ? "模拟" : "真题",
          icon: "paper",
          secondaryLabel: "模考",
          secondaryAction: () => {
            onNavigate(`#/mock/${p.paperKey}`);
            onClose();
          },
          run: () => onNavigate(`#/paper/${p.paperKey}`),
        });
      }
      return list;
    }

    // Search quick actions
    for (const act of quickActions) {
      if (
        act.title.toLowerCase().includes(q) ||
        (act.sub || "").toLowerCase().includes(q)
      ) {
        list.push(act);
      }
    }

    // Search papers
    let paperHits = 0;
    for (const p of CET6_PAPERS) {
      if (
        p.title.toLowerCase().includes(q) ||
        p.shortTitle.toLowerCase().includes(q) ||
        p.paperKey.toLowerCase().includes(q) ||
        String(p.year).includes(q)
      ) {
        const prog = computePaperProgress(p, store);
        list.push({
          id: `paper:${p.paperKey}`,
          group: "完整套卷",
          title: p.title,
          sub: `进度 ${prog.doneParts}/7 部分 · ${p.paperType === "mock" ? "独立模拟卷" : "近三年真题"}`,
          badge: p.paperType === "mock" ? "模拟" : "真题",
          icon: "paper",
          secondaryLabel: "模考",
          secondaryAction: () => {
            onNavigate(`#/mock/${p.paperKey}`);
            onClose();
          },
          run: () => onNavigate(`#/paper/${p.paperKey}`),
        });
        paperHits += 1;
        if (paperHits >= 6) break;
      }
    }

    // Search vocabulary (prioritize prefix match)
    const exactOrPrefix = [];
    const contains = [];
    for (const v of vocabDeck) {
      const termLow = v.term.toLowerCase();
      const meanLow = v.meaning.toLowerCase();
      if (termLow.startsWith(q)) {
        exactOrPrefix.push(v);
      } else if (termLow.includes(q) || meanLow.includes(q)) {
        contains.push(v);
      }
    }
    for (const v of [...exactOrPrefix, ...contains].slice(0, 8)) {
      list.push({
        id: `vocab:${v.id}`,
        group: "核心词典 (2,487词)",
        title: `${v.term}${v.phonetic ? ` ${v.phonetic}` : ""}`,
        sub: `${v.pos ? `${v.pos} ` : ""}${v.meaning}`,
        badge: v.examCount > 0 ? `真题${v.examCount}次` : `Lv.${v.level}`,
        icon: "vocab",
        vocabId: v.id,
        run: () => onNavigate("#/vocab"),
      });
    }

    // Search skills
    let lHits = 0;
    for (const l of CET6_BANK.listenings) {
      if (
        l.title.toLowerCase().includes(q) ||
        l.questions.some((qq) => (qq.stem || "").toLowerCase().includes(q))
      ) {
        list.push({
          id: `l:${l.id}`,
          group: "听力真题",
          title: l.title,
          sub: `${l.questions.length} 题 · 原声音频 + 双语原文`,
          badge: "听力",
          icon: "listening",
          run: () => onNavigate(`#/listening/${l.id}`),
        });
        if (++lHits >= 4) break;
      }
    }

    let cHits = 0;
    for (const c of CET6_BANK.clozes) {
      if (c.title.toLowerCase().includes(q) || c.text.toLowerCase().includes(q)) {
        list.push({
          id: `c:${c.no}`,
          group: "选词填空",
          title: c.title,
          sub: "15 选 10 · 含词义与解析",
          badge: "选词",
          icon: "cloze",
          run: () => onNavigate(`#/cloze/${c.no}`),
        });
        if (++cHits >= 4) break;
      }
    }

    let mHits = 0;
    for (const m of CET6_BANK.matchings) {
      if (
        m.paperTitle.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.statements.some((s) => s.stem.toLowerCase().includes(q))
      ) {
        list.push({
          id: `m:${m.id}`,
          group: "长篇阅读",
          title: `${m.paperTitle} · ${m.title}`,
          sub: `${m.statements.length} 题信息匹配`,
          badge: "长篇",
          icon: "matching",
          run: () => onNavigate(`#/matching/${m.id}`),
        });
        if (++mHits >= 4) break;
      }
    }

    let rHits = 0;
    for (const r of CET6_BANK.readings) {
      if (
        r.title.toLowerCase().includes(q) ||
        r.paperTitle.toLowerCase().includes(q) ||
        r.text.toLowerCase().includes(q)
      ) {
        list.push({
          id: `r:${r.no}`,
          group: "仔细阅读",
          title: `${r.paperTitle} · ${r.title}`,
          sub: `${r.questions.length} 题精读解析`,
          badge: "精读",
          icon: "reading",
          run: () => onNavigate(`#/read/${r.no}`),
        });
        if (++rHits >= 4) break;
      }
    }

    let wHits = 0;
    for (const w of CET6_BANK.writings) {
      if (w.label.toLowerCase().includes(q) || w.prompt.toLowerCase().includes(q)) {
        list.push({
          id: `w:${w.id}`,
          group: "作文真题",
          title: w.label,
          sub: w.prompt.slice(0, 80),
          badge: "写作",
          icon: "writing",
          run: () => onNavigate(`#/writing/${w.id}`),
        });
        if (++wHits >= 3) break;
      }
    }

    let tHits = 0;
    for (const t of CET6_BANK.translations) {
      if (t.title.toLowerCase().includes(q) || t.prompt.toLowerCase().includes(q)) {
        list.push({
          id: `t:${t.id}`,
          group: "段落翻译",
          title: t.title,
          sub: t.prompt.slice(0, 80),
          badge: "翻译",
          icon: "writing",
          run: () => onNavigate(`#/translation/${t.id}`),
        });
        if (++tHits >= 3) break;
      }
    }

    return list;
  }, [focusMode, onClose, onNavigate, onOpenTimer, onOpenTypo, onToast, onToggleFocus, onThemeChange, query, store, theme, vocabDeck]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        onClose();
        return;
      }
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        ev.stopPropagation();
        if (entries.length > 0) {
          setActiveIdx((i) => (i + 1) % entries.length);
        }
        return;
      }
      if (ev.key === "ArrowUp") {
        ev.preventDefault();
        ev.stopPropagation();
        if (entries.length > 0) {
          setActiveIdx((i) => (i - 1 + entries.length) % entries.length);
        }
        return;
      }
      if (ev.key === "Enter" && entries.length > 0) {
        ev.preventDefault();
        ev.stopPropagation();
        const chosen = entries[activeIdx] || entries[0];
        if (chosen) {
          chosen.run();
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [activeIdx, entries, onClose, open]);

  if (!open) return null;

  const renderIcon = (kind: PaletteEntry["icon"]) => {
    if (kind === "listening") return <HeadphonesIcon />;
    if (kind === "cloze") return <ClozeIcon />;
    if (kind === "matching") return <ListMatchIcon />;
    if (kind === "reading") return <BookIcon />;
    if (kind === "writing") return <PenToolIcon />;
    if (kind === "vocab") return <LayersIcon />;
    if (kind === "timer") return <TimerIcon />;
    if (kind === "focus") return <FocusIcon />;
    if (kind === "wrong") return <WrongIcon />;
    if (kind === "bank") return <BankIcon />;
    return <AwardIcon />;
  };

  let lastGroup = "";

  return (
    <div
      className="cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="全局快速检索与命令面板"
      onClick={onClose}
    >
      <div className="cmd-modal" onClick={(ev) => ev.stopPropagation()}>
        <div className="cmd-input-row">
          <SearchIcon />
          <input
            ref={inputRef}
            type="search"
            className="cmd-input"
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
            placeholder="搜套卷年份（如 2026-06）、英文单词或中文释义、题目关键词、快捷操作…"
          />
          <button type="button" className="btn small ghost" onClick={onClose} aria-label="关闭搜索">
            <CloseIcon />
            <span className="cmd-kbd">ESC</span>
          </button>
        </div>

        <div className="cmd-results">
          {entries.length === 0 ? (
            <div className="cmd-empty">
              未找到与「{query}」匹配的试卷、词汇或题干，换个关键词试试。
            </div>
          ) : (
            entries.map((entry, idx) => {
              const showGroup = entry.group !== lastGroup;
              lastGroup = entry.group;
              const isSaved = entry.vocabId ? savedSet.has(entry.vocabId) : false;
              return (
                <div key={entry.id}>
                  {showGroup && <div className="cmd-group-title">{entry.group}</div>}
                  <div
                    role="button"
                    tabIndex={0}
                    className={`cmd-item${idx === activeIdx ? " active" : ""}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => {
                      entry.run();
                      onClose();
                    }}
                  >
                    <span className="cmd-item-icon">{renderIcon(entry.icon)}</span>
                    <div className="cmd-item-body">
                      <div className="cmd-item-title">{entry.title}</div>
                      {entry.sub && <div className="cmd-item-sub">{entry.sub}</div>}
                    </div>
                    <div className="cmd-item-actions" onClick={(e) => e.stopPropagation()}>
                      {entry.vocabId && (
                        <button
                          type="button"
                          className={`btn small${isSaved ? " primary" : ""}`}
                          onClick={() => {
                            onToggleVocabSaved(entry.vocabId!);
                            onToast(isSaved ? "已移出生词本" : "已加入生词本");
                          }}
                        >
                          {isSaved ? "已加生词" : "+生词本"}
                        </button>
                      )}
                      {entry.secondaryAction && entry.secondaryLabel && (
                        <button
                          type="button"
                          className="btn small"
                          onClick={entry.secondaryAction}
                        >
                          {entry.secondaryLabel}
                        </button>
                      )}
                      {entry.badge && <span className="cmd-badge">{entry.badge}</span>}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="cmd-foot">
          <span>↑↓ 选择 · Enter 跳转 · Esc 关闭</span>
          <span>快捷键 ⌘K / Ctrl+K 随时唤出</span>
        </div>
      </div>
    </div>
  );
}
