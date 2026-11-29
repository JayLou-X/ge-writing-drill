import { useCallback, useEffect, useState } from "react";
import {
  ALL_CLOZES,
  ALL_OBJECTIVES,
  CLOZES,
  MATCHING_QUESTIONS,
  QUESTION_BANK,
  READINGS,
  TERM_QUESTIONS,
  TF_QUESTIONS,
  WRITINGS,
  ZONGCE,
  clozeByNo,
  objectivesByMode,
  readingByNo,
  writingById,
} from "./data";
import type {
  ClozePassage,
  MockExamRecord,
  ObjectiveMode,
  ObjectiveQuestion,
  ReadingPassage,
  RouteState,
  StudyStore,
  TextHighlightRange,
  ThemeMode,
  WrongItem,
} from "./types/quiz";
import {
  loadFontSize,
  loadHighlights,
  loadStore,
  loadTheme,
  saveFontSize,
  saveHighlights,
  saveStore,
  saveTheme,
} from "./lib/storage";
import { TopBar } from "./components/TopBar";
import { ReadingListView } from "./components/ReadingListView";
import { ReadingPracticeView } from "./components/ReadingPracticeView";
import { ClozeListView } from "./components/ClozeListView";
import { ClozePracticeView } from "./components/ClozePracticeView";
import { WritingListView } from "./components/WritingListView";
import { WritingPracticeView } from "./components/WritingPracticeView";
import { VocabView } from "./components/VocabView";
import { MockExamView } from "./components/MockExamView";
import { ObjectiveDrillView } from "./components/ObjectiveDrillView";
import { WrongBookView } from "./components/WrongBookView";
import { BankHubView } from "./components/BankHubView";

