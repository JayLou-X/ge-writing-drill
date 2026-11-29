import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { OBJECTIVE_BANK_VERSION, parseStudyStore } from "../src/lib/storage.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_BANK_PATH = path.join(ROOT, "src/data/question-bank.json");
const DATA_BANK_PATH = path.join(ROOT, "data/question-bank.json");

const srcRaw = fs.readFileSync(SRC_BANK_PATH, "utf8");
const dataRaw = fs.readFileSync(DATA_BANK_PATH, "utf8");
const bank = JSON.parse(srcRaw);

test("src/data/question-bank.json and data/question-bank.json are identical", () => {
  assert.equal(srcRaw, dataRaw);
});

test("tf questions have fixed True/False options, valid answers, and no term/match ID prefixes", () => {
  assert.equal(bank.tf.length, 55);
  for (const q of bank.tf) {
    assert.deepEqual(q.options, ["True", "False"], `Unexpected tf options for ${q.id}`);
    assert.ok(q.answer === 0 || q.answer === 1, `Bad tf answer for ${q.id}: ${q.answer}`);
    assert.equal(/^(term|match)/i.test(q.id), false, `TF id collision risk: ${q.id}`);
  }
});

for (const [mode, expectedCount] of [
  ["terms", 52],
  ["matching", 37],
]) {
  test(`${mode} options are unique, valid, and answers are balanced across slots 0..3`, () => {
    const list = bank[mode];
    assert.equal(list.length, expectedCount);

    const counts = [0, 0, 0, 0];
    for (const q of list) {
      assert.equal(q.options.length, 4, `${mode}:${q.id} should have 4 options`);
      assert.equal(new Set(q.options).size, 4, `${mode}:${q.id} has duplicate options`);
      assert.ok(q.answer >= 0 && q.answer < 4, `${mode}:${q.id} answer out of range: ${q.answer}`);
      counts[q.answer] += 1;
    }

    for (let slot = 0; slot < 4; slot += 1) {
      assert.ok(counts[slot] > 0, `${mode} slot ${slot} count is 0: ${JSON.stringify(counts)}`);
    }
    const maxCount = Math.max(...counts);
    assert.ok(
      maxCount / list.length <= 0.4,
      `${mode} answer distribution skewed (${maxCount}/${list.length}): ${JSON.stringify(counts)}`
    );
  });
}

test("readings cover 22 passages / 110 questions with balanced A/B/C/D distribution", () => {
  assert.equal(bank.readings.length, 22);
  const allQuestions = bank.readings.flatMap((r) => r.questions);
  assert.equal(allQuestions.length, 110);

  const counts = { A: 0, B: 0, C: 0, D: 0 };
  for (const q of allQuestions) {
    assert.ok(q.answer in counts, `Unexpected reading answer ${q.answer}`);
    counts[q.answer] += 1;
  }

  for (const letter of ["A", "B", "C", "D"]) {
    assert.ok(counts[letter] > 0, `readings missing answer ${letter}`);
  }
  const maxCount = Math.max(...Object.values(counts));
  assert.ok(
    maxCount / allQuestions.length <= 0.4,
    `readings answer distribution skewed (${maxCount}/${allQuestions.length}): ${JSON.stringify(counts)}`
  );
});

test("clozes ch1-ch5 banks contain all answer words and are not in sequential answer order", () => {
  assert.equal(bank.clozes.length, 5);
  for (const c of bank.clozes) {
    const bankWords = c.bank.map((entry) => entry.word);
    for (const ans of c.answers) {
      assert.ok(bankWords.includes(ans), `${c.id} bank missing answer word "${ans}"`);
    }
    const isExactSequentialOrder = c.answers.every((ans, idx) => bankWords[idx] === ans);
    assert.equal(
      isExactSequentialOrder,
      false,
      `${c.id} word bank is still in 1:1 sequential answer order`
    );
  }
});

test("parseStudyStore migrates pre-v2 stores without dropping TF, reading, cloze, drafts, bookmarks, vocab, or mocks", () => {
  const basePayload = {
    reading: { 1: { best: 4, last: 4, total: 5, updatedAt: 100 } },
    cloze: { 1: { best: 9, last: 8, total: 10, updatedAt: 200 } },
    objective: {
      "tf1-1": { correct: true, chosen: 0, updatedAt: 111 },
      "term1-1": { correct: true, chosen: 0, updatedAt: 222 },
      "match1-1": { correct: false, chosen: 1, updatedAt: 333 },
    },
    wrong: [
      { id: "tf:tf1-2", type: "tf", qid: "tf1-2", chosenIdx: 1, chosen: "False", ts: 10 },
      { id: "terms:term1-2", type: "terms", qid: "term1-2", chosenIdx: 2, chosen: "Old", ts: 20 },
      { id: "matching:match1-1", type: "matching", qid: "match1-1", chosenIdx: 1, chosen: "Old", ts: 30 },
      { id: "r:1:2", type: "r", p: 1, q: 2, chosen: "A", ts: 40 },
      { id: "c:1:0", type: "c", u: 1, i: 0, chosen: "foo", ts: 50 },
    ],
    bookmarks: ["r:1", "w:wt1"],
    drafts: { wt1: { text: "Dear Sir,", updatedAt: 400 } },
    vocabMastered: ["banquet"],
    mockHistory: [{ id: "mock-1", mode: "sprint", score: 40, total: 56, durationSec: 120, completedAt: 500, details: "ok" }],
  };

  for (const staleVersion of [undefined, 1]) {
    const input = staleVersion === undefined ? basePayload : { ...basePayload, objectiveVersion: staleVersion };
    const migrated = parseStudyStore(input);
    assert.ok(migrated);
    assert.equal(migrated.objectiveVersion, OBJECTIVE_BANK_VERSION);
    assert.deepEqual(migrated.objective, {
      "tf1-1": { correct: true, chosen: 0, updatedAt: 111 },
    });
    assert.deepEqual(
      migrated.wrong.map((w) => w.id),
      ["tf:tf1-2", "r:1:2", "c:1:0"]
    );
    assert.deepEqual(migrated.reading, basePayload.reading);
    assert.deepEqual(migrated.cloze, basePayload.cloze);
    assert.deepEqual(migrated.bookmarks, basePayload.bookmarks);
    assert.deepEqual(migrated.drafts, basePayload.drafts);
    assert.deepEqual(migrated.vocabMastered, basePayload.vocabMastered);
    assert.deepEqual(migrated.mockHistory, basePayload.mockHistory);
  }
});

test("parseStudyStore keeps terms and matching entries when objectiveVersion matches current version", () => {
  const v2Input = {
    reading: {},
    cloze: {},
    objectiveVersion: OBJECTIVE_BANK_VERSION,
    objective: {
      "tf1-1": { correct: true, chosen: 0, updatedAt: 111 },
      "term1-1": { correct: true, chosen: 2, updatedAt: 222 },
      "match1-1": { correct: false, chosen: 3, updatedAt: 333 },
    },
    wrong: [
      { id: "terms:term1-2", type: "terms", qid: "term1-2", chosenIdx: 2, chosen: "Option", ts: 20 },
      { id: "matching:match1-1", type: "matching", qid: "match1-1", chosenIdx: 3, chosen: "Option", ts: 30 },
    ],
  };

  const parsed = parseStudyStore(v2Input);
  assert.ok(parsed);
  assert.equal(parsed.objectiveVersion, OBJECTIVE_BANK_VERSION);
  assert.deepEqual(parsed.objective, v2Input.objective);
  assert.deepEqual(parsed.wrong, v2Input.wrong);
});
