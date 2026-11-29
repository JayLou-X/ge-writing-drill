import { useCallback, useEffect, useState } from "react";
import {
  CET6_BANK,
  CET6_PAPERS,
  CET6_VOCAB,
  CLOZES,
  LISTENINGS,
  MATCHINGS,
  READINGS,
  TRANSLATIONS,
  WRITINGS,
  clozeByNo,
  listeningById,
  matchingById,
  paperByKey,
  readingByNo,
  translationById,
  writingById,
} from "./data";
import type {
  ClozePassage,
  LastVisitedItem,
  ListeningExam,
  MatchingPassage,
  MockExamRecord,
  PaperPartKey,
  ReadingPassage,
  RouteState,
  StudyStore,
  TextHighlightRange,
  ThemeMode,
  TypographyPrefs,
} from "./types/quiz";
import {
  loadFontSize,
  loadHighlights,
  loadStore,
  loadTheme,
  loadTypography,
  recordStudyActivity,
  saveFontSize,
  saveHighlights,
  saveStore,
  saveTheme,
  saveTypography,
} from "./lib/storage";
import { MobileBottomNav, TopBar } from "./components/TopBar";
import { BrandEmblem } from "./components/Icons";
import { CommandPalette } from "./components/CommandPalette";
import { StudyTimerWidget } from "./components/StudyTimerWidget";
import { TypographyPopover } from "./components/TypographyPopover";
import { PaperListView } from "./components/PaperListView";
import { PaperPracticeView } from "./components/PaperPracticeView";
import { ListeningListView } from "./components/ListeningListView";
import { ListeningPracticeView } from "./components/ListeningPracticeView";
import { ClozeListView } from "./components/ClozeListView";
import { ClozePracticeView } from "./components/ClozePracticeView";
import { MatchingListView } from "./components/MatchingListView";
import { MatchingPracticeView } from "./components/MatchingPracticeView";
import { ReadingListView } from "./components/ReadingListView";
import { ReadingPracticeView } from "./components/ReadingPracticeView";
import { WritingListView } from "./components/WritingListView";
import { WritingPracticeView } from "./components/WritingPracticeView";
import { TranslationPracticeView } from "./components/TranslationPracticeView";
import { VocabView } from "./components/VocabView";
import { MockExamView } from "./components/MockExamView";
import { WrongBookView } from "./components/WrongBookView";
import { BankHubView } from "./components/BankHubView";
import { StylusProvider } from "./components/StylusContext";
import { StylusToolbar } from "./components/StylusToolbar";
import { WordLookupPopover } from "./components/WordLookupPopover";

const PAPER_PARTS: ReadonlySet<string> = new Set([
  "writing",
  "listening",
  "cloze",
  "matching",
  "reading1",
  "reading2",
  "translation",
]);