function parseHashRoute(hash: string): RouteState {
  const clean = (hash || "#/").replace(/^#\/?/, "");
  const parts = clean.split("/").filter(Boolean);
  const head = parts[0] || "";
  if (head === "drill") {
    const mode = parts[1];
    if (mode === "tf" || mode === "terms" || mode === "matching") {
      return { view: "objective", mode: mode as ObjectiveMode };
    }
    return { view: "objective", mode: "tf" };
  }
  if (head === "read" && parts[1]) {
    const no = parseInt(parts[1], 10);
    if (!Number.isNaN(no) && readingByNo(no)) {
      return { view: "reading", no };
    }
  }
  if (head === "cloze" && parts[1]) {
    const no = parseInt(parts[1], 10);
    if (!Number.isNaN(no) && clozeByNo(no)) {
      return { view: "cloze", no };
    }
  }
  if (head === "cloze") return { view: "cloze-list" };
  if (head === "writing" && parts[1]) {
    if (writingById(parts[1])) {
      return { view: "writing", id: parts[1] };
    }
  }
  if (head === "writing") return { view: "writing-list" };
  if (head === "vocab") return { view: "vocab" };
  if (head === "mock") return { view: "mock" };
  if (head === "wrong") return { view: "wrong" };
  if (head === "bank") return { view: "bank" };
  return { view: "reading-list" };
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() =>
    parseHashRoute(window.location.hash)
  );
  const [store, setStore] = useState<StudyStore>(() => loadStore());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [fontSize, setFontSize] = useState<number>(() => loadFontSize());
  const [highlights, setHighlights] = useState<Record<number, TextHighlightRange[]>>(
    () => loadHighlights()
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveFontSize(fontSize);
  }, [fontSize]);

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
      if (!text.trim()) {
        delete drafts[taskId];
      } else {
        drafts[taskId] = { text, updatedAt: Date.now() };
      }
      const next: StudyStore = { ...prev, drafts };
      saveStore(next);
      return next;
    });
  }, []);

  const handleToggleVocabMastered = useCallback(
    (id: string, explicit?: boolean) => {
      setStore((prev) => {
        const set = new Set(prev.vocabMastered || []);
        const target = explicit !== undefined ? explicit : !set.has(id);
        if (target) set.add(id);
        else set.delete(id);
        const next: StudyStore = { ...prev, vocabMastered: Array.from(set) };
        saveStore(next);
        return next;
      });
    },
    []
  );

  const handleSubmitReading = useCallback(
    (passageNo: number, chosenAnswers: string[], score: number) => {
      const passage = readingByNo(passageNo);
      if (!passage) return;
      setStore((prev) => {
        let wrongList = prev.wrong.slice();
        const now = Date.now();
        passage.questions.forEach((q, qi) => {
          const key = `r:${passageNo}:${q.n}`;
          wrongList = wrongList.filter((w) => w.id !== key);
          if (chosenAnswers[qi] !== q.answer) {
            const item: WrongItem = {
              id: key,
              type: "r",
              p: passageNo,
              q: q.n,
              chosen: chosenAnswers[qi],
              ts: now,
            };
            wrongList.push(item);
          }
        });
        const oldRec = prev.reading[passageNo] || {
          best: 0,
          last: 0,
          total: passage.questions.length,
        };
        const nextStore: StudyStore = {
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
        saveStore(nextStore);
        return nextStore;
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
          if (filled[i].toLowerCase() !== ans.toLowerCase()) {
            const item: WrongItem = {
              id: key,
              type: "c",
              u: passageNo,
              i,
              chosen: filled[i],
              ts: now,
            };
            wrongList.push(item);
          }
        });
        const oldRec = prev.cloze[passageNo] || {
          best: 0,
          last: 0,
          total: passage.answers.length,
        };
        const nextStore: StudyStore = {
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
        saveStore(nextStore);
        return nextStore;
      });
    },
    []
  );

  const handleAnswerObjective = useCallback(
    (question: ObjectiveQuestion, chosenIdx: number) => {
      const isCorrect = chosenIdx === question.answer;
      setStore((prev) => {
        const now = Date.now();
        const key = `${question.mode}:${question.id}`;
        let wrongList = prev.wrong.filter((w) => w.id !== key);
        if (!isCorrect) {
          wrongList = [
            ...wrongList,
            {
              id: key,
              type: question.mode,
              qid: question.id,
              chosenIdx,
              chosen: question.options[chosenIdx] || "未答",
              ts: now,
            },
          ];
        }
        const nextStore: StudyStore = {
          ...prev,
          objective: {
            ...(prev.objective || {}),
            [question.id]: {
              correct: isCorrect,
              chosen: chosenIdx,
              updatedAt: now,
            },
          },
          wrong: wrongList,
        };
        saveStore(nextStore);
        return nextStore;
      });
    },
    []
  );

  const handleResetObjective = useCallback((questionId: string) => {
    setStore((prev) => {
      const nextObjective = { ...(prev.objective || {}) };
      delete nextObjective[questionId];
      const nextWrong = prev.wrong.filter((w) => w.qid !== questionId);
      const nextStore: StudyStore = {
        ...prev,
        objective: nextObjective,
        wrong: nextWrong,
      };
      saveStore(nextStore);
      return nextStore;
    });
  }, []);

  const handleResetObjectiveMode = useCallback((mode: ObjectiveMode) => {
    const ids = new Set(objectivesByMode(mode).map((q) => q.id));
    setStore((prev) => {
      const nextObjective: StudyStore["objective"] = {};
      for (const [qid, rec] of Object.entries(prev.objective || {})) {
        if (!ids.has(qid)) nextObjective[qid] = rec;
      }
      const nextWrong = prev.wrong.filter((w) => w.type !== mode);
      const nextStore: StudyStore = {
        ...prev,
        objective: nextObjective,
        wrong: nextWrong,
      };
      saveStore(nextStore);
      return nextStore;
    });
  }, []);

  const handleCompleteMock = useCallback(
    (params: {
      mode: "full" | "sprint";
      durationSec: number;
      tfResults: Array<{
        question: ObjectiveQuestion;
        chosen: number | null;
        correct: boolean;
      }>;
      termResults: Array<{
        question: ObjectiveQuestion;
        chosen: number | null;
        correct: boolean;
      }>;
      matchingResults: Array<{
        question: ObjectiveQuestion;
        chosen: number | null;
        correct: boolean;
      }>;
      readingResults: Array<{
        passage: ReadingPassage;
        answers: string[];
        score: number;
      }>;
      clozeResults: Array<{
        passage: ClozePassage;
        filled: string[];
        score: number;
      }>;
      writingDraft?: { taskId: string; text: string };
      record: MockExamRecord;
    }) => {
      setStore((prev) => {
        let wrongList = prev.wrong.slice();
        const readingMap = { ...prev.reading };
        const clozeMap = { ...prev.cloze };
        const objectiveMap = { ...(prev.objective || {}) };
        const drafts = { ...(prev.drafts || {}) };
        const now = Date.now();

        for (const item of [
          ...params.tfResults,
          ...params.termResults,
          ...params.matchingResults,
        ]) {
          const q = item.question;
          const key = `${q.mode}:${q.id}`;
          wrongList = wrongList.filter((w) => w.id !== key);
          const canonicalQ = ALL_OBJECTIVES.find((oq) => oq.id === q.id);
          const chosenText =
            item.chosen !== null ? q.options[item.chosen] : undefined;
          const mappedIdx =
            canonicalQ && chosenText !== undefined
              ? canonicalQ.options.indexOf(chosenText)
              : -1;
          const canonicalChosen =
            mappedIdx >= 0 ? mappedIdx : item.chosen;
          if (canonicalChosen !== null) {
            objectiveMap[q.id] = {
              correct: item.correct,
              chosen: canonicalChosen,
              updatedAt: now,
            };
          }
          if (!item.correct) {
            wrongList.push({
              id: key,
              type: q.mode,
              qid: q.id,
              chosenIdx: canonicalChosen ?? undefined,
              chosen: chosenText || "未答",
              ts: now,
            });
          }
        }

        for (const rr of params.readingResults) {
          rr.passage.questions.forEach((q, qi) => {
            const key = `r:${rr.passage.no}:${q.n}`;
            wrongList = wrongList.filter((w) => w.id !== key);
            if (rr.answers[qi] !== q.answer) {
              wrongList.push({
                id: key,
                type: "r",
                p: rr.passage.no,
                q: q.n,
                chosen: rr.answers[qi] || "未答",
                ts: now,
              });
            }
          });
          const old = readingMap[rr.passage.no] || {
            best: 0,
            last: 0,
            total: rr.passage.questions.length,
          };
          readingMap[rr.passage.no] = {
            best: Math.max(old.best, rr.score),
            last: rr.score,
            total: rr.passage.questions.length,
            updatedAt: now,
          };
        }

        for (const cr of params.clozeResults) {
          cr.passage.answers.forEach((ans, i) => {
            const key = `c:${cr.passage.no}:${i}`;
            wrongList = wrongList.filter((w) => w.id !== key);
            if ((cr.filled[i] || "").toLowerCase() !== ans.toLowerCase()) {
              wrongList.push({
                id: key,
                type: "c",
                u: cr.passage.no,
                i,
                chosen: cr.filled[i] || "未填",
                ts: now,
              });
            }
          });
          const old = clozeMap[cr.passage.no] || {
            best: 0,
            last: 0,
            total: cr.passage.answers.length,
          };
          clozeMap[cr.passage.no] = {
            best: Math.max(old.best, cr.score),
            last: cr.score,
            total: cr.passage.answers.length,
            updatedAt: now,
          };
        }

        if (params.writingDraft) {
          drafts[params.writingDraft.taskId] = {
            text: params.writingDraft.text,
            updatedAt: now,
          };
        }

        const mockHistory = [params.record, ...(prev.mockHistory || [])].slice(
          0,
          10
        );

        const nextStore: StudyStore = {
          ...prev,
          reading: readingMap,
          cloze: clozeMap,
          objective: objectiveMap,
          wrong: wrongList,
          drafts,
          mockHistory,
        };
        saveStore(nextStore);
        return nextStore;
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

    if (route.view === "cloze-list") {
      return (
        <ClozeListView
          clozes={CLOZES}
          zongce={ZONGCE}
          store={store}
          onNavigate={navigate}
        />
      );
    }

    if (route.view === "cloze") {
      const passage = clozeByNo(route.no);
      if (!passage) return null;
      const group = passage.group === "zc" ? ZONGCE : CLOZES;
      const idx = group.findIndex((c) => c.no === passage.no);
      return (
        <ClozePracticeView
          passage={passage}
          prevPassage={group[idx - 1]}
          nextPassage={group[idx + 1]}
          store={store}
          onCheckCloze={handleCheckCloze}
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "writing-list") {
      return (
        <WritingListView
          writings={WRITINGS}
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

    if (route.view === "objective") {
      return (
        <ObjectiveDrillView
          mode={route.mode}
          store={store}
          onAnswerObjective={handleAnswerObjective}
          onResetObjective={handleResetObjective}
          onResetObjectiveMode={handleResetObjectiveMode}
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
          onNavigate={navigate}
          onToast={showToast}
        />
      );
    }

    if (route.view === "mock") {
      return (
        <MockExamView
          store={store}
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
        />
      );
    }

    if (route.view === "bank") {
      return (
        <BankHubView
          data={QUESTION_BANK}
          store={store}
          onNavigate={navigate}
          onImportStore={handleImportStore}
          onToast={showToast}
        />
      );
    }

    return (
      <ReadingListView
        readings={READINGS}
        store={store}
        onNavigate={navigate}
      />
    );
  };

  return (
    <>
      <TopBar
        route={route}
        store={store}
        totalReading={READINGS.length}
        totalCloze={ALL_CLOZES.length}
        totalObjective={ALL_OBJECTIVES.length}
        theme={theme}
        onThemeChange={setTheme}
        onNavigate={navigate}
      />

      <main className="wrap">{renderView()}</main>

      <footer className="foot">
        内容已同步完整真题库（正误判断 {TF_QUESTIONS.length} 题、名词解释{" "}
        {TERM_QUESTIONS.length} 题、句意搭配 {MATCHING_QUESTIONS.length} 题、完型填空{" "}
        {ALL_CLOZES.length} 篇、阅读理解 {READINGS.length} 篇 × 5 题、写作{" "}
        {WRITINGS.length} 题，均配中文译文与原文依据），仅供个人学习使用。
      </footer>

      <div
        className={`toast${toastMsg ? " show" : ""}`}
        role="status"
        aria-live="polite"
      >
        {toastMsg || ""}
      </div>
    </>
  );
}

export default App;
