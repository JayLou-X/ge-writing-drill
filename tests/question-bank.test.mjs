import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_TYPOGRAPHY,
  TYPOGRAPHY_KEY,
  buildCategoryTxt,
  buildWrongBookTxt,
  computePaperProgress,
  computeStudyStreak,
  loadTypography,
  parseStudyStore,
  recordStudyActivity,
  saveTypography,
} from "../src/lib/storage.ts";
import {
  buildVocabDeckFromRaw,
  buildVocabLookupMap,
  lookupVocabWordInMap,
} from "../src/lib/vocabLookup.ts";
import { detectCrossBrandPen, diagnoseStylusEvent } from "../src/lib/stylus.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BANK_PATH = path.join(ROOT, "src/data/cet6-bank.json");
const VOCAB_PATH = path.join(ROOT, "src/data/cet6-vocab.json");

const bank = JSON.parse(fs.readFileSync(BANK_PATH, "utf8"));
const vocab = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8"));

test("CET-6 archive contains exact 18 real papers (2023.12–2026.06) and 6 standalone mock sets (24 total)", () => {
  assert.equal(bank.papers.length, 24);
  const real = bank.papers.filter((p) => p.paperType === "real");
  const mocks = bank.papers.filter((p) => p.paperType === "mock");
  assert.equal(real.length, 18);
  assert.equal(mocks.length, 6);
  assert.equal(bank.papers.filter((p) => p.isLatest18).length, 18);

  const keys = new Set(bank.papers.map((p) => p.paperKey));
  assert.equal(keys.size, 24);
  assert.ok(keys.has("2026-06-1"));
  assert.ok(keys.has("2023-12-1"));
  assert.equal(keys.has("2023-06-1"), false);
  for (let i = 1; i <= 6; i++) {
    assert.ok(keys.has(`mock-${i}`), `Missing mock-${i}`);
  }
});

test("CET-6 listenings include all 12 Set 1/2 real exams and 6 mock sets (18 total) with audio files on disk", () => {
  assert.equal(bank.listenings.length, 18);
  const realL = bank.listenings.filter((l) => l.paperType === "real");
  const mockL = bank.listenings.filter((l) => l.paperType === "mock");
  assert.equal(realL.length, 12);
  assert.equal(mockL.length, 6);

  for (const l of bank.listenings) {
    assert.equal(l.questions.length, 25, `${l.paperKey} should have 25 listening Qs`);
    assert.equal(l.groups.length, 7, `${l.paperKey} should have 7 transcript groups`);
    assert.ok(l.audioUrl?.startsWith("./audio/cet6_"), `Unexpected audioUrl: ${l.audioUrl}`);
    const audioFile = path.join(ROOT, "public", l.audioUrl.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(audioFile), `Missing audio file: ${audioFile}`);
    assert.ok(fs.statSync(audioFile).size > 5_000_000, `Audio file unexpectedly small: ${audioFile}`);
    for (const q of l.questions) {
      assert.equal(q.options.length, 4, `${l.paperKey} Q${q.qNo} missing 4 options`);
      assert.ok(["A", "B", "C", "D"].includes(q.answer), `${l.paperKey} Q${q.qNo} invalid answer ${q.answer}`);
    }
  }
});

test("CET-6 Section A clozes (24), Section B matchings (24), Section C readings (48), writings (24), translations (24) are complete", () => {
  assert.equal(bank.clozes.length, 24);
  for (const c of bank.clozes) {
    assert.equal(c.answers.length, 10, `${c.paperKey} cloze answer count != 10`);
    assert.equal(c.bank.length, 15, `${c.paperKey} cloze bank count != 15`);
    assert.equal(c.text.split("___").length - 1, 10, `${c.paperKey} cloze blank count != 10`);
    const words = new Set(c.bank.map((b) => b.word));
    for (const ans of c.answers) {
      assert.ok(words.has(ans), `${c.paperKey} cloze missing answer word ${ans} in bank`);
    }
  }

  assert.equal(bank.matchings.length, 24);
  for (const m of bank.matchings) {
    assert.equal(m.statements.length, 10, `${m.paperKey} matching statement count != 10`);
    const labels = new Set(m.paragraphs.map((p) => p.label));
    assert.ok(labels.size >= 8, `${m.paperKey} too few paragraphs`);
    for (const st of m.statements) {
      assert.ok(labels.has(st.answer), `${m.paperKey} Q${st.qNo} invalid paragraph answer ${st.answer}`);
    }
  }

  assert.equal(bank.readings.length, 48);
  for (const r of bank.readings) {
    assert.equal(r.questions.length, 5, `${r.id} reading question count != 5`);
    assert.ok((r.zhPassage || "").length > 80, `${r.id} missing Chinese translation`);
    for (const q of r.questions) {
      assert.equal(q.options.length, 4);
      assert.ok(["A", "B", "C", "D"].includes(q.answer));
    }
  }

  assert.equal(bank.writings.length, 24);
  for (const w of bank.writings) {
    assert.ok(w.prompt.length > 40);
    assert.ok((w.samples[0]?.content || "").length > 100, `${w.id} missing model essay`);
  }

  assert.equal(bank.translations.length, 24);
  for (const t of bank.translations) {
    assert.ok(t.prompt.length > 40);
    assert.ok(t.referenceTranslation.length > 80, `${t.id} missing reference translation`);
  }
});