function parseHashRoute(hash: string): RouteState {
  const clean = (hash || "#/").replace(/^#\/?/, "");
  const parts = clean.split("/").filter(Boolean);
  const head = parts[0] || "";

  if (head === "paper" && parts[1] && paperByKey(parts[1])) {
    const part =
      parts[2] && PAPER_PARTS.has(parts[2])
        ? (parts[2] as PaperPartKey)
        : undefined;
    return { view: "paper", paperKey: parts[1], part };
  }

  if (head === "listening" && parts[1] && listeningById(parts[1])) {
    return { view: "listening", id: parts[1] };
  }
  if (head === "listening") return { view: "listening-list" };

  if (head === "cloze" && parts[1]) {
    const no = parseInt(parts[1], 10);
    if (!Number.isNaN(no) && clozeByNo(no)) {
      return { view: "cloze", no };
    }
  }
  if (head === "cloze") return { view: "cloze-list" };

  if (head === "matching" && parts[1] && matchingById(parts[1])) {
    return { view: "matching", id: parts[1] };
  }
  if (head === "matching") return { view: "matching-list" };

  if (head === "read" && parts[1]) {
    const no = parseInt(parts[1], 10);
    if (!Number.isNaN(no) && readingByNo(no)) {
      return { view: "reading", no };
    }
  }
  if (head === "reading") return { view: "reading-list" };

  if (head === "writing" && parts[1] && writingById(parts[1])) {
    return { view: "writing", id: parts[1] };
  }
  if (head === "translation" && parts[1] && translationById(parts[1])) {
    return { view: "translation", id: parts[1] };
  }
  if (head === "translation") {
    return { view: "writing-list", tab: "translation" };
  }
  if (head === "writing") {
    return { view: "writing-list", tab: "writing" };
  }

  if (head === "vocab") return { view: "vocab" };
  if (head === "mock") return { view: "mock", paperKey: parts[1] };
  if (head === "wrong") return { view: "wrong" };
  if (head === "bank") return { view: "bank" };

  return { view: "paper-list" };
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() =>
    parseHashRoute(window.location.hash)
  );
  const [store, setStore] = useState<StudyStore>(() => loadStore());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [fontSize, setFontSize] = useState<number>(() => loadFontSize());
  const [typography, setTypography] = useState<TypographyPrefs>(() => loadTypography());
  const [highlights, setHighlights] = useState<
    Record<number, TextHighlightRange[]>
  >(() => loadHighlights());
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [typoOpen, setTypoOpen] = useState(false);
  const [timerBadge, setTimerBadge] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);

  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveFontSize(fontSize);
  }, [fontSize]);

  useEffect(() => {
    saveTypography(typography);
  }, [typography]);

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: "auto" });
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  const handleToggleFocus = useCallback(() => {
    setFocusMode((prev) => {
      const next = !prev;
      showToast(next ? "已开启专注模式（Alt+Z 退出）" : "已退出专注模式");
      return next;
    });
  }, [showToast]);

  useEffect(() => {
    const onGlobalKey = (ev: KeyboardEvent) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (ev.altKey && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        handleToggleFocus();
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [handleToggleFocus]);

  useEffect(() => {
    let nextVisited: LastVisitedItem | null = null;
    if (route.view === "paper") {
      const p = paperByKey(route.paperKey);
      if (p) {
        nextVisited = {
          hash: `#/paper/${p.paperKey}${route.part ? `/${route.part}` : ""}`,
          label: p.shortTitle,
          sublabel: "按套顺序刷题",
          updatedAt: Date.now(),
        };
      }
    } else if (route.view === "listening") {
      const l = listeningById(route.id);
      if (l) {
        nextVisited = {
          hash: `#/listening/${l.id}`,
          label: l.title,
          sublabel: "听力原声精练",
          updatedAt: Date.now(),
        };
      }
    } else if (route.view === "cloze") {
      const c = clozeByNo(route.no);
      if (c) {
        nextVisited = {
          hash: `#/cloze/${c.no}`,
          label: c.title,
          sublabel: "选词填空",
          updatedAt: Date.now(),
        };
      }
    } else if (route.view === "matching") {
      const m = matchingById(route.id);
      if (m) {
        nextVisited = {
          hash: `#/matching/${m.id}`,
          label: `${m.paperTitle} · 长篇阅读`,
          sublabel: m.title,
          updatedAt: Date.now(),
        };
      }
    } else if (route.view === "reading") {
      const r = readingByNo(route.no);
      if (r) {
        nextVisited = {
          hash: `#/read/${r.no}`,
          label: `${r.paperTitle} · 仔细阅读`,
          sublabel: r.title,
          updatedAt: Date.now(),
        };
      }
    } else if (route.view === "writing") {
      const w = writingById(route.id);
      if (w) {
        nextVisited = {
          hash: `#/writing/${w.id}`,
          label: w.label,
          sublabel: "作文训练",
          updatedAt: Date.now(),
        };
      }
    } else if (route.view === "translation") {
      const t = translationById(route.id);
      if (t) {
        nextVisited = {
          hash: `#/translation/${t.id}`,
          label: t.title,
          sublabel: "段落翻译",
          updatedAt: Date.now(),
        };
      }
    } else if (route.view === "mock") {
      const mockMeta = route.paperKey ? paperByKey(route.paperKey) : undefined;
      nextVisited = {
        hash: route.paperKey ? `#/mock/${route.paperKey}` : "#/mock",
        label: mockMeta ? `${mockMeta.shortTitle} 整卷模考` : "全真计时模考",
        sublabel: "125 分钟仿真考场",
        updatedAt: Date.now(),
      };
    }

    if (!nextVisited) return;
    setStore((prev) => {
      if (prev.lastVisited?.hash === nextVisited!.hash) return prev;
      const next: StudyStore = { ...prev, lastVisited: nextVisited! };
      saveStore(next);
      return next;
    });
  }, [route]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const navigate = useCallback((hash: string) => {
    if (window.location.hash === hash) {
      setRoute(parseHashRoute(hash));
      window.scrollTo({ top: 0, behavior: "auto" });
    } else {
      window.location.hash = hash;
    }
  }, []);

  const handleFontChange = useCallback((delta: number) => {
    setFontSize((prev) => Math.max(15, Math.min(22, prev + delta * 2)));
  }, []);

  const handleUpdateHighlights = useCallback(
    (passageNo: number, next: TextHighlightRange[]) => {
      setHighlights((prev) => {
        const updated = { ...prev, [passageNo]: next };
        if (next.length === 0) delete updated[passageNo];
        saveHighlights(updated);
        return updated;
      });
    },
    []
  );

  const handleToggleBookmark = useCallback(
    (id: string) => {
      setStore((prev) => {
        const current = new Set(prev.bookmarks || []);
        const added = !current.has(id);
        if (added) current.add(id);
        else current.delete(id);
        const next: StudyStore = { ...prev, bookmarks: Array.from(current) };
        saveStore(next);
        showToast(added ? "已加入收藏" : "已取消收藏");
        return next;
      });
    },
    [showToast]
  );

  const handleSaveDraft = useCallback((taskId: string, text: string) => {
    setStore((prev) => {
      const drafts = { ...(prev.drafts || {}) };
      if (!text.trim()) delete drafts[taskId];
      else drafts[taskId] = { text, updatedAt: Date.now() };
      const next: StudyStore = { ...prev, drafts };
      saveStore(next);
      return next;
    });
  }, []);

  const handleToggleVocabMastered = useCallback(
    (id: string, mastered?: boolean) => {
      setStore((prev) => {
        const set = new Set(prev.vocabMastered || []);
        const targetState = mastered !== undefined ? mastered : !set.has(id);
        if (targetState) set.add(id);
        else set.delete(id);
        const next: StudyStore = { ...prev, vocabMastered: Array.from(set) };
        saveStore(next);
        return next;
      });
    },
    []
  );

  const handleToggleVocabSaved = useCallback((id: string) => {
    setStore((prev) => {
      const set = new Set(prev.vocabSaved || []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      const next: StudyStore = { ...prev, vocabSaved: Array.from(set) };
      saveStore(next);
      return next;
    });
  }, []);

  const handleUpdateGoal = useCallback(
    (goalScore?: number, examDate?: string) => {
      setStore((prev) => {
        const next: StudyStore = {
          ...prev,
          goalScore: goalScore ?? prev.goalScore ?? 500,
          examDate: examDate !== undefined ? examDate : prev.examDate,
        };
        saveStore(next);
        return next;
      });
    },
    []
  );

  const handleUpdateDailyGoal = useCallback((dailyGoal: number) => {
    const clean = Math.max(5, Math.min(200, Math.round(dailyGoal)));
    setStore((prev) => {
      const next: StudyStore = { ...prev, dailyGoal: clean };
      saveStore(next);
      return next;
    });
  }, []);

  const handleCompleteTimerSession = useCallback((minutes: number) => {
    setStore((prev) => {
      const next = recordStudyActivity(prev, 0, minutes);
      saveStore(next);
      return next;
    });
  }, []);

  const handleSubmitListening = useCallback(
    (examId: string, answers: string[], score: number) => {
      const exam = listeningById(examId);
      if (!exam) return;
      setStore((prev) => {
        let wrongList = prev.wrong.slice();
        const now = Date.now();
        exam.questions.forEach((q, qi) => {
          const key = `l:${examId}:${q.qNo}`;
          wrongList = wrongList.filter((w) => w.id !== key);
          if (answers[qi] !== q.answer) {
            wrongList.push({
              id: key,
              type: "l",
              paperKey: examId,
              qNo: q.qNo,
              chosen: answers[qi] || "未答",
              ts: now,
            });
          }
        });
        const oldRec = prev.listening[examId] || {
          best: 0,
          last: 0,
          total: exam.questions.length,
        };
        const baseNext: StudyStore = {
          ...prev,
          listening: {
            ...prev.listening,
            [examId]: {
              best: Math.max(oldRec.best, score),
              last: score,
              total: exam.questions.length,
              updatedAt: now,
            },
          },
          wrong: wrongList,
        };
        const next = recordStudyActivity(baseNext, exam.questions.length, 0);
        saveStore(next);
        return next;
      });
    },
    []
  );

  const handleCheckCloze = useCallback(
    (passageNo: number, filled: string[], score: number) => {
      const passage = clozeByNo(passageNo);
      if (!passage) return;
      setStore((prev) => {
        let wrongList = prev.wrong.slice();
        const now = Date.now();
        passage.answers.forEach((ans, i) => {
          const key = `c:${passageNo}:${i}`;
          wrongList = wrongList.filter((w) => w.id !== key);
          if ((filled[i] || "").toLowerCase() !== ans.toLowerCase()) {
            wrongList.push({
              id: key,
              type: "c",
              u: passageNo,
              i,
              chosen: filled[i] || "未填",
              ts: now,
            });
          }
        });
        const oldRec = prev.cloze[passageNo] || {
          best: 0,
          last: 0,
          total: passage.answers.length,
        };
        const baseNext: StudyStore = {
          ...prev,
          cloze: {
            ...prev.cloze,
            [passageNo]: {
              best: Math.max(oldRec.best, score),
              last: score,
              total: passage.answers.length,
              updatedAt: now,
            },
          },
          wrong: wrongList,
        };
        const next = recordStudyActivity(baseNext, passage.answers.length, 0);
        saveStore(next);
        return next;
      });
    },
    []
  );

  const handleSubmitMatching = useCallback(
    (matchingId: string, answers: string[], score: number) => {
      const m = matchingById(matchingId);
      if (!m) return;
      setStore((prev) => {
        let wrongList = prev.wrong.slice();
        const now = Date.now();
        m.statements.forEach((st, i) => {
          const key = `m:${matchingId}:${st.qNo}`;
          wrongList = wrongList.filter((w) => w.id !== key);
          if ((answers[i] || "") !== st.answer) {
            wrongList.push({
              id: key,
              type: "m",
              paperKey: matchingId,
              qNo: st.qNo,
              chosen: answers[i] || "未答",
              ts: now,
            });
          }
        });
        const oldRec = prev.matching[matchingId] || {
          best: 0,
          last: 0,
          total: m.statements.length,
        };
        const baseNext: StudyStore = {
          ...prev,
          matching: {
            ...prev.matching,
            [matchingId]: {
              best: Math.max(oldRec.best, score),
              last: score,
              total: m.statements.length,
              updatedAt: now,
            },
          },
          wrong: wrongList,
        };
        const next = recordStudyActivity(baseNext, m.statements.length, 0);
        saveStore(next);
        return next;
      });
    },
    []
  );

  const handleSubmitReading = useCallback(
    (passageNo: number, answers: string[], score: number) => {
      const passage = readingByNo(passageNo);
      if (!passage) return;
      setStore((prev) => {
        let wrongList = prev.wrong.slice();
        const now = Date.now();
        passage.questions.forEach((q, qi) => {
          const key = `r:${passageNo}:${q.n}`;
          wrongList = wrongList.filter((w) => w.id !== key);
          if (answers[qi] !== q.answer) {
            wrongList.push({
              id: key,
              type: "r",
              p: passageNo,
              q: q.n,
              chosen: answers[qi] || "未答",
              ts: now,
            });
          }
        });
        const oldRec = prev.reading[passageNo] || {
          best: 0,
          last: 0,
          total: passage.questions.length,
        };
        const baseNext: StudyStore = {
          ...prev,
          reading: {
            ...prev.reading,
            [passageNo]: {
              best: Math.max(oldRec.best, score),
              last: score,
              total: passage.questions.length,
              updatedAt: now,
            },
          },
          wrong: wrongList,
        };
        const next = recordStudyActivity(baseNext, passage.questions.length, 0);
        saveStore(next);
        return next;
      });
    },
    []
  );

  const handleCompleteMock = useCallback(
    (params: {
      mode: "paper";
      paperKey?: string;
      listeningExam?: ListeningExam;
      listeningAnswers: string[];
      clozePassage: ClozePassage;
      clozeFilled: string[];
      matchingPassage: MatchingPassage;
      matchingAnswers: string[];
      readingPassages: [ReadingPassage, ReadingPassage];
      readingAnswers: [string[], string[]];
      writingDraft?: { taskId: string; text: string };
      translationDraft?: { taskId: string; text: string };
      record: MockExamRecord;
    }) => {
      setStore((prev) => {
        let wrongList = prev.wrong.slice();
        const listeningMap = { ...prev.listening };
        const clozeMap = { ...prev.cloze };
        const matchingMap = { ...prev.matching };
        const readingMap = { ...prev.reading };
        const drafts = { ...(prev.drafts || {}) };
        const now = Date.now();

        if (params.listeningExam) {
          const lex = params.listeningExam;
          let lScore = 0;
          lex.questions.forEach((q, qi) => {
            const key = `l:${lex.id}:${q.qNo}`;
            wrongList = wrongList.filter((w) => w.id !== key);
            if (params.listeningAnswers[qi] === q.answer) {
              lScore += 1;
            } else {
              wrongList.push({
                id: key,
                type: "l",
                paperKey: lex.id,
                qNo: q.qNo,
                chosen: params.listeningAnswers[qi] || "未答",
                ts: now,
              });
            }
          });
          const oldL = listeningMap[lex.id] || {
            best: 0,
            last: 0,
            total: lex.questions.length,
          };
          listeningMap[lex.id] = {
            best: Math.max(oldL.best, lScore),
            last: lScore,
            total: lex.questions.length,
            updatedAt: now,
          };
        }

        const c = params.clozePassage;
        let cScore = 0;
        c.answers.forEach((ans, i) => {
          const key = `c:${c.no}:${i}`;
          wrongList = wrongList.filter((w) => w.id !== key);
          if ((params.clozeFilled[i] || "").toLowerCase() === ans.toLowerCase()) {
            cScore += 1;
          } else {
            wrongList.push({
              id: key,
              type: "c",
              u: c.no,
              i,
              chosen: params.clozeFilled[i] || "未填",
              ts: now,
            });
          }
        });
        const oldC = clozeMap[c.no] || { best: 0, last: 0, total: c.answers.length };
        clozeMap[c.no] = {
          best: Math.max(oldC.best, cScore),
          last: cScore,
          total: c.answers.length,
          updatedAt: now,
        };

        const m = params.matchingPassage;
        let mScore = 0;
        m.statements.forEach((st, i) => {
          const key = `m:${m.id}:${st.qNo}`;
          wrongList = wrongList.filter((w) => w.id !== key);
          if ((params.matchingAnswers[i] || "") === st.answer) {
            mScore += 1;
          } else {
            wrongList.push({
              id: key,
              type: "m",
              paperKey: m.id,
              qNo: st.qNo,
              chosen: params.matchingAnswers[i] || "未答",
              ts: now,
            });
          }
        });
        const oldM = matchingMap[m.id] || {
          best: 0,
          last: 0,
          total: m.statements.length,
        };
        matchingMap[m.id] = {
          best: Math.max(oldM.best, mScore),
          last: mScore,
          total: m.statements.length,
          updatedAt: now,
        };

        params.readingPassages.forEach((r, rIdx) => {
          const ansList = params.readingAnswers[rIdx];
          let rScore = 0;
          r.questions.forEach((q, qi) => {
            const key = `r:${r.no}:${q.n}`;
            wrongList = wrongList.filter((w) => w.id !== key);
            if (ansList[qi] === q.answer) {
              rScore += 1;
            } else {
              wrongList.push({
                id: key,
                type: "r",
                p: r.no,
                q: q.n,
                chosen: ansList[qi] || "未答",
                ts: now,
              });
            }
          });
          const oldR = readingMap[r.no] || {
            best: 0,
            last: 0,
            total: r.questions.length,
          };
          readingMap[r.no] = {
            best: Math.max(oldR.best, rScore),
            last: rScore,
            total: r.questions.length,
            updatedAt: now,
          };
        });

        if (params.writingDraft) {
          drafts[params.writingDraft.taskId] = {
            text: params.writingDraft.text,
            updatedAt: now,
          };
        }
        if (params.translationDraft) {
          drafts[params.translationDraft.taskId] = {
            text: params.translationDraft.text,
            updatedAt: now,
          };
        }

        const mockHistory = [params.record, ...(prev.mockHistory || [])].slice(0, 15);
        const baseNext: StudyStore = {
          ...prev,
          listening: listeningMap,
          cloze: clozeMap,
          matching: matchingMap,
          reading: readingMap,
          wrong: wrongList,
          drafts,
          mockHistory,
        };
        const qCount =
          (params.listeningExam?.questions.length || 0) +
          params.clozePassage.answers.length +
          params.matchingPassage.statements.length +
          params.readingPassages.reduce((a, r) => a + r.questions.length, 0);
        const mins = Math.max(1, Math.round((params.record.durationSec || 0) / 60));
        const next = recordStudyActivity(baseNext, qCount, mins);
        saveStore(next);
        return next;
      });
    },
    []
  );

  const handleRemoveWrong = useCallback((id: string) => {
    setStore((prev) => {
      const next: StudyStore = {
        ...prev,
        wrong: prev.wrong.filter((w) => w.id !== id),
      };
      saveStore(next);
      return next;
    });
  }, []);

  const handleClearWrong = useCallback(() => {
    setStore((prev) => {
      const next: StudyStore = { ...prev, wrong: [] };
      saveStore(next);
      return next;
    });
  }, []);

  const handleImportStore = useCallback((next: StudyStore) => {
    setStore(next);
    saveStore(next);
  }, []);

  const bookmarkSet = new Set(store.bookmarks || []);

  const renderView = () => {
    if (route.view === "paper") {
      const paper = paperByKey(route.paperKey);
      if (!paper) return null;
      return (
        <PaperPracticeView
          paper={paper}
          initialPart={route.part}
          store={store}
          fontSize={fontSize}
          onFontChange={handleFontChange}
          highlightsMap={highlights}
          onUpdateHighlights={handleUpdateHighlights}
          onToggleBookmark={handleToggleBookmark}
          onSubmitListening={handleSubmitListening}
          onCheckCloze={handleCheckCloze}
          onSubmitMatching={handleSubmitMatching}
          onSubmitReading={handleSubmitReading}
          onSaveDraft={handleSaveDraft}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "listening-list") {
      return (
        <ListeningListView
          listenings={LISTENINGS}
          store={store}
          onNavigate={navigate}
        />
      );
    }

    if (route.view === "listening") {
      const exam = listeningById(route.id);
      if (!exam) return null;
      const idx = LISTENINGS.findIndex((l) => l.id === exam.id);
      return (
        <ListeningPracticeView
          exam={exam}
          prevExam={LISTENINGS[idx - 1]}
          nextExam={LISTENINGS[idx + 1]}
          store={store}
          onSubmitListening={handleSubmitListening}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "cloze-list") {
      return (
        <ClozeListView clozes={CLOZES} store={store} onNavigate={navigate} />
      );
    }

    if (route.view === "cloze") {
      const passage = clozeByNo(route.no);
      if (!passage) return null;
      const idx = CLOZES.findIndex((c) => c.no === passage.no);
      return (
        <ClozePracticeView
          passage={passage}
          prevPassage={CLOZES[idx - 1]}
          nextPassage={CLOZES[idx + 1]}
          store={store}
          onCheckCloze={handleCheckCloze}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "matching-list") {
      return (
        <MatchingListView
          matchings={MATCHINGS}
          store={store}
          onNavigate={navigate}
        />
      );
    }

    if (route.view === "matching") {
      const passage = matchingById(route.id);
      if (!passage) return null;
      const idx = MATCHINGS.findIndex((m) => m.id === passage.id);
      return (
        <MatchingPracticeView
          passage={passage}
          prevPassage={MATCHINGS[idx - 1]}
          nextPassage={MATCHINGS[idx + 1]}
          store={store}
          onSubmitMatching={handleSubmitMatching}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "reading-list") {
      return (
        <ReadingListView
          readings={READINGS}
          store={store}
          onNavigate={navigate}
        />
      );
    }

    if (route.view === "reading") {
      const passage = readingByNo(route.no);
      if (!passage) return null;
      const idx = READINGS.findIndex((r) => r.no === passage.no);
      return (
        <ReadingPracticeView
          passage={passage}
          prevPassage={READINGS[idx - 1]}
          nextPassage={READINGS[idx + 1]}
          store={store}
          fontSize={fontSize}
          onFontChange={handleFontChange}
          highlights={highlights[passage.no] || []}
          onUpdateHighlights={handleUpdateHighlights}
          isBookmarked={bookmarkSet.has(`r:${passage.no}`)}
          onToggleBookmark={handleToggleBookmark}
          onSubmitPassage={handleSubmitReading}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "writing-list") {
      return (
        <WritingListView
          writings={WRITINGS}
          translations={TRANSLATIONS}
          initialTab={route.tab}
          store={store}
          onNavigate={navigate}
        />
      );
    }

    if (route.view === "writing") {
      const task = writingById(route.id);
      if (!task) return null;
      const idx = WRITINGS.findIndex((w) => w.id === task.id);
      return (
        <WritingPracticeView
          task={task}
          prevTask={WRITINGS[idx - 1]}
          nextTask={WRITINGS[idx + 1]}
          store={store}
          isBookmarked={bookmarkSet.has(`w:${task.id}`)}
          onToggleBookmark={handleToggleBookmark}
          onSaveDraft={handleSaveDraft}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "translation") {
      const task = translationById(route.id);
      if (!task) return null;
      const idx = TRANSLATIONS.findIndex((t) => t.id === task.id);
      return (
        <TranslationPracticeView
          task={task}
          prevTask={TRANSLATIONS[idx - 1]}
          nextTask={TRANSLATIONS[idx + 1]}
          store={store}
          isBookmarked={bookmarkSet.has(`t:${task.id}`)}
          onToggleBookmark={handleToggleBookmark}
          onSaveDraft={handleSaveDraft}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "vocab") {
      return (
        <VocabView
          store={store}
          onToggleMastered={handleToggleVocabMastered}
          onToggleSaved={handleToggleVocabSaved}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "mock") {
      return (
        <MockExamView
          store={store}
          initialPaperKey={route.paperKey}
          onCompleteMock={handleCompleteMock}
          onNavigate={navigate}
        />
      );
    }

    if (route.view === "wrong") {
      return (
        <WrongBookView
          store={store}
          onNavigate={navigate}
          onRemoveWrong={handleRemoveWrong}
          onClearWrong={handleClearWrong}
          onToast={showToast}
        />
      );
    }

    if (route.view === "bank") {
      return (
        <BankHubView
          data={CET6_BANK}
          store={store}
          onNavigate={navigate}
          onImportStore={handleImportStore}
          onToast={showToast}
        />
      );
    }

    return (
      <PaperListView
        papers={CET6_PAPERS}
        vocabCount={CET6_VOCAB.length}
        store={store}
        onUpdateGoal={handleUpdateGoal}
        onUpdateDailyGoal={handleUpdateDailyGoal}
        onToggleBookmark={handleToggleBookmark}
        onOpenPalette={() => setPaletteOpen(true)}
        onNavigate={navigate}
      />
    );
  };

  const routeKey =
    route.view === "paper"
      ? `paper:${route.paperKey}`
      : route.view === "reading"
      ? `read:${route.no}`
      : route.view === "cloze"
      ? `cloze:${route.no}`
      : route.view === "listening" || route.view === "matching" || route.view === "writing" || route.view === "translation"
      ? `${route.view}:${route.id}`
      : route.view;

  return (
    <StylusProvider>
    <div className={`app-shell${focusMode ? " focus-mode" : ""}`}>
      <TopBar
        route={route}
        store={store}
        theme={theme}
        typoOpen={typoOpen}
        focusMode={focusMode}
        timerBadge={timerBadge}
        onThemeChange={setTheme}
        onToggleTypo={() => {
          setTimerOpen(false);
          setTypoOpen((v) => !v);
        }}
        onToggleFocus={handleToggleFocus}
        onOpenPalette={() => {
          setTypoOpen(false);
          setTimerOpen(false);
          setPaletteOpen(true);
        }}
        onToggleTimer={() => {
          setTypoOpen(false);
          setTimerOpen((v) => !v);
        }}
        onNavigate={navigate}
      />
      <main className="app-main">{renderView()}</main>
      <footer className="app-footer">
        <div className="footer-card">
          <div className="footer-brand">
            <div className="footer-brand-row">
              <span className="footer-emblem">
                <BrandEmblem />
              </span>
              <strong>CET-6 六级刷题台</strong>
              <span className="footer-status-pill">
                <span className="footer-dot" aria-hidden="true" />
                <span>本地离线自动保存</span>
              </span>
            </div>
            <p className="footer-spec">
              2023.12–2026.06 · 18套真题 + 6套模拟 · 18原声听力 · 2,487核心词汇 · 跨品牌手写笔批注
            </p>
          </div>

          <nav className="footer-links" aria-label="底部快捷导航">
            <button type="button" className="footer-link-pill" onClick={() => navigate("#/")}>
              套卷中心
            </button>
            <button type="button" className="footer-link-pill" onClick={() => navigate("#/listening")}>
              听力精听
            </button>
            <button type="button" className="footer-link-pill" onClick={() => navigate("#/vocab")}>
              词汇中心
            </button>
            <button type="button" className="footer-link-pill" onClick={() => navigate("#/mock")}>
              整卷模考
            </button>
            <button type="button" className="footer-link-pill" onClick={() => navigate("#/wrong")}>
              错题本
            </button>
            <button type="button" className="footer-link-pill" onClick={() => navigate("#/bank")}>
              题库同步
            </button>
          </nav>

          <div className="footer-actions">
            <button
              type="button"
              className="footer-action-chip"
              onClick={() => setPaletteOpen(true)}
            >
              <kbd className="kbd-hint">⌘K</kbd>
              <span>全局速搜</span>
            </button>
            <button
              type="button"
              className="footer-action-chip"
              onClick={handleToggleFocus}
            >
              <kbd className="kbd-hint">Alt+Z</kbd>
              <span>{focusMode ? "退出专注" : "专注"}</span>
            </button>
            <button
              type="button"
              className="footer-action-chip"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              <span>回到顶部 ↑</span>
            </button>
          </div>
        </div>
      </footer>
      <MobileBottomNav
        route={route}
        wrongCount={store.wrong.length}
        onOpenPalette={() => setPaletteOpen(true)}
        onNavigate={navigate}
      />
      <StudyTimerWidget
        open={timerOpen}
        onClose={() => setTimerOpen(false)}
        onRunningChange={setTimerBadge}
        onCompleteSession={handleCompleteTimerSession}
        onToast={showToast}
      />
      <TypographyPopover
        open={typoOpen}
        onClose={() => setTypoOpen(false)}
        fontSize={fontSize}
        onFontChange={handleFontChange}
        typography={typography}
        onChangeTypography={setTypography}
        theme={theme}
        onThemeChange={setTheme}
        onToast={showToast}
      />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        store={store}
        theme={theme}
        focusMode={focusMode}
        onThemeChange={setTheme}
        onToggleFocus={handleToggleFocus}
        onOpenTimer={() => {
          setTypoOpen(false);
          setTimerOpen(true);
        }}
        onOpenTypo={() => {
          setTimerOpen(false);
          setTypoOpen(true);
        }}
        onToggleVocabSaved={handleToggleVocabSaved}
        onNavigate={navigate}
        onToast={showToast}
      />
      <StylusToolbar currentRouteKey={routeKey} />
      <WordLookupPopover
        savedIds={store.vocabSaved || []}
        onToggleSaved={handleToggleVocabSaved}
        onNavigate={navigate}
        onToast={showToast}
      />
      {toastMsg && (
        <div className="toast show" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
    </StylusProvider>
  );
}

export default App;
