import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildCategoryTxt, parseStudyStore } from "../src/lib/storage.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BANK_PATH = path.join(ROOT, "src/data/cet6-bank.json");
const VOCAB_PATH = path.join(ROOT, "src/data/cet6-vocab.json");

const bank = JSON.parse(fs.readFileSync(BANK_PATH, "utf8"));
const vocab = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8"));

test("CET-6 archive includes 21 papers (2023.06–2026.06) including latest 18 sets (2023.12–2026.06)", () => {
  assert.equal(bank.papers.length, 21);
  const latest18 = bank.papers.filter((p) => p.isLatest18);
  assert.equal(latest18.length, 18);
  const keys = new Set(bank.papers.map((p) => p.paperKey));
  assert.equal(keys.size, 21);
  assert.ok(keys.has("2026-06-1"));
  assert.ok(keys.has("2025-12-1"));
  assert.ok(keys.has("2024-06-1"));
  assert.ok(keys.has("2023-12-1"));
  assert.ok(keys.has("2023-06-1"));
});

test("CET-6 listenings cover all 14 Set 1/Set 2 exams with valid audio files on disk and 25 Qs each", () => {
  assert.equal(bank.listenings.length, 14);
  for (const l of bank.listenings) {
    assert.equal(l.questions.length, 25, `${l.paperKey} should have 25 listening questions`);
    assert.equal(l.groups.length, 7, `${l.paperKey} should have 7 transcript groups`);
    assert.ok(l.audioUrl?.startsWith("./audio/cet6_"), `Unexpected audioUrl: ${l.audioUrl}`);
    const audioFile = path.join(ROOT, "public", l.audioUrl.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(audioFile), `Missing MP4 audio file: ${audioFile}`);
    assert.ok(fs.statSync(audioFile).size > 5_000_000, `Audio file suspiciously small: ${audioFile}`);
    for (const q of l.questions) {
      assert.equal(q.options.length, 4, `${l.paperKey} Q${q.qNo} missing 4 options`);
      assert.ok(["A", "B", "C", "D"].includes(q.answer), `${l.paperKey} Q${q.qNo} invalid answer ${q.answer}`);
    }
  }
});

test("CET-6 Section A clozes (21), Section B matchings (21), Section C readings (42), writings (21), translations (21) are complete", () => {
  assert.equal(bank.clozes.length, 21);
  for (const c of bank.clozes) {
    assert.equal(c.answers.length, 10, `${c.paperKey} cloze answer count != 10`);
    assert.equal(c.bank.length, 15, `${c.paperKey} cloze bank count != 15`);
    const blanks = c.text.split("___").length - 1;
    assert.equal(blanks, 10, `${c.paperKey} cloze blank placeholder count != 10`);
    const words = new Set(c.bank.map((b) => b.word));
    for (const ans of c.answers) {
      assert.ok(words.has(ans), `${c.paperKey} cloze missing answer word ${ans} in bank`);
    }
  }

  assert.equal(bank.matchings.length, 21);
  for (const m of bank.matchings) {
    assert.equal(m.statements.length, 10, `${m.paperKey} matching statement count != 10`);
    const labels = new Set(m.paragraphs.map((p) => p.label));
    assert.ok(labels.size >= 8, `${m.paperKey} too few paragraphs`);
    for (const st of m.statements) {
      assert.ok(labels.has(st.answer), `${m.paperKey} Q${st.qNo} invalid paragraph answer ${st.answer}`);
    }
  }

  assert.equal(bank.readings.length, 42);
  for (const r of bank.readings) {
    assert.equal(r.questions.length, 5, `${r.id} reading question count != 5`);
    assert.ok((r.zhPassage || "").length > 80, `${r.id} missing Chinese translation`);
    for (const q of r.questions) {
      assert.equal(q.options.length, 4);
      assert.ok(["A", "B", "C", "D"].includes(q.answer));
    }
  }

  assert.equal(bank.writings.length, 21);
  for (const w of bank.writings) {
    assert.ok(w.prompt.length > 40);
    assert.ok((w.samples[0]?.content || "").length > 100, `${w.id} missing model essay`);
  }

  assert.equal(bank.translations.length, 21);
  for (const t of bank.translations) {
    assert.ok(t.prompt.length > 40);
    assert.ok(t.referenceTranslation.length > 80, `${t.id} missing reference translation`);
  }
});

test("CET-6 vocabulary has 2487 core words with phonetic, meaning, and 2023-2026 true-exam examples", () => {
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
});

test("buildCategoryTxt exports clean question+answer TXT without explanation boilerplate", () => {
  for (const cat of ["listenings", "clozes", "matchings", "readings", "writings", "translations"]) {
    const out = buildCategoryTxt(bank, cat);
    assert.ok(out.length > 1000, `Empty TXT export for ${cat}`);
    assert.equal(out.includes("懒笔记"), false, `Unexpected branding leaked in ${cat}`);
    assert.equal(/(?:^|[:：]\s*)undefined(?:\s|$)/m.test(out), false, `Unexpected missing value in ${cat}`);
  }
});

test("parseStudyStore validates CET-6 study store schema cleanly", () => {
  assert.equal(parseStudyStore(null), null);
  assert.equal(parseStudyStore({ foo: 1 }), null);
  const valid = parseStudyStore({
    listening: { "2026-06-1": { best: 20, last: 20, total: 25, updatedAt: 1 } },
    matching: { "2026-06-1": { best: 9, last: 9, total: 10, updatedAt: 2 } },
    wrong: [{ id: "l:2026-06-1:1", type: "l", paperKey: "2026-06-1", qNo: 1, chosen: "A", ts: 3 }],
    vocabMastered: ["v:likely"],
  });
  assert.ok(valid);
  assert.equal(valid.listening["2026-06-1"].best, 20);
  assert.equal(valid.matching["2026-06-1"].best, 9);
  assert.deepEqual(valid.vocabMastered, ["v:likely"]);
});