test("CET-6 vocabulary has 2487 core words and lookup resolves base and inflected forms", () => {
  assert.equal(vocab.length, 2487);
  const terms = new Set(vocab.map((v) => v.term.toLowerCase()));
  assert.equal(terms.size, 2487);
  let withExample = 0;
  for (const item of vocab) {
    assert.ok(item.phonetic, `Missing phonetic for ${item.term}`);
    assert.ok(item.meaning, `Missing meaning for ${item.term}`);
    if (item.example) withExample += 1;
  }
  assert.ok(withExample >= 1000, `Expected >=1000 vocab exam examples, got ${withExample}`);

  const lookupMap = buildVocabLookupMap(buildVocabDeckFromRaw(vocab));
  assert.equal(lookupVocabWordInMap("likely", lookupMap)?.term.toLowerCase(), "likely");
  assert.equal(lookupVocabWordInMap("abandoned", lookupMap)?.term.toLowerCase(), "abandon");
  assert.equal(lookupVocabWordInMap("industries", lookupMap)?.term.toLowerCase(), "industry");
  assert.equal(lookupVocabWordInMap("compelling", lookupMap)?.term.toLowerCase(), "compel");
  assert.equal(lookupVocabWordInMap("analyzing", lookupMap)?.term.toLowerCase(), "analyze");
});

test("cross-brand stylus recognizer detects Apple/Huawei/Xiaomi pens and rejects wide palm touches", () => {
  const applePen = detectCrossBrandPen({ pointerType: "pen", pressure: 0.6 });
  assert.equal(applePen.isPen, true);
  assert.equal(applePen.layer, "native-pen");

  const harmonyTiltPen = detectCrossBrandPen({
    pointerType: "touch",
    pressure: 0.5,
    tiltX: 18,
    tiltY: -6,
    width: 4,
    height: 4,
  });
  assert.equal(harmonyTiltPen.isPen, true);
  assert.equal(harmonyTiltPen.layer, "cross-brand-heuristic");

  const fineTipPen = detectCrossBrandPen({
    pointerType: "touch",
    pressure: 0.5,
    width: 3,
    height: 3,
  });
  assert.equal(fineTipPen.isPen, true);

  const palm = detectCrossBrandPen({
    pointerType: "touch",
    pressure: 0.5,
    tiltX: 12,
    width: 38,
    height: 42,
  });
  assert.equal(palm.isPen, false);
  assert.equal(palm.layer, "palm-rejected");

  const diag = diagnoseStylusEvent({ pointerType: "pen", pressure: 0.42, tiltX: 5, tiltY: 10 }, 4);
  assert.equal(diag.isPenDetected, true);
  assert.equal(diag.coalescedCount, 4);
});

test("buildCategoryTxt exports clean question+answer TXT without explanation boilerplate", () => {
  for (const cat of ["listenings", "clozes", "matchings", "readings", "writings", "translations"]) {
    const out = buildCategoryTxt(bank, cat);
    assert.ok(out.length > 1000, `Empty TXT export for ${cat}`);
    assert.equal(out.includes("懒笔记"), false, `Unexpected branding leaked in ${cat}`);
    assert.equal(/(?:^|[:：]\s*)undefined(?:\s|$)/m.test(out), false, `Unexpected missing value in ${cat}`);
  }
});

test("parseStudyStore validates CET-6 study store with notebook, goalScore, and legacy random normalization", () => {
  assert.equal(parseStudyStore(null), null);
  assert.equal(parseStudyStore({ foo: 1 }), null);
  const valid = parseStudyStore({
    listening: { "2026-06-1": { best: 20, last: 20, total: 25, updatedAt: 1 } },
    matching: { "2026-06-1": { best: 9, last: 9, total: 10, updatedAt: 2 } },
    wrong: [{ id: "l:2026-06-1:1", type: "l", paperKey: "2026-06-1", qNo: 1, chosen: "A", ts: 3 }],
    vocabMastered: ["v:likely"],
    vocabSaved: ["v:abandon", "v:industry"],
    goalScore: 550,
    examDate: "2026-12-12",
    mockHistory: [
      { id: "m1", mode: "random", title: "Legacy", score: 40, total: 55, scaledScore: 360, durationSec: 900, completedAt: 10, details: "" },
    ],
  });
  assert.ok(valid);
  assert.equal(valid.listening["2026-06-1"].best, 20);
  assert.equal(valid.matching["2026-06-1"].best, 9);
  assert.deepEqual(valid.vocabMastered, ["v:likely"]);
  assert.deepEqual(valid.vocabSaved, ["v:abandon", "v:industry"]);
  assert.equal(valid.goalScore, 550);
  assert.equal(valid.examDate, "2026-12-12");
  assert.equal(valid.mockHistory?.[0]?.mode, "paper");
  assert.equal(valid.dailyGoal, 30);
});

test("parseStudyStore preserves dailyLog, dailyGoal, and lastVisited while staying backward-compatible", () => {
  const parsed = parseStudyStore({
    listening: {},
    dailyGoal: 45,
    dailyLog: {
      "2026-11-28": { questions: 25, minutes: 30 },
      "bad-date": { questions: 10, minutes: 5 },
    },
    lastVisited: {
      hash: "#/paper/2026-06-1",
      label: "2026.06 卷1",
      sublabel: "按套顺序刷题",
      updatedAt: 123456,
    },
  });
  assert.ok(parsed);
  assert.equal(parsed.dailyGoal, 45);
  assert.deepEqual(parsed.dailyLog, { "2026-11-28": { questions: 25, minutes: 30 } });
  assert.equal(parsed.lastVisited?.hash, "#/paper/2026-06-1");
});

test("recordStudyActivity, computeStudyStreak, computePaperProgress, and buildWrongBookTxt work accurately", () => {
  const baseDate = new Date(2026, 10, 29, 10, 0, 0);
  const yesterday = new Date(2026, 10, 28, 10, 0, 0);
  let st = parseStudyStore({ wrong: [] });
  assert.ok(st);

  st = recordStudyActivity(st, 20, 15, yesterday);
  st = recordStudyActivity(st, 12, 25, baseDate);

  const streak = computeStudyStreak(st.dailyLog, baseDate);
  assert.equal(streak.streakDays, 2);
  assert.equal(streak.todayQuestions, 12);
  assert.equal(streak.todayMinutes, 25);
  assert.equal(streak.weekQuestions, 32);

  const firstPaper = bank.papers[0];
  const emptyProg = computePaperProgress(firstPaper, st);
  assert.equal(emptyProg.doneParts, 0);
  assert.equal(emptyProg.isStarted, false);

  st.cloze[firstPaper.clozeNo] = { best: 8, last: 8, total: 10 };
  st.reading[firstPaper.readingNos[0]] = { best: 5, last: 5, total: 5 };
  const partialProg = computePaperProgress(firstPaper, st);
  assert.equal(partialProg.doneParts, 2);
  assert.equal(partialProg.totalParts, 7);
  assert.equal(partialProg.isStarted, true);
  assert.equal(partialProg.isComplete, false);

  const sampleReading = bank.readings[0];
  st.wrong.push({
    id: `r:${sampleReading.no}:${sampleReading.questions[0].n}`,
    type: "r",
    p: sampleReading.no,
    q: sampleReading.questions[0].n,
    chosen: "A",
    ts: Date.now(),
  });
  const wrongTxt = buildWrongBookTxt(st, bank);
  assert.ok(wrongTxt.includes("错题本导出"));
  assert.ok(wrongTxt.includes(sampleReading.questions[0].stem));
});

test("typography preset defaults and helpers execute cleanly in SSR/Node without DOM", () => {
  assert.equal(TYPOGRAPHY_KEY, "cet6-typography-v1");
  const loaded = loadTypography();
  assert.deepEqual(loaded, DEFAULT_TYPOGRAPHY);
  assert.doesNotThrow(() => {
    saveTypography({ fontPreset: "modern", leading: "airy", textAlign: "justify" });
  });
});
